<script lang="ts">
  import { goto, replaceState } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { onMount } from "svelte";
  import { authClient } from "#lib/auth-client.js";
  import type { FieldErrors } from "#lib/api/client.js";
  import Button from "#lib/components/ui/Button.svelte";
  import Card from "#lib/components/ui/Card.svelte";
  import Field from "#lib/components/ui/Field.svelte";
  import PageHeader from "#lib/components/ui/PageHeader.svelte";
  import { inputClass } from "#lib/components/ui/styles.js";
  import { toast } from "#lib/components/ui/toast.svelte.js";
  import { resetPasswordSchema } from "#lib/schemas.js";
  import { validate } from "#lib/validation.js";

  let loaded = $state(false);
  let token = $state("");
  let errors: FieldErrors = $state({});
  let formError = $state("");
  let busy = $state(false);
  const form = $state({ newPassword: "", repeat: "" });

  onMount(() => {
    token = new URLSearchParams(location.hash.slice(1)).get("token") ?? "";
    if (location.hash) replaceState(resolve("/(guest)/reset-password"), page.state);
    loaded = true;
  });

  async function submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (!token) return;
    const result = validate(resetPasswordSchema, form);
    if (!result.ok) {
      errors = result.errors;
      return;
    }
    errors = {};
    formError = "";
    busy = true;
    try {
      const { error } = await authClient.resetPassword({
        token,
        newPassword: result.data.newPassword,
      });
      if (error?.code === "INVALID_TOKEN") {
        token = "";
        return;
      }
      if (error) {
        formError = "Не удалось сохранить пароль. Попробуйте позже";
        return;
      }
      token = "";
      toast.success("Пароль изменён. Войдите с новым паролем");
      await goto(resolve("/(guest)/login"), { invalidateAll: true });
    } catch {
      formError = "Не удалось сохранить пароль. Попробуйте позже";
    } finally {
      busy = false;
    }
  }
</script>

<PageHeader title="Новый пароль" />
<Card>
  {#if token}
    <form class="grid gap-3" method="post" novalidate onsubmit={submit}>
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
            maxlength="128"
            type="password"
            bind:value={form.newPassword}
          />
        {/snippet}
      </Field>
      <Field error={errors["repeat"]} label="Повтор нового пароля" required>
        {#snippet children(attrs)}
          <input
            {...attrs}
            class={inputClass}
            autocomplete="new-password"
            maxlength="128"
            type="password"
            bind:value={form.repeat}
          />
        {/snippet}
      </Field>
      {#if formError}<p class="text-danger-fg" role="alert">{formError}</p>{/if}
      <Button loading={busy} type="submit">Сохранить новый пароль</Button>
    </form>
  {:else if loaded}
    <p class="mb-4 text-muted">Ссылка недействительна или уже использована.</p>
    <Button href={resolve("/(guest)/forgot-password")}>Запросить новую ссылку</Button>
  {/if}
</Card>
