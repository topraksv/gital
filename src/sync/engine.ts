/**
 * The outbox engine (SPEC 10.2): push, then pull, one run at a time, last
 * writer wins on the server's clock, a delete generation over any clock. A
 * failure is shown in the status store and retried with backoff; a late
 * answer from a session that has ended is dropped by the epoch.
 *
 * Beyond that (`docs/ARCHITECTURE.md`): a personal row is keyed by its person
 * on the server; a batch the server refuses is sent row by row, so one bad row
 * waits aside instead of stopping every other; a row this device made afresh
 * over a delete it never saw is added again rather than lost; the pull reaches
 * back a few seconds past its cursor; photos travel beside the rows, before
 * the row that names one; a list shared with this person is fetched whole when
 * they join it and dropped from the device when they leave it; and Kiler is
 * the household's while the person is in one, which the probe names and the
 * device follows (SPEC 12.13).
 */

import { type SyncedTableName, UNPULLED } from "../parts/schema";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SessionEpochToken } from "../kit/sync/session-epoch";
import { getSqliteAsync, withTransaction } from "../kit/db/client";
import { cursorIsAtServerHead, isUuidShaped, parsePullCursor, type PullCursor } from "../kit/sync/merge-policy";
import { fetchMissingPhotos, sweepUnnamedPhotos } from "../kit/sync/photos";
import { nowIso } from "../kit/db/mutations";
import { HELD_PANTRY, heldPantry, type PantryItem, readPantry, settleArrivals } from "../data/pantry";
import { forgetOffers, listOffers, useOffers } from "./sharing";
import { keepMemberName } from "../data/settings";
import { setActor } from "../parts/write-parts";
import { prefetch, pullTable, pushTable, FROM_START, type LocalDatabase, PURGE_AFTER_MS, SWEEP_LIMIT, type ServerHead, TABLES, assertActive } from "../kit/sync/engine";
import { scheduler } from "../kit/sync/scheduler";

export * from "../kit/sync/engine";

/** Set when the server has no `sync_cursors()`, until the session ends. */
let changeProbeUnavailable = false;

/**
 * Parents first (`SYNCED_TABLES`): the server checks an item's list.
 * Memberships last, since a device only ever narrows one: what was done just
 * before leaving a list, or a household, lands before the leaving does.
 */
const PUSHED = [...TABLES.filter((table) => table !== "list_members"), "list_members" as const];
/** Whose rows these are is the household's while the person is in one (SPEC 12.13). */
const PANTRY: ReadonlySet<SyncedTableName> = new Set(["pantry_items", "pantry_moves"]);

async function pushOutbox(supabase: SupabaseClient, userId: string, token: SessionEpochToken, ceiling: number): Promise<void> {
  const pantry = (await heldPantry(userId)).id;
  for (const table of PUSHED) await pushTable(supabase, table, PANTRY.has(table) ? pantry : userId, ceiling, token);
}

/**
 * Each table's keyset head in one request, which Kiler the server shows this
 * person (`pantry_home`, migration 12), and a hash of the offers waiting on
 * them (`offers`, migration 13; `undefined` from a server before it); `null`
 * pulls every table. A table the answer leaves out is pulled too: the
 * function's list is a second copy of `SYNCED_TABLES`, and a copy can fall behind.
 */
async function fetchServerHeads(
  supabase: SupabaseClient,
  token: SessionEpochToken,
): Promise<{ heads: Map<string, PullCursor | null>; home: string | null; offers: string | null | undefined } | null> {
  if (changeProbeUnavailable) return null;
  const { data, error } = await supabase.rpc("sync_cursors").abortSignal(token.signal);
  if (error) {
    if (error.code !== "PGRST202") throw new Error(`pull probe: ${error.message}`);
    changeProbeUnavailable = true;
    return null;
  }
  const heads = new Map<string, PullCursor | null>();
  let home: string | null = null;
  let offers: string | null | undefined;
  for (const row of (data ?? []) as ServerHead[]) {
    if (row.table_name === "pantry_home") home = isUuidShaped(row.max_id) ? row.max_id : null;
    else if (row.table_name === "offers") offers = isUuidShaped(row.max_id) ? row.max_id : null;
    else if (row.max_updated_at == null && row.max_id == null) heads.set(row.table_name, null);
    else if (typeof row.max_updated_at === "string" && isUuidShaped(row.max_id)) heads.set(row.table_name, { ts: row.max_updated_at, id: row.max_id });
  }
  return { heads, home, offers };
}

/**
 * The offers waiting on this person (SPEC 1.4), asked for only when the
 * probe's hash of them moves. One that does not arrive keeps the old hash,
 * and the next sync asks again; the sync itself goes on, as it owes nothing to them.
 */
async function followOffers(hash: string | null | undefined, userId: string, token: SessionEpochToken): Promise<void> {
  if (hash === undefined || hash === useOffers.getState().seen) return;
  const answer = hash === null ? { offers: [] } : await listOffers(token.signal);
  assertActive(token);
  if ("refused" in answer) return;
  useOffers.setState({ seen: hash, received: answer.offers.filter((offer) => offer.to === userId) });
}

/**
 * Joining a household, leaving one or being removed (SPEC 12.13) changes the
 * Kiler the server shows this person, and the probe says which. The device
 * lets the one it held go — its rows, and what waited to go into it, which
 * the server now refuses — and pulls the new one from the start. Stamping a
 * stale write into the new Kiler instead would merge two homes by name.
 */
async function switchPantry(sqlite: LocalDatabase, from: string, to: string, userId: string, token: SessionEpochToken): Promise<void> {
  await withTransaction(async () => {
    assertActive(token);
    for (const table of PANTRY) {
      // A bare DELETE empties the table without the update hook, so Kiler's
      // live query would never hear its rows went (SQLite 3.54).
      await sqlite.runAsync(`DELETE FROM ${table} WHERE true`);
      for (const queue of ["outbox", "sync_dead_letters"]) await sqlite.runAsync(`DELETE FROM ${queue} WHERE table_name = ?`, [table]);
    }
    await sqlite.runAsync("DELETE FROM sync_state WHERE table_name IN (?, ?) OR table_name LIKE ?", [...PANTRY, `${HELD_PANTRY}%`]);
    await sqlite.runAsync("INSERT INTO sync_state (table_name, last_pulled_at) VALUES (?, ?)", [HELD_PANTRY + to, nowIso()]);
    // A household its owner deleted leaves no membership behind to say so.
    if (from !== userId) await dropList(sqlite, from);
  });
}

async function pullAll(supabase: SupabaseClient, userId: string, token: SessionEpochToken): Promise<void> {
  const sqlite = await getSqliteAsync();
  assertActive(token);
  // Asked even by a device that has never pulled: it says which Kiler to pull.
  const probe = await fetchServerHeads(supabase, token);
  let pantry = (await heldPantry(userId)).id;
  if (probe?.home && probe.home !== pantry) {
    await switchPantry(sqlite, pantry, probe.home, userId, token);
    pantry = probe.home;
  }
  await followOffers(probe?.offers, userId, token);
  const stored = await sqlite.getAllAsync<{ table_name: string; last_pulled_at: string }>("SELECT table_name, last_pulled_at FROM sync_state");
  const cursors = new Map(stored.map((row) => [row.table_name, parsePullCursor(row.last_pulled_at)]));
  const cursorFor = (table: SyncedTableName) => cursors.get(table) ?? parsePullCursor(null);
  // Merged parents first, so a pull cut short never leaves a child ahead of its list.
  const pending = TABLES.filter((table) => !(probe?.heads.has(table) && cursorIsAtServerHead(cursorFor(table), probe.heads.get(table) ?? null)));
  const pages = prefetch(pending, cursorFor, supabase, token);
  for (const table of pending) {
    await pullTable(supabase, table, cursorFor(table), PANTRY.has(table) ? pantry : userId, token, pages.get(table)!);
  }
  // Every row is now the server's, except one with an edit still to send,
  // which the pull skipped, or refused and held to retry: its table stays
  // unpulled until that edit is sent or let go.
  await sqlite.runAsync(
    "DELETE FROM sync_state WHERE table_name LIKE ? AND substr(table_name, ?) NOT IN (SELECT table_name FROM outbox UNION SELECT table_name FROM sync_dead_letters)",
    [`${UNPULLED}%`, UNPULLED.length + 1],
  );
}

/** The tables a list's membership opens, with the column that names the list. */
const LIST_SCOPED: readonly (readonly [SyncedTableName, string])[] = [
  ["lists", "id"],
  ["list_members", "list_id"],
  ["shops", "list_id"],
  ["items", "list_id"],
  ["wishes", "list_id"],
  ["wish_links", "list_id"],
];
const FETCHED = "list:";

/**
 * Joining and leaving (SPEC 1.2). A list shared with this person has rows
 * older than every cursor here, so a membership seen for the first time
 * fetches its list whole, once per device. A membership ended — left, or
 * removed by the owner — drops the list from the device, with whatever was
 * still to send for it, since the server will take none of it.
 */
async function followMemberships(supabase: SupabaseClient, userId: string, token: SessionEpochToken): Promise<void> {
  const sqlite = await getSqliteAsync();
  if (membershipsSweptFor !== userId) {
    await sweepMemberships(sqlite, supabase, userId, token);
    membershipsSweptFor = userId;
  }
  const mine = await sqlite.getAllAsync<{ list_id: string; deleted_at: string | null }>(
    "SELECT list_id, deleted_at FROM list_members WHERE user_id = ? AND role <> 'owner'",
    [userId],
  );
  const fetched = new Set(
    (await sqlite.getAllAsync<{ table_name: string }>("SELECT table_name FROM sync_state WHERE table_name LIKE ?", [`${FETCHED}%`])).map((row) => row.table_name),
  );
  for (const { list_id: list, deleted_at: left } of mine) {
    assertActive(token);
    if (left) {
      await forgetList(sqlite, list);
    } else if (!fetched.has(FETCHED + list)) {
      const tables = LIST_SCOPED.map(([table]) => table);
      const pages = prefetch(tables, () => FROM_START, supabase, token, list);
      for (const table of tables) await pullTable(supabase, table, FROM_START, userId, token, pages.get(table)!, list);
      await sqlite.runAsync("INSERT OR REPLACE INTO sync_state (table_name, last_pulled_at) VALUES (?, ?)", [FETCHED + list, nowIso()]);
    }
  }
}

/** Once a session: the sweep costs a request that the 30 s poll need not repeat. */
let membershipsSweptFor: string | null = null;

/**
 * An account deleted takes its lists and memberships with it by cascade: hard
 * deletes, which no keyset pull ever sees. So the memberships the server still
 * holds are asked for whole, and one this device holds that is gone from it
 * goes here too — the person's own drops its list, as a removal does; another's
 * leaves the members sheet.
 */
async function sweepMemberships(sqlite: LocalDatabase, supabase: SupabaseClient, userId: string, token: SessionEpochToken): Promise<void> {
  const { data, error } = await supabase.from("list_members").select("id").limit(SWEEP_LIMIT).abortSignal(token.signal);
  if (error) throw new Error(`memberships: ${error.message}`);
  const held = new Set((data as { id: string }[]).map((row) => row.id));
  // A page that may not be all of them proves nothing gone.
  if (held.size >= SWEEP_LIMIT) return;
  assertActive(token);
  const local = await sqlite.getAllAsync<{ id: string; list_id: string; user_id: string; role: string }>("SELECT id, list_id, user_id, role FROM list_members");
  for (const row of local) {
    if (held.has(row.id)) continue;
    if (row.user_id === userId && row.role !== "owner") await forgetList(sqlite, row.list_id);
    else await sqlite.runAsync("DELETE FROM list_members WHERE id = ?", [row.id]);
  }
}

function forgetList(sqlite: LocalDatabase, list: string): Promise<void> {
  return withTransaction(() => dropList(sqlite, list));
}

/** `forgetList` inside a transaction already open. */
async function dropList(sqlite: LocalDatabase, list: string): Promise<void> {
  for (const [table, column] of LIST_SCOPED) {
    await sqlite.runAsync(`DELETE FROM ${table} WHERE ${column} = ?`, [list]);
    for (const queue of ["outbox", "sync_dead_letters"]) {
      await sqlite.runAsync(`DELETE FROM ${queue} WHERE table_name = ? AND json_extract(payload, '$.${column}') = ?`, [table, list]);
    }
  }
  await sqlite.runAsync("DELETE FROM sync_state WHERE table_name = ?", [FETCHED + list]);
}

/**
 * A list deleted a week ago goes from the device with its items, shops and
 * wishes, which stayed live under it and out of every read. Never one whose
 * tombstone is still to send or was set aside: the server holds it live, and
 * the device would forget it before saying so.
 */
async function purgeDeletedLists(): Promise<void> {
  const sqlite = await getSqliteAsync();
  const gone = await sqlite.getAllAsync<{ id: string }>(
    `SELECT id FROM lists WHERE deleted_at IS NOT NULL AND deleted_at < ?
       AND NOT EXISTS (SELECT 1 FROM outbox WHERE table_name = 'lists' AND row_id = lists.id)
       AND NOT EXISTS (SELECT 1 FROM sync_dead_letters WHERE table_name = 'lists' AND row_id = lists.id)`,
    [new Date(Date.now() - PURGE_AFTER_MS).toISOString()],
  );
  for (const { id } of gone) await forgetList(sqlite, id);
}

export const { flushOutbox, scheduleSync, startSyncSession, stopSyncSession, syncNow } = scheduler({
  push: pushOutbox,
  pull: pullAll,
  async settle(supabase, userId, token) {
    await followMemberships(supabase, userId, token);
    assertActive(token);
    await settleArrivals(userId);
    await keepMemberName();
    await purgeDeletedLists();
    await fetchMissingPhotos(supabase, token.signal);
    await sweepUnnamedPhotos(supabase, token.signal);
  },
  started(userId) {
    membershipsSweptFor = null;
    setActor(userId);
    changeProbeUnavailable = false;
  },
  stopped() {
    setActor(null);
    forgetOffers();
  },
});

/**
 * What joining a household brings: the person's own Kiler as the server holds
 * it once this device has sent and pulled, or null when it could not. The join
 * empties that Kiler on the server, so a count missing what another device of
 * theirs stocked would lose it. Twice, because a run already in flight may
 * have pulled before that device's write landed.
 */
export async function pantryToBring(userId: string): Promise<PantryItem[] | null> {
  await syncNow(userId);
  return (await syncNow(userId)) ? readPantry() : null;
}
