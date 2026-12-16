import { api } from "#lib/api/client.js";
import type { HoaSettings } from "#lib/api/types.js";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ fetch }) => ({
  settings: await api.get<HoaSettings>("/api/settings", { fetch }),
});
