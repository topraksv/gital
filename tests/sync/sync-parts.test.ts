/** What a pulled page tells Gital: the shops its items name, once each, in statements of at most 200. */

import { describe, expect, it } from "vitest";

import type { LocalDatabase } from "../../src/kit/sync/engine";
import { CONTAINER, pulledRows } from "../../src/parts/sync-parts";

function recorder() {
  const ran: { sql: string; params: unknown[] }[] = [];
  const sqlite = { runAsync: async (sql: string, params: unknown[]) => void ran.push({ sql, params }) } as unknown as LocalDatabase;
  return { sqlite, ran };
}

describe("pulledRows", () => {
  it("names lists as the container", () => {
    expect(CONTAINER).toEqual({ table: "lists", column: "list_id" });
  });

  it("touches nothing for a page that is not items", async () => {
    const { sqlite, ran } = recorder();
    await pulledRows(sqlite, "shops", [{ id: "s", shop_id: "x" }]);
    expect(ran).toEqual([]);
  });

  it("touches each shop the items name once, and none for an item bought nowhere or never placed", async () => {
    const { sqlite, ran } = recorder();
    await pulledRows(sqlite, "items", [{ shop_id: "a" }, { shop_id: null }, {}, { shop_id: "b" }, { shop_id: "a" }]);
    expect(ran).toEqual([{ sql: "UPDATE shops SET updated_at = updated_at WHERE id IN (?, ?)", params: ["a", "b"] }]);
  });

  it("binds at most 200 ids a statement", async () => {
    const { sqlite, ran } = recorder();
    const shops = Array.from({ length: 201 }, (_, at) => `s${at}`);
    await pulledRows(sqlite, "items", shops.map((shop_id) => ({ shop_id })));
    expect(ran.map((statement) => statement.params.length)).toEqual([200, 1]);
    expect(ran[1]).toEqual({ sql: "UPDATE shops SET updated_at = updated_at WHERE id IN (?)", params: ["s200"] });
  });

  it("touches nothing when no item names a shop", async () => {
    const { sqlite, ran } = recorder();
    await pulledRows(sqlite, "items", [{ shop_id: null }]);
    expect(ran).toEqual([]);
  });
});
