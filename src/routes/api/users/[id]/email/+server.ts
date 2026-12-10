import { changeEmailSchema, id as idSchema } from "#lib/schemas.js";
import { checkAuthAccess, parseRequestBody } from "#lib/server/helpers.js";
import { changeUserEmail } from "#lib/server/profiles.js";
import type { RequestHandler } from "./$types";

export const PUT: RequestHandler = async ({ locals, params, request }) => {
  const admin = checkAuthAccess(locals, ["admin"]);
  const { email } = await parseRequestBody(request, changeEmailSchema);
  await changeUserEmail(Number(admin.id), idSchema.parse(params.id), email);
  return new Response(null, { status: 204 });
};
