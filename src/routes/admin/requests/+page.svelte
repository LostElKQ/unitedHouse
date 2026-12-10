<script lang="ts">
  import { SvelteURLSearchParams } from "svelte/reactivity";
  import { resolve } from "$app/paths";
  import Badge from "#lib/components/ui/Badge.svelte";
  import Button from "#lib/components/ui/Button.svelte";
  import Card from "#lib/components/ui/Card.svelte";
  import EmptyState from "#lib/components/ui/EmptyState.svelte";
  import Field from "#lib/components/ui/Field.svelte";
  import PageHeader from "#lib/components/ui/PageHeader.svelte";
  import StatusBadge from "#lib/components/ui/StatusBadge.svelte";
  import { inputClass, tdClass, thClass } from "#lib/components/ui/styles.js";
  import { formatDateTime } from "#lib/format.js";
  import { categoryLabels, priorityLabels, requestStatusLabels, toOptions } from "#lib/labels.js";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  const fields = [
    { key: "status", label: "Статус", options: toOptions(requestStatusLabels) },
    { key: "category", label: "Категория", options: toOptions(categoryLabels) },
    { key: "priority", label: "Приоритет", options: toOptions(priorityLabels) },
  ] as const;

  function pageLink(page: number): string {
    const params = new SvelteURLSearchParams({ page: String(page) });
    for (const { key } of fields) {
      const value = data.filters[key];
      if (value) params.set(key, value);
    }
    return `${resolve("/admin/requests")}?${params}`;
  }
</script>

<PageHeader title="Заявки" />

<Card>
  <form
    class="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto_auto]"
    method="get"
  >
    {#each fields as field (field.key)}
      <Field label={field.label}>
        {#snippet children(attrs)}
          <select
            {...attrs}
            name={field.key}
            class={inputClass}
            value={data.filters[field.key] ?? ""}
          >
            <option value="">Все</option>
            {#each field.options as option (option.value)}
              <option value={option.value}>{option.label}</option>
            {/each}
          </select>
        {/snippet}
      </Field>
    {/each}
    <Button type="submit">Применить</Button>
    <Button href={resolve("/admin/requests")} variant="secondary">Сбросить</Button>
  </form>
</Card>

<Card class="mt-4">
  {#if data.queue.data.length}
    <div class="overflow-x-auto">
      <table class="w-full border-collapse text-left">
        <thead>
          <tr>
            {#each ["Номер", "Дата", "Квартира", "Категория", "Приоритет", "Статус"] as heading (heading)}
              <th class={thClass} scope="col">{heading}</th>
            {/each}
          </tr>
        </thead>
        <tbody>
          {#each data.queue.data as row (row.id)}
            <tr>
              <td class={tdClass}>
                <a
                  class="font-medium underline underline-offset-2"
                  href={resolve("/admin/requests/[id]", { id: String(row.id) })}>№{row.number}</a
                >
              </td>
              <td class={tdClass}>{formatDateTime(row.createdAt, data.hoa.timezone)}</td>
              <td class={tdClass}>{row.apartmentNumber}</td>
              <td class={tdClass}>{categoryLabels[row.category]}</td>
              <td class={tdClass}>{priorityLabels[row.priority]}</td>
              <td class={tdClass}>
                <div class="flex flex-wrap gap-1">
                  <StatusBadge kind="request" value={row.status} />
                  {#if row.overdue}<Badge tone="danger">Просрочена</Badge>{/if}
                </div>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {:else}
    <EmptyState text="Заявки с выбранными фильтрами не найдены" />
  {/if}
  {#if data.queue.pagination.totalPages > 1 || data.queue.pagination.page > 1}
    <nav class="mt-4 flex flex-wrap items-center gap-3" aria-label="Страницы заявок">
      {#if data.queue.pagination.page > 1}
        <Button href={pageLink(data.queue.pagination.page - 1)} size="sm" variant="secondary"
          >Назад</Button
        >
      {/if}
      <span class="text-sm">{data.queue.pagination.page} / {data.queue.pagination.totalPages}</span>
      {#if data.queue.pagination.page < data.queue.pagination.totalPages}
        <Button href={pageLink(data.queue.pagination.page + 1)} size="sm" variant="secondary"
          >Далее</Button
        >
      {/if}
    </nav>
  {/if}
</Card>
