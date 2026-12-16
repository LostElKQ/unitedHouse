import { api } from "#lib/api/client.js";
import type { MaintenancePlan } from "#lib/api/types.js";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ fetch, depends }) => {
  depends("app:maintenance");
  return { plan: await api.get<MaintenancePlan>("/api/maintenance", { fetch }) };
};
