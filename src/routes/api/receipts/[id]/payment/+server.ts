import { id as idSchema, paymentSchema } from "#lib/schemas.js";
import { checkAuthAccess, parseRequestBody } from "#lib/server/helpers.js";
import { savePayment } from "#lib/server/payments.js";
import type { RequestHandler } from "./$types";

export const PUT: RequestHandler = async ({ locals, params, request }) => {
  const admin = checkAuthAccess(locals, ["admin"]);
  const payment = await parseRequestBody(request, paymentSchema);
  return Response.json(await savePayment(idSchema.parse(params.id), Number(admin.id), payment));
};

export const DELETE: RequestHandler = async ({ locals, params }) => {
  const admin = checkAuthAccess(locals, ["admin"]);
  return Response.json(await savePayment(idSchema.parse(params.id), Number(admin.id), null));
};
