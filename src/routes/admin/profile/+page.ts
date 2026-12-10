import { api } from "#lib/api/client.js";
import type { Profile } from "#lib/api/types.js";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ fetch }) => ({
  profile: await api.get<Profile>("/api/my/profile", { fetch }),
});
