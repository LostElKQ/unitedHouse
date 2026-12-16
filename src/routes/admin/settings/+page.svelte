<script lang="ts">
  import { invalidateAll } from "$app/navigation";
  import { api, ApiError, type FieldErrors } from "#lib/api/client.js";
  import type { HoaSettings } from "#lib/api/types.js";
  import Button from "#lib/components/ui/Button.svelte";
  import Card from "#lib/components/ui/Card.svelte";
  import Field from "#lib/components/ui/Field.svelte";
  import PageHeader from "#lib/components/ui/PageHeader.svelte";
  import { inputClass } from "#lib/components/ui/styles.js";
  import { toast } from "#lib/components/ui/toast.svelte.js";
  import { formatPhoneInput } from "#lib/format.js";
  import { hoaSettingsSchema } from "#lib/schemas.js";
  import { validate } from "#lib/validation.js";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  type Setting = {
    key: keyof HoaSettings;
    label: string;
    max?: number;
    digits?: boolean;
    phone?: boolean;
    hint?: string;
    optional?: boolean;
  };

  const groups: Array<{ title: string; fields: Setting[] }> = [
    {
      title: "Реквизиты ТСЖ",
      fields: [
        { key: "name", label: "Наименование ТСЖ", max: 255 },
        { key: "address", label: "Адрес дома", max: 255 },
        { key: "chairmanName", label: "ФИО председателя", max: 150 },
        { key: "inn", label: "ИНН", max: 10, digits: true },
        { key: "kpp", label: "КПП", max: 9, digits: true },
      ],
    },
    {
      title: "Банковские реквизиты",
      fields: [
        { key: "bankName", label: "Банк", max: 255 },
        { key: "bankAccount", label: "Расчётный счёт", max: 20, digits: true },
        { key: "bik", label: "БИК", max: 9, digits: true },
        { key: "corrAccount", label: "Корреспондентский счёт", max: 20, digits: true },
      ],
    },
    {
      title: "Контакты",
      fields: [
        { key: "boardPhone", label: "Телефон правления", max: 18, phone: true },
        { key: "emergencyPhone", label: "Телефон аварийной службы", max: 18, phone: true },
      ],
    },
    {
      title: "Расчётный период и сроки реакции",
      fields: [
        { key: "timezone", label: "Часовой пояс", max: 64, hint: "Например, Europe/Moscow" },
        { key: "readingsStartDay", label: "Первый день приёма показаний", digits: true, max: 2 },
        { key: "readingsEndDay", label: "Последний день приёма показаний", digits: true, max: 2 },
        { key: "reactionHoursUrgent", label: "Срочные заявки, часы", digits: true },
        { key: "reactionHoursNormal", label: "Обычные заявки, часы", digits: true },
        {
          key: "reactionHoursLow",
          label: "Заявки низкого приоритета, часы",
          digits: true,
          optional: true,
          hint: "Пустое поле означает, что срок не установлен",
        },
      ],
    },
  ];

  let edits: Partial<Record<keyof HoaSettings, string>> = $state({});
  let errors: FieldErrors = $state({});
  let busy = $state(false);

  async function save(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const values = Object.fromEntries(
      groups.flatMap(({ fields }) =>
        fields.map(({ key }) => [key, edits[key] ?? String(data.settings[key] ?? "")]),
      ),
    );
    const result = validate(hoaSettingsSchema, values);
    if (!result.ok) {
      errors = result.errors;
      return;
    }
    errors = {};
    busy = true;
    try {
      await api.put("/api/settings", result.data);
      await invalidateAll();
      edits = {};
      toast.success("Настройки сохранены");
    } catch (e) {
      if (e instanceof ApiError) errors = e.fieldErrors;
      toast.error(e instanceof ApiError ? e.userMessage : "Не удалось сохранить настройки");
    } finally {
      busy = false;
    }
  }
</script>

<PageHeader title="Настройки ТСЖ" />

<form class="grid gap-4" novalidate onsubmit={save}>
  {#each groups as group (group.title)}
    <Card>
      <h2 class="mb-4 text-lg font-semibold">{group.title}</h2>
      <div class="grid gap-4 sm:grid-cols-2">
        {#each group.fields as field (field.key)}
          <Field
            error={errors[field.key]}
            hint={field.hint}
            label={field.label}
            required={!field.optional}
          >
            {#snippet children(attrs)}
              <input
                {...attrs}
                class={inputClass}
                inputmode={field.digits ? "numeric" : undefined}
                maxlength={field.max}
                oninput={(event) => {
                  const value = event.currentTarget.value;
                  edits[field.key] = field.phone ? formatPhoneInput(value) : value;
                  event.currentTarget.value = edits[field.key] ?? "";
                }}
                type={field.phone ? "tel" : "text"}
                value={edits[field.key] ?? String(data.settings[field.key] ?? "")}
              />
            {/snippet}
          </Field>
        {/each}
      </div>
    </Card>
  {/each}
  <div><Button loading={busy} type="submit">Сохранить настройки</Button></div>
</form>
