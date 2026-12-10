import { api } from "#lib/api/client.js";
import type { DebtReport, Period, PeriodCharges } from "#lib/api/types.js";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ fetch, url, depends }) => {
  depends("app:payments");
  const tab = url.searchParams.get("tab") === "debts" ? "debts" : "payments";

  if (tab === "debts") {
    const debts = await api.get<DebtReport>("/api/payments/debts", { fetch });
    return { tab, debts, periods: [], charges: null, period: null };
  }

  const periods = (await api.get<Period[]>("/api/periods", { fetch })).filter(
    (p) => p.status === "published",
  );
  const selected = Number(url.searchParams.get("period"));
  const period = periods.find((p) => p.id === selected) ?? periods[0] ?? null;
  const charges = period
    ? await api.get<PeriodCharges>(`/api/periods/${period.id}/charges`, { fetch })
    : null;
  return { tab, debts: null, periods, charges, period };
};
