<script lang="ts">
  import { invalidate } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { api, ApiError, type FieldErrors } from "#lib/api/client.js";
  import type { ChargeSummaryRow } from "#lib/api/types.js";
  import { routeWithQuery } from "#lib/components/layout/nav.js";
  import Button from "#lib/components/ui/Button.svelte";
  import Card from "#lib/components/ui/Card.svelte";
  import ConfirmDialog from "#lib/components/ui/ConfirmDialog.svelte";
  import EmptyState from "#lib/components/ui/EmptyState.svelte";
  import Field from "#lib/components/ui/Field.svelte";
  import Modal from "#lib/components/ui/Modal.svelte";
  import PageHeader from "#lib/components/ui/PageHeader.svelte";
  import StatusBadge from "#lib/components/ui/StatusBadge.svelte";
  import { inputClass, tdClass, thClass } from "#lib/components/ui/styles.js";
  import Tabs from "#lib/components/ui/Tabs.svelte";
  import { toast } from "#lib/components/ui/toast.svelte.js";
  import { formatDate, formatMoney, formatPeriod, todayIso } from "#lib/format.js";
  import { paymentSchema } from "#lib/schemas.js";
  import { validate } from "#lib/validation.js";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  let editing: ChargeSummaryRow | null = $state(null);
  let cancelling: ChargeSummaryRow | null = $state(null);
  let editOpen = $state(false);
  let cancelOpen = $state(false);
  let values = $state({ amount: "", paidAt: "" });
  let errors: FieldErrors = $state({});
  let busy = $state(false);
  let today = $derived(todayIso(data.hoa.timezone));

  function openPayment(row: ChargeSummaryRow): void {
    editing = row;
    values = { amount: row.paidAt ? row.paidAmount : row.total, paidAt: row.paidAt ?? today };
    errors = {};
    editOpen = true;
  }

  async function save(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (!editing) return;
    const result = validate(paymentSchema, values);
    if (!result.ok) {
      errors = result.errors;
      return;
    }
    errors = {};
    busy = true;
    try {
      await api.put(`/api/receipts/${editing.chargeId}/payment`, result.data);
      await invalidate("app:payments");
      editOpen = false;
      toast.success("Отметка об оплате сохранена");
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fieldErrors).length) {
        errors = error.fieldErrors;
      } else {
        toast.error(error instanceof ApiError ? error.userMessage : "Не удалось сохранить оплату");
      }
    } finally {
      busy = false;
    }
  }

  async function cancel(): Promise<void> {
    if (!cancelling) return;
    try {
      await api.delete(`/api/receipts/${cancelling.chargeId}/payment`);
      await invalidate("app:payments");
      toast.success("Отметка об оплате отменена");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.userMessage : "Не удалось отменить оплату");
    }
  }
</script>

<PageHeader title="Оплаты">
  {#snippet actions()}
    {#if data.periods.length > 1}
      <form class="flex flex-wrap items-center gap-2" method="get">
        <label class="text-sm text-muted" for="payment-period">Расчётный период</label>
        <select
          id="payment-period"
          name="period"
          class={[inputClass, "w-auto"]}
          onchange={(event) => event.currentTarget.form?.requestSubmit()}
          value={String(data.period?.id ?? "")}
        >
          {#each data.periods as period (period.id)}
            <option value={String(period.id)}>{formatPeriod(period.year, period.month)}</option>
          {/each}
        </select>
        <noscript><Button type="submit" variant="secondary">Показать</Button></noscript>
      </form>
    {/if}
  {/snippet}
</PageHeader>

<Tabs
  label="Учёт оплат"
  tabs={[
    {
      label: "Квитанции",
      active: data.tab === "payments",
      href: data.period
        ? routeWithQuery("/admin/payments", `period=${data.period.id}`)
        : resolve("/admin/payments"),
    },
    {
      label: "Задолженность",
      active: data.tab === "debts",
      href: routeWithQuery("/admin/payments", "tab=debts"),
    },
  ]}
/>

{#if data.debts}
  <Card title="Список должников">
    <p class="mb-4 text-sm">
      Общая задолженность — <strong>{formatMoney(data.debts.total)}</strong>
    </p>
    {#if data.debts.rows.length}
      <div class="overflow-x-auto">
        <table class="w-full border-collapse text-left">
          <thead>
            <tr>
              {#each ["Квартира", "Жители", "Задолженность", "Неоплаченные месяцы"] as heading (heading)}
                <th class={thClass} scope="col">{heading}</th>
              {/each}
            </tr>
          </thead>
          <tbody>
            {#each data.debts.rows as row (row.apartmentId)}
              <tr>
                <td class={tdClass}>{row.apartmentNumber}</td>
                <td class={tdClass}>{row.residentNames.join(", ") || "—"}</td>
                <td class={[tdClass, "whitespace-nowrap"]}>{formatMoney(row.amount)}</td>
                <td class={tdClass}>{row.unpaidMonths}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {:else}
      <EmptyState text="Просроченной задолженности нет" />
    {/if}
  </Card>
{:else if data.charges && data.period}
  <Card title={formatPeriod(data.period.year, data.period.month)}>
    <p class="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-sm">
      <span>Начислено <strong>{formatMoney(data.charges.total)}</strong></span>
      <span>Оплачено <strong>{formatMoney(data.charges.paidTotal)}</strong></span>
    </p>
    <div class="overflow-x-auto">
      <table class="w-full border-collapse text-left">
        <thead>
          <tr>
            {#each ["Квартира", "Начислено", "Оплачено", "Дата оплаты", "Статус", "Действия"] as heading (heading)}
              <th class={thClass} scope="col">{heading}</th>
            {/each}
          </tr>
        </thead>
        <tbody>
          {#each data.charges.rows as row (row.chargeId)}
            <tr>
              <td class={tdClass}>
                <a
                  class="font-medium underline underline-offset-2"
                  href={resolve("/admin/receipts/[id]", { id: String(row.chargeId) })}
                >
                  Кв. {row.apartmentNumber}
                </a>
                <div class="text-sm text-muted">ЛС {row.accountNumber}</div>
              </td>
              <td class={[tdClass, "whitespace-nowrap"]}>{formatMoney(row.total)}</td>
              <td class={[tdClass, "whitespace-nowrap"]}>{formatMoney(row.paidAmount)}</td>
              <td class={tdClass}>{row.paidAt ? formatDate(row.paidAt) : "—"}</td>
              <td class={tdClass}><StatusBadge kind="payment" value={row.paymentStatus} /></td>
              <td class={tdClass}>
                <div class="flex flex-wrap gap-2">
                  {#if Number(row.total) > 0}
                    <Button onclick={() => openPayment(row)} size="sm" variant="secondary">
                      {row.paidAt ? "Изменить" : "Отметить оплату"}
                    </Button>
                  {/if}
                  {#if row.paidAt}
                    <Button
                      onclick={() => {
                        cancelling = row;
                        cancelOpen = true;
                      }}
                      size="sm"
                      variant="ghost"
                    >
                      Отменить отметку
                    </Button>
                  {/if}
                </div>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </Card>
{:else}
  <Card><EmptyState text="Опубликованных квитанций пока нет" /></Card>
{/if}

<Modal
  {busy}
  title={`Оплата квитанции · кв. ${editing?.apartmentNumber ?? ""}`}
  bind:open={editOpen}
>
  {#if editing}
    <form id="payment-form" class="grid gap-3" novalidate onsubmit={save}>
      <p class="text-sm text-muted">
        К оплате {formatMoney(editing.total)} до {formatDate(editing.dueDate)}
      </p>
      <Field error={errors["amount"]} label="Итого оплачено по квитанции" required>
        {#snippet children(attrs)}
          <input {...attrs} class={inputClass} inputmode="decimal" bind:value={values.amount} />
        {/snippet}
      </Field>
      <Field error={errors["paidAt"]} label="Дата оплаты" required>
        {#snippet children(attrs)}
          <input {...attrs} class={inputClass} max={today} type="date" bind:value={values.paidAt} />
        {/snippet}
      </Field>
    </form>
  {/if}
  {#snippet footer()}
    <Button disabled={busy} onclick={() => (editOpen = false)} variant="secondary">Отмена</Button>
    <Button form="payment-form" loading={busy} type="submit">Сохранить</Button>
  {/snippet}
</Modal>
<ConfirmDialog
  confirmLabel="Отменить отметку"
  danger
  message={`Оплата по квитанции квартиры №${cancelling?.apartmentNumber ?? ""} будет снята.`}
  onconfirm={cancel}
  title="Отменить отметку об оплате?"
  bind:open={cancelOpen}
/>
