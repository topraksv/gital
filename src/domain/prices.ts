/**
 * A price search's results as the wish's "Fiyatlar" sheet shows them (SPEC 7.9). gital-fiyat's engine scores
 * and bands every listing (`src/engine`); this only sorts them into the sheet's tabs: "Aynı ürün" is the
 * engine's `same` band, cheapest first; "Benzer" its `near`, the product in another option, closest first;
 * "Başka modeller" its `weak`, the brand's other models the engine shows only when the product itself is scarce,
 * and `similar`, a listing the owner called another product, folded; `unrelated` is only counted. Types alone come from the engine, so the web carries none of it.
 */

import { namesAProduct, type ModelRow, type ScoredOffer, type SearchRequest, type SourceStatus } from "../engine/engine";
import { leadOf, linkFrom } from "./wishes";

/** One listing, priced in kuruş as a wish's link is. */
export interface PriceRow {
  id: string;
  /** The store, or the marketplace and its seller ("Trendyol · Taşdemir AVM"). */
  shop: string;
  title: string;
  url: string;
  /** What the owner pays, shipping included: the order and the figure shown. */
  priceMinor: number;
  /**
   * What "+" adds to the wish: the address as a link is stored, and the item's own price, as the price watch
   * reads it from the page without shipping. Null when the address is not one a wish can hold.
   */
  take: { url: string; priceMinor: number } | null;
  freeShipping: boolean;
  /** Already one of the wish's links. */
  mine: boolean;
  /** What tells it apart from the wish, for the similar and the weak ("Deluxe modeli"). */
  difference: string | null;
}

export interface PriceView {
  same: PriceRow[];
  similar: PriceRow[];
  weak: PriceRow[];
  /** Listings of another kind of product, not shown. */
  hidden: number;
  /** The cheapest same listing that is not suspect. */
  cheapest: PriceRow | null;
  /** How much less than the wish's cheapest priced link the cheapest costs, when it does. */
  savingMinor: number | null;
}

/** The engine's caps in the extension's tabs: the closest 20 similar, 12 weak. */
export const SIMILAR_SHOWN = 20;
export const WEAK_SHOWN = 12;

const FINISHED = new Set<SourceStatus["state"]>(["ok", "empty", "blocked", "error"]);

/**
 * How far a search has come: the sources done of those asked, and the share for its bar. `answered` counts only
 * the shops read, found or not: none of them means the phone reached no shop, not that none sells the product.
 */
export function searchProgress(all: readonly SourceStatus[], done: boolean): { looked: number; answered: number; asked: number; share: number } {
  // A comparison site is read in the background and never named to the owner.
  const sources = all.filter((source) => !source.background);
  const asked = sources.filter((source) => source.state !== "disabled").length;
  const looked = sources.filter((source) => FINISHED.has(source.state)).length;
  const answered = sources.filter((source) => source.state === "ok" || source.state === "empty").length;
  // The sources are most of the wait; checking the best listings' own pages is the rest.
  return { looked, answered, asked, share: done ? 1 : asked === 0 ? 0 : (looked / asked) * 0.85 };
}

/** A link's address with no query or fragment, so a shop's tracking tail does not hide that it is the same page. */
function pageOf(url: string): string | null {
  return linkFrom(url)?.replace(/[?#].*/, "") ?? null;
}

/** `mine` never holds null, so a listing with no address is never the wish's own. */
function rowOf(scored: ScoredOffer, mine: ReadonlySet<string | null>): PriceRow | null {
  if (scored.netPrice == null) return null;
  const { offer, match } = scored;
  const against = match.reasons.find((reason) => reason.tone === "bad") ?? null;
  const page = pageOf(offer.url);
  const link = linkFrom(offer.url);
  return {
    id: offer.id,
    shop: offer.seller && offer.seller !== offer.sourceName ? `${offer.sourceName} · ${offer.seller}` : offer.sourceName,
    title: offer.title,
    url: offer.url,
    priceMinor: Math.round(scored.netPrice * 100),
    take: link ? { url: link, priceMinor: Math.round((scored.cost?.price ?? scored.netPrice) * 100) } : null,
    freeShipping: scored.cost?.shipping === 0,
    mine: mine.has(page),
    difference: against?.text ?? null,
  };
}

export function priceView(results: readonly ScoredOffer[], links: readonly { url: string; priceMinor: number | null }[]): PriceView {
  const mine = new Set(links.map((link) => pageOf(link.url)).filter((page): page is string => page != null));
  const rows = (band: (scored: ScoredOffer) => boolean) =>
    results.filter(band).map((scored) => ({ scored, row: rowOf(scored, mine) })).filter((entry): entry is { scored: ScoredOffer; row: PriceRow } => entry.row != null);
  const byScore = (a: { scored: ScoredOffer }, b: { scored: ScoredOffer }) => b.scored.match.score - a.scored.match.score;

  const sameEntries = rows((s) => s.match.band === "same").sort((a, b) => a.row.priceMinor - b.row.priceMinor);
  const same = sameEntries.map((entry) => entry.row);
  // A listing that leaves out an option the product states (its colour) may be another one: it is not the price
  // while a listing that states it is there.
  const sure = new Set(sameEntries.filter((entry) => entry.scored.match.confidence === "high").map((entry) => entry.row));
  const similar = rows((s) => s.match.band === "near").sort(byScore).slice(0, SIMILAR_SHOWN).map((entry) => entry.row);
  // A listing the owner called another product sits with the other models, as in the extension's panel.
  const weak = rows((s) => s.match.band === "weak" || s.match.band === "similar").sort(byScore).slice(0, WEAK_SHOWN).map((entry) => entry.row);
  const cheapest = same.find((row) => sure.has(row)) ?? same[0] ?? null;
  // With no priced link nothing is cheaper than 0, so nothing is saved.
  const lowest = leadOf(links)?.priceMinor ?? 0;
  return {
    same,
    similar,
    weak,
    hidden: results.filter((s) => s.match.band === "unrelated").length,
    cheapest,
    savingMinor: cheapest && cheapest.priceMinor < lowest ? lowest - cheapest.priceMinor : null,
  };
}

/**
 * What "Diğer Mağazalarda Ara" asks: a wish with a link is that product; one with only a name is typed text,
 * and the engine lists the models it names (gital-fiyat's SPEC 1.3), as the extension's search box does. Null
 * when the name names no kind, brand or model ("anneme hediye"): it would list whatever the shops show.
 */
export function searchRequest(name: string, links: readonly { url: string; priceMinor: number | null }[]): SearchRequest | null {
  const title = name.trim();
  const pageUrl = links[0]?.url ?? null;
  if (pageUrl == null && !namesAProduct(title)) return null;
  const low = leadOf(links)?.priceMinor;
  return {
    listing: { title, price: low == null ? null : low / 100 },
    pageUrl,
    models: pageUrl == null,
  };
}

/** One model the name lists: a tap searches for its own listing, as a link of it would. */
export interface ModelChoice {
  id: string;
  title: string;
  /** Its cheapest price, in kuruş. */
  priceMinor: number;
  stores: number;
  offers: number;
  request: SearchRequest;
}

export function modelChoices(rows: readonly ModelRow[]): ModelChoice[] {
  return rows.map(({ title, representative, cheapest, stores, offers }) => ({
    id: representative.offer.id,
    title,
    // The engine lists only priced models.
    priceMinor: Math.round((cheapest.netPrice as number) * 100),
    stores,
    offers,
    request: { listing: representative.offer.listing, imageUrl: representative.offer.imageUrl, pageUrl: representative.offer.url },
  }));
}
