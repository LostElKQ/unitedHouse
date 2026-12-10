import { api } from "#lib/api/client.js";
import type { DeletionRequest } from "#lib/api/types.js";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ fetch, depends }) => {
  depends("app:account-deletions");
  return { requests: await api.get<DeletionRequest[]>("/api/users/deletions", { fetch }) };
};
