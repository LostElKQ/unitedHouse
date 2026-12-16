import { requestQueueSchema } from "#lib/schemas.js";
import { checkAuthAccess, parseSearchParams } from "#lib/server/helpers.js";
import { listRequestQueue } from "#lib/server/requests.js";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ locals, url }) => {
  checkAuthAccess(locals, ["admin"]);
  return Response.json(
    await listRequestQueue(parseSearchParams(url.searchParams, requestQueueSchema)),
  );
};
