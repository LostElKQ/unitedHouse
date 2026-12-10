import { api } from "#lib/api/client.js";
import type { MaintenancePlan } from "#lib/api/types.js";
import { loadSchedule } from "#lib/components/schedule/load.js";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ fetch, url }) => {
  if (url.searchParams.get("tab") === "maintenance") {
    return { schedule: null, plan: await api.get<MaintenancePlan>("/api/maintenance", { fetch }) };
  }
  return { schedule: await loadSchedule(fetch, url), plan: null };
};
