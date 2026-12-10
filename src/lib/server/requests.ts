import type { Attachment, RequestDetail, RequestQueueItem } from "#lib/api/types.js";
import type { Paginated } from "#lib/api/client.js";
import type { requestQueueSchema } from "#lib/schemas.js";
import { error } from "@sveltejs/kit";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import type { z } from "zod";
import { audit, badRequest } from "./api-helpers.ts";
import type { Session } from "./auth.ts";
import { db } from "./db/index.ts";
import {
  apartments,
  attachments,
  comments,
  requestHistory,
  requests,
  users,
  works,
} from "./db/schema.ts";

type Viewer = Session["user"];
type RequestLocation = Pick<typeof requests.$inferSelect, "apartmentId">;

export function assertRequestAccess(viewer: Viewer, request: RequestLocation | undefined): void {
  if (
    !request ||
    (viewer.role !== "admin" &&
      (viewer.role !== "resident" || viewer.apartmentId !== request.apartmentId))
  )
    error(404, "Заявка не найдена");
}

export async function listRequestQueue(
  filters: z.output<typeof requestQueueSchema>,
): Promise<Paginated<RequestQueueItem>> {
  const pageSize = 30;
  const where = and(
    filters.status ? eq(requests.status, filters.status) : undefined,
    filters.priority ? eq(requests.priority, filters.priority) : undefined,
    filters.category ? eq(requests.category, filters.category) : undefined,
  );
  const [rows, total] = await Promise.all([
    db
      .select({
        id: requests.id,
        number: requests.number,
        category: requests.category,
        priority: requests.priority,
        status: requests.status,
        createdAt: requests.createdAt,
        apartmentNumber: apartments.number,
        overdue: sql<boolean>`coalesce(
        ${requests.status} = 'new' and now() > ${requests.createdAt} + make_interval(hours => (
          select case ${requests.priority}
            when 'urgent' then reaction_hours_urgent
            when 'normal' then reaction_hours_normal
            else reaction_hours_low end
          from hoa_settings where id = 1
        )), false)`,
      })
      .from(requests)
      .innerJoin(apartments, eq(requests.apartmentId, apartments.id))
      .where(where)
      .orderBy(
        sql`case ${requests.priority} when 'urgent' then 0 when 'normal' then 1 else 2 end`,
        asc(requests.createdAt),
        asc(requests.id),
      )
      .limit(pageSize)
      .offset((filters.page - 1) * pageSize),
    db.$count(requests, where),
  ]);

  return {
    data: rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })),
    pagination: {
      total,
      page: filters.page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
}

function toAttachment(photo: { id: number; mimeType: string }): Attachment {
  return { ...photo, url: `/api/attachments/${photo.id}` };
}

export async function getRequestDetail(id: number, viewer: Viewer): Promise<RequestDetail> {
  const [row] = await db
    .select({
      request: requests,
      number: apartments.number,
      entrance: apartments.entrance,
    })
    .from(requests)
    .innerJoin(apartments, eq(requests.apartmentId, apartments.id))
    .where(eq(requests.id, id));
  assertRequestAccess(viewer, row?.request);
  if (!row) error(404);

  const [photos, discussion, history, linkedWorks] = await Promise.all([
    db
      .select({ id: attachments.id, mimeType: attachments.mimeType })
      .from(attachments)
      .where(eq(attachments.requestId, id))
      .orderBy(attachments.id),
    db
      .select({
        id: comments.id,
        author: users.name,
        text: comments.text,
        createdAt: comments.createdAt,
      })
      .from(comments)
      .innerJoin(users, eq(users.id, comments.authorId))
      .where(eq(comments.requestId, id))
      .orderBy(comments.createdAt, comments.id),
    db
      .select({
        id: requestHistory.id,
        author: users.name,
        createdAt: requestHistory.changedAt,
        oldStatus: requestHistory.oldStatus,
        newStatus: requestHistory.newStatus,
        oldPriority: requestHistory.oldPriority,
        newPriority: requestHistory.newPriority,
      })
      .from(requestHistory)
      .leftJoin(users, eq(users.id, requestHistory.changedBy))
      .where(eq(requestHistory.requestId, id))
      .orderBy(requestHistory.changedAt, requestHistory.id),
    db
      .select({
        id: works.id,
        title: works.title,
        workDate: works.workDate,
        status: works.status,
        text: works.report,
        completedOn: works.completedOn,
      })
      .from(works)
      .where(eq(works.requestId, id))
      .orderBy(desc(works.workDate), desc(works.id)),
  ]);

  const completed = linkedWorks.filter(
    (work): work is typeof work & { text: string; completedOn: string } =>
      work.status === "done" && work.text !== null && work.completedOn !== null,
  );
  const reportPhotos = completed.length
    ? await db
        .select({ id: attachments.id, mimeType: attachments.mimeType, workId: attachments.workId })
        .from(attachments)
        .where(
          inArray(
            attachments.workId,
            completed.map((work) => work.id),
          ),
        )
        .orderBy(attachments.id)
    : [];
  const { request } = row;

  return {
    id: request.id,
    number: request.number,
    category: request.category,
    location: request.location,
    locationDetail: request.locationDetail,
    description: request.description,
    markedUrgent: request.markedUrgent,
    status: request.status,
    priority: request.priority,
    createdAt: request.createdAt.toISOString(),
    apartmentNumber: row.number,
    entrance: row.entrance,
    photos: photos.map(toAttachment),
    plannedDate:
      linkedWorks.find((work) => work.status !== "cancelled" && work.status !== "done")?.workDate ??
      null,
    comments: discussion.map((entry) => ({ ...entry, createdAt: entry.createdAt.toISOString() })),
    history: history.map((entry) => ({ ...entry, createdAt: entry.createdAt.toISOString() })),
    reports: completed.map(({ id: workId, title, text, completedOn }) => ({
      id: workId,
      title,
      text,
      completedOn,
      photos: reportPhotos.filter((photo) => photo.workId === workId).map(toAttachment),
    })),
  };
}

/** Переход при привязке работы. Блокировка действует до записи работы и журнала. */
export async function takeRequestForWork(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  id: number,
  actorId: number,
): Promise<void> {
  const [current] = await tx
    .select({ status: requests.status })
    .from(requests)
    .where(eq(requests.id, id))
    .for("update");
  if (current?.status === "in_progress") return;
  if (current?.status !== "new")
    badRequest({ requestId: ["Для закрытой заявки нельзя запланировать работу"] }, [], 409);

  await tx
    .update(requests)
    .set({ status: "in_progress", takenAt: new Date() })
    .where(eq(requests.id, id));
  await tx.insert(requestHistory).values({
    requestId: id,
    changedBy: actorId,
    oldStatus: "new",
    newStatus: "in_progress",
  });
  await audit(actorId, "request.take", "request", id, { source: "work" }, tx);
}
