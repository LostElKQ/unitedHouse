<script lang="ts">
  import { resolve } from "$app/paths";
  import { authClient } from "#lib/auth-client.js";
  import Button from "#lib/components/ui/Button.svelte";
  import Card from "#lib/components/ui/Card.svelte";
  import Field from "#lib/components/ui/Field.svelte";
  import PageHeader from "#lib/components/ui/PageHeader.svelte";
  import { inputClass } from "#lib/components/ui/styles.js";
  import { email } from "#lib/schemas.js";

  let address = $state("");
  let fieldError = $state("");
  let formError = $state("");
  let done = $state(false);
  let busy = $state(false);

  async function submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    formError = "";
    fieldError = "";
    done = false;
    const result = email.safeParse(address);
    if (!result.success) {
      fieldError = result.error.issues[0]?.message ?? "Проверьте адрес";
      return;
    }
    busy = true;
    try {
      const { error } = await authClient.requestPasswordReset({ email: result.data });
      if (error?.status === 429) formError = "Запросить новое письмо можно через минуту";
      else if (error) formError = "Не удалось отправить запрос. Попробуйте позже";
      else done = true;
    } catch {
      formError = "Не удалось отправить запрос. Попробуйте позже";
    } finally {
      busy = false;
    }
  }
</script>

<PageHeader
  description="Укажите email, который вы использовали при регистрации"
  title="Восстановление пароля"
/>
<Card>
  <form class="grid gap-3" method="post" novalidate onsubmit={submit}>
    <Field error={fieldError} label="Email" required>
      {#snippet children(attrs)}
        <input
          {...attrs}
          class={inputClass}
          autocomplete="email"
          type="email"
          bind:value={address}
        />
      {/snippet}
    </Field>
    {#if formError}<p class="text-danger-fg" role="alert">{formError}</p>{/if}
    {#if done}<p class="text-success-fg" role="status">
        Если адрес зарегистрирован, письмо отправлено.
      </p>{/if}
    <Button loading={busy} type="submit">Отправить ссылку</Button>
  </form>
  <div class="mt-4">
    <Button href={resolve("/(guest)/login")} variant="ghost">Вернуться ко входу</Button>
  </div>
</Card>
