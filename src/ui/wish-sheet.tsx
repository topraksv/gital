/**
 * The wish panel (SPEC 7.1, 7.3, 7.6): a wish's name and note, how much it is
 * wanted, a guess at its price, and the shops that sell it, each with its
 * price there — the cheapest is marked, as the row leads with it. The prompt's
 * sheet with more in it, as the item panel is.
 */

import { useRef, useState } from "react";
import { Linking, Text, View } from "react-native";
import ExternalLink from "lucide-react-native/icons/external-link";
import Plus from "lucide-react-native/icons/plus";
import Trash from "lucide-react-native/icons/trash";
import X from "lucide-react-native/icons/x";

import type { PhotoChange } from "../kit/data/photos";
import type { WishChange } from "../data/wishes";
import { NOTE_MAX } from "../domain/items";
import { formatMinor, formatMinorInput, readPrice } from "../domain/money";
import { NAME_MAX } from "../kit/domain/names";
import { LINK_MAX, PRIORITIES, leadOf, linkFrom, shopOf, type Priority, type Wish } from "../domain/wishes";
import { tr } from "../i18n/tr";
import { PriceField } from "./calculator";
import { Body, Card, ChoiceTile, FieldError, IconButton, TextField, FieldLabel } from "./components";
import { DateField } from "../kit/ui/date-field";
import { useDraftDirty } from "../kit/ui/dirty-exit";
import { selectionTap } from "../kit/ui/haptics";
import { PhotoField } from "../kit/ui/photo-field";
import { PriceSearch } from "./price-search";
import { controlSize, spacing, type, useTheme, weight } from "./theme";
import { radioGroupKeys } from "../kit/ui/keys";
import { FormSheet, ReadSheet } from "../kit/ui/sheets";

/** The list of links parts its cards itself. */
const CARD = { marginBottom: 0, gap: spacing.sm } as const;

type LinkDraft = { key: string; id?: string; url: string; price: string };

// Checked again at the door: with sync, a stored link was written by another
// device, and a `javascript:` one opened on the web would run in this origin.
function openLink(stored: string): void {
  const url = linkFrom(stored);
  if (url) void Linking.openURL(url);
}

export function WishSheet({
  wish,
  onSave,
  onDelete,
  onClose,
}: {
  wish: Wish;
  onSave: (change: WishChange) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const { palette } = useTheme();
  const [name, setName] = useState(wish.name);
  const [note, setNote] = useState(wish.note ?? "");
  const [priority, setPriority] = useState<Priority>(wish.priority);
  const [estimate, setEstimate] = useState(formatMinorInput(wish.estimateMinor));
  const [links, setLinks] = useState<LinkDraft[]>(() => wish.links.map((link) => ({ key: link.id, id: link.id, url: link.url, price: formatMinorInput(link.priceMinor) })));
  const [typedLink, setTypedLink] = useState("");
  const [photo, setPhoto] = useState<PhotoChange>(undefined);
  const [dueOn, setDueOn] = useState(wish.dueOn);
  const [refused, setRefused] = useState(false);
  const added = useRef(0);

  const estimated = readPrice(estimate);
  const prices = links.map((link) => readPrice(link.price));
  const ready = name.trim() !== "" && estimated.ok && prices.every((price) => price.ok);
  const lead = leadOf(links.map((link, at) => ({ key: link.key, priceMinor: prices[at]!.ok ? prices[at]!.minor : null })));
  const [attempted, setAttempted] = useState(false);
  const save = () => {
    if (!ready) return setAttempted(true);
    // A link typed but not added with + is still what the person meant to keep.
    const typed = linkFrom(typedLink);
    if (!typed && typedLink.trim() !== "") return setRefused(true);
    onSave({
      name,
      note,
      priority,
      estimateMinor: estimated.ok ? estimated.minor : null,
      dueOn,
      links: [...links.map((link, at) => ({ id: link.id, url: link.url, priceMinor: prices[at]!.ok ? prices[at]!.minor : null })), ...(typed ? [{ url: typed, priceMinor: null }] : [])],
      photo,
    });
  };
  const submits = { returnKeyType: "done", onSubmitEditing: save } as const;
  const dirty = useDraftDirty(JSON.stringify({ name, note, priority, estimate, links, typedLink, photo: photo !== undefined, dueOn }));

  const addLink = () => {
    const url = linkFrom(typedLink);
    if (!url) return setRefused(typedLink.trim() !== "");
    selectionTap();
    setLinks([...links, { key: `new-${(added.current += 1)}`, url, price: "" }]);
    setTypedLink("");
    setRefused(false);
  };

  return (
    <FormSheet
      visible
      title={wish.name}
      dirty={dirty}
      onClose={onClose}
      onSave={save}
      deleteAction={<IconButton icon={Trash} label={tr.wishes.deleteWish(wish.name)} tone="danger" onPress={onDelete} />}
    >
      <TextField label={tr.wishes.nameLabel} value={name} maxLength={NAME_MAX} onChangeText={setName} error={attempted && name.trim() === "" ? tr.forms.nameRequired : null} {...submits} style={{ marginTop: spacing.lg }} />
      <TextField
        label={tr.wishes.noteLabel}
        value={note}
        maxLength={NOTE_MAX}
        onChangeText={setNote}
        examples={tr.placeholders.wishNote}
        {...submits}
        style={{ marginTop: spacing.lg }}
      />
      <PhotoField name={wish.name} photoId={wish.photoId} thumb={wish.photo} value={photo} onChange={setPhoto} />
      <View style={{ marginTop: spacing.lg }}>
        <FieldLabel>{tr.wishes.priority}</FieldLabel>
        <View role="radiogroup" {...radioGroupKeys()} accessibilityLabel={tr.wishes.priority} style={{ flexDirection: "row", gap: spacing.sm }}>
          {PRIORITIES.map((level) => (
            <ChoiceTile
              key={level}
              label={tr.wishes.priorities[level]}
              selected={priority === level}
              minHeight={controlSize.minimumTarget}
              onPress={() => setPriority(level)}
            />
          ))}
        </View>
      </View>
      <View style={{ marginTop: spacing.lg }}>
        <DateField label={tr.wishes.due} value={dueOn} onChange={setDueOn} onClear={() => setDueOn(null)} />
      </View>
      <PriceField
        value={estimate}
        onChangeText={setEstimate}
        label={tr.wishes.estimateLabel}
        named
        error={attempted && !estimated.ok ? tr.forms.priceInvalid : null}
        examples={tr.placeholders.estimate}
        {...submits}
        style={{ marginTop: spacing.lg }}
      />
      <View style={{ marginTop: spacing.lg }}>
        <FieldLabel>{tr.wishes.links}</FieldLabel>
        <View style={{ gap: spacing.sm }}>
          {links.map((link, at) => {
            const shop = shopOf(link.url);
            return (
              <Card key={link.key} style={CARD}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[type.body, { color: palette.textStrong, fontWeight: weight.medium }]}>{shop}</Text>
                    <Text numberOfLines={1} style={[type.small, { color: palette.textSecondary }]}>
                      {links.length > 1 && lead?.key === link.key && lead.priceMinor != null ? tr.common.joined(tr.wishes.cheapest, link.url) : link.url}
                    </Text>
                  </View>
                  <IconButton icon={ExternalLink} label={tr.wishes.linkOpen(shop)} onPress={() => openLink(link.url)} />
                  <IconButton icon={X} label={tr.wishes.linkRemove(shop)} onPress={() => setLinks(links.filter((other) => other.key !== link.key))} />
                </View>
                <PriceField
                  value={link.price}
                  onChangeText={(price) => setLinks(links.map((other, index) => (index === at ? { ...other, price } : other)))}
                  label={tr.wishes.linkPrice(shop)}
                  named
                  examples={tr.placeholders.price}
                  error={attempted && !prices[at]!.ok ? tr.forms.priceInvalid : null}
                  {...submits}
                />
              </Card>
            );
          })}
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
            <TextField
              label={tr.wishes.linkAdd}
              value={typedLink}
              onChangeText={(typed) => {
                setTypedLink(typed);
                setRefused(false);
              }}
              onSubmitEditing={addLink}
              blurOnSubmit={false}
              autoCapitalize="none"
              keyboardType="url"
              examples={tr.placeholders.link}
              maxLength={LINK_MAX}
              style={{ flex: 1 }}
            />
            <IconButton icon={Plus} label={tr.wishes.linkAdd} tone="primary" onPress={addLink} />
          </View>
          {/* Under the row, not in the field, where it would pull the button off the field's middle. */}
          {refused ? <FieldError text={tr.wishes.linkInvalid} /> : null}
          <PriceSearch
            wishId={wish.id}
            name={name}
            links={links.map((link, at) => ({ url: link.url, priceMinor: prices[at]!.ok ? prices[at]!.minor : null }))}
            onAdd={(url, priceMinor) => setLinks((now) => [...now, { key: `new-${(added.current += 1)}`, url, price: formatMinorInput(priceMinor) }])}
          />
        </View>
      </View>
    </FormSheet>
  );
}

/**
 * The panel as a viewer has it: what to buy and where, nothing to change. A
 * viewer is the one buying a gift, and the links are what they need.
 */
export function WishView({ wish, onClose }: { wish: Wish; onClose: () => void }) {
  const { palette } = useTheme();
  const lead = leadOf(wish.links.map((link) => ({ key: link.id, priceMinor: link.priceMinor })));
  return (
    <ReadSheet visible detents title={wish.name} onClose={onClose}>
      {wish.note ? <Body muted>{wish.note}</Body> : null}
      {wish.links.length > 0 ? (
        <View style={{ marginTop: spacing.lg }}>
          <FieldLabel>{tr.wishes.links}</FieldLabel>
          <View style={{ gap: spacing.sm }}>
            {wish.links.map((link) => {
              const shop = shopOf(link.url);
              const price = link.priceMinor == null ? null : formatMinor(link.priceMinor);
              return (
                <Card key={link.id} style={{ ...CARD, flexDirection: "row", alignItems: "center" }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[type.body, { color: palette.textStrong, fontWeight: weight.medium }]}>{shop}</Text>
                    {price ? (
                      <Text style={[type.small, { color: palette.textSecondary }]}>
                        {wish.links.length > 1 && lead?.key === link.id ? tr.common.joined(tr.wishes.cheapest, price) : price}
                      </Text>
                    ) : null}
                  </View>
                  <IconButton icon={ExternalLink} label={tr.wishes.linkOpen(shop)} onPress={() => openLink(link.url)} />
                </Card>
              );
            })}
          </View>
        </View>
      ) : null}
    </ReadSheet>
  );
}
