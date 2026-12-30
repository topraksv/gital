/**
 * "Diğer Mağazalarda Ara" on a wish (SPEC 7.9): gital-fiyat's engine searches the comparison sites and the
 * stores from the phone, and the "Fiyatlar" sheet offers the same product at other shops as the wish's links.
 * The pages are read in hidden WebViews with the extension's own readers injected (`src/engine/readers.js`),
 * so a shop's bot wall meets a real browser, as a wish's own page does (`./page-reader.native.tsx`). That
 * queue reads one link at a time and is left to it: a search is a dozen pages, and the two would starve each
 * other. Two pages load at once; one that says nothing by `PAGE_MS` is given up.
 */

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { AppState, Linking, Platform, Pressable, Text, View } from "react-native";
import { WebView } from "react-native-webview";
import Check from "lucide-react-native/icons/check";
import ChevronDown from "lucide-react-native/icons/chevron-down";
import ChevronLeft from "lucide-react-native/icons/chevron-left";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import ChevronUp from "lucide-react-native/icons/chevron-up";
import ExternalLink from "lucide-react-native/icons/external-link";
import Plus from "lucide-react-native/icons/plus";
import RefreshCw from "lucide-react-native/icons/refresh-cw";
import Search from "lucide-react-native/icons/search";

import { readWatchedLinks } from "../data/wishes";
import { formatMinor } from "../domain/money";
import { isWatchDue, pricesRead, readWatchState, WATCH_MOST } from "../domain/price-watch";
import { productFromPage } from "../domain/product-page";
import { modelChoices, priceView, searchProgress, searchRequest, type ModelChoice, type PriceRow, type PriceView } from "../domain/prices";
import { linkFrom } from "../domain/wishes";
import { runSearch, SOURCE_INFO, type PageRead, type SearchPorts, type SearchRequest, type SearchSnapshot } from "../engine/engine";
import { READERS } from "../engine/readers";
import { prices } from "../i18n/prices";
import { tr } from "../i18n/tr";
import { kv } from "../kit/services/kv";
import { notifyNow, remindersAllowed } from "../kit/services/reminders";
import { dropNotices } from "../parts/reminder-parts";
import { announce, Body, Button, Card, cardEdge, IconButton, ProgressBar, Tile } from "./components";
import { Leave } from "../kit/ui/dialog";
import { pane } from "../kit/ui/glass";
import { useReduceTransparency } from "../kit/ui/glass-state";
import { interactionSurface } from "../kit/ui/interaction";
import type { PriceSearchProps } from "./price-search";
import { Press } from "../kit/ui/press";
import { Segmented } from "../kit/ui/segmented";
import { ReadSheet } from "../kit/ui/sheets";
import { controlSize, density, iconSize, iconStroke, listCard, offset, pageReader, spacing, type, useTheme, weight } from "./theme";


// ---- The pages: two hidden WebViews, a queue in front of them ----

type Kind = "search" | "sellers" | "product";
type Signal = { aborted: boolean };

interface Job {
  id: number;
  url: string;
  kind: Kind;
  sourceId: string;
  signal: Signal;
  done: (read: PageRead<unknown>) => void;
}

const SLOTS = 2;
const PAGE_MS = 20_000;
/** Seconds the page is read again while it draws its results: a shop may render them after the load. */
const TRIES = 10;
const queue: Job[] = [];
let slots: readonly (Job | null)[] = Array.from({ length: SLOTS }, () => null);
let jobCount = 0;
/** Jobs whose shop answered 403 or 429: a bot wall that did not let the page through. */
const refused = new WeakSet<Job>();
const listeners = new Set<() => void>();

function tell(): void {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Free slots take the next job not given up; `slots` is replaced only when it changes, as the store requires. */
function fill(): void {
  const next = [...slots];
  let changed = false;
  for (let at = 0; at < next.length; at += 1) {
    if (next[at]) continue;
    let job = queue.shift();
    while (job?.signal.aborted) {
      job.done({ ok: false, blocked: false, error: "aborted" });
      job = queue.shift();
    }
    if (!job) break;
    next[at] = job;
    changed = true;
  }
  if (!changed) return;
  slots = next;
  tell();
}

/** A job ends once, by its own identity: a late message from a page given up ends nothing. */
function finish(job: Job, read: PageRead<unknown>): void {
  if (!slots.includes(job)) return;
  slots = slots.map((other) => (other === job ? null : other));
  job.done(read);
  tell();
  fill();
}

/** A search given up lets go of the pages it holds, so the next one does not wait behind them. */
function release(signal: Signal): void {
  // Queued ones too: behind two full slots they would wait for a page the next account may never open.
  for (const job of queue.filter((queued) => queued.signal === signal)) {
    queue.splice(queue.indexOf(job), 1);
    job.done({ ok: false, blocked: false, error: "aborted" });
  }
  for (const job of slots) if (job?.signal === signal) finish(job, { ok: false, blocked: false, error: "aborted" });
}

function load<T>(kind: Kind, sourceId: string, url: string, signal: Signal): Promise<PageRead<T>> {
  return new Promise((done) => {
    queue.push({ id: (jobCount += 1), url, kind, sourceId, signal, done: done as (read: PageRead<unknown>) => void });
    fill();
  });
}

/**
 * The readers, then a look every second until the page shows what was asked or the tries run out; either way
 * it sends what it read, under the job's id. A bot wall's check reloads into the real page, which runs this
 * again. A wish's own page is read with it too (`./page-reader.native.tsx`).
 */
export function readerScript(job: { id: number; kind: Kind; sourceId: string }): string {
  const { kind, sourceId } = job;
  const full = kind === "product" ? "!!value&&value.price!=null" : "!!value&&value.offers.length>0";
  return `${READERS};(function(){var tries=0;(function look(){var value=null;try{value=gitalFiyat.readPage(${JSON.stringify(kind)},${JSON.stringify(sourceId)});}catch(e){}var full=${full};if(full||++tries>=${TRIES})window.ReactNativeWebView.postMessage(JSON.stringify({job:${job.id},value:value,url:location.href}));else setTimeout(look,1000);})();})();true;`;
}

function Reader({ job }: { job: Job }) {
  useEffect(() => {
    const timer = setTimeout(() => finish(job, { ok: false, blocked: refused.has(job), error: refused.has(job) ? "refused" : "timeout" }), PAGE_MS);
    return () => clearTimeout(timer);
  }, [job]);
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: "absolute", width: pageReader.size, height: pageReader.size, opacity: 0 }}>
      <WebView
        source={{ uri: job.url }}
        injectedJavaScript={readerScript(job)}
        onMessage={(event) => {
          // Any frame of the page may post too: only this job's message answers, and only in the shape asked.
          let message: { job?: unknown; value?: unknown; url?: unknown };
          try {
            message = JSON.parse(event.nativeEvent.data) as typeof message;
          } catch {
            return;
          }
          if (message?.job !== job.id || typeof message.url !== "string") return;
          const { value } = message;
          const read = job.kind === "product" ? value === null || typeof value === "object" : Array.isArray((value as { offers?: unknown } | null)?.offers);
          finish(job, read ? { ok: true, value, finalUrl: message.url, via: "webview" } : { ok: false, blocked: refused.has(job), error: "unread" });
        }}
        onHttpError={(event) => {
          if (event.nativeEvent.statusCode === 403 || event.nativeEvent.statusCode === 429) refused.add(job);
        }}
        onError={(event) => finish(job, { ok: false, blocked: false, error: event.nativeEvent.description })}
        // As the wish's reader: only the web is followed and no window opens. Incognito on iOS alone: Android's
        // clears every cookie in the app on each mount, so the other page's bot-wall pass would be gone before
        // its reload; there the wish reader's next page clears them.
        originWhitelist={["*"]}
        onShouldStartLoadWithRequest={(request) => /^(https?:|about:blank$)/i.test(request.url)}
        incognito={Platform.OS === "ios"}
        javaScriptCanOpenWindowsAutomatically={false}
        setSupportMultipleWindows={false}
        mediaPlaybackRequiresUserAction
      />
    </View>
  );
}

/** Mounted once while signed in; draws nothing but the pages a search is reading. */
export function PriceReaderHost() {
  const reading = useSyncExternalStore(subscribe, () => slots);
  return <>{reading.map((job) => (job ? <Reader key={job.id} job={job} /> : null))}</>;
}

// ---- The price watch (SPEC 7.5): the wishes' priced links read again while the app is in front ----

const WATCH_KEY = "gital.priceWatch";
let watching = false;

/**
 * Expo Go runs no task in the background on either phone, and a background task mounts no view for a
 * WebView, so the check runs when gital opens or comes to the front, at most every `WATCH_EVERY_MS`.
 * Only while a drop could ring: with reminders off, no page is read for nothing. A sign-out unmounts the watcher
 * and gives the watch up: a page answering later would ring the account's wishes for the next one on the phone.
 */
async function watchPrices(signal: Signal): Promise<void> {
  if (watching) return;
  watching = true;
  try {
    const before = readWatchState(await kv.get(WATCH_KEY));
    const now = Date.now();
    if (!isWatchDue(before, now) || !(await remindersAllowed())) return;
    // Stamped first: a check cut short by the app leaving waits for the next interval rather than rerunning at once.
    await kv.set(WATCH_KEY, JSON.stringify({ ...before, at: now }));
    const links = (await readWatchedLinks()).slice(-WATCH_MOST);
    const read = new Map<string, number | null>();
    for (const link of links) {
      if (AppState.currentState === "background") return;
      const page = await load("product", "", link.url, signal);
      if (signal.aborted) return;
      read.set(link.id, page.ok ? (productFromPage(page.value)?.priceMinor ?? null) : null);
    }
    const { drops, state } = pricesRead(links, read, before, now);
    await notifyNow(dropNotices(drops));
    await kv.set(WATCH_KEY, JSON.stringify(state));
  } finally {
    watching = false;
  }
}

/** Mounted once while signed in: a check on opening and on every return to the front. */
export function PriceWatcher() {
  useEffect(() => {
    const signal: Signal = { aborted: false };
    const watch = () => void watchPrices(signal).catch(() => {});
    watch();
    const subscription = AppState.addEventListener("change", (state) => state === "active" && watch());
    return () => {
      subscription.remove();
      signal.aborted = true;
      release(signal);
    };
  }, []);
  return null;
}

// ---- The searches, one per wish, kept for the launch so a panel opened again shows the last ----

interface WishSearch {
  request: SearchRequest;
  snapshot: SearchSnapshot | null;
  done: boolean;
  signal: Signal;
  /** The models list a model was picked from: back to it without reading the shops again. */
  list: SearchSnapshot | null;
}

const searches = new Map<string, WishSearch>();

/** A phone's share of the extension's search: one query a source, three pages checked, two seller lists. */
const SETTINGS = { disabledSources: [], queriesPerSource: 1, verifyTop: 3, expandAggregates: 2 };

function ports(signal: Signal): SearchPorts {
  return {
    sources: SOURCE_INFO,
    readSearch: (source, url) => load("search", source.id, url, signal),
    readSellers: (source, url) => load("sellers", source.id, url, signal),
    readProductPage: (sourceId, url) => load("product", sourceId, url, signal),
    // No canvas to draw a picture on: listings are matched by their words alone (gital-fiyat's ARCHITECTURE).
    fingerprint: async () => null,
    later: (task, ms) => {
      const timer = setTimeout(task, ms);
      return () => clearTimeout(timer);
    },
  };
}

function stop(wishId: string): void {
  const before = searches.get(wishId);
  if (!before) return;
  before.signal.aborted = true;
  release(before.signal);
}

function startSearch(wishId: string, request: SearchRequest, list: SearchSnapshot | null = null): void {
  stop(wishId);
  const signal: Signal = { aborted: false };
  const update = (change: Partial<WishSearch>) => {
    const now = searches.get(wishId);
    if (now?.signal !== signal) return;
    searches.set(wishId, { ...now, ...change });
    tell();
  };
  searches.set(wishId, { request, snapshot: null, done: false, signal, list });
  tell();
  void runSearch(request, SETTINGS, ports(signal), (snapshot) => update(snapshot.phase === "done" ? { snapshot, done: true } : { snapshot }), signal)
    .catch(() => {
      // A search that fails part way keeps what it found; the card offers to search again.
    })
    .finally(() => update({ done: true }));
}

function backToModels(wishId: string, list: SearchSnapshot): void {
  stop(wishId);
  searches.set(wishId, { request: list.request, snapshot: list, done: true, signal: { aborted: false }, list: null });
  tell();
}

// Checked at the door, as the wish's own links are: a listing's address came from a shop's page.
function openLink(stored: string): void {
  const url = linkFrom(stored);
  if (url) void Linking.openURL(url);
}

// ---- The card under the wish's links ----

export function PriceSearch({ wishId, name, links, onAdd }: PriceSearchProps) {
  const { palette } = useTheme();
  const search = useSyncExternalStore(subscribe, () => searches.get(wishId));
  const [open, setOpen] = useState(false);
  const request = useMemo(() => searchRequest(name, links), [name, links]);
  const view = useMemo(() => priceView(search?.snapshot?.results ?? [], links), [search, links]);
  const models = useMemo(() => modelChoices(search?.snapshot?.models ?? []), [search]);
  const typed = search?.request.models === true;
  const progress = searchProgress(search?.snapshot?.sources ?? [], search?.done === true);
  const stores = new Set(view.same.map((row) => row.shop)).size;
  const start = () => request && startSearch(wishId, request);
  const count = typed ? models.length : view.same.length + view.similar.length;
  // No count for a typed name while it runs: its listings are not results until they are sorted into models.
  const status = prices.progress(progress.looked, progress.asked, typed ? undefined : count);
  const outcome = typed ? { label: prices.showModels(models.length), empty: prices.noModels } : { label: prices.show(stores), empty: prices.none };

  return (
    <Card style={{ marginBottom: 0, gap: spacing.sm }}>
      {!search ? (
        <Start name={name} ready={request != null} onPress={start} />
      ) : !search.done ? (
        <SearchProgress share={progress.share} text={status} />
      ) : (
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            {count > 0 ? (
              <Button label={outcome.label} onPress={() => setOpen(true)} />
            ) : (
              <Text accessibilityLiveRegion="polite" style={[type.body, { color: palette.textSecondary }]}>
                {progress.answered === 0 ? prices.unreachable : outcome.empty}
              </Text>
            )}
          </View>
          <IconButton icon={RefreshCw} label={prices.again} disabled={!request} onPress={start} />
        </View>
      )}
      <Leave>
        {open && search ? (
          <PriceSheet
            wishId={wishId}
            search={search}
            progress={progress}
            status={status}
            view={view}
            models={models}
            onAdd={(row) => {
              if (!row.take) return;
              onAdd(row.take.url, row.take.priceMinor);
              announce(prices.added(row.shop));
            }}
            onClose={() => setOpen(false)}
          />
        ) : null}
      </Leave>
    </Card>
  );
}

/** A name that names no product is not searched: the hint says what to write instead. */
function Start({ name, ready, onPress }: { name: string; ready: boolean; onPress: () => void }) {
  const vague = !ready && name.trim() !== "";
  return (
    <>
      <Button label={prices.search} icon={Search} variant="secondary" disabled={!ready} onPress={onPress} />
      <Body muted>{vague ? prices.vague : prices.searchHint(SOURCE_INFO.filter((source) => source.kind !== "aggregator").length - 2)}</Body>
    </>
  );
}


function SearchProgress({ share, text }: { share: number; text: string }) {
  const { palette } = useTheme();
  return (
    <View accessibilityLiveRegion="polite" style={{ gap: spacing.sm }}>
      <Text style={[type.body, { color: palette.textStrong, fontWeight: weight.medium }]}>{prices.searching}</Text>
      <ProgressBar value={share} />
      <Text style={[type.small, { color: palette.textSecondary }]}>{text}</Text>
    </View>
  );
}

interface SheetProps {
  wishId: string;
  search: WishSearch;
  progress: ReturnType<typeof searchProgress>;
  status: string;
  view: PriceView;
  models: readonly ModelChoice[];
  onAdd: (row: PriceRow) => void;
  onClose: () => void;
}

/** A typed name's models, a picked model's prices while they are read, or the product's prices. */
function PriceSheet({ wishId, search, progress, status, view, models, onAdd, onClose }: SheetProps) {
  const { request, snapshot, done, list } = search;

  return (
    <ReadSheet detents title={prices.title} onClose={onClose}>
      <Body muted>{prices.looked(request.listing.title, progress.answered)}</Body>
      {list ? (
        <View style={{ alignItems: "flex-start", marginTop: spacing.md }}>
          <Button label={prices.backToModels} icon={ChevronLeft} variant="ghost" size="sm" onPress={() => backToModels(wishId, list)} />
        </View>
      ) : null}
      {!done ? (
        <View style={{ marginTop: spacing.lg }}>
          <SearchProgress share={progress.share} text={status} />
        </View>
      ) : request.models ? (
        <>
          <Body muted style={{ marginTop: spacing.lg }}>
            {prices.modelsHint(models.length)}
          </Body>
          <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
            {models.map((model) => (
              <ModelCard key={model.id} model={model} onPress={() => startSearch(wishId, model.request, snapshot)} />
            ))}
          </View>
        </>
      ) : (
        <Results key={snapshot?.startedAt} view={view} onAdd={onAdd} />
      )}
    </ReadSheet>
  );
}

type Tab = "same" | "similar";

/** Keyed by its search, so a model picked after another opens on its own first tab. */
function Results({ view, onAdd }: { view: PriceView; onAdd: (row: PriceRow) => void }) {
  const { palette, scheme } = useTheme();
  const [tab, setTab] = useState<Tab>(view.same.length > 0 ? "same" : "similar");
  const [weakOpen, setWeakOpen] = useState(false);
  const rows = tab === "same" ? view.same : view.similar;
  const cheapest = view.cheapest;

  return (
    <>
      {cheapest ? (
        <View style={{ ...cardEdge(scheme), backgroundColor: palette.primarySoft, gap: offset.tight, marginTop: spacing.lg }}>
          <Text style={[type.label, { color: palette.accentText }]}>{prices.cheapest}</Text>
          <Text style={[type.amount, { color: palette.textStrong }]}>{formatMinor(cheapest.priceMinor)}</Text>
          <Text style={[type.small, { color: palette.textSecondary }]}>{tr.common.joined(cheapest.shop, cheapest.freeShipping ? prices.freeShipping : undefined)}</Text>
          {view.savingMinor ? <Text style={[type.small, { color: palette.successText, fontWeight: weight.medium }]}>{prices.saving(view.savingMinor)}</Text> : null}
        </View>
      ) : null}
      <View style={{ marginTop: spacing.lg }}>
        <Segmented
          label={prices.tabsLabel}
          options={[
            { id: "same", name: prices.tabs.same(view.same.length) },
            { id: "similar", name: prices.tabs.similar(view.similar.length) },
          ]}
          chosen={tab}
          onChoose={setTab}
        />
      </View>
      <Body muted style={{ marginTop: spacing.md }}>
        {rows.length === 0 ? (tab === "same" ? prices.sameEmpty : prices.similarEmpty) : tab === "same" ? prices.sameHint : prices.similarHint}
      </Body>
      <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
        {rows.map((row) => (
          <PriceCard key={row.id} row={row} same={tab === "same"} onAdd={() => onAdd(row)} />
        ))}
      </View>
      {tab === "similar" && view.weak.length > 0 ? (
        <View style={{ gap: spacing.sm, marginTop: spacing.lg }}>
          <Button label={prices.weak(view.weak.length)} icon={weakOpen ? ChevronUp : ChevronDown} variant="ghost" size="sm" onPress={() => setWeakOpen(!weakOpen)} />
          {weakOpen ? view.weak.map((row) => <PriceCard key={row.id} row={row} same={false} onAdd={() => onAdd(row)} />) : null}
        </View>
      ) : null}
      {tab === "similar" && view.hidden > 0 ? (
        <Body muted style={{ marginTop: spacing.md }}>
          {prices.hidden(view.hidden)}
        </Body>
      ) : null}
    </>
  );
}

/** One model of a typed name: what it is, how widely it sells, its cheapest price; a tap reads its prices. */
function ModelCard({ model, onPress }: { model: ModelChoice; onPress: () => void }) {
  const { palette, scheme } = useTheme();
  const glass = pane(scheme, "card", useReduceTransparency());
  const detail = prices.modelDetail(model.stores, model.offers);
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={tr.common.withDetail(model.title, tr.common.withDetail(detail, prices.from(formatMinor(model.priceMinor))))}
      accessibilityHint={prices.openModel}
      onPress={onPress}
      style={(state) => ({ ...glass, ...cardEdge(scheme), flexDirection: "row", alignItems: "center", gap: spacing.md, ...interactionSurface(palette, state, { base: glass.backgroundColor as string }) })}
    >
      <View style={{ flex: 1, minWidth: 0, gap: offset.tight }}>
        <Text numberOfLines={2} style={[type.body, { color: palette.textStrong, fontWeight: weight.medium }]}>
          {model.title}
        </Text>
        <Text numberOfLines={1} style={[type.small, { color: palette.textSecondary }]}>
          {detail}
        </Text>
      </View>
      <View style={{ alignItems: "flex-end", gap: offset.tight }}>
        <Text style={[type.body, { color: palette.textStrong, fontWeight: weight.semibold }]}>{formatMinor(model.priceMinor)}</Text>
        <Text style={[type.small, { color: palette.textSecondary }]}>{prices.cheapestShort}</Text>
      </View>
      <View style={{ width: controlSize.minimumTarget, alignItems: "center" }}>
        <ChevronRight accessible={false} size={iconSize.control} color={palette.textSecondary} strokeWidth={iconStroke.regular} />
      </View>
    </Press>
  );
}

/**
 * One listing: the shop, what it is, the price. A same listing takes "+" to join the wish, and once it is
 * one of its links says so; the others only open. The trailing column is always there, so every price lines up.
 */
function PriceCard({ row, same, onAdd }: { row: PriceRow; same: boolean; onAdd: () => void }) {
  const { palette, scheme } = useTheme();
  const glass = pane(scheme, "card", useReduceTransparency());
  const detail = same ? row.title : tr.common.joined(row.difference ?? undefined, row.shop);
  // The "+" stands beside the press, not in it: a screen reader takes a button inside a link as one control and never reaches it.
  const adds = same && !row.mine && row.take != null;
  return (
    <View style={{ ...glass, ...cardEdge(scheme), padding: 0, flexDirection: "row", alignItems: "center", overflow: "hidden" }}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={tr.common.withDetail(same ? row.shop : row.title, tr.common.withDetail(detail, formatMinor(row.priceMinor)))}
        accessibilityHint={prices.open(row.shop)}
        onPress={() => openLink(row.url)}
        style={(state) => ({ flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: spacing.md, padding: density.list.cardPadding, ...interactionSurface(palette, state) })}
      >
        {same ? <Tile id={row.shop} name={row.shop} size={listCard.tile} /> : null}
        <View style={{ flex: 1, minWidth: 0, gap: offset.tight }}>
          <Text numberOfLines={same ? 1 : 2} style={[type.body, { color: palette.textStrong, fontWeight: weight.medium }]}>
            {same ? row.shop : row.title}
          </Text>
          <Text numberOfLines={2} style={[type.small, { color: palette.textSecondary }]}>
            {detail}
          </Text>
        </View>
        <View style={{ alignItems: "flex-end", gap: offset.tight }}>
          <Text style={[type.body, { color: palette.textStrong, fontWeight: weight.semibold }]}>{formatMinor(row.priceMinor)}</Text>
          {row.freeShipping ? <Text style={[type.small, { color: palette.successText }]}>{prices.freeShipping}</Text> : null}
          {row.mine ? <Text style={[type.small, { color: palette.accentText, fontWeight: weight.medium }]}>{prices.mine}</Text> : null}
        </View>
        {adds ? null : (
          <View style={{ width: controlSize.minimumTarget, alignItems: "center" }}>
            {same && row.mine ? (
              <Check accessible={false} size={iconSize.control} color={palette.accentText} strokeWidth={iconStroke.regular} />
            ) : (
              <ExternalLink accessible={false} size={iconSize.control} color={palette.textSecondary} strokeWidth={iconStroke.regular} />
            )}
          </View>
        )}
      </Pressable>
      {adds ? (
        <View style={{ paddingRight: density.list.cardPadding }}>
          <IconButton icon={Plus} label={prices.add(row.shop)} tone="primary" onPress={onAdd} />
        </View>
      ) : null}
    </View>
  );
}
