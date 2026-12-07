/**
 * The phone's reminder service (SPEC 12.1, 12.3) over a stubbed
 * `expo-notifications`: it asks permission only when switched on, schedules
 * only while on and allowed, and replaces the whole plan, never erasing
 * yesterday's reminders on a failed read.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

const calls = vi.hoisted(() => [] as string[]);
const taps = vi.hoisted(() => ({ last: null as unknown, cleared: 0, listener: null as ((response: unknown) => void) | null, removed: 0 }));
const phone = vi.hoisted(() => ({ ios: 0, channels: [] as unknown[], scheduled: [] as unknown[], handler: null as null | { handleNotification: () => Promise<unknown> }, granted: true, stored: new Map<string, string>(), readFails: false, wishes: [] as { name: string; dueOn: string; boughtAt: null }[] }));

const platform = vi.hoisted(() => ({ OS: "android" }));
const sent = vi.hoisted(() => [] as unknown[]);
vi.mock("react-native", () => ({ Platform: platform }));
vi.mock("expo-notifications", () => ({
  SchedulableTriggerInputTypes: { DATE: "date" },
  AndroidImportance: { DEFAULT: 3 },
  IosAuthorizationStatus: { DENIED: 1, AUTHORIZED: 2, PROVISIONAL: 3, EPHEMERAL: 4 },
  setNotificationHandler: (handler: typeof phone.handler) => void (phone.handler = handler),
  setNotificationChannelAsync: async (...channel: unknown[]) => void phone.channels.push(channel),
  getPermissionsAsync: async () => ({ granted: phone.granted, ios: { status: phone.ios } }),
  requestPermissionsAsync: async () => {
    calls.push("ask");
    return { granted: phone.granted };
  },
  cancelAllScheduledNotificationsAsync: async () => void calls.push("cancel"),
  DEFAULT_ACTION_IDENTIFIER: "expo.modules.notifications.actions.DEFAULT",
  getLastNotificationResponse: () => taps.last,
  clearLastNotificationResponse: () => {
    taps.cleared++;
    taps.last = null;
  },
  addNotificationResponseReceivedListener: (listener: (response: unknown) => void) => {
    taps.listener = listener;
    return { remove: () => void taps.removed++ };
  },
  scheduleNotificationAsync: async (request: { content: { title: string; body: string }; trigger: { type?: string } | null }) => {
    if (request.trigger?.type) phone.scheduled.push(request), calls.push(`${request.trigger.type}: ${request.content.title} — ${request.content.body}`);
    else sent.push(request);
  },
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
vi.mock("../../src/data/pantry", () => ({ readPantry: async () => [], readLasted: async () => [] }));
vi.mock("../../src/data/shops", () => ({ readPurchases: async () => [] }));
vi.mock("../../src/data/items", () => ({ readItems: async () => [] }));
vi.mock("../../src/data/settings", () => ({ readSettings: async () => [], restockAsideOf: () => new Map() }));
vi.mock("../../src/data/wishes", () => ({ readDueWishes: async () => phone.wishes }));

const { remindersAvailable, cancelReminders, disableReminders, enableReminders, followReminderTaps, notifyPriceDrops, remindersAllowed, replanReminders } = await import("../../src/services/reminders.native");
const { readReminderPreferences, saveRemindersOn, saveShoppingDay } = await import("../../src/services/reminder-preferences");
const { addDaysISO, todayISO } = await import("../../src/kit/domain/dates");

beforeEach(() => {
  calls.length = 0;
  sent.length = 0;
  platform.OS = "android";
  phone.granted = true;
  phone.readFails = false;
  phone.wishes = [];
  phone.stored.clear();
  phone.channels.length = 0;
  phone.scheduled.length = 0;
});

describe("reminders on the phone", () => {
  it("read back a shopping day only whole and in range", async () => {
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

  it("schedule nothing, and clear what was, while switched off", async () => {
    await saveShoppingDay({ weekday: 6, hour: 10, minute: 0 });
    await replanReminders();
    expect(calls).toEqual(["cancel"]);
  });

  it("ask once switched on, then schedule the plan in words", async () => {
    await saveShoppingDay({ weekday: 6, hour: 10, minute: 0 });
    phone.granted = false;
    expect(await enableReminders()).toBe(false);
    expect(calls).toEqual(["ask", "cancel"]);
    calls.length = 0;
    phone.granted = true;
    expect(await enableReminders()).toBe(true);
    expect(calls[0]).toBe("cancel");
    expect(calls[1]).toBe("date: Bugün alışveriş günü — Market: 2 ürün");
    expect(phone.scheduled[0]).toMatchObject({ content: { data: { route: { pathname: "/" } } }, trigger: { channelId: "gital-reminders" } });
    expect(phone.channels[0]).toEqual(["gital-reminders", { name: "Hatırlatıcılar", importance: 3 }]);
    expect(remindersAvailable).toBe(true);
    // In the foreground too, on screen and silent.
    expect(await phone.handler!.handleNotification()).toEqual({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false });
  });

  it("on iOS, take a provisional or passing answer as allowed, keep the trigger off a channel, and make none", async () => {
    platform.OS = "ios";
    await saveShoppingDay({ weekday: 6, hour: 10, minute: 0 });
    await saveRemindersOn(true);
    for (const [ios, allowed] of [[2, true], [3, true], [4, true], [1, false], [0, false]] as const) {
      phone.ios = ios;
      phone.granted = !allowed;
      expect(await remindersAllowed()).toBe(allowed);
    }
    phone.ios = 2;
    await replanReminders();
    expect(phone.scheduled[0]).not.toHaveProperty("trigger.channelId");
    expect(phone.channels).toEqual([]);
    expect(calls.slice(2).every((call) => call === "date: Bugün alışveriş günü — Listelerine bir göz at.")).toBe(true);
  });

  it("say a wish's date as a pantry date is said", async () => {
    phone.wishes = [{ name: "Kahve makinesi", dueOn: addDaysISO(todayISO(), 3), boughtAt: null }];
    await enableReminders();
    expect(calls).toContain("date: İstek tarihi — Kahve makinesi için yarın son gün.");
  });

  it("keep yesterday's reminders when the plan cannot be read", async () => {
    await enableReminders();
    calls.length = 0;
    phone.readFails = true;
    await expect(replanReminders()).rejects.toThrow("SQLITE_BUSY");
    expect(calls).toEqual([]);
    phone.readFails = false;
    await replanReminders();
    expect(calls[0]).toBe("cancel");
  });

  it("clear everything when switched off", async () => {
    await enableReminders();
    calls.length = 0;
    await disableReminders();
    expect(calls).toEqual(["cancel"]);
    expect(phone.stored.get("gital.reminders.on")).toBe("false");
    await replanReminders();
    expect(calls).toEqual(["cancel", "cancel"]);
  });

  it("clear everything at a sign-out, and keep the switch for the next account", async () => {
    await saveShoppingDay({ weekday: 6, hour: 10, minute: 0 });
    await enableReminders();
    calls.length = 0;
    await cancelReminders();
    expect(calls).toEqual(["cancel"]);
    calls.length = 0;
    await replanReminders();
    expect(calls[0]).toBe("cancel");
    expect(calls.length).toBeGreaterThan(1);
  });
});

// SPEC 7.5: a wish's price fell while Gital was open.
describe("a price drop", () => {
  const drop = { wishName: "Kulaklık", url: "https://www.trendyol.com/x/p-1", fromMinor: 100000, toMinor: 90000 };

  it("rings at once, on the reminders' channel, and opens İstekler", async () => {
    await enableReminders();
    expect(await remindersAllowed()).toBe(true);
    await notifyPriceDrops([drop, { ...drop, wishName: "Saat" }]);
    expect(sent).toEqual([
      { content: { title: "Kulaklık ucuzladı", body: "Trendyol: ₺1.000,00 → ₺900,00", data: { route: { pathname: "/wishes" } } }, trigger: { channelId: "gital-reminders" } },
      expect.objectContaining({ content: expect.objectContaining({ title: "Saat ucuzladı" }) }),
    ]);
    platform.OS = "ios";
    sent.length = 0;
    await notifyPriceDrops([drop]);
    expect(sent).toEqual([expect.objectContaining({ trigger: null })]);
  });

  it("stays silent with reminders off, permission taken back, or nothing fallen", async () => {
    await notifyPriceDrops([drop]);
    expect(await remindersAllowed()).toBe(false);
    await enableReminders();
    phone.channels.length = 0;
    await notifyPriceDrops([]);
    expect(phone.channels).toEqual([]);
    phone.granted = false;
    expect(await remindersAllowed()).toBe(false);
    await notifyPriceDrops([drop]);
    expect(sent).toEqual([]);
  });
});

describe("a tap on a reminder", () => {
  const tap = (identifier: string, route: unknown, actionIdentifier = "expo.modules.notifications.actions.DEFAULT") => ({
    actionIdentifier,
    notification: { request: { identifier, content: { data: { route } } } },
  });

  it("opens what the reminder is about, the launch tap once, and stops listening when asked", () => {
    taps.last = tap("launch", { pathname: "/pantry" });
    taps.cleared = 0;
    taps.removed = 0;
    const opened: unknown[] = [];
    const stop = followReminderTaps((route) => opened.push(route));
    expect(opened).toEqual([{ pathname: "/pantry" }]);
    expect(taps.cleared, "a handled launch tap is not replayed").toBe(1);

    taps.listener!(tap("launch", { pathname: "/pantry" }));
    taps.listener!(tap("later", { pathname: "/list/[id]", params: { id: "l" } }));
    taps.listener!(tap("dismissed", { pathname: "/wishes" }, "expo.modules.notifications.actions.DISMISS"));
    taps.listener!(tap("unknown", { pathname: "/nowhere" }));
    expect(opened).toEqual([{ pathname: "/pantry" }, { pathname: "/list/[id]", params: { id: "l" } }]);

    stop();
    expect(taps.removed).toBe(1);
  });

  it("listens even with no launch tap to read", () => {
    taps.last = null;
    const opened: unknown[] = [];
    followReminderTaps((route) => opened.push(route));
    taps.listener!(tap("first", { pathname: "/" }));
    expect(opened).toEqual([{ pathname: "/" }]);
  });
});

// `expo-notifications` schedules on phones only (SPEC 12.1); Settings hides the switch on this answer.
describe("on the web", () => {
  it("has no reminders: switching on is refused and nothing is scheduled", async () => {
    const web = await import("../../src/services/reminders");
    expect(web.remindersAvailable).toBe(false);
    await expect(web.enableReminders()).resolves.toBe(false);
    await expect(web.disableReminders()).resolves.toBeUndefined();
    await expect(web.replanReminders()).resolves.toBeUndefined();
    await expect(web.cancelReminders()).resolves.toBeUndefined();
    await expect(web.remindersAllowed()).resolves.toBe(false);
    await expect(web.notifyPriceDrops([])).resolves.toBeUndefined();
    const open = vi.fn();
    const stop = web.followReminderTaps(open);
    expect(stop).toBeTypeOf("function");
    stop();
    expect(open).not.toHaveBeenCalled();
    expect(calls).toEqual([]);
  });
});
