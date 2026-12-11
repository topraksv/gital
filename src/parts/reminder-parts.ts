// Gital's side of the kit's reminders (SPEC 12.1, 12.3).

import { readItems } from "../data/items";
import { readLists } from "../data/lists";
import { readLasted, readPantry } from "../data/pantry";
import { readSettings, restockAsideOf } from "../data/settings";
import { readPurchases } from "../data/shops";
import { readDueWishes } from "../data/wishes";
import type { PriceDrop } from "../domain/price-watch";
import { planReminders, routeOf, tapRoute, type Reminder } from "../domain/reminders";
import { shopOf } from "../domain/wishes";
import { prices } from "../i18n/prices";
import { tr } from "../i18n/tr";
import type { Notice } from "../kit/services/reminders";
import { readReminderPreferences } from "../services/reminder-preferences";

function wordsOf(reminder: Reminder): { title: string; body: string } {
  switch (reminder.kind) {
    case "shopping":
      return { title: tr.reminders.shoppingTitle, body: tr.reminders.shoppingBody(reminder.lists) };
    case "expiry":
      return { title: tr.reminders.expiryTitle, body: tr.reminders.expiryBody(reminder.name, reminder.days) };
    case "wish":
      return { title: tr.reminders.wishTitle, body: tr.reminders.expiryBody(reminder.name, reminder.days) };
    case "restock":
      return { title: tr.reminders.restockTitle(reminder.name), body: tr.reminders.restockBody(reminder.listName) };
  }
}

/** A reminder is the phone's, not the person's: Gital plans the same whoever is signed in. */
async function plan(_me: string | null): Promise<(Notice & { at: Date })[]> {
  const { day } = await readReminderPreferences();
  const [lists, pantry, lasted, wishes, settings] = await Promise.all([readLists(), readPantry(), readLasted(), readDueWishes(), readSettings()]);
  const restock = await Promise.all(
    lists.map(async (list) => ({
      listId: list.id,
      listName: list.name,
      purchases: await readPurchases(list.id),
      onList: await readItems(list.id),
      lasted: new Map(lasted),
      aside: restockAsideOf(settings, list.id),
    })),
  );
  const planned = planReminders({ now: new Date(), shoppingDay: day, lists: lists.map((list) => ({ name: list.name, open: list.total - list.inBasket })), pantry, wishes, restock });
  return planned.map((reminder) => ({ at: reminder.at, ...wordsOf(reminder), data: { route: routeOf(reminder) } }));
}

/** A wish's price fell (SPEC 7.5): said at once, and a tap opens İstekler. */
export const dropNotices = (drops: readonly PriceDrop[]): Notice[] =>
  drops.map((drop) => ({ title: prices.dropTitle(drop.wishName), body: prices.dropBody(shopOf(drop.url), drop.fromMinor, drop.toMinor), data: { route: { pathname: "/wishes" } } }));

export const REMINDER_PARTS = { channel: tr.reminders.title, plan, route: tapRoute };
