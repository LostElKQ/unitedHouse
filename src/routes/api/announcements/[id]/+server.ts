import { announcementSchema, id as idSchema } from "#lib/schemas.js";
import { audit } from "#lib/server/api-helpers.js";
import { db } from "#lib/server/db/index.js";
import { announcements } from "#lib/server/db/schema.js";
import { checkAuthAccess, parseRequestBody } from "#lib/server/helpers.js";
import { error } from "@sveltejs/kit";
import { and, eq, isNull } from "drizzle-orm";
import type { RequestHandler } from "./$types";

export const PUT: RequestHandler = async ({ locals, params, request }) => {
  const admin = checkAuthAccess(locals, ["admin"]);
  const id = idSchema.parse(params.id);
  const data = await parseRequestBody(request, announcementSchema);

  await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(announcements)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(announcements.id, id), isNull(announcements.deletedAt)))
      .returning({ id: announcements.id });
    if (!updated) error(404, "Объявление не найдено");
    await audit(Number(admin.id), "announcement.update", "announcement", id, undefined, tx);
  });
  return Response.json({ id });
};

export const DELETE: RequestHandler = async ({ locals, params }) => {
  const admin = checkAuthAccess(locals, ["admin"]);
  const id = idSchema.parse(params.id);

  await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(announcements)
      .set({ deletedAt: new Date() })
      .where(and(eq(announcements.id, id), isNull(announcements.deletedAt)))
      .returning({ id: announcements.id });
    if (!updated) error(404, "Объявление не найдено");
    await audit(Number(admin.id), "announcement.delete", "announcement", id, undefined, tx);
  });
  return new Response(null, { status: 204 });
};
