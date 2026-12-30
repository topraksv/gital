/**
 * Gital's keys beside the kit's (`src/kit/data/settings.ts`): the name a shared list's other members see (SPEC 1.4),
 * and the order of the person's lists (SPEC 1.1). Frozen is SPEC 9.1, a device's last sign-in SPEC 9.4.
 */

import { getSqliteAsync } from "../kit/db/client";
import { editRow, findRow, nowIso, writeRows, type RowSnapshot, type RowWrite } from "../kit/db/mutations";
import { actingUser } from "../parts/write-parts";
import { LIST_ORDER } from "../domain/lists";
import { keepName, memberNameOf, writeMemberName } from "../kit/data/member-name";
import { settingId, settingWrite, writeSetting, type Setting } from "../kit/data/settings";

export * from "../kit/data/settings";
export { memberNameOf };

const RESTOCK_ASIDE = "restock_aside:";
/**
 * The newest this many stay: the server takes a setting of 10,000 characters
 * at most, and an entry is a name of up to 60 and its time. One dropped was
 * put aside longest ago, and may be offered again.
 */
export const RESTOCK_ASIDE_MAX = 80;

/** The restock offers put aside on a list (SPEC 2.7): when, by folded name. */
export function restockAsideOf(all: readonly Setting[], listId: string): Map<string, string> {
  const value = all.find(({ key }) => key === RESTOCK_ASIDE + listId)?.value;
  return new Map(value == null ? [] : Object.entries(JSON.parse(value) as Record<string, string>));
}

/** Read inside the write, so another device's dismissal that synced meanwhile is kept. */
export const putRestockAside = (listId: string, key: string) =>
  writeRows(async () => {
    const there = await findRow("settings", await settingId(RESTOCK_ASIDE + listId));
    const was = there && there.deleted_at == null ? (JSON.parse(String(there.value)) as Record<string, string>) : {};
    const kept = Object.entries({ ...was, [key]: nowIso() })
      .sort(([, a], [, b]) => b.localeCompare(a))
      .slice(0, RESTOCK_ASIDE_MAX);
    return settingWrite(RESTOCK_ASIDE + listId, Object.fromEntries(kept));
  });

export const setListOrder = (ids: readonly string[]) => writeSetting(LIST_ORDER, ids);

export const setMemberName = (input: string) => writeMemberName(input, listRowsNamed);
export const keepMemberName = () => keepName(listRowsNamed);

async function listRowsNamed(name: string): Promise<RowWrite[]> {
  const sqlite = await getSqliteAsync();
  const mine = await sqlite.getAllAsync<RowSnapshot>("SELECT * FROM list_members WHERE user_id = ? AND deleted_at IS NULL", [actingUser()]);
  return mine.flatMap((row) => editRow("list_members", row, { name }));
}
