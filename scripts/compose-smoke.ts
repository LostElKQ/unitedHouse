import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { chromium, type APIResponse } from "playwright";

const { PUBLIC_ORIGIN, SMOKE_ADMIN_EMAIL, SMOKE_ADMIN_PASSWORD } = process.env;
assert.ok(PUBLIC_ORIGIN && SMOKE_ADMIN_EMAIL && SMOKE_ADMIN_PASSWORD);

const browser = await chromium.launch();
try {
  // Скрипт Compose отдельно проверяет сертификат, TLS 1.2, TLS 1.3 и перенаправление.
  const context = await browser.newContext({ baseURL: PUBLIC_ORIGIN, ignoreHTTPSErrors: true });
  const page = await context.newPage();
  await page.goto("/login");
  await page.getByRole("heading", { name: "Вход", exact: true }).waitFor();
  await page.getByRole("textbox", { name: "Email", exact: true }).fill(SMOKE_ADMIN_EMAIL);
  await page.getByLabel(/^Пароль/).fill(SMOKE_ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Войти", exact: true }).click();
  await page.waitForURL("**/change-password");

  const session = (await context.cookies()).find(({ name }) => name.endsWith(".session_token"));
  assert.ok(session?.secure && session.httpOnly);
  assert.ok(session.sameSite === "Lax" || session.sameSite === "Strict");
  assert.equal((await context.request.get("/api/tariffs")).status(), 403);

  const replacement = `Changed1${randomBytes(12).toString("hex")}`;
  await page.getByLabel("Временный пароль").fill(SMOKE_ADMIN_PASSWORD);
  await page.getByLabel(/^Новый пароль/).fill(replacement);
  await page.getByLabel("Повтор нового пароля").fill(replacement);
  await page.getByRole("button", { name: "Сменить пароль", exact: true }).click();
  await page.waitForURL("**/admin");

  const tariff = {
    service: "Холодная вода",
    calcMethod: "cold_water",
    rate: "32.00",
    validFrom: "2026-01-01",
  };
  const createTariff = (origin?: string): Promise<APIResponse> =>
    context.request.post("/api/tariffs", {
      data: tariff,
      headers: origin ? { Origin: origin } : {},
    });
  assert.equal((await createTariff()).status(), 403);
  assert.equal((await createTariff("https://example.test")).status(), 403);
  assert.deepEqual(await (await context.request.get("/api/tariffs")).json(), []);
  const response = await createTariff(PUBLIC_ORIGIN);
  assert.equal(response.status(), 201, await response.text());

  await page.getByRole("button", { name: "Выйти", exact: true }).click();
  await page.waitForURL("**/login");
  assert.equal((await context.request.get("/api/tariffs")).status(), 401);
  console.log("Пройдены вход, смена временного пароля, проверка cookie, Origin и выход");
} finally {
  await browser.close();
}
