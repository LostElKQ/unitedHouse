<script lang="ts">
  import { resolve } from "$app/paths";
  import Badge from "#lib/components/ui/Badge.svelte";
  import Button from "#lib/components/ui/Button.svelte";
  import Card from "#lib/components/ui/Card.svelte";
  import PageHeader from "#lib/components/ui/PageHeader.svelte";
  import StatusBadge from "#lib/components/ui/StatusBadge.svelte";
  import { formatDate, formatMoney } from "#lib/format.js";
  import { categoryLabels } from "#lib/labels.js";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<PageHeader
  description={data.user ? `Здравствуйте, ${data.user.name}` : undefined}
  title="Главная"
/>

<div class="grid gap-4 lg:grid-cols-2">
  <Card title="Показания">
    <p>{data.readings.canSubmit ? "Приём показаний открыт" : "Приём показаний закрыт"}</p>
    <p class="mt-1 text-sm text-muted">
      {formatDate(data.readings.nextWindow.start)} — {formatDate(data.readings.nextWindow.end)}
    </p>
    {#if data.readings.period}
      <p class="mt-2">
        {data.readings.current ? "Показания переданы" : "Показания ещё не переданы"}
      </p>
    {/if}
    <div class="mt-3">
      <Button href={resolve("/(resident)/readings")} size="sm">
        {data.readings.canSubmit ? "Передать показания" : "История показаний"}
      </Button>
    </div>
  </Card>

  <Card title="Оплата">
    {#if data.receipt}
      <p class="text-xl font-semibold">{formatMoney(data.receipt.total)}</p>
      <p class="mt-1 text-sm text-muted">
        Последняя квитанция, срок оплаты до {formatDate(data.receipt.dueDate)}
      </p>
      <div class="mt-2"><StatusBadge kind="payment" value={data.receipt.paymentStatus} /></div>
    {:else}
      <p class="text-muted">Опубликованных квитанций пока нет</p>
    {/if}
    <p class="mt-2">Задолженность <strong>{formatMoney(data.debt)}</strong></p>
    <div class="mt-3">
      <Button href={resolve("/(resident)/receipts")} size="sm" variant="secondary">Квитанции</Button
      >
    </div>
  </Card>

  <Card title="Сегодня и завтра">
    {#if data.works.length}
      <ul class="divide-y divide-line">
        {#each data.works as work (work.id)}
          <li class="flex flex-wrap justify-between gap-2 py-2">
            <div>
              <p>{work.title}</p>
              <p class="text-sm text-muted">
                {work.workDate === data.today ? "Сегодня" : "Завтра"}{work.timeStart
                  ? `, ${work.timeStart}`
                  : ""}
              </p>
            </div>
            <StatusBadge kind="work" value={work.status} />
          </li>
        {/each}
      </ul>
    {:else}
      <p class="text-muted">Работ на эти дни нет</p>
    {/if}
    <div class="mt-3">
      <Button href={resolve("/(resident)/schedule")} size="sm" variant="secondary"
        >График работ</Button
      >
    </div>
  </Card>

  <Card title="Мои заявки">
    {#if data.requests.length}
      <ul class="divide-y divide-line">
        {#each data.requests as item (item.id)}
          <li class="flex flex-wrap justify-between gap-2 py-2">
            <div>
              <a
                class="font-medium underline underline-offset-2"
                href={resolve("/(resident)/requests/[id]", { id: String(item.id) })}
              >
                №{item.number} · {categoryLabels[item.category]}
              </a>
              {#if item.plannedDate}<p class="text-sm text-muted">
                  Работа {formatDate(item.plannedDate)}
                </p>{/if}
            </div>
            <StatusBadge kind="request" value={item.status} />
          </li>
        {/each}
      </ul>
    {:else}
      <p class="text-muted">Активных заявок нет</p>
    {/if}
    <div class="mt-3">
      <Button href={resolve("/(resident)/requests/new")} size="sm" variant="secondary"
        >Новая заявка</Button
      >
    </div>
  </Card>

  <Card title="Объявления">
    {#if data.announcements.length}
      <ul class="divide-y divide-line">
        {#each data.announcements as item (item.id)}
          <li class="py-2">
            <div class="flex flex-wrap items-center gap-2">
              <p class="font-medium">{item.title}</p>
              {#if item.importance === "important"}<Badge tone="warning">Важное</Badge>{/if}
            </div>
            <p class="mt-1 line-clamp-3 text-sm wrap-anywhere whitespace-pre-line text-muted">
              {item.body}
            </p>
          </li>
        {/each}
      </ul>
    {:else}
      <p class="text-muted">Актуальных объявлений нет</p>
    {/if}
    <div class="mt-3">
      <Button href={resolve("/(resident)/announcements")} size="sm" variant="secondary"
        >Все объявления</Button
      >
    </div>
  </Card>

  <Card title="Контакты">
    <dl class="grid gap-3">
      <div>
        <dt class="text-sm text-muted">Аварийная служба</dt>
        <dd>
          {#if data.hoa.emergencyPhone}
            <a
              class="font-semibold underline"
              href="tel:{data.hoa.emergencyPhone.replace(/[^\d+]/g, '')}"
              >{data.hoa.emergencyPhone}</a
            >
          {:else}Телефон не указан{/if}
        </dd>
      </div>
      <div>
        <dt class="text-sm text-muted">Правление ТСЖ</dt>
        <dd>
          {#if data.hoa.boardPhone}
            <a class="font-medium underline" href="tel:{data.hoa.boardPhone.replace(/[^\d+]/g, '')}"
              >{data.hoa.boardPhone}</a
            >
          {:else}Телефон не указан{/if}
        </dd>
      </div>
    </dl>
  </Card>
</div>
