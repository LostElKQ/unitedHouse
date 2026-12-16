import { announcementSchema, announcementTab } from "#lib/schemas.js";
import { listAnnouncements } from "#lib/server/announcements.js";
import { audit } from "#lib/server/api-helpers.js";
import { db } from "#lib/server/db/index.js";
import { announcements } from "#lib/server/db/schema.js";
import { checkAuthAccess, parseRequestBody } from "#lib/server/helpers.js";
import { error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ locals, url }) => {
  const user = checkAuthAccess(locals, ["admin", "resident"]);
  const tab = announcementTab.parse(url.searchParams.get("tab") ?? "active");
  if (tab === "deleted" && user.role !== "admin") error(403);
  return Response.json(await listAnnouncements(tab));
};

export const POST: RequestHandler = async ({ locals, request }) => {
  const admin = checkAuthAccess(locals, ["admin"]);
  const data = await parseRequestBody(request, announcementSchema);
  const created = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(announcements)
      .values({ ...data, authorId: Number(admin.id) })
      .returning({ id: announcements.id });
    if (!row) throw new Error("Не удалось создать объявление");
    await audit(Number(admin.id), "announcement.create", "announcement", row.id, undefined, tx);
    return row;
  });
  return Response.json(created, { status: 201 });
};
