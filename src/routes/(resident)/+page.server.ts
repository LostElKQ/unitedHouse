import { requireRole } from "#lib/server/guards.js";
import { getApartmentDebt } from "#lib/server/payments.js";
import { error } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, url }) => {
  const resident = requireRole(locals, url, "resident");
  if (resident.status !== "active") error(403);
  return { debt: resident.apartmentId ? await getApartmentDebt(resident.apartmentId) : "0" };
};
