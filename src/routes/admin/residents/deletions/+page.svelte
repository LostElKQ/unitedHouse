<script lang="ts">
  import { invalidate } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { api, ApiError } from "#lib/api/client.js";
  import type { DeletionRequest } from "#lib/api/types.js";
  import Button from "#lib/components/ui/Button.svelte";
  import Card from "#lib/components/ui/Card.svelte";
  import ConfirmDialog from "#lib/components/ui/ConfirmDialog.svelte";
  import EmptyState from "#lib/components/ui/EmptyState.svelte";
  import PageHeader from "#lib/components/ui/PageHeader.svelte";
  import { toast } from "#lib/components/ui/toast.svelte.js";
  import { formatDateTime } from "#lib/format.js";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  let selected = $state<DeletionRequest | null>(null);
  let confirmOpen = $state(false);

  async function process(): Promise<void> {
    if (!selected) return;
    try {
      await api.post(`/api/users/deletions/${selected.userId}`);
      await invalidate("app:account-deletions");
      toast.success("Учётная запись обезличена");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.userMessage : "Не удалось обработать запрос");
    }
  }
</script>

<PageHeader title="Запросы на удаление">
  {#snippet actions()}
    <Button href={resolve("/admin/residents?tab=all")} variant="secondary">К пользователям</Button>
  {/snippet}
</PageHeader>

<Card>
  {#if data.requests.length}
    <ul class="divide-y divide-line">
      {#each data.requests as request (request.userId)}
        <li class="flex flex-wrap items-center justify-between gap-3 py-3">
          <div>
            <p class="font-medium">{request.name}</p>
            <p class="text-sm text-muted">
              {request.email} · {formatDateTime(request.requestedAt, data.hoa.timezone)}
            </p>
          </div>
          <Button
            onclick={() => {
              selected = request;
              confirmOpen = true;
            }}
            size="sm"
            variant="danger">Обезличить</Button
          >
        </li>
      {/each}
    </ul>
  {:else}
    <EmptyState text="Запросов на удаление нет" />
  {/if}
</Card>

<ConfirmDialog
  confirmLabel="Обезличить"
  danger
  message={`Учётная запись ${selected?.name ?? ""} будет закрыта. Сессии завершатся, личные данные профиля будут удалены. Расчёты и история действий сохранятся.`}
  onconfirm={process}
  title="Обработать запрос на удаление?"
  bind:open={confirmOpen}
/>
