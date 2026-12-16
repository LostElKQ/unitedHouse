import { id as idSchema } from "#lib/schemas.js";
import { checkAuthAccess } from "#lib/server/helpers.js";
import { processDeletion } from "#lib/server/profiles.js";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async ({ locals, params }) => {
  const admin = checkAuthAccess(locals, ["admin"]);
  await processDeletion(Number(admin.id), idSchema.parse(params.id));
  return new Response(null, { status: 204 });
};
