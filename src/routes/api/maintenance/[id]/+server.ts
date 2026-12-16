import { id as idSchema, maintenanceItemSchema } from "#lib/schemas.js";
import { audit } from "#lib/server/api-helpers.js";
import { db } from "#lib/server/db/index.js";
import { maintenanceItems } from "#lib/server/db/schema.js";
import { checkAuthAccess, parseRequestBody } from "#lib/server/helpers.js";
import { error } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import type { RequestHandler } from "./$types";

export const PUT: RequestHandler = async ({ locals, params, request }) => {
  const admin = checkAuthAccess(locals, ["admin"]);
  const id = idSchema.parse(params.id);
  const data = await parseRequestBody(request, maintenanceItemSchema);
  await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(maintenanceItems)
      .set(data)
      .where(eq(maintenanceItems.id, id))
      .returning({ id: maintenanceItems.id });
    if (!updated) error(404, "Пункт перечня не найден");
    await audit(Number(admin.id), "maintenance.update", "maintenance", id, undefined, tx);
  });
  return Response.json({ id });
};

export const DELETE: RequestHandler = async ({ locals, params }) => {
  const admin = checkAuthAccess(locals, ["admin"]);
  const id = idSchema.parse(params.id);
  await db.transaction(async (tx) => {
    const [deleted] = await tx
      .delete(maintenanceItems)
      .where(eq(maintenanceItems.id, id))
      .returning({ id: maintenanceItems.id });
    if (!deleted) error(404, "Пункт перечня не найден");
    await audit(Number(admin.id), "maintenance.delete", "maintenance", id, undefined, tx);
  });
  return new Response(null, { status: 204 });
};
