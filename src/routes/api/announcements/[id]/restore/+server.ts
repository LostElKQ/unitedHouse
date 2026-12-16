import { id as idSchema } from "#lib/schemas.js";
import { announcementRecoveryWindow } from "#lib/server/announcements.js";
import { audit } from "#lib/server/api-helpers.js";
import { db } from "#lib/server/db/index.js";
import { announcements } from "#lib/server/db/schema.js";
import { checkAuthAccess } from "#lib/server/helpers.js";
import { error } from "@sveltejs/kit";
import { and, eq, gte } from "drizzle-orm";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async ({ locals, params }) => {
  const admin = checkAuthAccess(locals, ["admin"]);
  const id = idSchema.parse(params.id);

  await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(announcements)
      .set({ deletedAt: null, updatedAt: new Date() })
      .where(
        and(eq(announcements.id, id), gte(announcements.deletedAt, announcementRecoveryWindow)),
      )
      .returning({ id: announcements.id });
    if (!updated) error(404, "Объявление недоступно для восстановления");
    await audit(Number(admin.id), "announcement.restore", "announcement", id, undefined, tx);
  });
  return Response.json({ id });
};
