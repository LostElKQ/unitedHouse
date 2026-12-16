import type { DeletionRequest, Profile } from "#lib/api/types.js";
import { error } from "@sveltejs/kit";
import { and, eq, inArray, isNull, like, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { audit, badRequest, dbError } from "./api-helpers.ts";
import { db } from "./db/index.ts";
import {
  accountDeletionRequests,
  accounts,
  apartments,
  attachments,
  comments,
  requests,
  sessions,
  users,
  verifications,
} from "./db/schema.ts";
import { deletePhoto } from "./uploads.ts";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function getProfile(userId: number): Promise<Profile> {
  const [row] = await db
    .select({
      name: users.name,
      email: users.email,
      phone: users.phone,
      apartment: {
        number: apartments.number,
        accountNumber: apartments.accountNumber,
        area: apartments.area,
      },
      deletionRequestedAt: accountDeletionRequests.requestedAt,
    })
    .from(users)
    .leftJoin(apartments, eq(apartments.id, users.apartmentId))
    .leftJoin(
      accountDeletionRequests,
      and(
        eq(accountDeletionRequests.userId, users.id),
        isNull(accountDeletionRequests.processedAt),
      ),
    )
    .where(and(eq(users.id, userId), eq(users.status, "active")));
  if (!row) error(403);
  return { ...row, deletionRequestedAt: row.deletionRequestedAt?.toISOString() ?? null };
}

export async function requestDeletion(userId: number): Promise<void> {
  await db.transaction(async (tx) => {
    const [user] = await tx
      .select({ status: users.status, role: users.role })
      .from(users)
      .where(eq(users.id, userId))
      .for("update");
    if (user?.status !== "active" || user.role !== "resident") error(403);
    const [created] = await tx
      .insert(accountDeletionRequests)
      .values({ userId })
      .onConflictDoNothing()
      .returning({ userId: accountDeletionRequests.userId });
    if (created) await audit(userId, "account.deletion_requested", "user", userId, undefined, tx);
  });
}

export async function listDeletionRequests(): Promise<DeletionRequest[]> {
  const rows = await db
    .select({
      userId: users.id,
      name: users.name,
      email: users.email,
      requestedAt: accountDeletionRequests.requestedAt,
    })
    .from(accountDeletionRequests)
    .innerJoin(users, eq(users.id, accountDeletionRequests.userId))
    .where(isNull(accountDeletionRequests.processedAt))
    .orderBy(accountDeletionRequests.requestedAt, users.id);
  return rows.map((row) => ({ ...row, requestedAt: row.requestedAt.toISOString() }));
}

async function revokeAccess(tx: Transaction, userId: number): Promise<void> {
  await tx.delete(sessions).where(eq(sessions.userId, userId));
  await tx
    .delete(verifications)
    .where(
      and(
        like(verifications.identifier, "reset-password:%"),
        eq(verifications.value, String(userId)),
      ),
    );
}

export async function changeUserEmail(
  adminId: number,
  userId: number,
  email: string,
): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      const [current] = await tx
        .select({ email: users.email, role: users.role, apartmentId: users.apartmentId })
        .from(users)
        .where(eq(users.id, userId))
        .for("update");
      if (!current) error(404);
      if (current.role === "resident" && current.apartmentId === null)
        badRequest({}, ["Учётная запись удалена"]);
      if (current.email === email) return;
      await tx
        .update(users)
        .set({
          email,
          emailVerified: false,
          failedLoginAttempts: 0,
          lockedUntil: null,
          updatedAt: new Date(),
        })
        .where(eq(users.id, userId));
      await revokeAccess(tx, userId);
      await audit(adminId, "user.email_change", "user", userId, undefined, tx);
    });
  } catch (e) {
    dbError(e, { users_email_uq: ["email", "Этот email уже используется"] });
  }
}

export async function processDeletion(adminId: number, userId: number): Promise<void> {
  await db.transaction(async (tx) => {
    const [user] = await tx
      .select({ role: users.role })
      .from(users)
      .where(eq(users.id, userId))
      .for("update");
    if (!user) error(404);
    if (user.role !== "resident") badRequest({}, ["Обработка доступна для учётной записи жителя"]);

    const [pending] = await tx
      .update(accountDeletionRequests)
      .set({ processedAt: new Date(), processedBy: adminId })
      .where(
        and(
          eq(accountDeletionRequests.userId, userId),
          isNull(accountDeletionRequests.processedAt),
        ),
      )
      .returning({ userId: accountDeletionRequests.userId });
    if (!pending) error(404, "Активный запрос на удаление не найден");

    await tx
      .update(users)
      .set({
        name: "Удалённый пользователь",
        email: `${randomUUID()}@deleted.invalid`,
        emailVerified: false,
        status: "blocked",
        apartmentId: null,
        phone: null,
        image: null,
        pdConsentAt: null,
        rejectionReason: null,
        mustChangePassword: false,
        failedLoginAttempts: 0,
        lockedUntil: null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));
    await revokeAccess(tx, userId);
    await tx.delete(accounts).where(eq(accounts.userId, userId));

    const authored = tx
      .select({ id: requests.id })
      .from(requests)
      .where(eq(requests.authorId, userId));
    // Убираем текст, скопированный из заявки в связанную работу без изменений.
    await tx.execute(sql`
      update works w set
        description = case when w.description = r.description then null else w.description end,
        location_detail = case when w.location_detail = r.location_detail then null else w.location_detail end
      from requests r where r.id = w.request_id and r.author_id = ${userId}
    `);
    await tx
      .update(requests)
      .set({ description: "Описание удалено по запросу жителя", locationDetail: null })
      .where(eq(requests.authorId, userId));
    await tx
      .update(comments)
      .set({ text: "Комментарий удалён по запросу жителя" })
      .where(eq(comments.authorId, userId));
    const photos = await tx
      .delete(attachments)
      .where(and(eq(attachments.uploadedBy, userId), inArray(attachments.requestId, authored)))
      .returning({ filePath: attachments.filePath });

    await tx
      .update(accountDeletionRequests)
      .set({ pendingPhotoPaths: photos.map((photo) => photo.filePath) })
      .where(eq(accountDeletionRequests.userId, userId));
    await audit(adminId, "account.anonymize", "user", userId, undefined, tx);
  });
  await eraseQueuedPhotos(userId).catch(() =>
    console.error("Не удалось обновить очередь удаления фотографий"),
  );
}

async function eraseQueuedPhotos(userId: number): Promise<void> {
  await db.transaction(async (tx) => {
    const [queued] = await tx
      .select({ paths: accountDeletionRequests.pendingPhotoPaths })
      .from(accountDeletionRequests)
      .where(eq(accountDeletionRequests.userId, userId))
      .for("update");
    if (!queued?.paths.length) return;

    const results = await Promise.allSettled(queued.paths.map(deletePhoto));
    const remaining = queued.paths.filter((_, index) => results[index]?.status === "rejected");
    await tx
      .update(accountDeletionRequests)
      .set({ pendingPhotoPaths: remaining })
      .where(eq(accountDeletionRequests.userId, userId));
  });
}

export async function retryProfilePhotoCleanup(): Promise<void> {
  const pending = await db
    .select({ userId: accountDeletionRequests.userId })
    .from(accountDeletionRequests)
    .where(sql`jsonb_array_length(${accountDeletionRequests.pendingPhotoPaths}) > 0`);
  for (const { userId } of pending) await eraseQueuedPhotos(userId);
}
