<script lang="ts">
  import { invalidate } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { api, ApiError, type FieldErrors, type Paginated } from "#lib/api/client.js";
  import type { Attachment, PublicSettings, RequestDetail, UserRow } from "#lib/api/types.js";
  import WorkForm from "#lib/components/schedule/WorkForm.svelte";
  import Button from "#lib/components/ui/Button.svelte";
  import Card from "#lib/components/ui/Card.svelte";
  import Field from "#lib/components/ui/Field.svelte";
  import Modal from "#lib/components/ui/Modal.svelte";
  import PageHeader from "#lib/components/ui/PageHeader.svelte";
  import StatusBadge from "#lib/components/ui/StatusBadge.svelte";
  import { inputClass } from "#lib/components/ui/styles.js";
  import { toast } from "#lib/components/ui/toast.svelte.js";
  import { formatDate, formatDateTime, todayIso } from "#lib/format.js";
  import {
    categoryLabels,
    priorityLabels,
    requestLocationLabels,
    requestStatusLabels,
    toOptions,
  } from "#lib/labels.js";
  import { requestCommentSchema, requestUpdateSchema } from "#lib/schemas.js";
  import { validate } from "#lib/validation.js";

  let {
    request,
    tz,
    admin = false,
  }: { request: RequestDetail; tz: string; admin?: boolean } = $props();

  let priority = $state("");
  let status = $state("");
  let reason = $state("");
  let comment = $state("");
  let updateErrors: FieldErrors = $state({});
  let commentErrors: FieldErrors = $state({});
  let updating = $state(false);
  let commenting = $state(false);
  let preparing = $state(false);
  let planning = $state(false);
  let planOpen = $state(false);
  let executors: UserRow[] = $state([]);
  let entrances: number[] = $state([]);
  const workFormId = "request-work-form";

  let isOpen = $derived(request.status === "new" || request.status === "in_progress");

  function handleError(error: unknown, fallback: string): FieldErrors {
    if (!(error instanceof ApiError) || !Object.keys(error.fieldErrors).length)
      toast.error(error instanceof ApiError ? error.userMessage : fallback);
    return error instanceof ApiError ? error.fieldErrors : {};
  }

  async function update(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const result = validate(requestUpdateSchema, {
      priority: priority || undefined,
      status: status || undefined,
      reason: status === "rejected" ? reason : undefined,
    });
    if (!result.ok) {
      updateErrors = result.errors;
      return;
    }
    updateErrors = {};
    updating = true;
    try {
      await api.patch(`/api/requests/${request.id}`, result.data);
      await invalidate("app:request-detail");
      priority = "";
      status = "";
      reason = "";
      toast.success("Заявка обновлена");
    } catch (error) {
      updateErrors = handleError(error, "Не удалось обновить заявку");
    } finally {
      updating = false;
    }
  }

  async function postComment(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const result = validate(requestCommentSchema, { text: comment });
    if (!result.ok) {
      commentErrors = result.errors;
      return;
    }
    commentErrors = {};
    commenting = true;
    try {
      await api.post(`/api/requests/${request.id}`, result.data);
      comment = "";
      await invalidate("app:request-detail");
      toast.success("Комментарий отправлен");
    } catch (error) {
      commentErrors = handleError(error, "Не удалось отправить комментарий");
    } finally {
      commenting = false;
    }
  }

  async function openPlan(): Promise<void> {
    preparing = true;
    try {
      const [staff, settings] = await Promise.all([
        api.get<Paginated<UserRow>>("/api/users", {
          query: { role: "executor", status: "active", pageSize: 40 },
        }),
        api.get<PublicSettings>("/api/settings/public"),
      ]);
      executors = staff.data;
      entrances = settings.entrances;
      planOpen = true;
    } catch (error) {
      handleError(error, "Не удалось открыть форму планирования");
    } finally {
      preparing = false;
    }
  }

  async function saveWork(values: Record<string, string>): Promise<FieldErrors | void> {
    planning = true;
    try {
      await api.post("/api/works", values);
      planOpen = false;
      await invalidate("app:request-detail");
      toast.success("Работа добавлена в график");
    } catch (error) {
      return handleError(error, "Не удалось запланировать работу");
    } finally {
      planning = false;
    }
  }
</script>

{#snippet gallery(photos: Attachment[], label: string)}
  {#if photos.length}
    <div class="mt-3 flex flex-wrap gap-2">
      {#each photos as photo, i (photo.id)}
        <a
          href={resolve("/api/attachments/[id]", { id: String(photo.id) })}
          rel="noreferrer"
          target="_blank"
        >
          <img
            class="size-24 rounded-md border border-line object-cover"
            alt={`${label} ${i + 1}`}
            loading="lazy"
            src={resolve("/api/attachments/[id]", { id: String(photo.id) })}
          />
        </a>
      {/each}
    </div>
  {/if}
{/snippet}

<PageHeader title={`Заявка №${request.number}`}>
  {#snippet actions()}
    <Button href={resolve(admin ? "/admin/requests" : "/(resident)/requests")} variant="secondary"
      >К заявкам</Button
    >
  {/snippet}
</PageHeader>

<div class="grid gap-4">
  <Card>
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 class="text-lg font-semibold">{categoryLabels[request.category]}</h2>
        <p class="text-sm text-muted">
          {formatDateTime(request.createdAt, tz)} · кв. {request.apartmentNumber}
        </p>
      </div>
      <StatusBadge kind="request" value={request.status} />
    </div>
    <dl class="mt-3 grid gap-2 text-sm sm:grid-cols-2">
      <div>
        <dt class="text-muted">Место</dt>
        <dd>
          {requestLocationLabels[request.location]}{request.locationDetail
            ? `, ${request.locationDetail}`
            : ""}
        </dd>
      </div>
      <div>
        <dt class="text-muted">Приоритет</dt>
        <dd>{priorityLabels[request.priority]}</dd>
      </div>
      {#if request.plannedDate}
        <div>
          <dt class="text-muted">Работа запланирована на</dt>
          <dd>{formatDate(request.plannedDate)}</dd>
        </div>
      {/if}
    </dl>
    <p class="mt-4 whitespace-pre-line">{request.description}</p>
    {@render gallery(request.photos, "Фото к заявке")}
  </Card>

  {#if admin}
    <Card>
      <h2 class="mb-3 text-lg font-semibold">Обработка заявки</h2>
      <form class="grid gap-3 sm:grid-cols-2" onsubmit={update}>
        <Field error={updateErrors["priority"]} label="Изменить приоритет">
          {#snippet children(attrs)}
            <select {...attrs} class={inputClass} bind:value={priority}>
              <option value="">Без изменений</option>
              {#each toOptions(priorityLabels) as option (option.value)}
                <option value={option.value}>{option.label}</option>
              {/each}
            </select>
          {/snippet}
        </Field>
        {#if isOpen}
          <Field error={updateErrors["status"]} label="Изменить статус">
            {#snippet children(attrs)}
              <select {...attrs} class={inputClass} bind:value={status}>
                <option value="">Без изменений</option>
                {#if request.status === "new"}
                  <option value="in_progress">В работе</option>
                {:else}
                  <option value="done">Выполнена</option>
                  <option value="rejected">Отклонена</option>
                {/if}
              </select>
            {/snippet}
          </Field>
        {/if}
        {#if status === "rejected"}
          <div class="sm:col-span-2">
            <Field error={updateErrors["reason"]} label="Причина отклонения" required>
              {#snippet children(attrs)}
                <textarea
                  {...attrs}
                  class={inputClass}
                  maxlength="1000"
                  rows="3"
                  bind:value={reason}></textarea>
              {/snippet}
            </Field>
          </div>
        {/if}
        <div class="flex flex-wrap gap-2 sm:col-span-2">
          <Button disabled={!priority && !status} loading={updating} type="submit">Сохранить</Button
          >
          {#if isOpen}
            <Button loading={preparing} onclick={openPlan} variant="secondary">Запланировать</Button
            >
          {/if}
        </div>
      </form>
    </Card>
    <Modal busy={planning} title="Запланировать работу" bind:open={planOpen}>
      {#if planOpen}
        <WorkForm
          id={workFormId}
          date={todayIso(tz)}
          {entrances}
          {executors}
          initial={null}
          onsave={saveWork}
          requests={[request]}
          startingRequest={request}
        />
      {/if}
      {#snippet footer()}
        <Button disabled={planning} onclick={() => (planOpen = false)} variant="secondary"
          >Отмена</Button
        >
        <Button form={workFormId} loading={planning} type="submit">Добавить в график</Button>
      {/snippet}
    </Modal>
  {/if}

  {#if request.reports.length}
    <Card>
      <h2 class="mb-3 text-lg font-semibold">Отчёты о выполнении</h2>
      <ul class="grid gap-3">
        {#each request.reports as report (report.id)}
          <li>
            <h3 class="font-medium">{report.title}</h3>
            <p class="text-sm text-muted">{formatDate(report.completedOn)}</p>
            <p class="mt-2 whitespace-pre-line">{report.text}</p>
            {@render gallery(report.photos, "Фото отчёта")}
          </li>
        {/each}
      </ul>
    </Card>
  {/if}

  <Card>
    <h2 class="mb-3 text-lg font-semibold">Комментарии</h2>
    {#if request.comments.length}
      <ol class="mb-4 divide-y divide-line">
        {#each request.comments as entry (entry.id)}
          <li class="py-2">
            <p class="text-sm">
              <strong>{entry.author}</strong> · {formatDateTime(entry.createdAt, tz)}
            </p>
            <p class="mt-1 whitespace-pre-line">{entry.text}</p>
          </li>
        {/each}
      </ol>
    {/if}
    <form class="grid gap-3" onsubmit={postComment}>
      <Field error={commentErrors["text"]} label="Новый комментарий" required>
        {#snippet children(attrs)}
          <textarea {...attrs} class={inputClass} maxlength="1000" rows="3" bind:value={comment}
          ></textarea>
        {/snippet}
      </Field>
      <div><Button loading={commenting} type="submit">Отправить</Button></div>
    </form>
  </Card>

  <Card>
    <h2 class="mb-3 text-lg font-semibold">История изменений</h2>
    <ol class="divide-y divide-line">
      {#each request.history as entry (entry.id)}
        <li class="py-2 text-sm">
          <p class="text-muted">
            {formatDateTime(entry.createdAt, tz)}{entry.author ? ` · ${entry.author}` : ""}
          </p>
          {#if entry.newStatus}
            <p>
              Статус — {entry.oldStatus
                ? `${requestStatusLabels[entry.oldStatus]} → `
                : ""}{requestStatusLabels[entry.newStatus]}
            </p>
          {/if}
          {#if entry.newPriority}
            <p>
              Приоритет — {entry.oldPriority
                ? `${priorityLabels[entry.oldPriority]} → `
                : ""}{priorityLabels[entry.newPriority]}
            </p>
          {/if}
        </li>
      {/each}
    </ol>
  </Card>
</div>
