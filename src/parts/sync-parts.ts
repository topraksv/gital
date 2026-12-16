/**
 * What the sync engine's core asks of Gital (`src/kit/sync/engine.ts`): the
 * table a membership opens and the column its rows name it by, and what a
 * pulled page tells the rest of the app.
 */

import type { LocalDatabase } from "../kit/sync/engine";
import type { SyncRules } from "../kit/sync/merge-policy";

import type { SyncedTableName } from "./schema";

export const CONTAINER = { table: "lists", column: "list_id" } as const;

/** Ids bound per statement, as the core binds them. */
const ID_CHUNK = 200;

/**
 * A shop lands a write before what it bought, and its readers watch `shops`,
 * not every tick of `items`: the items a page took tell them, in its transaction.
 */
export async function pulledRows(sqlite: LocalDatabase, table: SyncedTableName, taken: readonly Record<string, unknown>[]): Promise<void> {
  if (table !== "items") return;
  const shops = [...new Set(taken.filter((row) => row.shop_id != null).map((row) => String(row.shop_id)))];
  for (let at = 0; at < shops.length; at += ID_CHUNK) {
    const chunk = shops.slice(at, at + ID_CHUNK);
    await sqlite.runAsync(`UPDATE shops SET updated_at = updated_at WHERE id IN (${chunk.map(() => "?").join(", ")})`, chunk);
  }
}

/** Nothing beyond the schema: every value check is the server's, and every column is stored as the server holds it. */
export const RULES: SyncRules = {};
