// ФТ-14.8: житель может отменить заявку, пока она «Новая»
import { audit, badRequest } from "#lib/server/api-helpers.js";
import { db } from "#lib/server/db/index.js";
import { requestHistory, requests } from "#lib/server/db/schema.js";
import { checkAuthAccess } from "#lib/server/helpers.js";
import { id as idSchema } from "#lib/schemas.js";
import { error } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async ({ locals, params }) => {
  const user = checkAuthAccess(locals, ["resident"]);
  const id = idSchema.parse(params.id);

  await db.transaction(async (tx) => {
    const [r] = await tx
      .select({ apartmentId: requests.apartmentId, status: requests.status })
      .from(requests)
      .where(eq(requests.id, id))
      .for("update");
    if (!r || r.apartmentId !== user.apartmentId) error(404);
    if (r.status !== "new") badRequest({}, ["Отменить можно только новую заявку"]);

    await tx
      .update(requests)
      .set({ status: "cancelled", closedAt: new Date() })
      .where(eq(requests.id, id));
    await tx.insert(requestHistory).values({
      requestId: id,
      changedBy: Number(user.id),
      oldStatus: "new",
      newStatus: "cancelled",
    });
    await audit(Number(user.id), "request.cancel", "request", id, undefined, tx);
  });
  return Response.json({ id, status: "cancelled" });
};
