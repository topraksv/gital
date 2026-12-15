/**
 * Gital's part of the kit's write layer (`mutations.ts`): who writes from this
 * device, and who added and ticked a row (SPEC 1.5).
 */

import { getTableColumns } from "drizzle-orm";

import type { ExistingRow } from "../kit/db/mutations";
import { SYNCED_TABLES, type SyncedTableName } from "./schema";

let actor: string | null = null;

/** Who writes from this device: the signed-in person, set by sync with its session. */
export function setActor(userId: string | null): void {
  actor = userId;
}

/** The signed-in person, or `null` on a device nobody has signed in to. */
export function actingUser(): string | null {
  return actor;
}

/**
 * Who added a row and who ticked it, stamped here rather than by each of the
 * many writes that add or tick, so none can forget. A live row keeps both
 * through an edit; a new or revived one keeps what it carries — a finished
 * shop's copy, an undo — and is otherwise the writer's. A tick made now is
 * the writer's, and taking it back leaves nobody.
 */
function stampActors(row: Record<string, unknown>, existing: ExistingRow | null): Record<string, unknown> {
  const live = existing != null && existing.deleted_at == null;
  const checkedAt = "checkedAt" in row ? row.checkedAt : (existing?.checked_at ?? null);
  let checkedBy: unknown = null;
  if (checkedAt != null) checkedBy = !live ? (row.checkedBy ?? actor) : existing.checked_at != null ? existing.checked_by : actor;
  return { ...row, addedBy: live ? existing.added_by : (row.addedBy ?? actor), checkedBy };
}

/** A row as `writeRows` stores it: with who added and ticked it, where the table says. */
export function shapeWrite(table: SyncedTableName, row: Record<string, unknown>, existing: ExistingRow | null): Record<string, unknown> {
  return "addedBy" in getTableColumns(SYNCED_TABLES[table]) ? stampActors(row, existing) : row;
}

/** A written row as it is stored, for an undo to check nothing changed since: as written. */
export const asStored = (_table: SyncedTableName, row: Record<string, unknown>) => row;

/** No column is the server's to stamp. */
export const SERVER_STAMPED = [] as const;

/** A row an undone write made, as its tombstone keeps it: whole. */
export const unmade = (_table: SyncedTableName, row: Record<string, unknown>) => row;

/** Every write set aside asks for the person. */
export const ASKS_THE_PERSON = "1";

/** Tables the device keeps beside the synced ones, emptied with them. */
export const LOCAL_TABLES = ["photos"] as const;

/** The column naming whose row it is, for a write to refuse another's: none, as a device holds one account's rows. */
export const OWNER_COLUMN: string | null = null;
