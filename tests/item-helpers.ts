/** The list's own test helpers: an item added, changed and read as the screens do. */
import { expect } from "vitest";

import type { ItemChange } from "../src/domain/items";

/** The quick-add field's Enter. Imported when called, so the test's `vi.mock`s are in place first. */
export async function addItems(list: string, text: string): Promise<string[]> {
  const [{ addEntries }, { parseEntry }] = await Promise.all([import("../src/data/items"), import("../src/domain/items")]);
  return (await addEntries(list, parseEntry(text))).ids;
}

/** The full change `updateItem` takes: only the name set, and what `over` says. */
export const change = (name: string, over: Partial<ItemChange> = {}): ItemChange => ({
  name, quantityMilli: null, unit: null, note: null, urgent: false, notFound: false, boughtInstead: null, priceMinor: null, ...over,
});

/** An item as `readItems` returns it, with only the id and name set. */
export const itemRow = (id: unknown, name: string, over: Record<string, unknown> = {}) => ({
  id, name, quantityMilli: null, unit: null, checkedAt: null, note: null, urgent: false, notFound: false, boughtInstead: null, priceMinor: null,
  photoId: null, photo: null, addedBy: null, checkedBy: null, createdAt: expect.any(String), ...over,
});
