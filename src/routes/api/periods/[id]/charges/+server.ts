import type { ChargeSummaryRow, PeriodCharges } from "#lib/api/types.js";
import { formCharges, getPeriod } from "#lib/server/billing.js";
import { db } from "#lib/server/db/index.js";
import { checkAuthAccess, parseRequestBody } from "#lib/server/helpers.js";
import { chargeDraftSchema, id as idSchema } from "#lib/schemas.js";
import { sql } from "drizzle-orm";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ locals, params }) => {
  checkAuthAccess(locals, ["admin"]);
  const id = idSchema.parse(params.id);
  const body = await db.transaction(
    async (tx): Promise<PeriodCharges> => {
      // Одна версия ведомости для строк, итогов и подтверждения публикации.
      const period = await getPeriod(id, tx);
      const rows = await tx.execute<{
        charge_id: number;
        apartment_id: number;
        apartment_number: string;
        account_number: string;
        total: string;
        paid_amount: string;
        payment_status: ChargeSummaryRow["paymentStatus"];
        due_date: string;
        paid_at: string | null;
      }>(sql`
      select c.id as charge_id, a.id as apartment_id, a.number as apartment_number,
             a.account_number, c.total::text, c.paid_amount::text, c.payment_status,
             c.due_date::text, c.paid_at::text
      from charges c join apartments a on a.id = c.apartment_id
      where c.period_id = ${id}
      order by coalesce(substring(a.number from '^\\d+')::bigint, 0), a.number
    `);

      // Частичная оплата распределяется по строкам пропорционально.
      // Разность двух округлённых накопительных сумм сохраняет каждую копейку.
      const services = await tx.execute<{
        service: string;
        amount: string;
        paid_amount: string;
      }>(sql`
      with line_totals as (
        select l.*, least(c.paid_amount, c.total) as paid, c.total,
               sum(l.amount) over (partition by l.charge_id order by l.sort_order, l.id) as cumulative
        from charge_lines l join charges c on c.id = l.charge_id
        where c.period_id = ${id}
      )
      select service, sum(amount)::text as amount,
             sum(case when total = 0 then 0 else
               round(paid * cumulative / total, 2) - round(paid * (cumulative - amount) / total, 2)
             end)::text as paid_amount
      from line_totals group by service order by min(tariff_id), service
    `);

      const [totals] = await tx.execute<{ charged: string; paid: string }>(sql`
      select coalesce(sum(total), 0)::text as charged,
             coalesce(sum(paid_amount), 0)::text as paid
      from charges where period_id = ${id}
    `);

      return {
        period,
        rows: rows.map((row) => ({
          chargeId: row.charge_id,
          apartmentId: row.apartment_id,
          apartmentNumber: row.apartment_number,
          accountNumber: row.account_number,
          total: row.total,
          paidAmount: row.paid_amount,
          paymentStatus: row.payment_status,
          dueDate: row.due_date,
          paidAt: row.paid_at,
        })),
        total: totals?.charged ?? "0",
        paidTotal: totals?.paid ?? "0",
        byService: services.map((row) => ({
          service: row.service,
          amount: row.amount,
          paidAmount: row.paid_amount,
        })),
      };
    },
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
  return Response.json(body);
};

export const POST: RequestHandler = async ({ locals, params, request }) => {
  const admin = checkAuthAccess(locals, ["admin"]);
  const id = idSchema.parse(params.id);
  const { expectedFormedAt } = await parseRequestBody(request, chargeDraftSchema);
  const apartments = await formCharges(id, Number(admin.id), expectedFormedAt);
  return Response.json({ id, status: "charges_formed", apartments });
};
