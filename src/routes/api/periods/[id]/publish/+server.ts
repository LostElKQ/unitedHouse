import { audit, badRequest } from "#lib/server/api-helpers.js";
import { checkDraftRevision, lockPeriod, requireStatus } from "#lib/server/billing.js";
import { db } from "#lib/server/db/index.js";
import { billingPeriods } from "#lib/server/db/schema.js";
import { checkAuthAccess, parseRequestBody } from "#lib/server/helpers.js";
import { chargeDraftSchema, id as idSchema } from "#lib/schemas.js";
import { eq, sql } from "drizzle-orm";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async ({ locals, params, request }) => {
  const admin = checkAuthAccess(locals, ["admin"]);
  const id = idSchema.parse(params.id);
  const { expectedFormedAt } = await parseRequestBody(request, chargeDraftSchema);
  await db.transaction(async (tx) => {
    const period = await lockPeriod(tx, id);
    requireStatus(
      period,
      ["charges_formed"],
      "Опубликовать можно только сформированные начисления",
    );
    checkDraftRevision(period.chargesFormedAt, expectedFormedAt);

    await tx.execute(sql`lock table apartments in share mode`);
    const [changed] = await tx.execute<{ changed: boolean }>(sql`
      select exists(
        select 1 from apartments a
        left join charges c on c.apartment_id = a.id and c.period_id = ${id}
        where c.id is null or c.apartment_area <> a.area
      ) as changed
    `);
    if (changed?.changed)
      badRequest({}, ["Реестр квартир изменился. Пересчитайте начисления"], 409);

    await tx
      .update(billingPeriods)
      .set({ status: "published", publishedAt: new Date() })
      .where(eq(billingPeriods.id, id));
    await audit(Number(admin.id), "charges.publish", "billing_period", id, undefined, tx);
  });
  return Response.json({ id, status: "published" });
};
