import { checkAuthAccess } from "#lib/server/helpers.js";
import { getDebtReport } from "#lib/server/payments.js";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ locals }) => {
  checkAuthAccess(locals, ["admin"]);
  return Response.json(await getDebtReport());
};
