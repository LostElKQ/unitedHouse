import { id as idSchema, requestCommentSchema, requestUpdateSchema } from "#lib/schemas.js";
import { audit, badRequest } from "#lib/server/api-helpers.js";
import { db } from "#lib/server/db/index.js";
import { comments, requestHistory, requests } from "#lib/server/db/schema.js";
import { checkAuthAccess, parseRequestBody } from "#lib/server/helpers.js";
import { assertRequestAccess, getRequestDetail } from "#lib/server/requests.js";
import { error } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ locals, params }) => {
  const viewer = checkAuthAccess(locals, ["admin", "resident"]);
  return Response.json(await getRequestDetail(idSchema.parse(params.id), viewer));
};

export const POST: RequestHandler = async ({ locals, params, request }) => {
  const viewer = checkAuthAccess(locals, ["admin", "resident"]);
  const id = idSchema.parse(params.id);
  const data = await parseRequestBody(request, requestCommentSchema);

  const [current] = await db
    .select({ apartmentId: requests.apartmentId })
    .from(requests)
    .where(eq(requests.id, id));
  assertRequestAccess(viewer, current);
  await db.insert(comments).values({ requestId: id, authorId: Number(viewer.id), text: data.text });
  return new Response(null, { status: 201 });
};

export const PATCH: RequestHandler = async ({ locals, params, request }) => {
  const admin = checkAuthAccess(locals, ["admin"]);
  const adminId = Number(admin.id);
  const id = idSchema.parse(params.id);
  const data = await parseRequestBody(request, requestUpdateSchema);

  await db.transaction(async (tx) => {
    const [current] = await tx
      .select({ status: requests.status, priority: requests.priority })
      .from(requests)
      .where(eq(requests.id, id))
      .for("update");
    if (!current) error(404, "Заявка не найдена");
    const status = data.status === current.status ? undefined : data.status;
    const priority = data.priority === current.priority ? undefined : data.priority;
    if (!status && !priority) return;

    const allowed =
      (current.status === "new" && status === "in_progress") ||
      (current.status === "in_progress" && (status === "done" || status === "rejected"));
    if (status && !allowed)
      badRequest({ status: ["Статус заявки уже изменился или переход недоступен"] }, [], 409);

    await tx
      .update(requests)
      .set({
        status,
        priority,
        takenAt: status === "in_progress" ? new Date() : undefined,
        closedAt: status === "done" || status === "rejected" ? new Date() : undefined,
      })
      .where(eq(requests.id, id));

    if (status === "rejected" && data.reason) {
      await tx.insert(comments).values({ requestId: id, authorId: adminId, text: data.reason });
    }
    await tx.insert(requestHistory).values({
      requestId: id,
      changedBy: adminId,
      oldStatus: status ? current.status : undefined,
      newStatus: status,
      oldPriority: priority ? current.priority : undefined,
      newPriority: priority,
    });
    await audit(
      adminId,
      "request.update",
      "request",
      id,
      {
        statusFrom: status ? current.status : undefined,
        statusTo: status,
        priorityFrom: priority ? current.priority : undefined,
        priorityTo: priority,
      },
      tx,
    );
  });

  return Response.json(await getRequestDetail(id, admin));
};
