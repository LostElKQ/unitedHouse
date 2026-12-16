import { maintenanceProtocolSchema } from "#lib/schemas.js";
import { audit } from "#lib/server/api-helpers.js";
import { db } from "#lib/server/db/index.js";
import { hoaSettings } from "#lib/server/db/schema.js";
import { checkAuthAccess, parseRequestBody } from "#lib/server/helpers.js";
import { eq } from "drizzle-orm";
import type { RequestHandler } from "./$types";

export const PUT: RequestHandler = async ({ locals, request }) => {
  const admin = checkAuthAccess(locals, ["admin"]);
  const data = await parseRequestBody(request, maintenanceProtocolSchema);
  await db.transaction(async (tx) => {
    await tx
      .update(hoaSettings)
      .set({
        maintenanceProtocolNo: data.number,
        maintenanceProtocolDate: data.date,
        updatedAt: new Date(),
      })
      .where(eq(hoaSettings.id, 1));
    await audit(Number(admin.id), "maintenance.protocol", "hoa_settings", 1, data, tx);
  });
  return Response.json(data);
};
