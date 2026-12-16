// ФТ-10.3, 10.4: ввод и исправление показаний администратором
// до формирования начислений, с отметкой «Внесено администратором».
import { audit } from "#lib/server/api-helpers.js";
import {
  averageReadingUsage,
  checkNotLess,
  getPeriod,
  lockPeriod,
  readingHistory,
  readingsForPeriod,
  requireStatus,
} from "#lib/server/billing.js";
import { db } from "#lib/server/db/index.js";
import { meterReadings } from "#lib/server/db/schema.js";
import { checkAuthAccess, parseRequestBody } from "#lib/server/helpers.js";
import { id as idSchema, readingSchema } from "#lib/schemas.js";
import { error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";

const editableStatuses = ["readings_open", "readings_closed"] as const;
const unavailable = "Показания можно вносить только до формирования начислений";

export const GET: RequestHandler = async ({ locals, params }) => {
  checkAuthAccess(locals, ["admin"]);
  const period = await getPeriod(idSchema.parse(params.id));
  requireStatus(period, editableStatuses, unavailable);
  const history = await readingHistory(idSchema.parse(params.apartmentId), period.id);
  return Response.json({ avgUsage: averageReadingUsage(history) });
};

export const PUT: RequestHandler = async ({ locals, params, request }) => {
  const admin = checkAuthAccess(locals, ["admin"]);
  const periodId = idSchema.parse(params.id);
  const apartmentId = idSchema.parse(params.apartmentId);
  const data = await parseRequestBody(request, readingSchema);

  await db.transaction(async (tx) => {
    const period = await lockPeriod(tx, periodId);
    requireStatus(period, editableStatuses, unavailable);
    const [row] = await readingsForPeriod(periodId, apartmentId, tx);
    if (!row) error(404);
    checkNotLess(data, row);

    const values = {
      apartmentId,
      periodId,
      coldValue: data.cold,
      hotValue: data.hot,
      enteredBy: Number(admin.id),
      enteredByAdmin: true,
      enteredAt: new Date(),
    };
    await tx
      .insert(meterReadings)
      .values(values)
      .onConflictDoUpdate({
        target: [meterReadings.apartmentId, meterReadings.periodId],
        set: values,
      });
    await audit(
      Number(admin.id),
      "readings.admin_enter",
      "apartment",
      apartmentId,
      {
        periodId,
        before: row.cold === null ? null : { cold: row.cold, hot: row.hot },
        after: data,
      },
      tx,
    );
  });
  return Response.json({ apartmentId, cold: data.cold, hot: data.hot });
};
