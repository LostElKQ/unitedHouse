<script lang="ts">
  import ProfilePage from "#lib/components/profile/ProfilePage.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<ProfilePage
  profile={data.profile}
  resident={data.user?.role === "resident"}
  tz={data.hoa.timezone}
/>
