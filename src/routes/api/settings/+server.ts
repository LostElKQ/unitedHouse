import type { HoaSettings } from "#lib/api/types.js";
import { hoaSettingsSchema } from "#lib/schemas.js";
import { audit } from "#lib/server/api-helpers.js";
import { db } from "#lib/server/db/index.js";
import { hoaSettings } from "#lib/server/db/schema.js";
import { checkAuthAccess, parseRequestBody } from "#lib/server/helpers.js";
import { error } from "@sveltejs/kit";
import { eq, getTableColumns } from "drizzle-orm";
import type { RequestHandler } from "./$types";

const {
  id,
  maintenanceProtocolNo: _protocolNo,
  maintenanceProtocolDate: _protocolDate,
  updatedAt: _updatedAt,
  ...fields
} = getTableColumns(hoaSettings);

export const GET: RequestHandler = async ({ locals }) => {
  checkAuthAccess(locals, ["admin"]);
  const [settings] = await db.select(fields).from(hoaSettings).where(eq(id, 1));
  if (!settings) error(404, "Настройки ТСЖ не найдены");
  return Response.json(settings satisfies HoaSettings);
};

export const PUT: RequestHandler = async ({ locals, request }) => {
  const admin = checkAuthAccess(locals, ["admin"]);
  const settings = await parseRequestBody(request, hoaSettingsSchema);
  await db.transaction(async (tx) => {
    await tx
      .insert(hoaSettings)
      .values({ id: 1, ...settings })
      .onConflictDoUpdate({ target: id, set: { ...settings, updatedAt: new Date() } });
    await audit(Number(admin.id), "settings.update", "hoa_settings", 1, undefined, tx);
  });
  return Response.json(settings satisfies HoaSettings);
};
