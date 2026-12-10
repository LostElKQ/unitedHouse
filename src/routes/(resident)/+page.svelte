<script lang="ts">
  import { routeHref } from "#lib/components/layout/nav.js";
  import { Gauge, Receipt, Wrench } from "@lucide/svelte";
  import Card from "#lib/components/ui/Card.svelte";
  import PageHeader from "#lib/components/ui/PageHeader.svelte";
  import { formatMoney } from "#lib/format.js";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  const links = [
    { href: "/(resident)/readings", label: "Передать показания", icon: Gauge },
    { href: "/(resident)/receipts", label: "Квитанции", icon: Receipt },
    { href: "/(resident)/requests", label: "Заявки", icon: Wrench },
  ] as const;
</script>

<PageHeader
  description={data.user ? `Здравствуйте, ${data.user.name}` : undefined}
  title="Главная"
/>

<div class="grid gap-4 sm:grid-cols-3">
  {#each links as link (link.href)}
    <a class="group" href={routeHref(link.href)}>
      <Card class="h-full transition-colors group-hover:border-graphite">
        <div class="flex items-center gap-3">
          <link.icon class="size-6 text-graphite" aria-hidden="true" />
          <div>
            <p class="text-lg font-medium">{link.label}</p>
            {#if link.href === "/(resident)/receipts"}
              <p class="text-sm text-muted">Задолженность {formatMoney(data.debt)}</p>
            {/if}
          </div>
        </div>
      </Card>
    </a>
  {/each}
</div>
