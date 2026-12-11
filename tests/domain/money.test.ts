/**
 * Prices as Gital reads and writes them (SPEC 3.8): integer kuruş, typed the
 * Turkish way. Without the minus sign a price never has.
 */

import { describe, expect, it } from "vitest";

import { MAX_PRICE_MINOR, formatMinor, minorOf, formatMinorShort, formatMinorInput, formatPriceInput, isPrice, pastOf, priceRise, readPrice, spentByMonth, spentOn, type PricePaid } from "../../src/domain/money";

describe("readPrice", () => {
  it("reads kuruş from what is typed, grouped or not, with or without the lira sign", () => {
    expect(readPrice("45")).toEqual({ ok: true, minor: 4500 });
    expect(readPrice("45,9")).toEqual({ ok: true, minor: 4590 });
    expect(readPrice("1.234,56")).toEqual({ ok: true, minor: 123456 });
    expect(readPrice("1234,56")).toEqual({ ok: true, minor: 123456 });
    expect(readPrice(" ₺0,05 ")).toEqual({ ok: true, minor: 5 });
    expect(readPrice("45,")).toEqual({ ok: true, minor: 4500 });
  });

  it("reads nothing typed as no price, and refuses what is not one", () => {
    expect(readPrice("  ")).toEqual({ ok: true, minor: null });
    for (const typed of [",5", "1,234", "12.34", "-5", "1+2", "abc", "1.23,00"]) expect(readPrice(typed), typed).toEqual({ ok: false });
    // The server's check on every money column (`00000000000003_sync.sql`).
    expect(readPrice("1.000.000.000,00")).toEqual({ ok: true, minor: 100_000_000_000 });
    expect(readPrice("1.000.000.000,01")).toEqual({ ok: false });
  });
});

describe("minorOf", () => {
  it("is a price in kuruş, rounded half away from zero, or none", () => {
    expect(minorOf(45.9)).toBe(4590);
    expect(minorOf(0.125)).toBe(13);
    expect(minorOf(0)).toBe(0);
    expect(minorOf(-3)).toBeNull();
    expect(minorOf(Number.NaN)).toBeNull();
  });
});

describe("isPrice", () => {
  it("holds a stored price to whole, non-negative kuruş within the limit", () => {
    expect([0, 1, 4590, MAX_PRICE_MINOR].every(isPrice)).toBe(true);
    expect([-1, 0.5, MAX_PRICE_MINOR + 1, Number.NaN, Infinity].some(isPrice)).toBe(false);
  });
});

describe("spentOn", () => {
  it("adds up what was priced, and is no total when nothing was", () => {
    expect(spentOn([{ priceMinor: 4590 }, { priceMinor: null }, { priceMinor: 1250 }])).toBe(5840);
    expect(spentOn([{ priceMinor: 0 }])).toBe(0);
    expect(spentOn([{ priceMinor: null }])).toBeNull();
    expect(spentOn([])).toBeNull();
  });
});

describe("formatting", () => {
  it("writes a price the Turkish way, and a stored one back into its field exactly", () => {
    expect(formatMinor(123456)).toBe("₺1.234,56");
    expect(formatMinor(0)).toBe("₺0,00");
    expect(formatMinorInput(123450)).toBe("1.234,50");
    expect(formatMinorInput(null)).toBe("");
    expect(readPrice(formatMinorInput(4590))).toEqual({ ok: true, minor: 4590 });
  });

  it("groups a price as it is typed, keeping one comma and two kuruş digits", () => {
    expect(formatPriceInput("15000")).toBe("15.000");
    expect(formatPriceInput("1234,567")).toBe("1.234,56");
    expect(formatPriceInput("0012")).toBe("12");
    expect(formatPriceInput(",5")).toBe("0,5");
    expect(formatPriceInput("1,2,3")).toBe("1,23");
    expect(formatPriceInput("₺ 45.90")).toBe("4.590");
    expect(formatPriceInput("-5")).toBe("5");
    // A keypad whose decimal key is a dot: typed last, it is the comma, and
    // the next digit is kuruş. Anywhere else a dot is a thousands mark.
    expect(formatPriceInput("45.")).toBe("45,");
    expect(formatPriceInput("45,.")).toBe("45,");
    expect(formatPriceInput("1.23")).toBe("123");
    expect(formatPriceInput("")).toBe("");
  });
});

describe("priceRise", () => {
  const paid = (name: string, priceMinor: number, quantityMilli: number | null = null, unit: PricePaid["unit"] = null): PricePaid => ({ name, priceMinor, quantityMilli, unit });
  const sut = { name: "Süt", quantityMilli: null, unit: null };

  it("labels a price at least a tenth above what the product last cost, as a whole percent", () => {
    expect(priceRise([paid("Süt", 4000)], sut, 4880)).toBe(22);
    expect(priceRise([paid("Süt", 4000)], sut, 4400)).toBe(10);
    expect(priceRise([paid("Süt", 4000)], sut, 4399)).toBeNull();
    expect(priceRise([paid("Süt", 4000)], sut, 3000)).toBeNull();
  });

  it("says nothing of a product never priced before, or of one whose price was nothing", () => {
    expect(priceRise([], sut, 4880)).toBeNull();
    expect(priceRise([paid("Ekmek", 1000)], sut, 4880)).toBeNull();
    expect(priceRise([paid("Süt", 0)], sut, 4880)).toBeNull();
  });

  it("measures against the middle of the last three prices, so one odd price does not decide", () => {
    const latestFirst = [paid("süt", 9000), paid("SÜT", 4000), paid("Sut", 4100), paid("Süt", 1000)];
    expect(priceRise(latestFirst, sut, 4920)).toBe(20);
    expect(priceRise([paid("Süt", 4000), paid("Süt", 5000)], sut, 5400)).toBe(20);
  });

  it("compares by the unit's price, grams with kilos and millilitres with litres", () => {
    const domates = { name: "Domates", quantityMilli: 500_000, unit: "g" } as const;
    expect(priceRise([paid("Domates", 8000, 2000, "kg")], domates, 2500)).toBe(25);
    expect(priceRise([paid("Süt", 4000, 1000, "adet")], sut, 4880)).toBe(22);
    expect(priceRise([paid("Süt", 4000, 1000, "lt")], sut, 9000)).toBeNull();
    expect(priceRise([paid("Süt", 2000, 500_000, "ml"), paid("Süt", 4000, 1000, "adet")], { name: "Süt", quantityMilli: 1000, unit: "lt" }, 4800)).toBe(20);
  });
});

describe("formatMinorShort", () => {
  it("rounds to whole lira under a thousand, and to one decimal of a thousand or a million above", () => {
    expect([0, 4590, 85_049, 99_949].map(formatMinorShort)).toEqual(["₺0", "₺46", "₺850", "₺999"]);
    expect([99_950, 123_456, 1_250_000, 99_960_000].map(formatMinorShort)).toEqual(["₺1 B", "₺1,2 B", "₺12,5 B", "₺999,6 B"]);
    expect([99_999_999, 123_456_789, 1_000_000_000].map(formatMinorShort)).toEqual(["₺1 Mn", "₺1,2 Mn", "₺10 Mn"]);
  });
});

describe("spentByMonth", () => {
  const now = new Date(2026, 8, 26, 12);
  const shop = (finishedAt: Date, spentMinor: number | null) => ({ finishedAt: finishedAt.toISOString(), spentMinor });

  it("adds what each calendar month's shops cost, by the device's own clock, oldest month first", () => {
    const shops = [shop(new Date(2026, 8, 26, 9), 5840), shop(new Date(2026, 8, 1, 0, 0), 1000), shop(new Date(2026, 7, 31, 23, 59), 9999)];
    expect(spentByMonth(shops, now, 2)).toEqual([
      { start: new Date(2026, 7, 1).toISOString(), spentMinor: 9999 },
      { start: new Date(2026, 8, 1).toISOString(), spentMinor: 6840 },
    ]);
  });

  it("crosses a year, and leaves out a shop older than the window", () => {
    const january = new Date(2027, 0, 10);
    const months = spentByMonth([shop(new Date(2026, 11, 31, 22), 300), shop(new Date(2026, 6, 31), 700)], january, 6);
    expect(months.map((month) => new Date(month.start).getMonth())).toEqual([7, 8, 9, 10, 11, 0]);
    expect(months.map((month) => month.spentMinor)).toEqual([null, null, null, null, 300, null]);
  });

  it("is nothing for a month whose shops went unpriced, which is not ₺0", () => {
    expect(spentByMonth([shop(new Date(2026, 8, 20), null), shop(new Date(2026, 7, 20), 500)], now, 1)).toEqual([{ start: new Date(2026, 8, 1).toISOString(), spentMinor: null }]);
    expect(spentByMonth([], now, 1)[0]!.spentMinor).toBeNull();
  });
});

describe("pastOf", () => {
  const bought = (name: string, day: number, priceMinor: number | null) => ({
    name,
    quantityMilli: null,
    unit: null,
    priceMinor,
    boughtAt: new Date(Date.UTC(2026, 8, day)).toISOString(),
  });

  it("says when the product was last bought, what it cost then, and its last six prices oldest first", () => {
    const older = [3000, 3100, 3200, 3400, 3500].map((price, at) => bought("Süt", 9 - at * 2, price));
    const latestFirst = [bought("Ekmek", 25, 1500), bought("süt", 20, null), bought("Süt", 12, 4590), bought("SÜT", 10, 4250), ...older];
    expect(pastOf(latestFirst, "Süt")).toEqual({ lastAt: bought("", 20, null).boughtAt, lastPriceMinor: null, prices: [3400, 3200, 3100, 3000, 4250, 4590] });
  });

  it("is nothing for a product never bought", () => {
    expect(pastOf([bought("Ekmek", 25, 1500)], "Süt")).toBeNull();
  });
});
