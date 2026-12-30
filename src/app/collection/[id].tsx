import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Text, View, type TextInputInstance, type ViewInstance } from "react-native";
import { Redirect, useLocalSearchParams } from "expo-router";
import ArrowUpDown from "lucide-react-native/icons/arrow-up-down";
import Check from "lucide-react-native/icons/check";
import Gift from "lucide-react-native/icons/gift";
import Plus from "lucide-react-native/icons/plus";
import Trash from "lucide-react-native/icons/trash";
import Undo2 from "lucide-react-native/icons/undo-2";

import { useCollections, useWishes } from "../../data/hooks";
import { addWish, deleteWishes, restoreWish, saveWish, toggleWishBought, type Collection, type WishChange } from "../../data/wishes";
import { LINK_MAX, WISH_ORDERS, leadOf, shopOf, sortWishes, type Wish, type WishOrder } from "../../domain/wishes";
import { formatMinor } from "../../domain/money";
import { tr } from "../../i18n/tr";
import { ArrivalScope, Body, Card, EmptyState, IconButton, Missing, ReadFailed, Screen, SectionHeader, SlideUp, QuickAddRow, Tile } from "../../ui/components";
import { Figure } from "../../kit/ui/figure";
import { RowOpen, RowTick } from "../../kit/ui/record-row";
import { Leave, appError } from "../../kit/ui/dialog";
import { selectionTap } from "../../kit/ui/haptics";
import type { MemberRole } from "../../parts/schema";
import { EditLook } from "../../ui/list-sheet";
import { EditorsOnly, PeopleActions, emptyHintFor, useShare } from "../../ui/members-sheet";
import { RowMotion } from "../../kit/ui/layout-motion";
import { bornHere, type Birthplace } from "../../kit/ui/row-birth";
import { RowSwipe } from "../../kit/ui/row-swipe";
import { readLinkPages, readUnreadPages, useReadingWish } from "../../ui/page-reader";
import { density, itemRow, motion, offset, spacing, type, useTheme, weight } from "../../ui/theme";
import { WishSuggestions } from "../../ui/suggestions";
import { deleteWithUndo, selectionHeader, useLeaveDeleted } from "../../ui/selection-actions";
import { useSelection } from "../../kit/ui/selection";
import { WishSheet, WishView } from "../../ui/wish-sheet";

/** One wish collection (SPEC 7): what is wished, the most wanted first, and what it comes to. */
export default function CollectionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const collections = useCollections();
  const wishes = useWishes(id);
  // A collection is shared as a list is (SPEC 7.8).
  const { members, userId, role, viewer } = useShare(id);
  const queries = [collections, wishes, members];
  const { leaving, remove } = useLeaveDeleted<Collection>("/wishes");
  const [editing, setEditing] = useState<Wish | null>(null);
  // How the open wishes are ordered, for this visit: a price order is a question asked now.
  const [order, setOrder] = useState<WishOrder>("wanted");
  const shown = sortWishes(wishes.data, order);
  const selection = useSelection(shown);
  const plus = useRef<ViewInstance>(null);
  const collection = leaving ?? collections.data.find((candidate) => candidate.id === id);
  // Never for a viewer, whose write the server refuses; so not before the members are read.
  const reads = members.updatedAt != null && !viewer;
  useEffect(() => {
    if (reads) readUnreadPages(wishes.data);
  }, [reads, wishes.data]);

  if (collections.updatedAt != null && !collection) return <Redirect href="/wishes" />;

  const open = shown.filter((wish) => wish.boughtAt == null);
  const bought = shown.filter((wish) => wish.boughtAt != null);

  const toggle = async (wish: Wish) => {
    try {
      await toggleWishBought(wish.id);
    } catch {
      void appError(tr.errors.saveFailed);
    }
  };

  const save = async (wish: Wish, change: WishChange) => {
    setEditing(null);
    try {
      await saveWish(wish.id, change);
      readLinkPages(wish.id);
    } catch {
      void appError(tr.errors.saveFailed);
    }
  };

  const removeWishes = (chosen: readonly Wish[]) => {
    setEditing(null);
    return deleteWithUndo(chosen, tr.selection.nouns.wish, deleteWishes, restoreWish);
  };
  const removeWish = (wish: Wish) => removeWishes([wish]);

  const row = (wish: Wish) => {
    const right = { icon: wish.boughtAt != null ? Undo2 : Check, tone: "secondary" as const, label: (wish.boughtAt != null ? tr.wishes.markNotBought : tr.wishes.markBought)(wish.name), run: () => void toggle(wish) };
    const left = { icon: Trash, tone: "destructive" as const, label: tr.wishes.deleteWish(wish.name), run: () => void removeWish(wish) };
    return (
      <RowMotion key={wish.id} bornFrom={viewer ? undefined : plus}>
        {viewer ? (
          <SlideUp distance={motion.travel.bar}>
            <WishRow wish={wish} onOpen={() => setEditing(wish)} onToggle={() => undefined} readOnly />
          </SlideUp>
        ) : (
          <RowSwipe {...(selection.active ? {} : { right, left })}>
            <WishRow
              wish={wish}
              onOpen={() => (selection.active ? selection.toggle(wish.id) : setEditing(wish))}
              onLongPress={() => selection.begin(wish.id)}
              selected={selection.active ? selection.has(wish.id) : undefined}
              onToggle={() => {
                if (selection.active) return selection.toggle(wish.id);
                selectionTap();
                void toggle(wish);
              }}
            />
          </RowSwipe>
        )}
      </RowMotion>
    );
  };

  return (
    <Screen
      back="/wishes"
      {...selectionHeader(
        selection,
        (chosen) => void removeWishes(chosen),
        collection?.name,
        <CollectionActions
          collection={leaving ? undefined : collection}
          roleKnown={members.updatedAt != null}
          userId={userId}
          role={role}
          viewer={viewer}
          order={order}
          canOrder={open.length >= 2}
          onOrder={setOrder}
          onRemove={remove}
        />,
      )}
      width="workspace"
    >
      {queries.some((query) => query.status === "error") ? (
        <ReadFailed queries={queries} />
      ) : collection && queries.every((query) => query.updatedAt != null) ? (
        <ArrivalScope>
          <EditorsOnly viewer={viewer} fallback={<Card style={{ marginBottom: spacing.lg }}><Body muted>{tr.sharing.viewOnly}</Body></Card>}>
            <AddWish listId={collection.id} open={open} plus={plus} />
          </EditorsOnly>
          {collection.openTotalMinor == null ? null : <OpenTotal totalMinor={collection.openTotalMinor} />}
          {wishes.data.length === 0 ? (
            <EmptyState icon={Gift} title={tr.wishes.itemsEmptyTitle} hint={emptyHintFor(viewer, tr.wishes.itemsEmptyHint)} />
          ) : (
            <View style={{ gap: density.list.rowGap }}>
              {[
                ...open.map(row),
                bought.length > 0 ? (
                  <RowMotion key="bought">
                    <SlideUp distance={motion.travel.bar}>
                      <SectionHeader stacked>{tr.wishes.bought}</SectionHeader>
                    </SlideUp>
                  </RowMotion>
                ) : null,
                ...bought.map(row),
              ]}
            </View>
          )}
        </ArrivalScope>
      ) : (
        <Missing query={collections} text={tr.wishes.notFound} found={collection != null} />
      )}
      <Leave>
        {editing ? (
          <WishPanel
            key={editing.id}
            viewer={viewer}
            wish={editing}
            onSave={(change) => save(editing, change)}
            onDelete={() => removeWish(editing)}
            onClose={() => setEditing(null)}
          />
        ) : null}
      </Leave>
    </Screen>
  );
}

/** A wish opened: the panel to change it, or for a viewer the one to read it. */
function WishPanel({ viewer, ...sheet }: ComponentProps<typeof WishSheet> & { viewer: boolean }) {
  return viewer ? <WishView wish={sheet.wish} onClose={sheet.onClose} /> : <WishSheet {...sheet} />;
}

/** The header's actions outside choosing; none while the collection is not there or is going. */
function CollectionActions({
  collection,
  roleKnown,
  userId,
  role,
  viewer,
  order,
  canOrder,
  onOrder,
  onRemove,
}: {
  collection: Collection | undefined;
  roleKnown: boolean;
  userId: string;
  role: MemberRole;
  viewer: boolean;
  order: WishOrder;
  canOrder: boolean;
  onOrder: (order: WishOrder) => void;
  onRemove: (collection: Collection) => void;
}) {
  if (!collection || !roleKnown) return null;
  return (
    <>
      {canOrder ? (
        <IconButton
          icon={ArrowUpDown}
          text={tr.wishes.orders[order]}
          label={tr.wishes.orderLabel(tr.wishes.orders[order])}
          onPress={() => onOrder(WISH_ORDERS[(WISH_ORDERS.indexOf(order) + 1) % WISH_ORDERS.length]!)}
        />
      ) : null}
      <PeopleActions list={collection} userId={userId} role={role} back="/wishes" deleteLabel={tr.wishes.delete(collection.name)} onDelete={() => onRemove(collection)}>
        <EditorsOnly viewer={viewer}>
          <EditLook list={collection} label={tr.wishes.edit(collection.name)} />
        </EditorsOnly>
      </PeopleActions>
    </>
  );
}

/** What the open wishes come to. */
function OpenTotal({ totalMinor }: { totalMinor: number }) {
  const { palette } = useTheme();
  return (
    <Card style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
      <Text style={[type.small, { flex: 1, minWidth: 0, color: palette.textSecondary }]}>{tr.wishes.openTotal}</Text>
      <Figure value={formatMinor(totalMinor)} label={formatMinor(totalMinor)} style={{ ...type.body, fontWeight: weight.semibold, color: palette.textStrong }} />
    </Card>
  );
}

/** A name or a pasted link; a link becomes a wish named after its shop (SPEC 7.1). */
function AddWish({ listId, open, plus }: { listId: string; open: readonly { name: string }[]; plus: Birthplace }) {
  const [text, setText] = useState("");
  const field = useRef<TextInputInstance>(null);
  const add = async (typed = text) => {
    if (typed.trim() === "") return;
    setText("");
    bornHere(plus);
    try {
      readLinkPages(await addWish(listId, typed));
      selectionTap();
    } catch {
      setText((current) => (current === "" ? typed : current));
      void appError(tr.errors.saveFailed);
    }
  };
  return (
    <View style={{ gap: spacing.sm, marginBottom: spacing.lg }}>
      <QuickAddRow
        ref={field}
        value={text}
        onChangeText={setText}
        onSubmitEditing={() => void add()}
        autoCapitalize="none"
        accessibilityLabel={tr.wishes.addLabel}
        examples={tr.placeholders.wishAdd}
        maxLength={LINK_MAX}
      >
        <View ref={plus} collapsable={false}>
          <IconButton icon={Plus} label={tr.wishes.add} tone="primary" field onPress={() => void add()} />
        </View>
      </QuickAddRow>
      {text ? (
        <WishSuggestions
          text={text}
          listed={open}
          onPick={(entries) => {
            // A wish is one name, never split at a comma: the chip's is the one added.
            void add(entries.at(-1)!.name);
            field.current?.focus();
          }}
        />
      ) : null}
    </View>
  );
}

/** What a wish's row says under its name: wanted most, where it is cheapest and for how much, or the guess. */
function detailOf(wish: Wish): { text: string; wanted?: boolean }[] {
  const lead = leadOf(wish.links);
  const parts: { text: string; wanted?: boolean }[] = [];
  if (wish.priority === 2) parts.push({ text: tr.wishes.wanted, wanted: true });
  if (lead) parts.push({ text: shopOf(lead.url) });
  if (lead?.priceMinor != null) parts.push({ text: formatMinor(lead.priceMinor) });
  else if (wish.estimateMinor != null) parts.push({ text: tr.wishes.estimated(wish.estimateMinor) });
  if (wish.dueOn && wish.boughtAt == null) parts.push({ text: tr.wishes.dueOn(wish.dueOn) });
  return parts;
}

function WishRow({
  wish,
  onOpen,
  onToggle,
  onLongPress,
  selected,
  readOnly = false,
}: {
  wish: Wish;
  onOpen: () => void;
  onToggle: () => void;
  onLongPress?: () => void;
  /** Defined while a selection is under way: whether this row is in it. */
  selected?: boolean;
  readOnly?: boolean;
}) {
  const { palette } = useTheme();
  const done = wish.boughtAt != null;
  const parts = detailOf(wish);
  if (useReadingWish(wish.id)) parts.push({ text: tr.wishes.reading });
  return (
    <Card bleed style={{ flexDirection: "row", marginBottom: 0 }}>
      <RowOpen label={tr.common.withDetail(wish.name, parts.map((part) => part.text).join(", "))} hint={readOnly ? tr.wishes.viewWishHint : tr.wishes.openWishHint} onPress={onOpen} onLongPress={onLongPress} selected={selected}>
        <Tile id={wish.id} name={wish.name} photo={wish.photo} size={itemRow.tile} />
        <View style={{ flex: 1, minWidth: 0, gap: offset.tight }}>
          <Text
            style={[
              type.body,
              { fontWeight: weight.medium, color: done ? palette.textSecondary : palette.textStrong, textDecorationLine: done ? "line-through" : "none" },
            ]}
          >
            {wish.name}
          </Text>
          {parts.length > 0 ? (
            <Text style={[type.small, { color: palette.textSecondary }]}>
              {parts.map((part, at) => (
                <Text key={at} style={part.wanted ? { fontWeight: weight.semibold, color: palette.warningText } : null}>
                  {at > 0 ? tr.common.separator : null}
                  {part.text}
                </Text>
              ))}
            </Text>
          ) : null}
        </View>
      </RowOpen>
      <RowTick
        checked={done}
        selected={selected}
        label={selected === undefined ? tr.common.withDetail(wish.name, tr.wishes.bought) : wish.name}
        onToggle={onToggle}
        disabled={readOnly}
      />
    </Card>
  );
}
