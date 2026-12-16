<script lang="ts">
  import { invalidateAll } from "$app/navigation";
  import { api, ApiError, type FieldErrors } from "#lib/api/client.js";
  import type { Profile } from "#lib/api/types.js";
  import PasswordChangeForm from "#lib/components/profile/PasswordChangeForm.svelte";
  import Button from "#lib/components/ui/Button.svelte";
  import Card from "#lib/components/ui/Card.svelte";
  import ConfirmDialog from "#lib/components/ui/ConfirmDialog.svelte";
  import Field from "#lib/components/ui/Field.svelte";
  import PageHeader from "#lib/components/ui/PageHeader.svelte";
  import { inputClass } from "#lib/components/ui/styles.js";
  import { toast } from "#lib/components/ui/toast.svelte.js";
  import { formatArea, formatDateTime, formatPhoneInput } from "#lib/format.js";
  import { profileSchema } from "#lib/schemas.js";
  import { validate } from "#lib/validation.js";

  let { profile, resident, tz }: { profile: Profile; resident: boolean; tz: string } = $props();

  let name = $derived(profile.name);
  let phone = $derived(profile.phone ?? "");
  let errors: FieldErrors = $state({});
  let busy = $state(false);
  let confirmOpen = $state(false);

  async function save(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const result = validate(profileSchema, { name, phone });
    if (!result.ok) {
      errors = result.errors;
      return;
    }
    errors = {};
    busy = true;
    try {
      await api.put("/api/my/profile", result.data);
      await invalidateAll();
      toast.success("Профиль сохранён");
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length) errors = err.fieldErrors;
      else toast.error(err instanceof ApiError ? err.userMessage : "Не удалось сохранить профиль");
    } finally {
      busy = false;
    }
  }

  async function requestDeletion(): Promise<void> {
    try {
      await api.post("/api/my/profile/deletion");
      await invalidateAll();
      toast.success("Запрос передан в правление ТСЖ");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.userMessage : "Не удалось отправить запрос");
    }
  }
</script>

<PageHeader title="Профиль" />

<div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
  <Card title="Личные данные">
    <form class="grid gap-3" novalidate onsubmit={save}>
      <Field error={errors["name"]} label="ФИО" required>
        {#snippet children(attrs)}
          <input
            {...attrs}
            class={inputClass}
            autocomplete="name"
            maxlength="150"
            bind:value={name}
          />
        {/snippet}
      </Field>
      <Field error={errors["phone"]} label="Телефон">
        {#snippet children(attrs)}
          <input
            {...attrs}
            class={inputClass}
            autocomplete="tel"
            type="tel"
            bind:value={() => phone, (value) => (phone = formatPhoneInput(value))}
          />
        {/snippet}
      </Field>
      <Field hint="Для изменения email обратитесь в правление ТСЖ" label="Email">
        {#snippet children(attrs)}
          <input {...attrs} class={inputClass} readonly type="email" value={profile.email} />
        {/snippet}
      </Field>
      <div><Button loading={busy} type="submit">Сохранить профиль</Button></div>
    </form>
  </Card>
  <Card title="Смена пароля"><PasswordChangeForm /></Card>

  {#if resident && profile.apartment}
    <Card title="Квартира">
      <dl class="grid gap-3 sm:grid-cols-3">
        <div>
          <dt class="text-sm text-muted">Номер</dt>
          <dd>{profile.apartment.number}</dd>
        </div>
        <div>
          <dt class="text-sm text-muted">Площадь</dt>
          <dd>{formatArea(profile.apartment.area)}</dd>
        </div>
        <div>
          <dt class="text-sm text-muted">Лицевой счёт</dt>
          <dd>{profile.apartment.accountNumber}</dd>
        </div>
      </dl>
    </Card>
  {/if}
  {#if resident}
    <Card title="Учётная запись">
      {#if profile.deletionRequestedAt}
        <p>Запрос на удаление отправлен {formatDateTime(profile.deletionRequestedAt, tz)}.</p>
      {:else}
        <Button onclick={() => (confirmOpen = true)} variant="secondary"
          >Запросить удаление учётной записи</Button
        >
      {/if}
    </Card>
  {/if}
</div>

<ConfirmDialog
  confirmLabel="Отправить запрос"
  message="Запрос получит администратор ТСЖ. Учётная запись будет доступна до обработки запроса."
  onconfirm={requestDeletion}
  title="Запросить удаление учётной записи?"
  bind:open={confirmOpen}
/>
