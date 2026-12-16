import type { Announcement } from "#lib/api/types.js";
import type { announcementTab } from "#lib/schemas.js";
import { and, desc, gte, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import type { z } from "zod";
import { db } from "./db/index.ts";
import { announcements } from "./db/schema.ts";

export const announcementRecoveryWindow = sql`now() - interval '30 days'`;

const today = sql`(now() at time zone coalesce(
  (select timezone from hoa_settings where id = 1), 'Europe/Moscow'
))::date`;

export async function listAnnouncements(
  tab: z.output<typeof announcementTab>,
  latest?: number,
): Promise<Announcement[]> {
  const criteria = {
    active: and(
      isNull(announcements.deletedAt),
      or(isNull(announcements.actualUntil), gte(announcements.actualUntil, today)),
    ),
    archive: and(isNull(announcements.deletedAt), lt(announcements.actualUntil, today)),
    deleted: and(
      isNotNull(announcements.deletedAt),
      gte(announcements.deletedAt, announcementRecoveryWindow),
    ),
  };
  const query = db
    .select({
      id: announcements.id,
      title: announcements.title,
      body: announcements.body,
      importance: announcements.importance,
      pinned: announcements.pinned,
      actualUntil: announcements.actualUntil,
      createdAt: announcements.createdAt,
      deletedAt: announcements.deletedAt,
      isNew: sql<boolean>`now() - ${announcements.createdAt} < interval '3 days'`,
    })
    .from(announcements)
    .where(criteria[tab])
    .orderBy(
      ...(latest === undefined ? [desc(announcements.pinned)] : []),
      desc(announcements.createdAt),
      desc(announcements.id),
    );
  const rows = latest === undefined ? await query : await query.limit(latest);
  return rows.map((row) => ({
    ...row,
    createdAt: row.createdAt.toISOString(),
    deletedAt: row.deletedAt?.toISOString() ?? null,
  }));
}

export async function purgeDeletedAnnouncements(): Promise<void> {
  await db.delete(announcements).where(lt(announcements.deletedAt, announcementRecoveryWindow));
}
