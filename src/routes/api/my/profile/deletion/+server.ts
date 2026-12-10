import { checkAuthAccess } from "#lib/server/helpers.js";
import { requestDeletion } from "#lib/server/profiles.js";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async ({ locals }) => {
  const resident = checkAuthAccess(locals, ["resident"]);
  await requestDeletion(Number(resident.id));
  return new Response(null, { status: 204 });
};
