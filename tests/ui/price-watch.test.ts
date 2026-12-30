/**
 * The price watch (SPEC 7.5) belongs to the account signed in when it started: a sign-out lets go of the pages
 * it is reading, so a page that answers later rings nothing for the next account on the phone.
 */

import { describe, expect, it, vi } from "vitest";

const effects = vi.hoisted(() => ({ cleanups: [] as (() => void)[] }));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  // Components are called as functions here: an effect runs at once and its cleanup is kept for the unmount.
  useEffect: (effect: () => (() => void) | void) => {
    const cleanup = effect();
    if (cleanup) effects.cleanups.push(cleanup);
  },
  useSyncExternalStore: (_subscribe: unknown, snapshot: () => unknown) => snapshot(),
}));
vi.mock("react-native", () => ({
  AppState: { currentState: "active", addEventListener: () => ({ remove: () => {} }) },
  Linking: {},
  Platform: { OS: "ios" },
  Text: "Text",
  View: "View",
}));
vi.mock("react-native-webview", () => ({ WebView: "WebView" }));
for (const icon of ["check", "chevron-down", "chevron-left", "chevron-right", "chevron-up", "external-link", "plus", "refresh-cw", "search"]) {
  vi.doMock(`lucide-react-native/icons/${icon}`, () => ({ default: "Icon" }));
}
vi.mock("../../src/ui/components", () => ({}));
vi.mock("../../src/kit/ui/dialog", () => ({}));
vi.mock("../../src/kit/ui/glass", () => ({}));
vi.mock("../../src/kit/ui/glass-state", () => ({}));
vi.mock("../../src/kit/ui/interaction", () => ({}));
vi.mock("../../src/kit/ui/press", () => ({}));
vi.mock("../../src/kit/ui/segmented", () => ({}));
vi.mock("../../src/kit/ui/sheets", () => ({}));
vi.mock("../../src/ui/theme", () => ({ pageReader: { size: 1 } }));
const stored = vi.hoisted(() => new Map<string, string>());
vi.mock("../../src/kit/services/kv", () => ({
  kv: { get: async (key: string) => stored.get(key) ?? null, set: async (key: string, value: string) => void stored.set(key, value) },
}));
const reminders = vi.hoisted(() => ({ notifyNow: vi.fn(async () => {}), remindersAllowed: async () => true }));
vi.mock("../../src/kit/services/reminders", () => reminders);
vi.mock("../../src/parts/reminder-parts", () => ({ dropNotices: (drops: unknown[]) => drops }));
vi.mock("../../src/data/wishes", () => ({
  readWatchedLinks: async () => [
    { id: "0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b", url: "https://www.trendyol.com/x-p-1", priceMinor: 10000, wishName: "A-wish" },
    { id: "0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f9c8d", url: "https://www.trendyol.com/y-p-2", priceMinor: 20000, wishName: "A-other" },
  ],
}));

type Element = { type: unknown; props: Record<string, unknown> & { children?: unknown } };
const settle = () => new Promise((done) => setTimeout(done, 0));

/** The hidden page a job is read in, and its WebView's answer to the reader's message. */
function answer(reader: Element, price: number) {
  const { job } = reader.props as { job: { id: number } };
  const draw = (reader.type as (props: unknown) => Element)(reader.props);
  const webView = draw.props.children as Element;
  (webView.props.onMessage as (event: unknown) => void)({ nativeEvent: { data: JSON.stringify({ job: job.id, value: { price }, url: "https://www.trendyol.com/x-p-1" }) } });
}

describe("the price watch", () => {
  it("rings nothing for the next account once its account signed out", async () => {
    const { PriceReaderHost, PriceWatcher } = await import("../../src/ui/price-search.native");
    const reading = () => ((PriceReaderHost() as Element).props.children as (Element | null)[]).filter((r): r is Element => r != null);
    PriceWatcher();
    await settle();
    // The first link reads half its price; the second is still loading when the account signs out.
    answer(reading()[0]!, 50);
    await settle();
    const late = reading();
    expect(late, "the second link is being read").toHaveLength(1);

    for (const unmount of effects.cleanups.splice(0)) unmount();
    expect(reading(), "the sign-out lets go of the page").toEqual([]);
    // The next account signs in, and the page the first one asked for answers at last.
    answer(late[0]!, 100);
    await settle();
    expect(reminders.notifyNow).not.toHaveBeenCalled();
  });
});
