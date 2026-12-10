import { readFile } from "node:fs/promises";
import postgres from "postgres";

const databaseUrl = process.env["DATABASE_URL"];
if (!databaseUrl) throw new Error("DATABASE_URL не задан");

const client = postgres(databaseUrl);
try {
  const script = await readFile(new URL("./demo-data.sql", import.meta.url), "utf8");
  await client.begin(async (tx) => {
    await tx`lock table apartments, users in share row exclusive mode`;
    const [existing] = await tx<Array<{ present: boolean }>>`
      select exists(select 1 from apartments) or exists(select 1 from users) as present
    `;
    if (existing?.present) {
      throw new Error("Демоданные загружаются только в новую тестовую БД");
    }

    await tx.unsafe(script).simple();
  });
  console.log("Демоданные загружены");
} finally {
  await client.end();
}
