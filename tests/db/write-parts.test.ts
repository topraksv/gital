/** Who added and who ticked a row (SPEC 1.5), as the write layer stamps it. */

import { afterEach, describe, expect, it } from "vitest";

const { setActor, shapeWrite, unmade, asStored } = await import("../../src/parts/write-parts");

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const stored = (over: Record<string, unknown>) => ({ deleted_at: null, tombstone_version: 0, added_by: A, checked_at: null, checked_by: null, ...over });

afterEach(() => setActor(null));

describe("stamping who added and ticked a row", () => {
  it("keeps who added a live row and who ticked it through another's edit", () => {
    setActor(B);
    expect(shapeWrite("items", { id: "i", name: "süt" }, stored({ checked_at: "t", checked_by: A }))).toMatchObject({ addedBy: A, checkedBy: A });
  });

  it("names the writer on a row that is new or comes back, and on a tick made now", () => {
    setActor(B);
    expect(shapeWrite("items", { id: "i", name: "süt", checkedAt: "t" }, null)).toMatchObject({ addedBy: B, checkedBy: B });
    expect(shapeWrite("items", { id: "i", name: "süt" }, null), "new and never ticked").toMatchObject({ addedBy: B, checkedBy: null });
    expect(shapeWrite("items", { id: "i", name: "süt" }, stored({ deleted_at: "x", checked_at: "t" })), "a tombstone's tick is the reviver's").toMatchObject({ addedBy: B, checkedBy: B });
    expect(shapeWrite("items", { id: "i", name: "süt", checkedAt: "t" }, stored({})), "ticked now on a live row").toMatchObject({ addedBy: A, checkedBy: B });
    expect(shapeWrite("items", { id: "i", name: "süt", checkedAt: null }, stored({ checked_at: "t", checked_by: A })), "taken back").toMatchObject({ checkedBy: null });
  });

  it("leaves a table with no such columns as written", () => {
    setActor(B);
    const row = { id: "s", key: "k", value: "1" };
    expect(shapeWrite("settings", row, null)).toBe(row);
    expect(asStored("settings", row)).toBe(row);
    expect(unmade("settings", row)).toBe(row);
  });
});
