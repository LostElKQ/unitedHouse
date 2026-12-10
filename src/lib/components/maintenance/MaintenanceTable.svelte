<script lang="ts">
  import type { MaintenancePlan } from "#lib/api/types.js";
  import Card from "#lib/components/ui/Card.svelte";
  import EmptyState from "#lib/components/ui/EmptyState.svelte";
  import { tdClass, thClass } from "#lib/components/ui/styles.js";
  import { formatDate, formatMoney } from "#lib/format.js";
  import type { Snippet } from "svelte";

  type Item = MaintenancePlan["items"][number];
  let { plan, actions }: { plan: MaintenancePlan; actions?: Snippet<[Item]> } = $props();
</script>

<Card>
  {#if plan.protocol.number && plan.protocol.date}
    <p class="mb-4 text-sm text-muted">
      Утверждён протоколом общего собрания № {plan.protocol.number} от {formatDate(
        plan.protocol.date,
      )}
    </p>
  {/if}
  {#if plan.items.length}
    <div class="overflow-x-auto">
      <table class="w-full border-collapse text-left">
        <thead>
          <tr>
            {#if actions}<th class={thClass} scope="col">Порядок</th>{/if}
            <th class={thClass} scope="col">Работа</th>
            <th class={thClass} scope="col">Периодичность</th>
            <th class={thClass} scope="col">Стоимость в год</th>
            {#if actions}<th class={thClass} scope="col">Действия</th>{/if}
          </tr>
        </thead>
        <tbody>
          {#each plan.items as item (item.id)}
            <tr>
              {#if actions}<td class={tdClass}>{item.sortOrder}</td>{/if}
              <td class={tdClass}>
                <p class="font-medium">{item.name}</p>
                {#if item.note}<p class="mt-1 text-sm whitespace-pre-line text-muted">
                    {item.note}
                  </p>{/if}
              </td>
              <td class={tdClass}>{item.periodicity}</td>
              <td class={[tdClass, "whitespace-nowrap"]}>
                {item.annualCost === null ? "—" : formatMoney(item.annualCost)}
              </td>
              {#if actions}<td class={tdClass}>{@render actions(item)}</td>{/if}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {:else}
    <EmptyState text="В перечне пока нет работ" />
  {/if}
</Card>
