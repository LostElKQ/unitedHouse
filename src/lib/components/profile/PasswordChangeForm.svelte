<script lang="ts">
  import { invalidateAll } from "$app/navigation";
  import { authClient } from "#lib/auth-client.js";
  import type { FieldErrors } from "#lib/api/client.js";
  import Button from "#lib/components/ui/Button.svelte";
  import Field from "#lib/components/ui/Field.svelte";
  import { inputClass } from "#lib/components/ui/styles.js";
  import { toast } from "#lib/components/ui/toast.svelte.js";
  import { changePasswordSchema } from "#lib/schemas.js";
  import { validate } from "#lib/validation.js";

  let { temporary = false }: { temporary?: boolean } = $props();

  const form = $state({ currentPassword: "", newPassword: "", newPasswordRepeat: "" });
  let errors: FieldErrors = $state({});
  let formError = $state("");
  let busy = $state(false);

  async function submit(e: SubmitEvent): Promise<void> {
    e.preventDefault();
    formError = "";
    const v = validate(changePasswordSchema, form);
    if (!v.ok) {
      errors = v.errors;
      return;
    }
    errors = {};
    busy = true;
    try {
      const { error } = await authClient.changePassword({
        currentPassword: v.data.currentPassword,
        newPassword: v.data.newPassword,
        revokeOtherSessions: true,
      });
      if (error) {
        if (error.status === 400 && /password/i.test(error.message ?? "")) {
          errors = { currentPassword: ["Неверный текущий пароль"] };
        } else {
          formError = error.message ?? "Не удалось сменить пароль";
        }
        return;
      }
      Object.assign(form, { currentPassword: "", newPassword: "", newPasswordRepeat: "" });
      toast.success("Пароль изменён");
      await invalidateAll();
    } catch {
      formError = "Не удалось сменить пароль";
    } finally {
      busy = false;
    }
  }
</script>

<form class="flex flex-col gap-4" method="POST" novalidate onsubmit={submit}>
  <Field
    error={errors["currentPassword"]}
    label={temporary ? "Временный пароль" : "Текущий пароль"}
    required
  >
    {#snippet children(attrs)}
      <input
        {...attrs}
        class={inputClass}
        autocomplete="current-password"
        type="password"
        bind:value={form.currentPassword}
      />
    {/snippet}
  </Field>
  <Field
    error={errors["newPassword"]}
    hint="Не менее 8 символов, хотя бы одна буква и одна цифра"
    label="Новый пароль"
    required
  >
    {#snippet children(attrs)}
      <input
        {...attrs}
        class={inputClass}
        autocomplete="new-password"
        type="password"
        bind:value={form.newPassword}
      />
    {/snippet}
  </Field>
  <Field error={errors["newPasswordRepeat"]} label="Повтор нового пароля" required>
    {#snippet children(attrs)}
      <input
        {...attrs}
        class={inputClass}
        autocomplete="new-password"
        type="password"
        bind:value={form.newPasswordRepeat}
      />
    {/snippet}
  </Field>

  {#if formError}
    <p class="rounded-lg bg-danger-bg px-4 py-3 text-danger-fg" role="alert">{formError}</p>
  {/if}

  <Button block loading={busy} type="submit">Сменить пароль</Button>
</form>
