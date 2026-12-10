import { api } from "#lib/api/client.js";
import type { RequestDetail } from "#lib/api/types.js";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ fetch, params, depends }) => {
  depends("app:request-detail");
  return {
    request: await api.get<RequestDetail>(`/api/requests/${encodeURIComponent(params.id)}`, {
      fetch,
    }),
  };
};
