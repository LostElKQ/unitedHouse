<script lang="ts">
  import AnnouncementFeed from "#lib/components/announcements/AnnouncementFeed.svelte";
  import { routeWithQuery } from "#lib/components/layout/nav.js";
  import PageHeader from "#lib/components/ui/PageHeader.svelte";
  import Tabs from "#lib/components/ui/Tabs.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<PageHeader title="Объявления" />

<Tabs
  label="Объявления"
  tabs={[
    {
      href: routeWithQuery("/(resident)/announcements", ""),
      label: "Актуальные",
      active: data.tab === "active",
    },
    {
      href: routeWithQuery("/(resident)/announcements", "tab=archive"),
      label: "Архив",
      active: data.tab === "archive",
    },
  ]}
/>
<AnnouncementFeed items={data.items} tz={data.hoa.timezone} />
