<script lang="ts">
  import PasswordChangeForm from "#lib/components/profile/PasswordChangeForm.svelte";
  import Card from "#lib/components/ui/Card.svelte";
  import LogoutButton from "#lib/components/ui/LogoutButton.svelte";
  import PageHeader from "#lib/components/ui/PageHeader.svelte";
</script>

<PageHeader
  description="Вам выдан временный пароль. Придумайте свой, чтобы продолжить."
  title="Смена пароля"
/>

<Card>
  <PasswordChangeForm temporary />
  <div class="mt-4 flex justify-center"><LogoutButton variant="ghost" /></div>
</Card>
