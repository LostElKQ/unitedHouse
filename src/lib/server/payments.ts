import type { DebtReport } from "#lib/api/types.js";
import { error } from "@sveltejs/kit";
import { eq, sql } from "drizzle-orm";
import { audit, badRequest } from "./api-helpers.ts";
import { db } from "./db/index.ts";
import { charges } from "./db/schema.ts";

type Mark = { amount: string; paidAt: string };
type Payment = {
  paidAmount: string;
  paidAt: string | null;
  paymentStatus: typeof charges.$inferSelect.paymentStatus;
};

export async function savePayment(
  id: number,
  actorId: number,
  mark: Mark | null,
): Promise<Payment> {
  return db.transaction(async (tx) => {
    const [current] = await tx.execute<{
      total: string;
      status: string;
      amount: string;
      paid_at: string | null;
      today: string;
    }>(sql`
      select c.total::text, p.status, c.paid_amount::text as amount, c.paid_at::text,
             (now() at time zone coalesce(
               (select timezone from hoa_settings where id = 1), 'Europe/Moscow'
             ))::date::text as today
      from charges c join billing_periods p on p.id = c.period_id
      where c.id = ${id}
      for update of c
    `);

    if (!current) error(404, "Квитанция не найдена");
    if (current.status !== "published")
      badRequest({}, ["Отметить оплату можно только по опубликованной квитанции"]);

    const cents = Math.round(Number(mark?.amount ?? 0) * 100);
    const total = Math.round(Number(current.total) * 100);
    if (cents > total) badRequest({ amount: ["Сумма оплаты превышает итог квитанции"] });
    if (mark && mark.paidAt > current.today)
      badRequest({ paidAt: ["Дата оплаты не может быть позже сегодняшней"] });

    const payment: Payment = {
      paidAmount: (cents / 100).toFixed(2),
      paidAt: mark?.paidAt ?? null,
      paymentStatus: cents === 0 ? "unpaid" : cents === total ? "paid" : "partially_paid",
    };
    if (payment.paidAmount === current.amount && payment.paidAt === current.paid_at) return payment;

    await tx
      .update(charges)
      .set({
        ...payment,
        paymentMarkedBy: mark ? actorId : null,
      })
      .where(eq(charges.id, id));
    await audit(
      actorId,
      mark ? "payment.mark" : "payment.cancel",
      "charge",
      id,
      {
        before: { amount: current.amount, paidAt: current.paid_at },
        after: { amount: payment.paidAmount, paidAt: payment.paidAt },
      },
      tx,
    );
    return payment;
  });
}

export async function getDebtReport(): Promise<DebtReport> {
  const debtors = await db.execute<{
    apartment_id: number;
    apartment_number: string;
    names: string[];
    amount: string;
    unpaid_months: number;
    total: string;
  }>(sql`
    select d.apartment_id, d.apartment_number, d.debt::text as amount,
           d.unpaid_months::int, sum(d.debt) over ()::text as total,
           array(
             select u.full_name from users u
             where u.apartment_id = d.apartment_id and u.status = 'active'
             order by u.full_name, u.id
           ) as names
    from apartment_debts d
    order by d.debt desc, coalesce(substring(d.apartment_number from '^\\d+')::bigint, 0), d.apartment_number
  `);

  return {
    total: debtors[0]?.total ?? "0",
    rows: debtors.map((row) => ({
      apartmentId: row.apartment_id,
      apartmentNumber: row.apartment_number,
      residentNames: row.names,
      amount: row.amount,
      unpaidMonths: row.unpaid_months,
    })),
  };
}

export async function getApartmentDebt(apartmentId: number): Promise<string> {
  const [row] = await db.execute<{ amount: string }>(sql`
    select debt::text as amount from apartment_debts where apartment_id = ${apartmentId}
  `);
  return row?.amount ?? "0";
}
