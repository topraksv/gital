/**
 * Sync (SPEC 10.2, 10.3, 12.9) end to end: two devices of one person, each a
 * real SQLite database under the real migrations and write layer, through the
 * shipped engine, against `fake-cloud.ts` — which keeps the server's clock,
 * its delete generations and its row rules. Only the network is a stand-in.
 *
 * The rule the outbox keeps: a row leaves it only when the server
 * has said it has it, under the session that sent it.
 */

import { readFileSync } from "node:fs";
import type { DatabaseSync } from "node:sqlite";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FakeCloud } from "./fake-cloud";

const harness = vi.hoisted(() => ({ db: null as DatabaseSync | null, cloud: null as unknown as { client(): unknown }, version: "1.4.1", kv: new Map<string, string>(), update: "SELECT 1" }));

vi.mock("../../src/kit/db/client", async () => {
  const { sqliteClientMock } = await import("../helpers");
  return sqliteClientMock(() => harness.db!);
});
vi.mock("expo-crypto", async () => (await import("../helpers")).expoCryptoMock);
// The update's own migration is the test's; what `migrateDb` does after any is the code's.
vi.mock("../../src/db/migrations/migrations", () => ({ default: { journal: { entries: [{ idx: 0, when: 1, tag: "update" }] }, migrations: { get m0000() { return harness.update; } } } }));
vi.mock("../../src/kit/sync/supabase", () => ({ getSupabase: () => harness.cloud.client() }));
vi.mock("../../src/kit/services/kv", () => ({
  kv: {
    get: async (key: string) => harness.kv.get(key) ?? null,
    set: async (key: string, value: string) => void harness.kv.set(key, value),
    remove: async (key: string) => void harness.kv.delete(key),
  },
}));
vi.mock("expo-constants", () => ({
  default: {
    get expoConfig() {
      return { version: harness.version };
    },
  },
}));

const { addEntries, addScanned, deleteItems, readItems, toggleChecked, updateItem } = await import("../../src/data/items");
const { createList, deleteLists, editList, readLists } = await import("../../src/data/lists");
const { readProducts, setStarred } = await import("../../src/data/products");
const { readPantry, stockPantry } = await import("../../src/data/pantry");
const { parseEntry } = await import("../../src/domain/items");
const { addWish, readCollections, readWishes, saveWish } = await import("../../src/data/wishes");
const { finishShop, readPurchases, readShops, reopenShop, setShopReceipt, setShopTotal } = await import("../../src/data/shops");
const { countDataReset, resetData } = await import("../../src/kit/data/reset");
/** Whoever this device acts for at the moment, as the reset screen passes its signed-in person. */
const acting = () => actingUser() ?? "";
const { readPhoto } = await import("../../src/kit/data/photos");
const { RESTOCK_ASIDE_MAX, isFrozen, keepMemberName, memberNameOf, putRestockAside, readSettings, restockAsideOf, setAccountFrozen, setListOrder, setMemberName } = await import("../../src/data/settings");
const { pendingOutboxCount } = await import("../../src/kit/db/mutations");
const { actingUser } = await import("../../src/parts/write-parts");
const { leaveList, markSeen, readFresh, readMembers, readPlaces, readSharedLists, readShoppingTicks, removeMember, roleOf, rowPeople, setMemberRole } = await import(
  "../../src/data/members"
);
const {
  acceptInvite,
  answerOffer,
  createInvite,
  inviteToList,
  offerList,
  peekInvite,
  useOffers,
} = await import("../../src/sync/sharing");
const { flushOutbox, pantryToBring, startSyncSession, stopSyncSession, syncNow } = await import("../../src/sync/engine");
const { dismissDeadLetter, readDeadLetters, retryDeadLetter } = await import("../../src/kit/sync/dead-letters");
const { purgeOwnPhotos, unsentPhotoCount } = await import("../../src/kit/sync/photos");
const { useSyncStatus } = await import("../../src/kit/sync/status");
const { tr } = await import("../../src/i18n/tr");
const { migratedDatabase } = await import("../helpers");
const { change } = await import("../item-helpers");
const { migrateDb } = await import("../../src/kit/db/migrate");
const { deterministicId, naturalKeys } = await import("../../src/db/ids");

const USER = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

let cloud: FakeCloud;
let devices: { A: DatabaseSync; B: DatabaseSync; C: DatabaseSync; D: DatabaseSync };
/** A and B are one person's two devices; C and D another person's. */
const OWNER_OF = { A: USER, B: USER, C: OTHER, D: OTHER } as const;

/** Work on one device, its sync session open for the length of it, as the app holds one while signed in. */
async function on<T>(device: keyof typeof devices, work: () => Promise<T>): Promise<T> {
  harness.db = devices[device];
  cloud.user = signedIn = OWNER_OF[device];
  startSyncSession(signedIn);
  try {
    return await work();
  } finally {
    await stopSyncSession();
  }
}

let signedIn = USER;
const sync = () => syncNow(signedIn);
const add = async (listId: string, ...names: string[]) => (await addEntries(listId, names.map((name) => ({ name, quantityMilli: null, unit: null })))).ids;
const names = async (listId: string) => (await readItems(listId)).map((item) => item.name).sort();
const lists = async () => (await readLists()).map((list) => list.name);
const serverRow = (table: string, id: string) => cloud.rows(table).find((row) => row.id === id);
/** A JPEG as far as its first bytes go, which is as far as anything here reads. */
const JPEG = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).toString("base64")}`;
const scan = (listId: string, name: string) => addScanned(listId, { name, note: null, photo: { data: JPEG, thumb: JPEG } });
const itemNamed = async (listId: string, name: string) => (await readItems(listId)).find((item) => item.name === name)!;
const memberId = async (listId: string, userId: string) => (await readMembers(listId)).find((member) => member.userId === userId)!.id;
async function invite(listId: string, role: "editor" | "viewer", name: string) {
  const made = await createInvite(listId, role, name);
  if ("refused" in made) throw new Error(made.refused);
  return made.token;
}
/** A build before 0021: it pulled the shop without the receipt's column, and the update adds it empty. */
async function downgradeTo0020() {
  devices.B.exec("ALTER TABLE shops DROP COLUMN photo_id");
  harness.update = readFileSync("src/db/migrations/0021_shop_receipt.sql", "utf8");
  await migrateDb();
}

beforeEach(() => {
  cloud = new FakeCloud();
  cloud.user = USER;
  harness.cloud = cloud;
  harness.version = "1.4.1";
  harness.update = "SELECT 1";
  devices = { A: migratedDatabase(), B: migratedDatabase(), C: migratedDatabase(), D: migratedDatabase() };
  useSyncStatus.getState().set({ state: "idle", error: null, lastSyncAt: null });
});

describe("two devices of one person", () => {
  it("brings the lists, what is on them and the person's products from one to the other", async () => {
    const listId = await on("A", async () => {
      const id = await createList("Market");
      await add(id, "süt", "elma");
      await setStarred("süt", true);
      expect(await sync()).toBe(true);
      expect(await pendingOutboxCount(), "what the server acknowledged has left the outbox").toBe(0);
      return id;
    });
    expect(cloud.rows("products").map((row) => row.user_id), "a personal row is keyed by its person").toEqual([USER]);
    expect(serverRow("lists", listId)?.owner_id).toBe(USER);

    await on("B", async () => {
      expect(await sync()).toBe(true);
      expect(await lists()).toEqual(["Market"]);
      expect(await names(listId)).toEqual(["elma", "süt"]);
      expect(await readProducts()).toMatchObject([{ name: "süt", starred: true }]);
      expect(useSyncStatus.getState()).toMatchObject({ state: "idle", error: null });
      expect(useSyncStatus.getState().lastSyncAt).not.toBeNull();
    });
  });

  it("carries a frozen account to the person's other device, and its reopening back", async () => {
    await on("A", async () => {
      await setAccountFrozen(true);
      await sync();
    });
    expect(cloud.rows("settings").map((row) => row.user_id), "a setting is the person's own").toEqual([USER]);
    await on("B", async () => {
      await sync();
      expect(isFrozen(await readSettings())).toBe(true);
      await setAccountFrozen(false);
      await sync();
    });
    await on("A", async () => {
      await sync();
      expect(isFrozen(await readSettings())).toBe(false);
    });
  });

  it("puts a product added again, on a device that never saw it bought, back on the list", async () => {
    const listId = await on("A", async () => {
      const id = await createList("Market");
      await sync();
      return id;
    });
    await on("B", sync);
    await on("A", async () => {
      const [item] = await add(listId, "süt");
      await toggleChecked(item!);
      await finishShop(listId);
      await sync();
      expect(await names(listId)).toEqual([]);
    });
    await on("B", async () => {
      await add(listId, "süt");
      await sync();
      expect(await names(listId), "B's add is not lost to A's older finish").toEqual(["süt"]);
      expect(await pendingOutboxCount()).toBe(0);
    });
    await on("A", async () => {
      await sync();
      expect(await names(listId)).toEqual(["süt"]);
    });
  });

  it("keeps the second buy of a product added again over a tick from a device that never saw it", async () => {
    const listId = await on("A", async () => {
      const id = await createList("Market");
      await sync();
      return id;
    });
    await on("B", sync);
    const itemId = await on("A", async () => {
      const [item] = await add(listId, "süt");
      await toggleChecked(item!);
      await finishShop(listId);
      await sync();
      return item!;
    });
    await on("B", async () => {
      await add(listId, "süt");
      await sync();
    });
    // A takes B's add, and with it the day B made it.
    await on("A", sync);
    await on("B", async () => {
      await toggleChecked(itemId);
      await finishShop(listId);
      await sync();
    });
    await on("A", async () => {
      await toggleChecked(itemId);
      await sync();
      expect(await names(listId), "a tick is an edit, not an add").toEqual([]);
    });
    expect(serverRow("items", itemId)?.deleted_at).not.toBeNull();
  });

  it("brings a shop both devices finished offline home once (SPEC 12.9)", async () => {
    const listId = await on("A", async () => {
      const id = await createList("Market");
      const [item] = await add(id, "süt");
      await toggleChecked(item!);
      await sync();
      return id;
    });
    await on("B", sync);
    const once = await on("A", async () => {
      await finishShop(listId);
      return readPantry();
    });
    expect(once).toMatchObject([{ name: "süt" }]);
    await on("B", async () => {
      await finishShop(listId);
      await sync();
    });
    await on("A", async () => {
      await sync();
      expect(await readPantry()).toEqual(once);
    });
    await on("B", async () => {
      await sync();
      expect(await readPantry()).toEqual(once);
    });
    expect(cloud.rows("pantry_moves")).toHaveLength(1);
  });

  it("asks only whether anything moved when nothing did", async () => {
    await on("A", async () => {
      await add(await createList("Market"), "süt");
      await sync();
      cloud.requests.length = 0;
      await sync();
    });
    expect(cloud.requests).toEqual(["rpc sync_cursors"]);
  });
});

/** A's list with two things on it, and C's own, synced before any invitation, so C's cursors are past A's rows. */
async function sharedMarket(role: "editor" | "viewer" = "editor"): Promise<string> {
  const listId = await on("A", async () => {
    const id = await createList("Market");
    await add(id, "süt", "elma");
    await sync();
    return id;
  });
  await on("C", async () => {
    await createList("Kendi");
    await sync();
  });
  const token = await on("A", async () => {
    return invite(listId, role, "Ömer");
  });
  await on("C", async () => {
    expect(await acceptInvite(token, "Deniz")).toEqual({ listId });
    await sync();
  });
  return listId;
}

describe("two people sharing a list", () => {
  it("invites at once to a list the server holds, and sends a list made a moment ago first", async () => {
    await on("A", async () => {
      const sent = vi.fn(sync);
      const synced = await createList("Market");
      await sync();
      expect(await inviteToList(synced, "editor", "Ömer", sent)).toHaveProperty("token");
      expect(sent).not.toHaveBeenCalled();
      const fresh = await createList("Ev");
      expect(await inviteToList(fresh, "editor", "Ömer", sent)).toHaveProperty("token");
      expect(sent).toHaveBeenCalledTimes(1);
    });
  });

  // Why the shops stores watch `items` (`src/data/hooks.ts`): here a shop
  // arrives before what it bought, each table in its own write.
  it("brings a co-member's shop before the items it bought", async () => {
    const listId = await sharedMarket();
    await on("A", async () => {
      const sut = await itemNamed(listId, "süt");
      await updateItem(sut.id, change("süt", { priceMinor: 4590 }));
      await finishShop(listId);
      await sync();
    });
    await on("C", async () => {
      const release = cloud.hold("select items");
      const run = sync();
      await vi.waitFor(() => expect(cloud.requests).toContain("select items"));
      await vi.waitFor(async () => expect(await readShops()).toHaveLength(1));
      expect(await readShops(), "the shop is in, its items are not").toMatchObject([{ bought: 0, spentMinor: null }]);
      // The screen's change listener and this trigger hear the same update hook.
      devices.C.exec("CREATE TEMP TABLE told (id TEXT); CREATE TEMP TRIGGER tell AFTER UPDATE ON shops BEGIN INSERT INTO told VALUES (new.id); END;");
      release();
      await run;
      expect(await readShops()).toMatchObject([{ bought: 1, spentMinor: 4590 }]);
      expect(devices.C.prepare("SELECT id FROM told").all(), "the shops screen hears its items land").toHaveLength(1);
    });
  });

  it("brings a shared list, and everything already on it, to the person who joins", async () => {
    const listId = await sharedMarket();
    await on("C", async () => {
      expect((await lists()).sort()).toEqual(["Kendi", "Market"]);
      expect(await names(listId)).toEqual(["elma", "süt"]);
      expect((await readMembers(listId)).map((member) => [member.name, member.role])).toEqual([["Ömer", "owner"], ["Deniz", "editor"]]);
    });
  });

  it("carries a tick from one person's phone to the other's, with whose it was", async () => {
    const listId = await sharedMarket();
    await on("C", async () => {
      await toggleChecked((await itemNamed(listId, "süt")).id);
      await sync();
    });
    await on("A", async () => {
      await sync();
      const milk = await itemNamed(listId, "süt");
      expect(milk.checkedAt).not.toBeNull();
      expect(serverRow("items", milk.id)?.checked_by).toBe(OTHER);
    });
  });

  it("reads who is shopping from the others' ticks on open items, with the name they gave (SPEC 1.6)", async () => {
    const listId = await sharedMarket();
    await on("C", async () => {
      await toggleChecked((await itemNamed(listId, "süt")).id);
      await sync();
    });
    await on("A", async () => {
      await sync();
      await toggleChecked((await itemNamed(listId, "elma")).id);
      expect((await readShoppingTicks(USER)).map(({ listId: list, by, name }) => [list, by, name]), "one's own tick is not another shopper").toEqual([[listId, OTHER, "Deniz"]]);
      await finishShop(listId);
      expect(await readShoppingTicks(USER), "a finished shop takes its ticks off the list").toEqual([]);
    });
  });

  it("lets the list go from the device of a member the owner removed, with what it had queued for it", async () => {
    const listId = await sharedMarket();
    await on("A", async () => {
      await sync();
      await removeMember(await memberId(listId, OTHER));
      await sync();
    });
    await on("C", async () => {
      await add(listId, "yağ");
      await sync();
      expect(await lists()).toEqual(["Kendi"]);
      expect(await readItems(listId)).toEqual([]);
      expect(await pendingOutboxCount()).toBe(0);
      expect(await readDeadLetters(), "a list it cannot reach leaves nothing to retry").toEqual([]);
    });
  });

  it("lets the list go from the device of a member who leaves, and tells the owner", async () => {
    const listId = await sharedMarket();
    await on("C", async () => {
      await leaveList(listId, OTHER);
      await sync();
      expect(await lists()).toEqual(["Kendi"]);
    });
    await on("A", async () => {
      await sync();
      expect((await readMembers(listId)).map((member) => member.role)).toEqual(["owner"]);
    });
  });

  it("sends a leave made while a sync runs before it lets the list go", async () => {
    const listId = await sharedMarket();
    await on("C", async () => {
      await sync();
      const release = cloud.hold("rpc sync_cursors");
      const run = sync();
      await vi.waitFor(() => expect(cloud.requests.at(-1)).toBe("rpc sync_cursors"));
      await leaveList(listId, OTHER);
      release();
      await run;
      await sync();
      expect(await lists()).toEqual(["Kendi"]);
    });
    await on("A", async () => {
      await sync();
      expect((await readMembers(listId)).map((member) => member.role)).toEqual(["owner"]);
    });
  });

  it("fetches a joined list on the joiner's other device too", async () => {
    const listId = await on("A", async () => {
      const id = await createList("Market");
      await add(id, "süt", "elma");
      await sync();
      return id;
    });
    // Its cursors past A's rows before the invitation, as a device in use would be.
    await on("D", async () => {
      await add(await createList("Ev"), "su");
      await sync();
    });
    const made = await on("A", () => createInvite(listId, "editor", "Ömer"));
    await on("C", async () => {
      await acceptInvite("token" in made ? made.token : "", "Deniz");
      await sync();
    });
    await on("D", async () => {
      await sync();
      expect((await lists()).sort()).toEqual(["Ev", "Market"]);
      expect(await names(listId)).toEqual(["elma", "süt"]);
    });
  });

  it("fetches the list again when a member who left is invited back", async () => {
    const listId = await sharedMarket();
    await on("C", async () => {
      await leaveList(listId, OTHER);
      await sync();
    });
    const token = await on("A", async () => {
      const made = await createInvite(listId, "viewer", "Ömer");
      return "token" in made ? made.token : "";
    });
    await on("C", async () => {
      expect(await acceptInvite(token, "Deniz")).toEqual({ listId });
      await sync();
      expect(await names(listId)).toEqual(["elma", "süt"]);
      expect((await readMembers(listId)).find((member) => member.userId === OTHER)?.role).toBe("viewer");
    });
  });

  it("lets the owner make a viewer an editor, whose writes then land", async () => {
    const listId = await sharedMarket("viewer");
    await on("A", async () => {
      await sync();
      await setMemberRole(await memberId(listId, OTHER), "editor");
      await sync();
    });
    await on("C", async () => {
      await sync();
      await add(listId, "yağ");
      await sync();
      expect(await readDeadLetters()).toEqual([]);
    });
    expect(cloud.rows("items").map((row) => row.name)).toContain("yağ");
  });

  it("marks a list the person only views, since the server refuses an item sent there", async () => {
    const listId = await sharedMarket("viewer");
    const views = async () => (await readLists()).map(({ name, viewer }) => [name, viewer]).sort();
    await on("C", async () => {
      expect(await views()).toEqual([["Kendi", false], ["Market", true]]);
      const kendi = (await readLists()).find((list) => list.name === "Kendi")!.id;
      const [yag] = await add(kendi, "yağ");
      await updateItem(yag!, change("Yağ"), { listId, keep: false });
      await sync();
      expect(await readDeadLetters()).toMatchObject([{ tableName: "items", reason: "refused" }]);
    });
    await on("A", async () => {
      await sync();
      await setMemberRole(await memberId(listId, OTHER), "editor");
      await sync();
    });
    await on("C", async () => {
      await sync();
      expect(await views()).toEqual([["Kendi", false], ["Market", false]]);
    });
  });

  it("marks a wish collection the person only views, so a pasted link is not sent there", async () => {
    const collection = await on("A", async () => {
      const id = await createList("Hediyeler", "wish");
      await sync();
      return id;
    });
    const token = await on("A", async () => {
      return invite(collection, "viewer", "Ömer");
    });
    await on("C", async () => {
      await acceptInvite(token, "Deniz");
      await sync();
      expect(await readCollections()).toMatchObject([{ name: "Hediyeler", viewer: true }]);
    });
  });

  it("leaves nothing to do for a list the person never joined", async () => {
    await on("A", async () => {
      const listId = await createList("Market");
      await leaveList(listId, USER);
      expect(await pendingOutboxCount()).toBe(1);
    });
  });

  it("knows each person's part in a list: the owner's until someone else's row says otherwise", async () => {
    const listId = await sharedMarket("viewer");
    await on("A", async () => {
      expect(roleOf([], USER)).toBe("owner");
      await sync();
      expect(roleOf(await readMembers(listId), USER)).toBe("owner");
    });
    await on("C", async () => {
      await sync();
      expect(roleOf(await readMembers(listId), OTHER)).toBe("viewer");
    });
  });

  it("brings home to each member's pantry what that member ticked, once, and takes it back with the shop", async () => {
    const listId = await sharedMarket();
    const tick = async (name: string) => toggleChecked((await itemNamed(listId, name)).id);
    const pantry = async () => (await readPantry()).map((item) => item.name);
    await on("C", async () => {
      await tick("elma");
      await sync();
    });
    const shopId = await on("A", async () => {
      await sync();
      await tick("süt");
      const finished = await finishShop(listId);
      expect(finished?.stocked).toBe(1);
      expect(await pantry()).toEqual(["süt"]);
      await sync();
      return finished!.id;
    });
    await on("C", async () => {
      await sync();
      expect(await pantry()).toEqual(["elma"]);
      await sync();
      expect((await readPantry()).map((item) => [item.name, item.quantityMilli])).toEqual([["elma", 1000]]);
    });
    await on("A", async () => {
      await sync();
      await reopenShop(shopId);
      await sync();
    });
    await on("C", async () => {
      await sync();
      expect(await pantry()).toEqual([]);
    });
    // The shop comes home after its arrival went: on one clock, a millisecond later.
    await new Promise((resolve) => setTimeout(resolve, 2));
    await on("A", async () => {
      await sync();
      await finishShop(listId);
      await sync();
      expect(await pantry()).toEqual(["süt"]);
    });
    await on("C", async () => {
      await sync();
      await sync();
      expect((await readPantry()).map((item) => [item.name, item.quantityMilli])).toEqual([["elma", 1000]]);
      // Emptied by hand, the pantry stays empty: the shop is still there, and still recent.
      await resetData(["pantry"], acting());
      await sync();
      await sync();
      expect(await pantry()).toEqual([]);
      // And what comes home next counts from nothing.
      const kendi = (await readLists()).find((list) => list.name === "Kendi")!.id;
      await add(kendi, "elma");
      await toggleChecked((await readItems(kendi))[0]!.id);
      await finishShop(kendi);
      expect((await readPantry()).map((item) => [item.name, item.quantityMilli])).toEqual([["elma", 1000]]);
      await sync();
      expect((await readPantry()).map((item) => [item.name, item.quantityMilli]), "and the next sync does not bring the emptied ones back").toEqual([["elma", 1000]]);
    });
    // A shop finished and taken back before C's device ever saw it home was never home to bring in.
    await on("A", async () => {
      await sync();
      await add(listId, "pirinç");
      await sync();
    });
    await on("C", async () => {
      await sync();
      await tick("pirinç");
      await sync();
    });
    await on("A", async () => {
      await sync();
      await reopenShop((await finishShop(listId))!.id);
      await sync();
    });
    await on("C", async () => {
      await sync();
      expect(await pantry(), "one sync, so a Kiler row made for it would still be there").toEqual(["elma"]);
    });
  });

  it("keeps in each member's Kiler what a shop brought when its owner clears the history", async () => {
    const listId = await sharedMarket();
    await on("C", async () => {
      await toggleChecked((await itemNamed(listId, "elma")).id);
      await sync();
    });
    await on("A", async () => {
      await sync();
      await finishShop(listId);
      await sync();
    });
    await on("C", async () => {
      await sync();
      await sync();
      expect((await readPantry()).map((item) => item.name)).toEqual(["elma"]);
    });
    await on("A", async () => {
      await resetData(["history"], acting());
      await sync();
    });
    await on("C", async () => {
      await sync();
      await sync();
      expect((await readPantry()).map((item) => item.name), "clearing history is no undo").toEqual(["elma"]);
    });
  });

  it("resets only what is the person's own: a list someone else owns, and its history, stay theirs", async () => {
    const listId = await sharedMarket();
    await on("A", async () => {
      await sync();
      await toggleChecked((await itemNamed(listId, "süt")).id);
      await finishShop(listId);
      await sync();
    });
    await on("C", async () => {
      await sync();
      expect(await countDataReset(["lists", "history"], acting())).toBe(1);
      await resetData(["lists", "history"], acting());
      await sync();
      expect(await lists()).toEqual(["Market"]);
      expect(await readDeadLetters()).toEqual([]);
    });
    await on("A", async () => {
      await sync();
      expect(await names(listId)).toEqual(["elma"]);
      expect(await readShops()).toHaveLength(1);
    });
  });

  it("resets only the person's own wishes: a collection someone else owns keeps its wishes and links", async () => {
    const collection = await on("A", async () => {
      const id = await createList("Hediyeler", "wish");
      const wish = await addWish(id, "kulaklık");
      await saveWish(wish, { name: "kulaklık", note: "", priority: 0, estimateMinor: null, dueOn: null, links: [{ url: "https://example.com/k", priceMinor: null }] });
      await sync();
      return id;
    });
    await on("C", async () => {
      await createList("Kendi");
      await sync();
    });
    const token = await on("A", async () => {
      return invite(collection, "editor", "Ömer");
    });
    await on("C", async () => {
      await acceptInvite(token, "Deniz");
      await sync();
      expect(await countDataReset(["wishes"], acting())).toBe(0);
      await resetData(["wishes"], acting());
      await sync();
      expect(await readDeadLetters()).toEqual([]);
    });
    await on("A", async () => {
      await sync();
      expect((await readWishes(collection)).map((wish) => [wish.name, wish.links.length])).toEqual([["Kulaklık", 1]]);
    });
  });

  it("keeps live the lists a person shares with someone, and only while both are in them", async () => {
    const listId = await sharedMarket();
    await on("A", async () => {
      await sync();
      await createList("Kendi");
      expect(await readSharedLists(USER)).toEqual([listId]);
    });
    await on("C", async () => {
      await sync();
      expect(await readSharedLists(OTHER)).toEqual([listId]);
      await leaveList(listId, OTHER);
      expect(await readSharedLists(OTHER)).toEqual([]);
    });
  });

  it("marks what the other person added since the last look as new, counts it on the card, and lets it go once seen", async () => {
    const listId = await sharedMarket();
    await on("A", async () => {
      await sync();
      // Before a first look nothing is new: joining brings a whole list, none of it news.
      expect(await readFresh(USER)).toEqual([]);
      await markSeen(listId, USER);
      await sync();
      // One device's clock stands in for two: an addition in the look's own millisecond is not after it.
      await new Promise((resolve) => setTimeout(resolve, 2));
    });
    await on("C", async () => {
      await sync();
      await add(listId, "yağ");
      await toggleChecked((await itemNamed(listId, "süt")).id);
      await sync();
    });
    await on("A", async () => {
      await sync();
      expect(await readFresh(USER)).toEqual([{ listId, count: 1 }]);
      const members = await readMembers(listId);
      const people = Object.fromEntries((await readItems(listId)).map((item) => [item.name, rowPeople(item, members, USER)]));
      expect(people).toEqual({
        yağ: { fresh: true, added: "D", checked: null },
        süt: { fresh: false, added: "Ö", checked: "D" },
        elma: { fresh: false, added: "Ö", checked: null },
      });
      await markSeen(listId, USER);
      expect(await readFresh(USER)).toEqual([]);
      expect(rowPeople(await itemNamed(listId, "yağ"), await readMembers(listId), USER).fresh).toBe(false);
      await sync();
    });
    await on("C", async () => {
      // What the person added is never new to them, what came before a first look is not news,
      // and a list nobody shares shows nobody.
      expect(await readFresh(OTHER)).toEqual([]);
      const elma = await itemNamed(listId, "elma");
      expect(rowPeople(elma, await readMembers(listId), OTHER)).toEqual({ fresh: false, added: "Ö", checked: null });
      const kendi = (await readLists()).find((list) => list.name === "Kendi")!.id;
      await add(kendi, "un");
      expect(rowPeople((await readItems(kendi))[0]!, await readMembers(kendi), OTHER)).toEqual({ fresh: false, added: null, checked: null });
      await markSeen(kendi, OTHER);
      expect(await pendingOutboxCount()).toBe(1);
    });
  });

  it("tells who added and ticked a row, and what is new since a look, by the rule alone", () => {
    const look = "2026-01-02T00:00:00.000Z";
    const members = [
      { id: "m1", userId: "me", role: "owner", name: "Ömer", seenAt: look },
      { id: "m2", userId: "you", role: "editor", name: "Deniz", seenAt: null },
    ] as const;
    const row = (addedBy: string | null, createdAt = "2026-01-03", checkedBy: string | null = null) => ({ addedBy, checkedBy, createdAt });
    expect(rowPeople(row("you", undefined, "me"), members, "me")).toEqual({ fresh: true, added: "D", checked: "Ö" });
    for (const [item, who] of [[row("you", look), "me"], [row("me"), "me"], [row(null), "me"]] as const) expect(rowPeople(item, members, who).fresh).toBe(false);
    for (const [people, who] of [[members, "stranger"], [members.slice(1), "you"]] as const) expect(rowPeople(row("you"), people, who)).toEqual({ fresh: false, added: null, checked: null });
  });

  it("remembers the name the other members see, on every device", async () => {
    await on("A", async () => {
      expect(memberNameOf(await readSettings())).toBeNull();
      await setMemberName("  Ömer  ");
      await setMemberName("Ömer T.");
      expect(memberNameOf(await readSettings())).toBe("Ömer T.");
      // The keys every device and the server read the settings by.
      expect((await readSettings()).map(({ key }) => key)).toEqual(["member_name"]);
      expect(memberNameOf([{ key: "account_frozen", value: '"Ömer"' }])).toBeNull();
      expect(isFrozen([{ key: "member_name", value: "true" }])).toBe(false);
      await sync();
    });
    await on("B", async () => {
      await sync();
      expect(memberNameOf(await readSettings())).toBe("Ömer T.");
    });
    await expect(setMemberName("   ")).rejects.toThrow("A member needs a name");
  });

  it("brings the member rows to no name a deleted setting held", async () => {
    const listId = await sharedMarket();
    await on("C", async () => {
      await setMemberName("Betül");
      devices.C.prepare("UPDATE settings SET deleted_at = '2030-01-01T00:00:00.000Z'").run();
      devices.C.prepare("UPDATE list_members SET name = 'Deniz' WHERE user_id = ?").run(OTHER);
      await keepMemberName();
      expect((await readMembers(listId)).map(({ name }) => name)).toEqual(["Ömer", "Deniz"]);
    });
  });

  it("keeps the person's own order of their lists, on every device", async () => {
    const order = await on("A", async () => {
      const market = await createList("Market");
      const bakkal = await createList("Bakkal");
      const before = (await readLists()).map((list) => list.id);
      await setListOrder([...before].reverse());
      expect((await readLists()).map((list) => list.id)).toEqual([...before].reverse());
      expect([market, bakkal]).toContain(before[0]);
      await sync();
      return [...before].reverse();
    });
    await on("B", async () => {
      await sync();
      expect((await readLists()).map((list) => list.id)).toEqual(order);
    });
  });

  it("keeps what each device put aside, and only the newest the server can hold", async () => {
    const listId = "019f6bba-2c65-7ea8-a6c9-96d891155e0a";
    await on("A", async () => {
      await putRestockAside(listId, "süt");
      await sync();
    });
    await on("B", async () => {
      await sync();
      await putRestockAside(listId, "elma");
      expect([...restockAsideOf(await readSettings(), listId).keys()].sort(), "read inside the write").toEqual(["elma", "süt"]);
      expect(restockAsideOf(await readSettings(), "another list").size).toBe(0);
      expect((await readSettings()).map(({ key }) => key)).toEqual([`restock_aside:${listId}`]);
      // A setting deleted is nothing put aside: the next one starts over.
      devices.B.prepare("UPDATE settings SET deleted_at = '2030-01-01T00:00:00.000Z'").run();
      await putRestockAside(listId, "un");
      expect([...restockAsideOf(await readSettings(), listId).keys()]).toEqual(["un"]);

      vi.useFakeTimers({ toFake: ["Date"] });
      try {
        for (let at = 0; at <= RESTOCK_ASIDE_MAX; at++) {
          vi.setSystemTime(new Date(Date.UTC(2030, 0, 1, 0, 0, at)));
          await putRestockAside(listId, `ürün ${at}`);
        }
      } finally {
        vi.useRealTimers();
      }
      const aside = restockAsideOf(await readSettings(), listId);
      expect(aside.size).toBe(RESTOCK_ASIDE_MAX);
      expect(aside.has("ürün 0"), "the oldest goes").toBe(false);
      expect(aside.get(`ürün ${RESTOCK_ASIDE_MAX}`)).toBe("2030-01-01T00:01:20.000Z");
    });
  });

  it("carries a corrected name to every list the person already shares", async () => {
    const listId = await sharedMarket();
    await on("C", async () => {
      await setMemberName("Betül");
      await sync();
    });
    await on("A", async () => {
      await sync();
      expect((await readMembers(listId)).map(({ name }) => name)).toEqual(["Ömer", "Betül"]);
      // The owner's own row too: it is what an invitation shows as who invited.
      await setMemberName("Toprak");
      await sync();
    });
    await on("C", async () => {
      await sync();
      expect((await readMembers(listId)).map(({ name }) => name)).toEqual(["Toprak", "Betül"]);
      // The person screen's one read: their place in each list, by list.
      expect((await readPlaces(USER)).map(({ listId: list, role, name }) => [list, role, name])).toEqual([[listId, "owner", "Toprak"]]);
    });
  });

  it("brings back a name a device behind on the rename sent old", async () => {
    const listId = await sharedMarket();
    await on("D", () => sync());
    await on("C", async () => {
      await setMemberName("Betül");
      await sync();
    });
    // D still holds the row as "Deniz", and marking the list seen sends it whole.
    await on("D", async () => {
      await markSeen(listId, OTHER);
      await sync();
      await sync();
    });
    await on("A", async () => {
      await sync();
      expect((await readMembers(listId)).map(({ name }) => name)).toEqual(["Ömer", "Betül"]);
    });
  });

  it("says why an invitation could not be made", async () => {
    const listId = await on("A", () => createList("Market"));
    await on("A", async () => {
      await sync();
      cloud.failures.push({ message: "TypeError: Failed to fetch" }, { message: "boom", code: "XX000" });
      expect(await createInvite(listId, "editor", "Ömer")).toEqual({ refused: tr.sync.errNetwork });
      expect(await createInvite(listId, "editor", "Ömer")).toEqual({ refused: tr.sharing.errGeneric });
    });
    harness.cloud = { client: () => null };
    expect(await acceptInvite("a".repeat(64), "Deniz")).toEqual({ refused: tr.auth.errNotConfigured });
  });

  it("refuses an invitation that is spent, and one that only the owner could make", async () => {
    const listId = await sharedMarket();
    await on("C", async () => {
      expect(await createInvite(listId, "editor", "Deniz")).toEqual({ refused: tr.sharing.errNotOwner });
      expect(await acceptInvite("0".repeat(64), "Deniz")).toEqual({ refused: tr.sharing.errInvite });
    });
  });
});

describe("an offer in the app (SPEC 1.4)", () => {
  const received = () => useOffers.getState().received;

  /** Market shared between A and C, and A's Ev, made a moment ago, offered to C, who has not synced since. */
  async function offeredHome(role: "editor" | "viewer" = "viewer"): Promise<string> {
    await sharedMarket();
    return on("A", async () => {
      const id = await createList("Ev");
      const sent = vi.fn(sync);
      expect(await offerList(id, OTHER, role, "Ömer", sent)).toEqual({ offered: true });
      expect(sent, "the list goes to the server first").toHaveBeenCalledTimes(1);
      return id;
    });
  }

  it("reaches the person with their next sync, and brings the list once they accept", async () => {
    const home = await offeredHome();
    await on("C", async () => {
      expect(received()).toEqual([]);
      await sync();
      expect(received()).toEqual([{ listId: home, listName: "Ev", kind: "shop", role: "viewer", fromName: "Ömer", to: OTHER }]);
      expect(await answerOffer(home, true, "Deniz")).toEqual({ listId: home });
      expect(received(), "gone at once, not at the next sync").toEqual([]);
      await sync();
      expect(received()).toEqual([]);
      expect((await lists()).sort()).toEqual(["Ev", "Kendi", "Market"]);
      expect((await readMembers(home)).map((member) => [member.name, member.role])).toEqual([["Ömer", "owner"], ["Deniz", "viewer"]]);
    });
    await on("A", async () => {
      // A's device has not synced C in yet, so its screen still offers.
      expect(await offerList(home, OTHER, "editor", "Ömer", sync), "told who is in, not that a link expired").toEqual({ refused: tr.sharing.errAlreadyIn });
    });
  });

  it("asks for the offers only when they change, and forgets them with the session", async () => {
    const home = await offeredHome();
    await on("C", async () => {
      await sync();
      cloud.requests.length = 0;
      await sync();
      expect(cloud.requests).toEqual(["rpc sync_cursors"]);
    });
    await on("C", async () => expect(received(), "a new session starts empty").toEqual([]));
    await on("A", async () => {
      await sync();
      expect(received(), "the one who offered has nothing waiting").toEqual([]);
      expect(await offerList(home, OTHER, null, "Ömer", sync)).toEqual({ offered: true });
    });
    await on("C", async () => {
      await sync();
      expect(received(), "withdrawn").toEqual([]);
    });
  });

  it("tries again at the next sync when the offers do not arrive", async () => {
    await offeredHome();
    await on("C", async () => {
      const release = cloud.hold("rpc sync_cursors");
      const run = sync();
      await vi.waitFor(() => expect(cloud.requests.at(-1)).toBe("rpc sync_cursors"));
      cloud.failures.push({ message: "TypeError: fetch failed" });
      release();
      await run;
      expect(received()).toEqual([]);
      await sync();
      expect(received()).toHaveLength(1);
    });
  });

  it("leaves a refused answer waiting", async () => {
    await sharedMarket();
    await on("A", async () => expect(await offerList(USER, OTHER, "editor", "Ömer", sync)).toEqual({ offered: true }));
    await on("C", async () => {
      await sync();
      expect(await answerOffer(USER, true, "Deniz"), "a version that cannot ask what to bring is told to update").toEqual({ refused: tr.sharing.errUpdate });
      expect(received().map((offer) => offer.kind)).toEqual(["pantry"]);
      expect(await answerOffer(USER, true, "Deniz", [])).toEqual({ listId: USER });
      await sync();
      expect(received()).toEqual([]);
    });
  });
});

describe("a household Kiler (SPEC 12.13)", () => {
  const stock = (text: string) => stockPantry(parseEntry(text));
  const pantry = async () => (await readPantry()).map((item) => `${item.name} ${item.quantityMilli}`).sort();

  /**
   * A's Kiler and C's own, each synced, and D (C's other device) holding C's
   * own; then A invites, C looks at the link and joins, bringing theirs or not.
   */
  async function household(bring: boolean): Promise<void> {
    await on("A", async () => {
      await stock("2 lt süt");
      await sync();
    });
    await on("C", async () => {
      await stock("1 lt süt, ekmek");
      await sync();
    });
    await on("D", sync);
    const token = await on("A", async () => {
      return invite(USER, "editor", "Ömer");
    });
    await on("C", async () => {
      expect(await peekInvite(token)).toEqual({ kind: "pantry", name: "Kiler", inviter: "Ömer" });
      expect(await peekInvite("0".repeat(64)), "a link that leads nowhere").toBeNull();
      expect(await acceptInvite(token, "Deniz"), "a version that cannot ask what to bring is told to update").toEqual({ refused: tr.sharing.errUpdate });
      expect(await acceptInvite(token, "Deniz", bring ? await readPantry() : [])).toEqual({ listId: USER });
      await sync();
    });
  }

  it("lets the person who joins bring what they have, and their other device follows", async () => {
    await household(true);
    await on("C", async () => expect(await pantry()).toEqual(["Ekmek 1000", "Süt 3000"]));
    await on("D", async () => {
      await sync();
      expect(await pantry()).toEqual(["Ekmek 1000", "Süt 3000"]);
      await stock("yağ");
      await sync();
    });
    await on("A", async () => {
      await sync();
      expect(await pantry(), "a member's arrival lands in the owner's Kiler").toEqual(["Ekmek 1000", "Süt 3000", "Yağ 1000"]);
    });
  });

  /** C ticks elma on A's Market, and A finishes the shop. */
  async function tickedElma(listId: string): Promise<void> {
    await on("C", async () => {
      await toggleChecked((await itemNamed(listId, "elma")).id);
      await sync();
    });
    await on("A", async () => {
      await sync();
      await finishShop(listId);
      await sync();
    });
  }

  it("joins empty: the joiner's own Kiler goes, and a shop they shared before brings nothing in", async () => {
    await tickedElma(await sharedMarket());
    await on("C", async () => {
      await sync();
      expect(await pantry(), "C's tick came home to C's own Kiler").toEqual(["elma 1000"]);
    });
    await household(false);
    await on("C", async () => {
      await sync();
      expect(await pantry()).toEqual(["Süt 2000"]);
    });
  });

  it("sets aside what a device sent into the Kiler it no longer holds, and lets it go at the switch", async () => {
    await household(true);
    await on("D", async () => {
      await stock("un");
      await sync();
      expect(await pantry()).toEqual(["Ekmek 1000", "Süt 3000"]);
      expect(await readDeadLetters()).toEqual([]);
      expect(await pendingOutboxCount()).toBe(0);
    });
    expect(cloud.rows("pantry_items").filter((row) => row.name === "Un")).toEqual([]);
  });

  it("sends what a member did just before leaving, then starts them empty, without the household's ticks", async () => {
    const listId = await sharedMarket();
    await household(true);
    await tickedElma(listId);
    await on("C", async () => {
      await sync();
      expect(await pantry(), "C's tick came home to the household").toContain("elma 1000");
      await stock("çay");
      await leaveList(USER, OTHER);
      await sync();
      expect(await pantry()).toEqual([]);
      await sync();
      expect(await pantry(), "a shop from the household's days stays the household's").toEqual([]);
    });
    await on("A", async () => {
      await sync();
      expect(await pantry()).toContain("Çay 1000");
    });
  });

  it("empties the Kiler of a member the owner removes, on every device", async () => {
    await household(true);
    await on("A", async () => {
      await sync();
      await removeMember(await memberId(USER, OTHER));
      await sync();
    });
    for (const device of ["C", "D"] as const) {
      await on(device, async () => {
        await sync();
        expect(await pantry()).toEqual([]);
      });
    }
  });

  it("leaves the household alone when a member resets their Kiler", async () => {
    await household(true);
    await on("C", async () => {
      expect(await countDataReset(["pantry"], acting())).toBe(0);
      await resetData(["pantry"], acting());
      await sync();
      expect(await pantry()).toEqual(["Ekmek 1000", "Süt 3000"]);
    });
  });

  it("lets nobody in a household open another", async () => {
    await household(false);
    await on("C", async () => {
      expect(await createInvite(OTHER, "editor", "Deniz")).toEqual({ refused: tr.sharing.errOtherHousehold });
    });
  });
});

describe("what the server will not take", () => {
  it("pulls every table when the server cannot say what moved, and keeps its place when a pull fails", async () => {
    await on("A", async () => {
      await createList("Market");
      await sync();
      cloud.requests.length = 0;
      cloud.failures.push({ message: "Could not find the function public.sync_cursors", code: "PGRST202" });
      expect(await sync()).toBe(true);
      expect(await sync()).toBe(true);
      expect(cloud.requests.filter((request) => request === "rpc sync_cursors"), "asked once this session").toHaveLength(1);
    });
    await on("A", async () => {
      cloud.failures.push({ message: "canceling statement due to statement timeout", code: "57014" });
      expect(await sync(), "a probe that fails otherwise fails the sync").toBe(false);
    });
    await on("B", async () => {
      cloud.failures.push({ message: "canceling statement due to statement timeout", code: "57014" });
      expect(await sync()).toBe(false);
      expect(await readLists()).toEqual([]);
      expect(await sync()).toBe(true);
      expect(await lists()).toEqual(["Market"]);
    });
    await on("B", async () => {
      // The pull skips what has not moved, so this session's one request for memberships is the sweep's.
      cloud.failOn.set("select list_members", { message: "Failed to fetch" });
      expect(await sync(), "a membership sweep that fails fails the sync").toBe(false);
      expect(useSyncStatus.getState(), "with the server's own words, not a read of its empty answer").toMatchObject({ state: "error", error: tr.sync.errNetwork });
      expect(await sync()).toBe(true);
    });
    // The probe answered otherwise than a server of this build does: no rows at all names no head, so no table is skipped.
    const real = cloud.client();
    const answering = (answer: (rows: Record<string, unknown>[] | null) => unknown) => {
      harness.cloud = {
        client: () => ({
          ...real,
          rpc: (name: string, args?: Record<string, unknown>) =>
            name === "sync_cursors" ? { abortSignal: async (signal: AbortSignal) => { const reply = await real.rpc(name, args).abortSignal(signal); return { ...reply, data: answer(reply.data as Record<string, unknown>[]) }; } } : real.rpc(name, args),
        }),
      };
    };
    answering(() => null);
    await on("B", async () => {
      cloud.requests.length = 0;
      expect(await sync()).toBe(true);
      expect(cloud.requests).toContain("select lists");
    });
    // A Kiler named by something that is no id is no Kiler to move to.
    answering((rows) => rows!.map((row) => (row.table_name === "pantry_home" ? { ...row, max_id: "not-an-id" } : row)));
    await on("A", async () => {
      await stockPantry(parseEntry("2 lt süt"));
      expect(await sync()).toBe(true);
      expect((await readPantry()).map((item) => item.name), "the device's own Kiler stays").toEqual(["Süt"]);
    });
  });

  it("names a set-aside row by its name or its link, and has nothing to send for a table this build does not know", async () => {
    await on("A", async () => {
      const insert = devices.A.prepare(
        "INSERT INTO sync_dead_letters (outbox_id, table_name, row_id, payload, reason, quarantined_at) VALUES (?, ?, ?, ?, ?, '2026-09-27T00:00:00.000Z')",
      );
      insert.run(1, "wish_links", "019f6bba-2c65-7ea8-a6c9-96d891155e04", '{"url":"https://example.com/a"}', "refused");
      insert.run(2, "baskets", "019f6bba-2c65-7ea8-a6c9-96d891155e05", '{"name":5}', "invalid_row");
      const letters = await readDeadLetters();
      expect(letters.map((letter) => letter.subject)).toEqual(["https://example.com/a", null]);
      expect(await retryDeadLetter(letters[1]!.id)).toBe("unsupported");
    });
  });

});

describe("the session", () => {
  it("waits twice as long after each failure, five minutes at most", async () => {
    // Written before the clock is held, so its own sync, soon after, is not one of the tries.
    await on("A", () => createList("Market"));
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      await on("A", async () => {
        for (let n = 0; n < 7; n++) cloud.failures.push({ message: "Failed to fetch" });
        expect(await sync()).toBe(false);
        // Each try spends one failure; the next is due only once its wait has passed.
        for (const [at, wait] of [5000, 10_000, 20_000, 40_000, 80_000, 160_000, 300_000].entries()) {
          await vi.advanceTimersByTimeAsync(wait - 1);
          expect(cloud.failures).toHaveLength(6 - at);
          await vi.advanceTimersByTimeAsync(1);
        }
        await vi.waitFor(() => expect(useSyncStatus.getState().state).toBe("idle"));
        expect(await pendingOutboxCount()).toBe(0);
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("flushes the outbox without pulling, for a sign-out, and sends a photo its row went up without", async () => {
    await on("A", async () => {
      await scan(await createList("Market"), "süt");
      await sync();
      // As a purge that removed it leaves a photo: named by a row the server holds, and unsent.
      devices.A.prepare("UPDATE photos SET uploaded_at = NULL").run();
      cloud.objects.clear();
      cloud.requests.length = 0;
      await createList("Pazar");
      expect(await unsentPhotoCount()).toBe(1);
      await flushOutbox(USER);
      expect([await pendingOutboxCount(), await unsentPhotoCount()]).toEqual([0, 0]);
      expect(cloud.objects.size).toBe(2);
      expect(cloud.requests.filter((request) => request.startsWith("select") || request.startsWith("rpc"))).toEqual([]);
    });
  });
});

describe("photos", () => {
  it("forgets, a week on, a deleted list with what stayed under it", async () => {
    const listId = await on("A", async () => {
      const id = await createList("Market");
      await addEntries(id, [{ name: "süt", quantityMilli: null, unit: null }]);
      await sync();
      await deleteLists([id]);
      return id;
    });
    await on("A", () => sync());
    expect(devices.A.prepare("SELECT id FROM items WHERE list_id = ?").all(listId), "kept within the week").toHaveLength(1);
    devices.A.prepare("UPDATE lists SET deleted_at = ?").run(new Date(Date.now() - 8 * 86_400_000).toISOString());
    await on("A", () => sync());
    expect(devices.A.prepare("SELECT id FROM items WHERE list_id = ?").all(listId)).toEqual([]);
    expect(devices.A.prepare("SELECT id FROM lists WHERE id = ?").all(listId)).toEqual([]);
  });

  it("forgets the clue of a refused photo no row names any more", async () => {
    await on("A", async () => {
      const id = await createList("Market");
      await scan(id, "süt");
      cloud.failOn.set("upload", { message: "new row violates row-level security policy", status: 403 });
      await sync();
      expect(await readDeadLetters()).toHaveLength(1);
      await deleteItems([(await readItems(id))[0]!.id]);
      await sync();
      expect(await readDeadLetters(), "nothing left to ask the person about").toEqual([]);
      expect(await pendingOutboxCount(), "so sign-out does not wait on it").toBe(0);
    });
  });

  it("gives up a refused photo when its clue is dismissed, which lets the account freeze", async () => {
    await on("A", async () => {
      const id = await createList("Market");
      await scan(id, "süt");
      const photoId = (await readItems(id))[0]!.photoId!;
      cloud.failOn.set("upload", { message: "new row violates row-level security policy", status: 403 });
      await sync();
      const [letter] = await readDeadLetters();
      await dismissDeadLetter(letter!.id);
      expect((await pendingOutboxCount()) + (await unsentPhotoCount()), "nothing waits, so a freeze may go").toBe(0);
      expect(await readDeadLetters()).toEqual([]);
      expect(devices.A.prepare("SELECT data FROM photos WHERE id = ?").get(photoId), "kept on the device").toBeTruthy();
      const before = cloud.requests.length;
      await sync();
      expect(cloud.requests.slice(before).filter((request) => request.startsWith("upload")), "never offered again").toEqual([]);
    });
  });

  it("leaves a photo alone when the clue dismissed is another table's, and when none is left to dismiss", async () => {
    await on("A", async () => {
      const id = await createList("Market");
      await scan(id, "süt");
      const photoId = (await readItems(id))[0]!.photoId!;
      devices.A.prepare(
        "INSERT INTO sync_dead_letters (outbox_id, table_name, row_id, payload, reason, quarantined_at) VALUES (1, 'items', ?, '{}', 'refused', '2026-09-27T00:00:00.000Z')",
      ).run(photoId);
      const [letter] = await readDeadLetters();
      await dismissDeadLetter(letter!.id);
      expect(await readDeadLetters()).toEqual([]);
      expect(devices.A.prepare("SELECT uploaded_at FROM photos WHERE id = ?").get(photoId), "only a photo's own clue gives it up").toMatchObject({ uploaded_at: null });
      await expect(dismissDeadLetter(letter!.id), "a clue already gone is nothing to do").resolves.toBe(false);
    });
  });

  it("keeps the clue of a photo this device no longer holds", async () => {
    await on("A", async () => {
      devices.A.prepare(
        "INSERT INTO sync_dead_letters (outbox_id, table_name, row_id, payload, reason, quarantined_at) VALUES (1, 'photos', '019f6bba-2c65-7ea8-a6c9-96d891155e09', '{}', 'refused', '2026-09-27T00:00:00.000Z')",
      ).run();
      const [letter] = await readDeadLetters();
      expect(await retryDeadLetter(letter!.id)).toBe("missing");
      expect(await readDeadLetters(), "the only trace left").toHaveLength(1);
    });
  });

  it("sends a shop's receipt before the shop, and the other device fetches it", async () => {
    const { shopId, photoId } = await on("A", async () => {
      const id = await createList("Market");
      const [item] = await add(id, "süt");
      await toggleChecked(item!);
      await finishShop(id);
      const [shop] = await readShops();
      await setShopReceipt(shop!.id, { data: JPEG, thumb: JPEG });
      await sync();
      return { shopId: shop!.id, photoId: (await readShops())[0]!.receiptId! };
    });
    expect(cloud.requests.lastIndexOf(`upload ${photoId}/full.jpg`)).toBeLessThan(cloud.requests.lastIndexOf("upsert shops"));

    await on("B", async () => {
      await sync();
      expect(await readPhoto(photoId), `${shopId}'s receipt arrives`).toBe(JPEG);
    });
  });

});

describe("what one copy must not do to another's", () => {
  const pantry = async () => (await readPantry()).map((item) => `${item.name} ${item.quantityMilli}`).sort();

  it("joins a household with what the server holds of the joiner's Kiler, not this device's stale copy", async () => {
    await on("A", async () => {
      await stockPantry(parseEntry("2 lt süt"));
      await sync();
    });
    await on("C", async () => {
      await stockPantry(parseEntry("ekmek"));
      await sync();
    });
    await on("D", async () => {
      await sync();
      await stockPantry(parseEntry("yağ"));
      await sync();
    });
    const token = await on("A", async () => {
      return invite(USER, "editor", "Ömer");
    });
    await on("C", async () => {
      expect(await acceptInvite(token, "Deniz", (await pantryToBring(OTHER))!)).toEqual({ listId: USER });
      await sync();
      expect(await pantry(), "what D stocked and C had not pulled").toEqual(["Ekmek 1000", "Süt 2000", "Yağ 1000"]);
    });
    await on("D", async () => {
      cloud.failures.push({ message: "Failed to fetch" }, { message: "Failed to fetch" });
      expect(await pantryToBring(OTHER), "a copy that could not be brought up to date is not brought").toBeNull();
    });
  });

  it("keeps syncing after an account deletion that failed once its photo purge had run", async () => {
    const listId = await sharedMarket();
    await on("A", async () => {
      await scan(listId, "çay");
      await sync();
    });
    await on("C", async () => {
      await sync();
      await purgeOwnPhotos();
      await add(listId, "şeker");
      expect(await sync()).toBe(true);
    });
    expect(cloud.rows("items").map((row) => row.name)).toContain("şeker");
  });

  it("drops a membership the server no longer holds: the list from its member's device, the member from the owner's sheet", async () => {
    const listId = await sharedMarket();
    const names = async () => (await readMembers(listId)).map((member) => member.name);
    await on("A", async () => {
      await sync();
      expect(await names()).toEqual(["Ömer", "Deniz"]);
    });
    // `delete_own_account` hard-deletes, which no pull sees. A full page proves nothing gone; rows older than the cursor reach no pull.
    const page = cloud.tables.get("list_members")!;
    for (const [key, row] of page) if (row.user_id === OTHER) page.delete(key);
    const full = Array.from({ length: (await import("../../src/kit/sync/engine")).SWEEP_LIMIT }, (_, n) => `full-${n}`);
    for (const id of full) page.set(id, { id, user_id: OTHER, updated_at: "2000-01-01T00:00:00Z" });
    await on("C", async () => {
      await sync();
      expect(await lists(), "a full page drops nothing").toEqual(["Market", "Kendi"]);
    });
    for (const id of full) page.delete(id);
    await on("C", async () => {
      await sync();
      expect(await lists()).toEqual(["Kendi"]);
    });
    await on("A", async () => {
      await sync();
      expect(await names()).toEqual(["Ömer"]);
    });
  });

  it("keeps a finished shop's receipt and total when a device that never saw it finishes the same shop", async () => {
    const listId = await on("A", async () => {
      const id = await createList("Market");
      const [item] = await add(id, "süt");
      await toggleChecked(item!);
      await sync();
      return id;
    });
    await on("B", sync);
    const shopId = await on("A", async () => {
      await finishShop(listId);
      const [shop] = await readShops();
      await setShopReceipt(shop!.id, { data: JPEG, thumb: JPEG });
      await setShopTotal(shop!.id, 12_345);
      await sync();
      return shop!.id;
    });
    await on("B", async () => {
      await finishShop(listId);
      await sync();
    });
    expect(serverRow("shops", shopId)).toMatchObject({ total_minor: 12_345, photo_id: expect.any(String) });
  });

  it("shows what a device that never saw the Kiler reset brought home after it", async () => {
    await on("A", async () => {
      await stockPantry(parseEntry("süt"));
      await sync();
    });
    await on("B", sync);
    await on("A", async () => {
      await resetData(["pantry"], acting());
      await sync();
    });
    await on("B", async () => {
      await stockPantry(parseEntry("süt"));
      await sync();
      expect((await readPantry()).map((item) => item.name)).toEqual(["Süt"]);
    });
    await on("A", async () => {
      await sync();
      expect((await readPantry()).map((item) => item.name)).toEqual(["Süt"]);
    });
  });

  it("files what a device bought into a shop number another device finished and took back", async () => {
    const listId = await on("A", async () => {
      const id = await createList("Market");
      const [item] = await add(id, "süt");
      await toggleChecked(item!);
      await sync();
      return id;
    });
    await on("B", sync);
    await on("A", async () => {
      const finished = await finishShop(listId);
      await sync();
      await reopenShop(finished!.id);
      await sync();
    });
    await on("B", async () => {
      await finishShop(listId);
      await sync();
      expect((await readPurchases(listId)).map((bought) => bought.name)).toEqual(["süt"]);
    });
  });

  it("keeps that column unpulled while a refused edit of it waits to be retried", async () => {
    const shopId = await on("A", async () => {
      const id = await createList("Market");
      const [item] = await add(id, "süt");
      await toggleChecked(item!);
      await finishShop(id);
      const [shop] = await readShops();
      await sync();
      return shop!.id;
    });
    await on("B", async () => {
      await sync();
      await downgradeTo0020();
      expect(devices.B.prepare("SELECT table_name FROM sync_state WHERE table_name IN ('lists', 'shops')").all(), "only the table given a column is pulled again").toEqual([
        { table_name: "lists" },
      ]);
      devices.B.prepare("INSERT INTO sync_dead_letters (outbox_id, table_name, row_id, payload, reason, quarantined_at) VALUES (1, 'shops', ?, '{}', 'refused', ?)").run(shopId, new Date().toISOString());
      await sync();
      const marks = () => devices.B.prepare("SELECT table_name FROM sync_state WHERE table_name LIKE 'unpulled:%'").all();
      expect(marks(), "a retry would send the empty column").toEqual([{ table_name: "unpulled:shops" }]);
      await dismissDeadLetter((await readDeadLetters())[0]!.id);
      await sync();
      expect(marks()).toEqual([]);
    });
  });

  it("finishes a shop whose id another account claimed first in a list of its own", async () => {
    const [listId, itemId] = await on("A", async () => {
      const id = await createList("Market");
      const [item] = await add(id, "süt");
      await sync();
      return [id, item!] as const;
    });
    const claimed = await deterministicId(naturalKeys.shop(listId, 1));
    await on("C", async () => {
      const own = await createList("Kendi");
      await sync();
      const { error } = await cloud
        .client()
        .from("shops")
        .upsert([{ id: claimed, list_id: own, number: 1, finished_at: new Date().toISOString() }], { onConflict: "list_id,id" })
        .select()
        .abortSignal(new AbortController().signal);
      expect(error).toBeNull();
    });
    await on("A", async () => {
      await toggleChecked(itemId);
      await finishShop(listId);
      expect(await sync()).toBe(true);
      expect(await readDeadLetters()).toEqual([]);
    });
    expect(cloud.rows("shops").filter((row) => row.id === claimed).map((row) => row.list_id).sort()).toEqual(
      [listId, (cloud.rows("lists").find((row) => row.name === "Kendi")!.id as string)].sort(),
    );
  });

  it("keeps syncing when Storage refuses a photo for good", async () => {
    const listId = await sharedMarket();
    await on("C", async () => {
      await scan(listId, "çay");
      await sync();
      // A deletion that removed C's photos and then failed, after which A made C a viewer.
      await purgeOwnPhotos();
    });
    await on("A", async () => {
      await sync();
      await setMemberRole(await memberId(listId, OTHER), "viewer");
      await sync();
    });
    await on("C", async () => {
      const own = (await readLists()).find((list) => list.name === "Kendi")!.id;
      await add(own, "şeker");
      expect(await sync()).toBe(true);
      expect(await sync(), "and on the next run").toBe(true);
    });
    expect(cloud.rows("items").map((row) => row.name)).toContain("şeker");
  });

  it("keeps its own item where it is when a list it joined holds a copy of the id", async () => {
    const [mine, itemId] = await on("A", async () => {
      const id = await createList("Market");
      const [item] = await add(id, "süt");
      await sync();
      return [id, item!] as const;
    });
    const theirs = await on("C", async () => {
      const id = await createList("Kendi");
      await sync();
      const { error } = await cloud
        .client()
        .from("items")
        .upsert([{ id: itemId, list_id: id, name: "Süt", created_at: new Date().toISOString(), deleted_at: null, tombstone_version: 0 }], { onConflict: "list_id,id" })
        .select()
        .abortSignal(new AbortController().signal);
      expect(error).toBeNull();
      return invite(id, "editor", "Deniz");
    });
    await on("A", async () => {
      await acceptInvite(theirs, "Ömer");
      expect(await sync()).toBe(true);
      expect((await readItems(mine)).map((item) => item.id)).toEqual([itemId]);
    });
  });

  it("never lets a row naming a photo reach the server before the photo", async () => {
    const listId = await sharedMarket("viewer");
    await on("A", async () => {
      await editList(listId, { name: "Pazar", color: null, icon: null });
      const release = cloud.hold("upsert lists");
      const running = sync();
      await vi.waitFor(() => expect(cloud.requests).toContain("upsert lists"));
      await scan(listId, "çay");
      release();
      await running;
      expect(cloud.rows("items").filter((row) => row.photo_id != null), "written after the run began, it waits for the next").toEqual([]);
      await sync();
    });
    const named = cloud.rows("items").filter((row) => row.photo_id != null);
    expect(named, "the scanned row went up in the next run").toHaveLength(1);
    expect([...cloud.objects.keys()], "so its photo must be up too").toContain(`${String(named[0]!.photo_id)}/full.jpg`);
  });
});
