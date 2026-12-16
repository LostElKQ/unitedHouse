import { checkAuthAccess } from "#lib/server/helpers.js";
import { listDeletionRequests } from "#lib/server/profiles.js";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ locals }) => {
  checkAuthAccess(locals, ["admin"]);
  return Response.json(await listDeletionRequests());
};
