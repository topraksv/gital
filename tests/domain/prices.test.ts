/**
 * The "Fiyatlar" sheet's tabs (SPEC 7.9) over the engine's bands: which listing goes where, in what order, and
 * what the cheapest saves against the wish's own links.
 */

import { describe, expect, it } from "vitest";

import { modelChoices, priceView, searchProgress, searchRequest, SIMILAR_SHOWN, WEAK_SHOWN } from "../../src/domain/prices";
import type { ModelRow, ScoredOffer, SourceStatus } from "../../src/engine/engine";

type Band = ScoredOffer["match"]["band"];
let made = 0;
function scored(band: Band, netPrice: number | null, over: { score?: number; seller?: string | null; url?: string; confidence?: "high" | "medium"; shipping?: number | null; reasons?: { tone: "good" | "bad" | "info"; text: string }[] } = {}): ScoredOffer {
  made += 1;
  return {
    offer: { id: `o${made}`, sourceName: "Akakçe", seller: over.seller ?? null, title: `İlan ${made}`, url: over.url ?? `https://www.akakce.com/p/${made}` },
    match: { band, score: over.score ?? 50, reasons: over.reasons ?? [], confidence: over.confidence ?? "medium" },
    cost: over.shipping === undefined ? null : { shipping: over.shipping, price: (netPrice ?? 0) - (over.shipping ?? 0) },
    netPrice,
  } as unknown as ScoredOffer;
}

describe("priceView", () => {
  it("lists the same product cheapest first and marks the wish's own link", () => {
    const view = priceView(
      [
        scored("same", 7222.05, { seller: "Taşdemir AVM", url: "https://www.trendyol.com/k/p-1?boutiqueId=6" }),
        scored("same", 6549, { seller: "Akakçe", shipping: 0 }),
        scored("same", null),
      ],
      [{ url: "https://www.trendyol.com/k/p-1", priceMinor: 722205 }, { url: "not a link", priceMinor: null }],
    );
    expect(view.same.map((row) => row.priceMinor)).toEqual([654900, 722205]);
    expect(view.same[0]).toMatchObject({ shop: "Akakçe", freeShipping: true, mine: false });
    expect(view.same[1]).toMatchObject({ shop: "Akakçe · Taşdemir AVM", freeShipping: false, mine: true });
    expect(view.cheapest?.priceMinor).toBe(654900);
    expect(view.savingMinor).toBe(67305);
    const unstated = priceView([scored("same", 100), scored("same", 150, { confidence: "high" })], []);
    expect(unstated.cheapest?.priceMinor, "a listing that leaves the colour out is not the price while one that states it is there").toBe(15000);
    expect(unstated.same.map((row) => row.priceMinor)).toEqual([10000, 15000]);
  });

  it("adds a listing at its own price, shipping aside, and only at an address a wish can hold", () => {
    const view = priceView([scored("same", 1050, { shipping: 50, url: "https://www.vatan.com/p?utm=1" }), scored("same", 900, { url: "http://192.168.1.1/p" })], []);
    expect(view.same.map((row) => row.take)).toEqual([null, { url: "https://www.vatan.com/p?utm=1", priceMinor: 100000 }]);
  });

  it("saves nothing when a link is already cheaper, or none is priced, or nothing is the same", () => {
    expect(priceView([scored("same", 100)], [{ url: "https://a.com/x", priceMinor: 5000 }]).savingMinor).toBeNull();
    expect(priceView([scored("same", 100)], []).savingMinor).toBeNull();
    expect(priceView([scored("same", 100)], [{ url: "https://a.com/x", priceMinor: 10000 }]).savingMinor, "the same price saves nothing").toBeNull();
    expect(priceView([scored("same", 100)], [{ url: "https://a.com/x", priceMinor: 30000 }, { url: "https://a.com/y", priceMinor: 12000 }]).savingMinor, "against the cheapest link").toBe(2000);
  });

  it("never takes a listing with no address for the wish's link with none", () => {
    expect(priceView([scored("same", 100, { url: "not a link" })], [{ url: "not a link either", priceMinor: null }]).same[0]).toMatchObject({ mine: false, take: null });
  });

  it("puts near listings closest first, folds the weak with the owner's other products, counts the unrelated", () => {
    const view = priceView(
      [
        scored("similar", 9000, { score: 60, reasons: [{ tone: "good", text: "Aynı marka" }, { tone: "bad", text: "Deluxe modeli" }] }),
        scored("near", 6800, { score: 70, reasons: [{ tone: "bad", text: "Mavi renk" }] }),
        scored("near", 7100, { score: 88, reasons: [{ tone: "good", text: "Aynı marka" }] }),
        ...Array.from({ length: WEAK_SHOWN + 2 }, (_, i) => scored("weak", 900, { score: 10 + i })),
        scored("unrelated", 50),
        scored("unrelated", 60),
      ],
      [],
    );
    expect(view.same).toEqual([]);
    expect(view.similar.map((row) => row.difference)).toEqual([null, "Mavi renk"]);
    expect(view.weak).toHaveLength(WEAK_SHOWN);
    expect(view.weak[0]!.difference).toBe("Deluxe modeli");
    expect(view.weak[1]!.title).toBe(`İlan ${made - 2}`);
    expect(view.hidden).toBe(2);
    expect(priceView(Array.from({ length: SIMILAR_SHOWN + 1 }, () => scored("near", 1)), []).similar).toHaveLength(SIMILAR_SHOWN);
  });
});

describe("searchProgress", () => {
  const source = (state: SourceStatus["state"], background = false) => ({ state, background }) as SourceStatus;
  it("counts the sources that answered of those asked", () => {
    expect(searchProgress([source("ok"), source("blocked"), source("running"), source("waiting"), source("disabled")], false)).toEqual({ looked: 2, answered: 1, asked: 4, share: 0.425 });
    expect(searchProgress([source("ok")], true).share).toBe(1);
    expect(searchProgress([source("ok"), source("running", true)], false), "a comparison site read in the background is not counted").toEqual({ looked: 1, answered: 1, asked: 1, share: 0.85 });
    expect(searchProgress([], false)).toEqual({ looked: 0, answered: 0, asked: 0, share: 0 });
    expect(searchProgress([source("empty"), source("error")], false), "found nothing is an answer; a failure only ends the wait").toMatchObject({ looked: 2, answered: 1 });
    expect(searchProgress([source("error"), source("blocked")], true).answered, "no shop reached is not 'none sells it'").toBe(0);
  });
});

describe("searchRequest", () => {
  it("searches a wish's link for that product, and a name alone as typed text", () => {
    expect(searchRequest(" Karcher SC 3 ", [{ url: "https://www.vatan.com/p", priceMinor: 950000 }, { url: "https://a.com/x", priceMinor: 990000 }, { url: "https://b.com/y", priceMinor: null }])).toEqual({
      listing: { title: "Karcher SC 3", price: 9500 },
      pageUrl: "https://www.vatan.com/p",
      models: false,
    });
    expect(searchRequest("buharlı temizleyici", [])).toEqual({ listing: { title: "buharlı temizleyici", price: null }, pageUrl: null, models: true });
    expect(searchRequest("anneme hediye", []), "a name with no kind, brand or model lists nothing").toBeNull();
    expect(searchRequest("anneme hediye", [{ url: "https://www.vatan.com/p", priceMinor: null }])?.pageUrl, "its link still names the product").toBe("https://www.vatan.com/p");
  });
});

describe("modelChoices", () => {
  it("keeps the engine's order and prices each model in kuruş, its tap searching for its own listing", () => {
    const row = (title: string, price: number, stores: number) => {
      const shown = scored("same", 1);
      const representative = { ...shown, offer: { ...shown.offer, listing: { title, price: 1 }, imageUrl: `https://img/${title}` } };
      return { title, representative, cheapest: scored("same", price), stores, offers: stores + 1 } as unknown as ModelRow;
    };
    const [first, second] = modelChoices([row("Karcher SC 2", 6999.5, 4), row("Karcher SC 3", 9500, 1)]);
    expect(first).toMatchObject({ id: `o${made - 3}`, title: "Karcher SC 2", priceMinor: 699950, stores: 4, offers: 5 });
    expect(first!.request, "the representative listing, not the cheapest").toEqual({
      listing: { title: "Karcher SC 2", price: 1 },
      imageUrl: "https://img/Karcher SC 2",
      pageUrl: `https://www.akakce.com/p/${made - 3}`,
    });
    expect(second).toMatchObject({ title: "Karcher SC 3", priceMinor: 950000 });
  });
});
