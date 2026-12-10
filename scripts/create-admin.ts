import { text } from "node:stream/consumers";
import { hashPassword } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { email, fullName, password } from "../src/lib/schemas.ts";
import { accounts, users } from "../src/lib/server/db/schema.ts";

const [nameArg, emailArg] = process.argv.slice(2);
if (!nameArg || !emailArg || process.stdin.isTTY) {
  console.error("Укажите ФИО и email аргументами, передайте пароль через stdin");
  process.exit(1);
}

const databaseUrl = process.env["DATABASE_URL"];
if (!databaseUrl) throw new Error("DATABASE_URL не задан");

const name = fullName.parse(nameArg);
const address = email.parse(emailArg);
const parsed = password.max(128).safeParse((await text(process.stdin)).replace(/\r?\n$/, ""));
if (!parsed.success) throw new Error("Пароль должен содержать 8–128 символов, букву и цифру");

const hash = await hashPassword(parsed.data);
const client = postgres(databaseUrl);
const db = drizzle(client);
try {
  await db.transaction(async (tx) => {
    await tx.execute("lock table users in share row exclusive mode");
    const [admin] = await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.role, "admin"))
      .limit(1);
    if (admin) throw new Error("Администратор уже создан. Используйте управление пользователями");

    const [user] = await tx
      .insert(users)
      .values({
        name,
        email: address,
        role: "admin",
        status: "active",
        mustChangePassword: true,
      })
      .returning({ id: users.id });
    if (!user) throw new Error("Не удалось создать администратора");

    await tx.insert(accounts).values({
      userId: user.id,
      providerId: "credential",
      accountId: String(user.id),
      password: hash,
    });
  });
  console.log("Администратор создан. При первом входе потребуется сменить пароль");
} finally {
  await client.end();
}
