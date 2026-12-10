import { api } from "#lib/api/client.js";
import type { Announcement } from "#lib/api/types.js";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ fetch, url }) => {
  const tab = url.searchParams.get("tab") === "archive" ? "archive" : "active";
  return {
    tab,
    items: await api.get<Announcement[]>("/api/announcements", { fetch, query: { tab } }),
  };
};
