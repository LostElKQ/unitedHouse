<script lang="ts">
  import { invalidate } from "$app/navigation";
  import { api, ApiError, type FieldErrors } from "#lib/api/client.js";
  import type { MaintenancePlan } from "#lib/api/types.js";
  import MaintenanceTable from "#lib/components/maintenance/MaintenanceTable.svelte";
  import Button from "#lib/components/ui/Button.svelte";
  import ConfirmDialog from "#lib/components/ui/ConfirmDialog.svelte";
  import Field from "#lib/components/ui/Field.svelte";
  import Modal from "#lib/components/ui/Modal.svelte";
  import PageHeader from "#lib/components/ui/PageHeader.svelte";
  import { inputClass } from "#lib/components/ui/styles.js";
  import { toast } from "#lib/components/ui/toast.svelte.js";
  import { maintenanceItemSchema, maintenanceProtocolSchema } from "#lib/schemas.js";
  import { validate } from "#lib/validation.js";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  type Item = MaintenancePlan["items"][number];
  let selected = $state<Item | null>(null);
  let deleting = $state<Item | null>(null);
  let editOpen = $state(false);
  let protocolOpen = $state(false);
  let deleteOpen = $state(false);
  let busy = $state(false);
  let errors: FieldErrors = $state({});
  const form = $state({ name: "", periodicity: "", annualCost: "", note: "", sortOrder: "" });
  const protocol = $state({ number: "", date: "" });

  function openItem(item: Item | null): void {
    selected = item;
    Object.assign(form, {
      name: item?.name ?? "",
      periodicity: item?.periodicity ?? "",
      annualCost: item?.annualCost ?? "",
      note: item?.note ?? "",
      sortOrder: String(item?.sortOrder ?? (data.plan.items.at(-1)?.sortOrder ?? 0) + 1),
    });
    errors = {};
    editOpen = true;
  }

  function openProtocol(): void {
    protocol.number = data.plan.protocol.number ?? "";
    protocol.date = data.plan.protocol.date ?? "";
    errors = {};
    protocolOpen = true;
  }

  function showError(err: unknown): void {
    if (err instanceof ApiError && Object.keys(err.fieldErrors).length) errors = err.fieldErrors;
    else toast.error(err instanceof ApiError ? err.userMessage : "Не удалось сохранить изменения");
  }

  async function saveItem(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const result = validate(maintenanceItemSchema, form);
    if (!result.ok) {
      errors = result.errors;
      return;
    }
    errors = {};
    busy = true;
    try {
      if (selected) await api.put(`/api/maintenance/${selected.id}`, result.data);
      else await api.post("/api/maintenance", result.data);
      await invalidate("app:maintenance");
      editOpen = false;
      toast.success("Пункт перечня сохранён");
    } catch (err) {
      showError(err);
    } finally {
      busy = false;
    }
  }

  async function saveProtocol(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const result = validate(maintenanceProtocolSchema, protocol);
    if (!result.ok) {
      errors = result.errors;
      return;
    }
    errors = {};
    busy = true;
    try {
      await api.put("/api/maintenance/protocol", result.data);
      await invalidate("app:maintenance");
      protocolOpen = false;
      toast.success("Реквизиты протокола сохранены");
    } catch (err) {
      showError(err);
    } finally {
      busy = false;
    }
  }

  async function remove(): Promise<void> {
    if (!deleting) return;
    try {
      await api.delete(`/api/maintenance/${deleting.id}`);
      await invalidate("app:maintenance");
      toast.success("Пункт удалён");
    } catch (err) {
      showError(err);
    }
  }
</script>

<PageHeader title="Перечень работ">
  {#snippet actions()}
    <Button onclick={openProtocol} variant="secondary">Реквизиты протокола</Button>
    <Button onclick={() => openItem(null)}>Добавить работу</Button>
  {/snippet}
</PageHeader>

<MaintenanceTable plan={data.plan}>
  {#snippet actions(item)}
    <div class="flex flex-wrap gap-2">
      <Button onclick={() => openItem(item)} size="sm" variant="secondary">Изменить</Button>
      <Button
        onclick={() => {
          deleting = item;
          deleteOpen = true;
        }}
        size="sm"
        variant="ghost">Удалить</Button
      >
    </div>
  {/snippet}
</MaintenanceTable>

<Modal {busy} title={selected ? "Изменить пункт" : "Добавить пункт"} bind:open={editOpen}>
  <form id="maintenance-form" class="grid gap-3" novalidate onsubmit={saveItem}>
    <Field error={errors["name"]} label="Наименование работы" required>
      {#snippet children(attrs)}
        <input {...attrs} class={inputClass} maxlength="200" bind:value={form.name} />
      {/snippet}
    </Field>
    <Field error={errors["periodicity"]} label="Периодичность" required>
      {#snippet children(attrs)}
        <input {...attrs} class={inputClass} maxlength="100" bind:value={form.periodicity} />
      {/snippet}
    </Field>
    <div class="grid gap-3 sm:grid-cols-2">
      <Field error={errors["annualCost"]} label="Стоимость, руб. в год">
        {#snippet children(attrs)}
          <input {...attrs} class={inputClass} inputmode="decimal" bind:value={form.annualCost} />
        {/snippet}
      </Field>
      <Field
        error={errors["sortOrder"]}
        hint="Меньшее число показывается выше"
        label="Порядок"
        required
      >
        {#snippet children(attrs)}
          <input {...attrs} class={inputClass} inputmode="numeric" bind:value={form.sortOrder} />
        {/snippet}
      </Field>
    </div>
    <Field error={errors["note"]} label="Примечание">
      {#snippet children(attrs)}
        <textarea {...attrs} class={inputClass} maxlength="500" rows="3" bind:value={form.note}
        ></textarea>
      {/snippet}
    </Field>
  </form>
  {#snippet footer()}
    <Button disabled={busy} onclick={() => (editOpen = false)} variant="secondary">Отмена</Button>
    <Button form="maintenance-form" loading={busy} type="submit">Сохранить</Button>
  {/snippet}
</Modal>
<Modal {busy} title="Реквизиты протокола" bind:open={protocolOpen}>
  <form id="protocol-form" class="grid gap-3" novalidate onsubmit={saveProtocol}>
    <Field error={errors["number"]} label="Номер протокола">
      {#snippet children(attrs)}
        <input {...attrs} class={inputClass} maxlength="50" bind:value={protocol.number} />
      {/snippet}
    </Field>
    <Field error={errors["date"]} label="Дата протокола">
      {#snippet children(attrs)}
        <input {...attrs} class={inputClass} type="date" bind:value={protocol.date} />
      {/snippet}
    </Field>
  </form>
  {#snippet footer()}
    <Button disabled={busy} onclick={() => (protocolOpen = false)} variant="secondary"
      >Отмена</Button
    >
    <Button form="protocol-form" loading={busy} type="submit">Сохранить</Button>
  {/snippet}
</Modal>
<ConfirmDialog
  confirmLabel="Удалить"
  danger
  message={`Из перечня будет удалён пункт «${deleting?.name ?? ""}».`}
  onconfirm={remove}
  title="Удалить пункт перечня?"
  bind:open={deleteOpen}
/>
