import { users } from "#lib/server/db/auth.schema.js";
import { audit, badRequest } from "#lib/server/api-helpers.js";
import { db } from "#lib/server/db/index.js";
import { checkAuthAccess } from "#lib/server/helpers.js";
import { error } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import z from "zod";
import type { RequestHandler } from "./$types";

const idSchema = z.coerce.number().positive();

// ФТ-4.2: «Подтвердить» — статус «Активен», житель привязан к квартире
export const POST: RequestHandler = async ({ locals, params }) => {
  const admin = checkAuthAccess(locals, ["admin"]);

  const id = idSchema.parse(params.id);

  const updated = await db.transaction(async (tx) => {
    const [target] = await tx
      .select({ id: users.id, status: users.status, apartmentId: users.apartmentId })
      .from(users)
      .where(eq(users.id, id))
      .for("update");

    if (!target) error(404);
    if (target.status === "active") badRequest({}, ["Пользователь уже активен"]);
    if (target.status === "blocked")
      badRequest({}, ["Пользователь заблокирован — используйте разблокировку"]);

    const [result] = await tx
      .update(users)
      .set({ status: "active", rejectionReason: null })
      .where(eq(users.id, id))
      .returning({ id: users.id, status: users.status });

    await audit(
      Number(admin.id),
      "user.approve",
      "user",
      id,
      { apartmentId: target.apartmentId },
      tx,
    );
    return result;
  });

  return Response.json(updated);
};
