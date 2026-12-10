import { ORIGIN, SMTP_FROM, SMTP_URL } from "$app/env/private";
import {
  createTransport,
  type Mail,
  type SMTPSentMessageInfo,
  type SMTPTransportOptions,
} from "nodemailer";

function smtpTransport(): Mail<SMTPSentMessageInfo, SMTPTransportOptions> {
  const url = new URL(SMTP_URL);
  if (!["smtp:", "smtps:"].includes(url.protocol) || !url.hostname)
    throw new Error("SMTP_URL ожидает адрес smtp:// или smtps://");

  const secure = url.protocol === "smtps:";
  return createTransport({
    host: url.hostname,
    port: url.port ? Number(url.port) : secure ? 465 : 587,
    secure,
    requireTLS: !secure,
    auth: url.username
      ? { user: decodeURIComponent(url.username), pass: decodeURIComponent(url.password) }
      : undefined,
    tls: { minVersion: "TLSv1.2" },
    connectionTimeout: 10_000,
    socketTimeout: 20_000,
  });
}

let transport: Mail<SMTPSentMessageInfo, SMTPTransportOptions> | undefined;

export async function sendPasswordReset(to: string, token: string): Promise<void> {
  if (!SMTP_URL || !SMTP_FROM) throw new Error("SMTP не настроен");
  transport ??= smtpTransport();
  const url = new URL("/reset-password", ORIGIN);
  url.hash = new URLSearchParams({ token }).toString();
  await transport.sendMail({
    from: SMTP_FROM,
    to,
    subject: "Восстановление пароля — Единый дом",
    text: `Чтобы задать новый пароль, откройте ссылку: ${url.href}\nСсылка действует 1 час и используется один раз.\nЕсли вы не запрашивали восстановление, оставьте письмо без ответа.`,
  });
}
