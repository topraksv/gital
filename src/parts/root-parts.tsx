/**
 * The root layout's parts that are Gital's own (the layout is the kit's,
 * `src/app/_layout.tsx`): the gesture root and the held-awake screen, the
 * signed-in routes, what a person shares, and what runs beside the routes once
 * signed in. Gital has no device lock.
 */

import { useEffect, type ReactNode } from "react";
import { AppState } from "react-native";
import { router } from "expo-router";

import { useSharedLists } from "../data/hooks";
import { createList } from "../data/lists";
import { addWish, readCollections } from "../data/wishes";
import { LINK_MAX, linkFrom } from "../domain/wishes";
import { tr } from "../i18n/tr";
import { clipboardOffer } from "../services/clipboard-link";
import { followReminderTaps, remindersAvailable, replanReminders } from "../kit/services/reminders";
import { inviteTokenFrom } from "../sync/sharing";
import { appConfirm, appError, appPrompt } from "../kit/ui/dialog";
import { GestureRoot } from "../ui/list-motion";
import { PageReaderHost, readLinkPages } from "../ui/page-reader";
import { PriceReaderHost, PriceWatcher } from "../ui/price-search";
import { useStayAwake } from "../ui/stay-awake";

/** Lists are dragged and swiped, and the screen stays on while Ayarlar allows it. */
export function RootFrame({ children }: { children: ReactNode }) {
  useStayAwake();
  return <GestureRoot>{children}</GestureRoot>;
}

const UNLOCKED = { locked: false, unlock: () => {} } as const;

/** No device lock: never locked, and known from the start. */
export function useDeviceLock(_ready: boolean, _userId: string | null): { locked: boolean | null; unlock: () => void } {
  return UNLOCKED;
}

export function useNavigationAcrossLock(_locked: boolean | null, _navigatorShown: boolean, _userId: string | null): void {}

export function LockScreen(_props: { unlock: () => Promise<unknown> | void; background: string }) {
  return null;
}

/** The routes only an account opens (SPEC 9.1). */
export const SIGNED_IN_ROUTES = ["(tabs)", "list/[id]", "shop/[id]", "collection/[id]", "sync-issues", "data-reset", "account-security", "invite", "person/[id]"] as const;

/** The lists this person shares with someone else (SPEC 1.3). */
export function useSharedIds(userId: string): readonly string[] {
  return useSharedLists(userId).data;
}

/** Beside the routes while signed in; `open` while the account is not frozen and the first screen has drawn. */
export function SignedInHosts({ open }: { userId: string; open: boolean }) {
  return (
    <>
      <ReminderPlanner />
      <PriceWatcher />
      {open ? (
        <>
          <ClipboardLinkOffer />
          <ReminderTaps />
        </>
      ) : null}
      <PageReaderHost />
      <PriceReaderHost />
    </>
  );
}

/** Planned at open and on each trip to the background (SPEC 12.1), when the lists are as they will
 *  stay; a failed plan keeps the last. */
function ReminderPlanner() {
  useEffect(() => {
    if (!remindersAvailable) return;
    const plan = () => void replanReminders(null).catch(() => {});
    plan();
    const subscription = AppState.addEventListener("change", (state) => state === "background" && plan());
    return () => subscription.remove();
  }, []);
  return null;
}

/** Not while the account is frozen: a tap must not open a screen behind the lock. */
function ReminderTaps() {
  useEffect(() => (remindersAvailable ? followReminderTaps((route) => router.push(route)) : undefined), []);
  return null;
}

/** A product link on the clipboard, offered once at open (SPEC 2.9), becomes a wish in the first
 *  collection this person can add to, or in a new one. */
function ClipboardLinkOffer() {
  useEffect(() => {
    void (async () => {
      const offer = await clipboardOffer();
      if (!offer) return;
      const token = offer.url ? inviteTokenFrom(offer.url) : null;
      if (token) {
        if (await appConfirm(tr.sharing.clipboardTitle, tr.sharing.clipboardMessage, tr.sharing.clipboardOpen)) {
          router.push({ pathname: "/invite", params: { token } });
        }
        return;
      }
      const typed = await appPrompt(tr.clipboard.title, offer.url ? tr.clipboard.message : tr.clipboard.pasteMessage, {
        confirmLabel: tr.clipboard.add,
        examples: tr.placeholders.link,
        initialValue: offer.url ?? "",
        maxLength: LINK_MAX,
      });
      if (typed == null || typed.trim() === "") return;
      const url = linkFrom(typed);
      if (!url) return appError(tr.wishes.linkInvalid);
      const collection = (await readCollections()).find((held) => !held.viewer)?.id ?? (await createList(tr.clipboard.collection, "wish"));
      readLinkPages(await addWish(collection, url));
      router.push({ pathname: "/collection/[id]", params: { id: collection } });
    })().catch(() => appError(tr.errors.saveFailed));
  }, []);
  return null;
}
