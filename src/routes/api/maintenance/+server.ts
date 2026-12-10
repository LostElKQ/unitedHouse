import type { MaintenancePlan } from "#lib/api/types.js";
import { maintenanceItemSchema } from "#lib/schemas.js";
import { audit } from "#lib/server/api-helpers.js";
import { db } from "#lib/server/db/index.js";
import { hoaSettings, maintenanceItems } from "#lib/server/db/schema.js";
import { checkAuthAccess, parseRequestBody } from "#lib/server/helpers.js";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ locals }) => {
  checkAuthAccess(locals, ["admin", "resident"]);
  const [items, [protocol]] = await Promise.all([
    db.select().from(maintenanceItems).orderBy(maintenanceItems.sortOrder, maintenanceItems.id),
    db
      .select({
        date: hoaSettings.maintenanceProtocolDate,
        number: hoaSettings.maintenanceProtocolNo,
      })
      .from(hoaSettings),
  ]);
  return Response.json({
    items,
    protocol: protocol ?? { date: null, number: null },
  } satisfies MaintenancePlan);
};

export const POST: RequestHandler = async ({ locals, request }) => {
  const admin = checkAuthAccess(locals, ["admin"]);
  const data = await parseRequestBody(request, maintenanceItemSchema);
  const created = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(maintenanceItems)
      .values(data)
      .returning({ id: maintenanceItems.id });
    if (!row) throw new Error("Не удалось создать пункт перечня");
    await audit(Number(admin.id), "maintenance.create", "maintenance", row.id, undefined, tx);
    return row;
  });
  return Response.json(created, { status: 201 });
};
