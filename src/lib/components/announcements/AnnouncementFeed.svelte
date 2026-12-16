<script lang="ts">
  import type { Announcement } from "#lib/api/types.js";
  import Badge from "#lib/components/ui/Badge.svelte";
  import Card from "#lib/components/ui/Card.svelte";
  import EmptyState from "#lib/components/ui/EmptyState.svelte";
  import { formatDate, formatDateTime } from "#lib/format.js";
  import type { Snippet } from "svelte";

  let {
    items,
    tz,
    actions,
  }: { items: Announcement[]; tz: string; actions?: Snippet<[Announcement]> } = $props();
</script>

{#if items.length}
  <ul class="grid gap-3">
    {#each items as item (item.id)}
      <li>
        <Card class={item.importance === "important" ? "border-warning-fg" : ""}>
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 class="text-lg font-semibold">{item.title}</h2>
              <p class="text-sm text-muted">{formatDateTime(item.createdAt, tz)}</p>
            </div>
            <div class="flex flex-wrap gap-2">
              {#if item.pinned}<Badge>Закреплено</Badge>{/if}
              {#if item.importance === "important"}<Badge tone="warning">Важное</Badge>{/if}
              {#if item.isNew && !item.deletedAt}<Badge tone="success">Новое</Badge>{/if}
            </div>
          </div>
          <p class="mt-3 wrap-anywhere whitespace-pre-wrap">{item.body}</p>
          {#if item.deletedAt}
            <p class="mt-2 text-sm text-muted">Удалено {formatDateTime(item.deletedAt, tz)}</p>
          {:else if item.actualUntil}
            <p class="mt-2 text-sm text-muted">Актуально до {formatDate(item.actualUntil)}</p>
          {/if}
          {#if actions}
            <div class="mt-3 flex flex-wrap gap-2">{@render actions(item)}</div>
          {/if}
        </Card>
      </li>
    {/each}
  </ul>
{:else}
  <Card><EmptyState text="В этом разделе пока нет объявлений" /></Card>
{/if}
