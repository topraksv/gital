/**
 * Gital's keys beside the kit's (`src/kit/data/settings.ts`): the name a shared list's other members see (SPEC 1.4),
 * and the order of the person's lists (SPEC 1.1). Frozen is SPEC 9.1, a device's last sign-in SPEC 9.4.
 */

import { getSqliteAsync } from "../kit/db/client";
import { editRow, findRow, nowIso, writeRows, type RowSnapshot, type RowWrite } from "../kit/db/mutations";
import { actingUser } from "../parts/write-parts";
import { LIST_ORDER } from "../domain/lists";
import { nameFrom } from "../kit/domain/names";
import { settingId, settingWrite, writeSetting, type Setting } from "../kit/data/settings";

export * from "../kit/data/settings";

const MEMBER_NAME = "member_name";
const RESTOCK_ASIDE = "restock_aside:";
/**
 * The newest this many stay: the server takes a setting of 10,000 characters
 * at most, and an entry is a name of up to 60 and its time. One dropped was
 * put aside longest ago, and may be offered again.
 */
export const RESTOCK_ASIDE_MAX = 80;

/** The name this person joins and invites under, once they have given one. */
export function memberNameOf(all: readonly Setting[]): string | null {
  const value = all.find(({ key }) => key === MEMBER_NAME)?.value;
  return value == null ? null : (JSON.parse(value) as string);
}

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

/**
 * The name, and every shared list's row that shows it: a member row keeps the
 * name it was made with, so a correction that stopped at the setting would
 * never reach the others. The server lets a person change only their own
 * (`guard_list_member`), which is all this writes.
 */
export async function setMemberName(input: string): Promise<void> {
  const name = nameFrom(input);
  if (name == null) throw new Error("A member needs a name");
  await writeRows(async () => [...(await settingWrite(MEMBER_NAME, name)), ...(await rowsRenamed(name))]);
}

async function rowsRenamed(name: string): Promise<RowWrite[]> {
  const sqlite = await getSqliteAsync();
  const mine = await sqlite.getAllAsync<RowSnapshot>("SELECT * FROM list_members WHERE user_id = ? AND deleted_at IS NULL", [actingUser()]);
  return mine.flatMap((row) => editRow("list_members", row, { name }));
}

/**
 * After a pull, the person's member rows are brought to the name the setting
 * holds. A row the server made meanwhile — the owner's, by sharing, or a join
 * on another device — arrives with the old name, and a device behind on a
 * rename sends the old name back when it marks a list seen, since an edit
 * sends the whole row. Sending `seen_at` alone was rejected: the outbox keeps
 * only a row's newest event, which would drop an earlier edit's columns.
 */
export const keepMemberName = () =>
  writeRows(async () => {
    const there = await findRow("settings", await settingId(MEMBER_NAME));
    return there && there.deleted_at == null ? rowsRenamed(JSON.parse(String(there.value)) as string) : [];
  });
