// ФТ-8.2: «Закрыть приём показаний»
import { audit } from "#lib/server/api-helpers.js";
import { lockPeriod, requireStatus } from "#lib/server/billing.js";
import { db } from "#lib/server/db/index.js";
import { billingPeriods } from "#lib/server/db/schema.js";
import { checkAuthAccess } from "#lib/server/helpers.js";
import { id as idSchema } from "#lib/schemas.js";
import { eq } from "drizzle-orm";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async ({ locals, params }) => {
  const admin = checkAuthAccess(locals, ["admin"]);
  const id = idSchema.parse(params.id);
  await db.transaction(async (tx) => {
    const period = await lockPeriod(tx, id);
    requireStatus(period, ["readings_open"], "Приём показаний уже закрыт");

    await tx
      .update(billingPeriods)
      .set({ status: "readings_closed", closedAt: new Date() })
      .where(eq(billingPeriods.id, id));
    await audit(Number(admin.id), "period.close", "billing_period", id, undefined, tx);
  });
  return Response.json({ id, status: "readings_closed" });
};
