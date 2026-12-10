import { api } from "#lib/api/client.js";
import type { MyReadings, RequestItem, WorkItem } from "#lib/api/types.js";
import { addDays, todayIso } from "#lib/format.js";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ data, fetch, parent }) => {
  const { hoa } = await parent();
  const today = todayIso(hoa.timezone);
  const tomorrow = addDays(today, 1);
  const [readings, works, requests] = await Promise.all([
    api.get<MyReadings>("/api/my/readings", { fetch }),
    api.get<WorkItem[]>("/api/works", { fetch, query: { from: today, to: tomorrow } }),
    api.get<RequestItem[]>("/api/my/requests", { fetch, query: { active: true } }),
  ]);
  return {
    ...data,
    today,
    tomorrow,
    readings,
    works: works.filter((work) => work.status !== "cancelled"),
    requests,
  };
};
