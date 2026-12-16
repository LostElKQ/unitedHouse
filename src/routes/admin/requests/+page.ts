import { api, type Paginated } from "#lib/api/client.js";
import type { RequestQueueItem } from "#lib/api/types.js";
import { requestQueueSchema } from "#lib/schemas.js";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ fetch, url }) => {
  const values = {
    status: url.searchParams.get("status") || undefined,
    priority: url.searchParams.get("priority") || undefined,
    category: url.searchParams.get("category") || undefined,
    page: url.searchParams.get("page") || undefined,
  };
  const parsed = requestQueueSchema.safeParse(values);
  const filters = parsed.success ? parsed.data : { page: 1 };

  return {
    filters,
    queue: await api.get<Paginated<RequestQueueItem>>("/api/requests", { fetch, query: filters }),
  };
};
