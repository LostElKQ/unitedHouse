<script lang="ts">
  import { invalidate } from "$app/navigation";
  import { api, ApiError, type FieldErrors } from "#lib/api/client.js";
  import type { Announcement } from "#lib/api/types.js";
  import AnnouncementFeed from "#lib/components/announcements/AnnouncementFeed.svelte";
  import { routeWithQuery } from "#lib/components/layout/nav.js";
  import Button from "#lib/components/ui/Button.svelte";
  import ConfirmDialog from "#lib/components/ui/ConfirmDialog.svelte";
  import Field from "#lib/components/ui/Field.svelte";
  import Modal from "#lib/components/ui/Modal.svelte";
  import PageHeader from "#lib/components/ui/PageHeader.svelte";
  import { checkboxClass, inputClass } from "#lib/components/ui/styles.js";
  import Tabs from "#lib/components/ui/Tabs.svelte";
  import { toast } from "#lib/components/ui/toast.svelte.js";
  import { importanceLabels, toOptions } from "#lib/labels.js";
  import { announcementSchema } from "#lib/schemas.js";
  import { validate } from "#lib/validation.js";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  let selected = $state<Announcement | null>(null);
  let deleting = $state<Announcement | null>(null);
  let restoring = $state<number | null>(null);
  let editing = $state(false);
  let deleteOpen = $state(false);
  let busy = $state(false);
  let errors: FieldErrors = $state({});
  const form = $state({
    title: "",
    body: "",
    actualUntil: "",
    importance: "normal",
    pinned: false,
  });

  function open(item: Announcement | null): void {
    selected = item;
    Object.assign(form, {
      title: item?.title ?? "",
      body: item?.body ?? "",
      actualUntil: item?.actualUntil ?? "",
      importance: item?.importance ?? "normal",
      pinned: item?.pinned ?? false,
    });
    errors = {};
    editing = true;
  }

  function showError(err: unknown): void {
    if (err instanceof ApiError && Object.keys(err.fieldErrors).length) errors = err.fieldErrors;
    else toast.error(err instanceof ApiError ? err.userMessage : "Не удалось изменить объявление");
  }

  async function save(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const result = validate(announcementSchema, form);
    if (!result.ok) {
      errors = result.errors;
      return;
    }
    errors = {};
    busy = true;
    try {
      if (selected) await api.put(`/api/announcements/${selected.id}`, result.data);
      else await api.post("/api/announcements", result.data);
      await invalidate("app:announcements");
      editing = false;
      toast.success("Объявление сохранено");
    } catch (err) {
      showError(err);
    } finally {
      busy = false;
    }
  }

  async function remove(): Promise<void> {
    if (!deleting) return;
    try {
      await api.delete(`/api/announcements/${deleting.id}`);
      await invalidate("app:announcements");
      toast.success("Объявление удалено");
    } catch (err) {
      showError(err);
    }
  }

  async function restore(id: number): Promise<void> {
    restoring = id;
    try {
      await api.post(`/api/announcements/${id}/restore`);
      await invalidate("app:announcements");
      toast.success("Объявление восстановлено");
    } catch (err) {
      showError(err);
    } finally {
      restoring = null;
    }
  }
</script>

<PageHeader title="Объявления">
  {#snippet actions()}
    <Button onclick={() => open(null)}>Создать объявление</Button>
  {/snippet}
</PageHeader>

<Tabs
  label="Объявления"
  tabs={[
    {
      href: routeWithQuery("/admin/announcements", ""),
      label: "Актуальные",
      active: data.tab === "active",
    },
    {
      href: routeWithQuery("/admin/announcements", "tab=archive"),
      label: "Архив",
      active: data.tab === "archive",
    },
    {
      href: routeWithQuery("/admin/announcements", "tab=deleted"),
      label: "Удалённые",
      active: data.tab === "deleted",
    },
  ]}
/>
<AnnouncementFeed items={data.items} tz={data.hoa.timezone}>
  {#snippet actions(item)}
    {#if item.deletedAt}
      <Button
        loading={restoring === item.id}
        onclick={() => restore(item.id)}
        size="sm"
        variant="secondary">Восстановить</Button
      >
    {:else}
      <Button onclick={() => open(item)} size="sm" variant="secondary">Изменить</Button>
      <Button
        onclick={() => {
          deleting = item;
          deleteOpen = true;
        }}
        size="sm"
        variant="ghost">Удалить</Button
      >
    {/if}
  {/snippet}
</AnnouncementFeed>

<Modal {busy} title={selected ? "Изменить объявление" : "Новое объявление"} bind:open={editing}>
  <form id="announcement-form" class="grid gap-3" novalidate onsubmit={save}>
    <Field error={errors["title"]} label="Заголовок" required>
      {#snippet children(attrs)}
        <input {...attrs} class={inputClass} maxlength="150" bind:value={form.title} />
      {/snippet}
    </Field>
    <Field error={errors["body"]} label="Текст" required>
      {#snippet children(attrs)}
        <textarea {...attrs} class={inputClass} maxlength="5000" rows="5" bind:value={form.body}
        ></textarea>
      {/snippet}
    </Field>
    <div class="grid gap-3 sm:grid-cols-2">
      <Field error={errors["importance"]} label="Важность">
        {#snippet children(attrs)}
          <select {...attrs} class={inputClass} bind:value={form.importance}>
            {#each toOptions(importanceLabels) as option (option.value)}
              <option value={option.value}>{option.label}</option>
            {/each}
          </select>
        {/snippet}
      </Field>
      <Field error={errors["actualUntil"]} label="Актуально до">
        {#snippet children(attrs)}
          <input {...attrs} class={inputClass} type="date" bind:value={form.actualUntil} />
        {/snippet}
      </Field>
    </div>
    <label class="flex items-center gap-2">
      <input class={checkboxClass} type="checkbox" bind:checked={form.pinned} /> Закрепить
    </label>
  </form>
  {#snippet footer()}
    <Button disabled={busy} onclick={() => (editing = false)} variant="secondary">Отмена</Button>
    <Button form="announcement-form" loading={busy} type="submit"
      >{selected ? "Сохранить" : "Опубликовать"}</Button
    >
  {/snippet}
</Modal>
<ConfirmDialog
  confirmLabel="Удалить"
  danger
  message="Объявление скроется из ленты. Его можно восстановить в течение 30 дней."
  onconfirm={remove}
  title="Удалить объявление?"
  bind:open={deleteOpen}
/>
