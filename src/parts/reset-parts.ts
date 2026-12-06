/** Gital's parts of a data reset (SPEC 9.1), for the kit's `reset.ts`. */

import type { SyncedTableName } from "./schema";
import { tr } from "../i18n/tr";
import { heldPantry } from "../data/pantry";
import type { ResetParts } from "../kit/data/reset";

export const RESET_SCOPES = ["lists", "history", "wishes", "products", "sets", "pantry"] as const;
export type ResetScope = (typeof RESET_SCOPES)[number];

/**
 * A list someone else owns is theirs, and so are its rows and its history: a
 * member who resets lets none of it go, or an editor would empty the owner's
 * list for everyone. Leaving is how a member lets a list go.
 */
const THEIRS = "SELECT list_id FROM list_members WHERE user_id = ? AND role <> 'owner'";
const LIST_COLUMN: Partial<Record<SyncedTableName, string>> = { lists: "id", items: "list_id", shops: "list_id", wishes: "list_id", wish_links: "list_id" };

const SHOP_LISTS = "SELECT id FROM lists WHERE kind = 'shop'";
const WISH_LISTS = "SELECT id FROM lists WHERE kind = 'wish'";

/**
 * Each part's tables and which of their rows. A list's children are taken by
 * their list whether or not it is live: deleting a list leaves them, and a
 * reset that kept them would count what the person can no longer see.
 */
export const RESET_PARTS = {
  lists: [
    ["lists", "kind = 'shop'"],
    ["items", `list_id IN (${SHOP_LISTS})`],
    ["shops", `list_id IN (${SHOP_LISTS})`],
  ],
  history: [
    ["shops", "1"],
    ["items", "shop_id IS NOT NULL"],
  ],
  wishes: [
    ["lists", "kind = 'wish'"],
    ["wishes", `list_id IN (${WISH_LISTS})`],
    ["wish_links", `list_id IN (${WISH_LISTS})`],
  ],
  products: [["products", "1"]],
  sets: [
    ["sets", "1"],
    ["set_items", "1"],
  ],
  pantry: [
    ["pantry_items", "1"],
    ["pantry_moves", "1"],
  ],
} as const satisfies Record<ResetScope, ResetParts[string]>;

/** Keeps a table's rows to lists this person owns; `?` is the person. */
export function notTheirs(table: SyncedTableName): string {
  const column = LIST_COLUMN[table];
  return column ? ` AND ${column} NOT IN (${THEIRS})` : "";
}

/**
 * A household's Kiler (SPEC 12.13) is its owner's to reset, as a shared list
 * is: the owner's reset empties it for everyone, a member's leaves it alone.
 */
export async function heldScopes(me: string): Promise<readonly ResetScope[]> {
  return me && (await heldPantry(me)).id !== me ? ["pantry"] : [];
}

/** What a part this person cannot reset says instead of its own hint. */
export const HELD_HINT: Partial<Record<ResetScope, string>> = { pantry: tr.dataReset.pantryHousehold };

/** A shop says it was cleared, so no member's Kiler reads it as an undo and gives back what it brought; only shops have the column. */
export const tombstoneOf = (deletedAt: string) => ({ deletedAt, clearedAt: deletedAt });
