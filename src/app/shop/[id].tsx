import { useState } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import Plus from "lucide-react-native/icons/plus";

import { useShopItems, useShops } from "../../data/hooks";
import { importEntries, undoSave, type Item } from "../../data/items";
import { rowPeople } from "../../data/members";
import { setShopReceipt, setShopTotal, type Shop } from "../../data/shops";
import { bareEntry } from "../../domain/items";
import { formatMinor, formatMinorInput, readPrice } from "../../domain/money";
import { tr } from "../../i18n/tr";
import { ArrivalScope, Card, CheckMark, IconButton, ItemLabel, ReadFailed, Screen, SlideUp, type ShownItem } from "../../ui/components";
import { PriceField } from "../../ui/calculator";
import { Figure } from "../../kit/ui/figure";
import { PhotoField } from "../../kit/ui/photo-field";
import { appError } from "../../kit/ui/dialog";
import { selectionTap } from "../../kit/ui/haptics";
import { useShare } from "../../ui/members-sheet";
import { RecordGone } from "../../ui/selection-actions";
import { showNotice, showUndo } from "../../kit/ui/undo";
import { controlSize, density, motion, offset, spacing, type, useTheme, weight } from "../../ui/theme";

/** What one finished shop bought (SPEC 3.5), each item one tap from its list again. */
export default function ShopScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { palette } = useTheme();
  const shops = useShops();
  const items = useShopItems(id);
  // What this visit put back, so each row shows that it landed.
  const [added, setAdded] = useState<ReadonlySet<string>>(() => new Set());
  const shop = shops.data.find((candidate) => candidate.id === id);
  // A viewer reads the shop; the server would refuse anything it changed.
  const { viewer, members, userId } = useShare(shop?.listId ?? "");
  const queries = [shops, items, members];
  // Who bought each, on a shared list (SPEC 1.5, 3.5): the one who ticked it.
  const boughtBy = (item: Item): ShownItem => ({ ...item, people: tr.sharing.by(null, rowPeople(item, members.data, userId).checked) || null });

  // Undone, or its list deleted, since the link was made.
  if (!shop) return <RecordGone query={shops} text={tr.history.notFound} tab="/history" />;

  const mark = (id: string, on: boolean) => setAdded((current) => new Set(on ? [...current, id] : [...current].filter((each) => each !== id)));
  const addBack = async (item: Item) => {
    try {
      const written = await importEntries(shop.listId, [bareEntry(item)]);
      selectionTap();
      mark(item.id, true);
      if (!written) return showNotice(tr.items.alreadyListed([item.name]));
      showUndo(tr.history.addedTo(item.name, shop.listName), async () => {
        await undoSave(written, shop.listId);
        mark(item.id, false);
      });
    } catch {
      void appError(tr.errors.saveFailed);
    }
  };

  return (
    <Screen back="/history" title={shop.listName} width="workspace">
      {queries.some((query) => query.status === "error") ? (
        <ReadFailed queries={queries} />
      ) : queries.every((query) => query.updatedAt != null) ? (
        <ArrivalScope>
          <Text style={[type.small, { color: palette.textSecondary, marginBottom: spacing.md, paddingHorizontal: density.list.cardPadding }]}>
            {tr.history.summary(shop.finishedAt, shop.bought)}
          </Text>
          <ReceiptCard shop={shop} viewer={viewer} />
          <View style={{ gap: density.list.rowGap }}>
            {items.data.map((item) => (
              <SlideUp key={item.id} distance={motion.travel.bar}>
                <BoughtRow item={boughtBy(item)} added={added.has(item.id)} onAddBack={viewer ? null : () => addBack(item)} />
              </SlideUp>
            ))}
          </View>
        </ArrivalScope>
      ) : null}
    </Screen>
  );
}

/**
 * The receipt (SPEC 3.8): its photo and, with it, the total it shows. The
 * photo is written as it is chosen, a receipt having no panel whose save could
 * wait for it.
 */
function ReceiptCard({ shop, viewer }: { shop: Shop; viewer: boolean }) {
  const { palette } = useTheme();
  // A viewer adds neither, so with no photo and no price there is no card to draw.
  if (viewer && !shop.receipt && !shop.receiptId && shop.spentMinor == null) return null;
  return (
    <Card style={{ marginBottom: spacing.lg }}>
      <PhotoField
        flush
        title={tr.history.receipt}
        name={tr.history.receiptOf(shop.listName)}
        enlargeLabel={tr.history.enlargeReceipt}
        photoId={shop.receiptId}
        thumb={shop.receipt}
        onChange={viewer ? undefined : (change) => void setShopReceipt(shop.id, change).catch(() => appError(tr.errors.saveFailed))}
      />
      {/* Outside the keyed field, which mounts again with each total and would never let the figure roll. */}
      {viewer && shop.spentMinor == null ? null : (
        <View style={{ marginTop: spacing.md, flexDirection: "row", alignItems: "center", gap: spacing.md }}>
          <Text style={[type.label, { flex: 1, minWidth: 0, color: palette.textSecondary }]}>{tr.history.total}</Text>
          {shop.spentMinor == null ? null : (
            <Figure value={formatMinor(shop.spentMinor)} label={formatMinor(shop.spentMinor)} style={{ ...type.body, fontWeight: weight.semibold, color: palette.textStrong }} />
          )}
        </View>
      )}
      {/* Keyed on what is stored, so a total that arrives from sync shows. */}
      {viewer ? null : <ReceiptTotal key={shop.totalMinor ?? "none"} shop={shop} />}
    </Card>
  );
}

/**
 * The receipt's total over the sum of the prices, written when the field is
 * left, or the calculator's result lands; cleared, the sum comes back and
 * shows as the placeholder. A total equal to the sum is no correction, so it
 * is stored as none.
 */
function ReceiptTotal({ shop }: { shop: Shop }) {
  const { palette } = useTheme();
  const [total, setTotal] = useState(formatMinorInput(shop.totalMinor));
  const commit = async (text: string) => {
    const typed = readPrice(text);
    if (!typed.ok) return setTotal(formatMinorInput(shop.totalMinor));
    const next = typed.minor === shop.summedMinor ? null : typed.minor;
    if (next === shop.totalMinor) return;
    try {
      await setShopTotal(shop.id, next);
    } catch {
      void appError(tr.errors.saveFailed);
    }
  };
  return (
    <View style={{ marginTop: spacing.xs }}>
      <PriceField
        value={total}
        onChangeText={setTotal}
        onResult={(text) => void commit(text)}
        label={tr.history.total}
        accessibilityHint={tr.history.totalHint}
        {...(shop.summedMinor == null ? { examples: tr.placeholders.shopTotal } : { placeholder: formatMinorInput(shop.summedMinor) })}
        returnKeyType="done"
        // "Done" lets go of the field, so the blur is the one commit; a submit too wrote it twice.
        onBlur={() => void commit(total)}
      />
      <Text style={[type.small, { color: palette.textSecondary, marginTop: spacing.xs }]}>{tr.history.totalHint}</Text>
    </View>
  );
}

/** `onAddBack` is `null` for a viewer, who is offered nothing to press. */
function BoughtRow({ item, added, onAddBack }: { item: ShownItem & { name: string }; added: boolean; onAddBack: (() => void) | null }) {
  return (
    <Card style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, marginBottom: 0, paddingRight: spacing.sm, paddingVertical: spacing.md - offset.tight }}>
      <ItemLabel item={item} />
      {added ? (
        // The control's own box, so the row does not move when the mark replaces it.
        <View
          accessible
          accessibilityLabel={tr.history.addedBack(item.name)}
          style={{ width: controlSize.minimumTarget, height: controlSize.minimumTarget, alignItems: "center", justifyContent: "center" }}
        >
          <CheckMark checked />
        </View>
      ) : onAddBack ? (
        <IconButton icon={Plus} label={tr.history.addBack(item.name)} tone="primary" onPress={onAddBack} />
      ) : null}
    </Card>
  );
}
