// Gital's side of the reminders (SPEC 12.1, 12.3, 7.5); the ringing is the kit's `tests/services/reminders.test.ts`.

import { beforeEach, describe, expect, it, vi } from "vitest";

const phone = vi.hoisted(() => ({
  stored: new Map<string, string>(),
  readFails: false,
  wishes: [] as { name: string; dueOn: string; boughtAt: null }[],
  pantry: [] as { name: string; expiresOn: string }[],
  purchases: [] as { name: string; quantityMilli: null; unit: null; boughtAt: string }[],
}));

vi.mock("../../src/kit/services/kv", () => ({
  kv: { get: async (key: string) => phone.stored.get(key) ?? null, set: async (key: string, value: string) => void phone.stored.set(key, value) },
}));
vi.mock("../../src/data/lists", () => ({
  readLists: async () => {
    if (phone.readFails) throw new Error("SQLITE_BUSY");
    return [{ id: "l", name: "Market", total: 3, inBasket: 1 }];
  },
}));
vi.mock("../../src/data/pantry", () => ({ readPantry: async () => phone.pantry, readLasted: async () => [] }));
vi.mock("../../src/data/shops", () => ({ readPurchases: async () => phone.purchases }));
vi.mock("../../src/data/items", () => ({ readItems: async () => [] }));
vi.mock("../../src/data/settings", () => ({ readSettings: async () => [], restockAsideOf: () => new Map() }));
vi.mock("../../src/data/wishes", () => ({ readDueWishes: async () => phone.wishes }));

const { REMINDER_PARTS, dropNotices } = await import("../../src/parts/reminder-parts");
const { readReminderPreferences, saveShoppingDay } = await import("../../src/services/reminder-preferences");
const { saveRemindersOn } = await import("../../src/kit/services/reminder-switch");
const { addDaysISO, todayISO } = await import("../../src/kit/domain/dates");

beforeEach(() => {
  phone.readFails = false;
  phone.wishes = [];
  phone.pantry = [];
  phone.purchases = [];
  phone.stored.clear();
});

describe("the reminders' preferences", () => {
  it("read back the switch, and a shopping day only whole and in range", async () => {
    expect((await readReminderPreferences()).on).toBe(false);
    await saveRemindersOn(true);
    for (const [weekday, hour, minute] of [[0, 0, 0], [6, 23, 59]] as const) {
      await saveShoppingDay({ weekday, hour, minute });
      expect(await readReminderPreferences()).toEqual({ on: true, day: { weekday, hour, minute } });
    }
    for (const stored of ["{", "", ...[[-1, 0, 0], [7, 0, 0], [0, -1, 0], [0, 24, 0], [0, 0, -1], [0, 0, 60], [0.5, 0, 0], [0, 23]].map(([weekday, hour, minute]) => JSON.stringify({ weekday, hour, minute }))]) {
      phone.stored.set("gital.reminders.day", stored);
      expect((await readReminderPreferences()).day).toBeNull();
    }
    await saveShoppingDay(null);
    expect(phone.stored.get("gital.reminders.day")).toBe("");
  });
});

describe("the plan", () => {
  it("says the shopping day with what is left to buy, and opens Listeler", async () => {
    await saveShoppingDay({ weekday: 6, hour: 10, minute: 0 });
    const [first] = await REMINDER_PARTS.plan(null);
    expect(first).toMatchObject({ title: "Bugün alışveriş günü", body: "Market: 2 ürün", data: { route: { pathname: "/" } } });
    expect(REMINDER_PARTS.route(first!.data)).toEqual({ pathname: "/" });
    expect(REMINDER_PARTS.channel).toBe("Hatırlatıcılar");
  });

  it("says a pantry date, a wish's date and a product run out, each in its own words", async () => {
    phone.pantry = [{ name: "Yoğurt", expiresOn: addDaysISO(todayISO(), 3) }];
    phone.wishes = [{ name: "Kahve makinesi", dueOn: addDaysISO(todayISO(), 3), boughtAt: null }];
    // Bought weekly, last three days ago: run out within the plan's horizon.
    phone.purchases = [3, 10, 17].map((back) => ({ name: "Süt", quantityMilli: null, unit: null, boughtAt: new Date(Date.now() - back * 86_400_000).toISOString() }));
    const said = (await REMINDER_PARTS.plan(null)).map(({ title, body }) => `${title} — ${body}`);
    expect(said).toEqual(
      expect.arrayContaining(["Son kullanma tarihi — Yoğurt için yarın son gün.", "İstek tarihi — Kahve makinesi için yarın son gün.", "Süt bitmiş olabilir — Market listesine eklemek ister misin?"]),
    );
  });

  it("fails whole when the lists cannot be read, so the kit keeps yesterday's", async () => {
    phone.readFails = true;
    await expect(REMINDER_PARTS.plan(null)).rejects.toThrow("SQLITE_BUSY");
  });
});

describe("a price drop", () => {
  it("is said with the wish, the shop and both prices, and opens İstekler", () => {
    const drop = { wishName: "Kulaklık", url: "https://www.trendyol.com/x/p-1", fromMinor: 100000, toMinor: 90000 };
    expect(dropNotices([drop])).toEqual([{ title: "Kulaklık ucuzladı", body: "Trendyol: ₺1.000,00 → ₺900,00", data: { route: { pathname: "/wishes" } } }]);
  });
});
