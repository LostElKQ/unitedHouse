import { api } from "#lib/api/client.js";
import type { Announcement } from "#lib/api/types.js";
import { announcementTab } from "#lib/schemas.js";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ fetch, url, depends }) => {
  depends("app:announcements");
  const parsed = announcementTab.safeParse(url.searchParams.get("tab"));
  const tab = parsed.success ? parsed.data : "active";
  return {
    tab,
    items: await api.get<Announcement[]>("/api/announcements", { fetch, query: { tab } }),
  };
};
