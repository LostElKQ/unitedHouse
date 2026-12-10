<script lang="ts">
  import RequestDetailPage from "#lib/components/requests/RequestDetailPage.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

{#key data.request.id}
  <RequestDetailPage admin request={data.request} tz={data.hoa.timezone} />
{/key}
