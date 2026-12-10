import { profileSchema } from "#lib/schemas.js";
import { db } from "#lib/server/db/index.js";
import { users } from "#lib/server/db/schema.js";
import { checkAuthAccess, parseRequestBody } from "#lib/server/helpers.js";
import { getProfile } from "#lib/server/profiles.js";
import { error } from "@sveltejs/kit";
import { and, eq } from "drizzle-orm";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ locals }) =>
  Response.json(await getProfile(Number(checkAuthAccess(locals).id)));

export const PUT: RequestHandler = async ({ locals, request }) => {
  const user = checkAuthAccess(locals);
  const data = await parseRequestBody(request, profileSchema);
  const id = Number(user.id);
  const [updated] = await db
    .update(users)
    .set({ name: data.name, phone: data.phone ?? null, updatedAt: new Date() })
    .where(and(eq(users.id, id), eq(users.status, "active")))
    .returning({ id: users.id });
  if (!updated) error(403);
  return Response.json(await getProfile(id));
};
