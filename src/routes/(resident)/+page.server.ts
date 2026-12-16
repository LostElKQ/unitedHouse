import { listAnnouncements } from "#lib/server/announcements.js";
import { requireRole } from "#lib/server/guards.js";
import { getApartmentDebt } from "#lib/server/payments.js";
import { listMyReceipts } from "#lib/server/receipts.js";
import { error } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, url }) => {
  const resident = requireRole(locals, url, "resident");
  if (resident.status !== "active" || !resident.apartmentId) error(403);
  const [debt, receipts, announcements] = await Promise.all([
    getApartmentDebt(resident.apartmentId),
    listMyReceipts(resident.apartmentId, 1),
    listAnnouncements("active", 3),
  ]);
  return { debt, receipt: receipts[0] ?? null, announcements };
};
