/**
 * What Gital does with a selection (`docs/SPEC.md` 4.5, `docs/UI-app.md` section
 * 5): the header it takes over, the one undoable delete, and the card a
 * selection can choose; and how a record's own page ends, by the person's hand
 * or another's. Choosing is the kit's `selection.tsx`.
 */

import { useState, type ComponentProps, type ReactNode } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import ListChecks from "lucide-react-native/icons/list-checks";
import Trash from "lucide-react-native/icons/trash";
import X from "lucide-react-native/icons/x";

import { deleteLists, restoreList } from "../data/lists";
import { leaveList } from "../data/members";
import { tr } from "../i18n/tr";
import type { LiveResult } from "../kit/data/live-query";
import { useSyncStatus } from "../kit/sync/status";
import { Button, IconButton, Missing, Notice, Screen, SlideUp, usePulledOnce } from "./components";
import { LinkCard } from "../kit/ui/record-row";
import { appConfirm, appError } from "../kit/ui/dialog";
import { mediumTap } from "../kit/ui/haptics";
import { RowMotion } from "../kit/ui/layout-motion";
import { RowSwipe } from "../kit/ui/row-swipe";
import { navigateBack } from "../kit/ui/navigation";
import type { Selection } from "../kit/ui/selection";
import { showNotice, showUndo } from "../kit/ui/undo";
import { motion, spacing } from "./theme";

/** The header a selection takes over: the count, and select all, delete and cancel as icon buttons, so a narrow header keeps the count its room. */
export function selectionHeader<Row>(selection: Selection<Row>, onDelete: (chosen: Row[]) => void, title: string | undefined, actions: ReactNode) {
  if (!selection.active) return { title, actions };
  const remove = () => {
    selection.clear();
    onDelete(selection.chosen);
  };
  return {
    title: tr.selection.title(selection.count),
    actions: (
      <View style={{ flexDirection: "row", gap: spacing.xs }}>
        <IconButton icon={ListChecks} label={tr.selection.all} onPress={selection.selectAll} disabled={selection.allChosen} />
        <IconButton icon={Trash} label={tr.selection.delete} tone="danger" onPress={remove} />
        <IconButton icon={X} label={tr.selection.cancel} onPress={selection.clear} />
      </View>
    ),
  };
}

/**
 * Delete what was asked, once: the touch, the write, one undo bar naming it,
 * and the error dialog if the write fails. `rows` is one or many; with many,
 * the bar counts them by `noun` (`tr.selection.nouns`) and the one undo
 * restores all.
 */
export async function deleteWithUndo<Snapshot>(
  rows: readonly { id: string; name: string }[],
  noun: string,
  write: (ids: string[]) => Promise<Snapshot | null | undefined>,
  undo: (snapshot: Snapshot) => Promise<unknown>,
): Promise<void> {
  mediumTap();
  try {
    const snapshot = await write(rows.map((row) => row.id));
    if (!snapshot) return;
    const message = rows.length === 1 ? tr.common.deleted(rows[0]!.name) : tr.selection.deleted(rows.length, noun);
    showUndo(message, () => undo(snapshot));
  } catch {
    void appError(tr.errors.deleteFailed);
  }
}

/** The tab a record's page belongs to. */
const TABS = { "/": tr.tabs.lists, "/wishes": tr.tabs.wishes, "/history": tr.tabs.history } as const;
type Tab = keyof typeof TABS;

/** The way on from a page with nothing left on it. Gone back to, not put in the page's place, which would mount the tabs twice. */
export function TabButton({ tab }: { tab: Tab }) {
  const router = useRouter();
  return <Button label={TABS[tab]} onPress={() => router.dismissTo(tab)} />;
}

/**
 * A record's page while the record is not there: still being read, or gone.
 * Gone is said once a pull has finished, since a device just signed in holds
 * nothing; and then it stays said, as a retry of the sync asks again. A first
 * pull that failed says only that.
 */
export function RecordGone({ query, text, tab }: { query: Pick<LiveResult<unknown>, "status" | "retry" | "updatedAt">; text: string; tab: Tab }) {
  const answered = usePulledOnce();
  const failed = useSyncStatus(({ state, lastSyncAt }) => state === "error" && lastSyncAt == null);
  const [known, setKnown] = useState(answered && !failed);
  if (answered && !failed && !known) setKnown(true);
  const gone = known && query.updatedAt != null;
  return (
    <Screen back={tab} title={gone ? TABS[tab] : undefined} width="workspace">
      {gone || query.status === "error" ? <Missing query={query} text={text} /> : null}
      {!known && failed ? <Notice tone="error" text={tr.sync.errGeneric} /> : null}
      {gone || failed ? <TabButton tab={tab} /> : null}
    </Screen>
  );
}

/**
 * The open list's or collection's end by this person's own hand, deleted or
 * left: held as `leaving` while the screen animates away, so its page never
 * says that it is gone, then back to `home`.
 */
export function useLeaving<Row extends { id: string; name: string }>(home: Tab) {
  const router = useRouter();
  const [leaving, setLeaving] = useState<Row | null>(null);
  const end = async (current: Row, write: () => Promise<void>, failed: string) => {
    setLeaving(current);
    try {
      await write();
      navigateBack(router, home);
    } catch {
      setLeaving(null);
      void appError(failed);
    }
  };
  const remove = (current: Row) => {
    mediumTap();
    return end(current, async () => {
      const snapshot = await deleteLists([current.id]);
      if (snapshot) showUndo(tr.common.deleted(current.name), () => restoreList(snapshot));
    }, tr.errors.deleteFailed);
  };
  const leave = async (current: Row, userId: string) => {
    if (!(await appConfirm(tr.sharing.leaveTitle, tr.sharing.leaveMessage(current.name), tr.sharing.leaveConfirm))) return;
    await end(current, async () => {
      await leaveList(current.id, userId);
      showNotice(tr.sharing.left(current.name));
    }, tr.errors.saveFailed);
  };
  return { leaving, remove, leave };
}

/** A card of Listeler or İstekler: only an owner can delete it, so only an owner swipes or chooses it. */
export function OwnedCard({
  item,
  selection,
  deleteLabel,
  onDelete,
  open,
  ...card
}: {
  item: { id: string; owner: boolean };
  selection: Selection<unknown>;
  deleteLabel: string;
  onDelete: () => void;
  open: () => void;
} & Omit<ComponentProps<typeof LinkCard>, "onOpen" | "onLongPress" | "selected">) {
  const left = item.owner ? { icon: Trash, tone: "destructive" as const, label: deleteLabel, run: onDelete } : undefined;
  return (
    <RowMotion>
      <SlideUp distance={motion.travel.bar}>
        <RowSwipe left={selection.active ? undefined : left}>
          <LinkCard
            {...card}
            onOpen={() => (selection.active ? (item.owner ? selection.toggle(item.id) : undefined) : open())}
            onLongPress={item.owner ? () => selection.begin(item.id) : undefined}
            selected={selection.active && item.owner ? selection.has(item.id) : undefined}
          />
        </RowSwipe>
      </SlideUp>
    </RowMotion>
  );
}
