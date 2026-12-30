/** The primitives every screen is built from: screens, cards, fields, rows, tiles, buttons and notices. */

import { type ReactNode, useEffect, useState } from "react";
import { Animated, Easing, Image, Platform, Text, View } from "react-native";
import ArrowUpDown from "lucide-react-native/icons/arrow-up-down";
import Check from "lucide-react-native/icons/check";

import { type Aisle, pictureOf, type ProductPicture, type Section } from "../domain/catalogue";
import { foldName, formatQuantity, type ItemChange } from "../domain/items";
import type { ListColor, ListIcon } from "../domain/lists";
import { formatMinor } from "../domain/money";
import { tr } from "../i18n/tr";
import { initialOf, tileTone } from "../kit/domain/names";
import { IconButton, ScopePainted, SectionHeader, StatusPill, type Status } from "../kit/ui/components";
import { useReducedMotion } from "../kit/ui/motion";
import { LIST_PICTURES } from "./list-look";
import { PRODUCT_IMAGES } from "./product-pictures";
import { circle, illustrationShare, itemRow, LIST_HUES, motion, offset, type Palette, spacing, strike, tileRadius, type, useTheme, weight } from "./theme";

export * from "../kit/ui/components";

/**
 * Where things arrive. An entrance mounted with the scope came with the screen
 * and is drawn at rest; one mounted after the scope painted is an event —
 * typed, ticked, restored by undo, or synced in — and plays, so a screen
 * arriving never animates as a whole (`docs/UI.md` section 21). Decided at
 * mount, so a row that moves or is merged again never remounts. The scope sits
 * above the empty state, so a first row plays too.
 */
export function ArrivalScope({ children }: { children: ReactNode }) {
  const [painted, setPainted] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setPainted(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  return <ScopePainted.Provider value={painted}>{children}</ScopePainted.Provider>;
}

/** How a tile is dressed: a list's own colour and picture, when it has them (SPEC 1.8). */
type TileLook = { color?: ListColor | null; icon?: ListIcon | null; picture?: ProductPicture; photo?: string | null };

/**
 * A tile: a record's picture — a list's own, or a catalogue product's —
 * or its first letter, on its colour, or on one of the theme's three soft
 * tones, picked by its id, until it has one (`docs/UI-app.md` section 3).
 */
export function Tile({ id, name, size, color, icon, picture, photo, round = false }: { id: string; name: string; size: number; round?: boolean } & TileLook) {
  const { palette, scheme } = useTheme();
  const tones = [
    { fill: palette.primarySoft, ink: palette.accentText },
    { fill: palette.secondarySoft, ink: palette.secondaryText },
    { fill: palette.tertiarySoft, ink: palette.tertiaryText },
  ];
  const tone = color ? LIST_HUES[scheme][color] : tones[tileTone(id, tones.length)]!;
  const drawn = size * illustrationShare;
  const source = icon ? LIST_PICTURES[icon] : picture ? PRODUCT_IMAGES[picture] : null;
  const edge = round ? circle(size) : tileRadius(size);
  // A photo taken of the thing itself (SPEC 8.2) fills its tile, over any picture.
  if (photo) return <Image source={{ uri: photo }} accessible={false} style={{ width: size, height: size, borderRadius: edge, backgroundColor: tone.fill }} />;
  return (
    <View
      accessible={false}
      style={{
        width: size,
        height: size,
        borderRadius: edge,
        borderCurve: "continuous",
        backgroundColor: tone.fill,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {source ? (
        <Image source={source} accessible={false} style={{ width: drawn, height: drawn }} />
      ) : (
        <Text style={[type.heading, { color: tone.ink }]}>{initialOf(name)}</Text>
      )}
    </View>
  );
}

/** A part of a row's second line; one with a `tone` is a state, drawn as a pill. */
export type DetailPart = { text: string; tone?: Status["tone"] };

/**
 * `extra` is a part only one screen draws, after the quantity: a pantry row's
 * expiry (SPEC 12.3). A shared list's row says first whether it is new to this
 * person (SPEC 1.9) and last who added and ticked it (SPEC 1.5).
 */
export type ShownItem = ItemChange & {
  checkedAt: string | null;
  extra?: DetailPart;
  photoId?: string | null;
  photo?: string | null;
  fresh?: boolean;
  people?: string | null;
};

/**
 * An item's second line: whether it is urgent while it is still to buy, and
 * whether it was not found, which a ticked item never is; then what was bought
 * in its place, what was paid, its quantity and its note.
 */
function detailOf(item: ShownItem): DetailPart[] {
  const parts: DetailPart[] = [
    { text: item.fresh ? tr.sharing.fresh : "", tone: "primary" },
    { text: item.urgent && item.checkedAt == null ? tr.items.urgent : "", tone: "error" },
    { text: item.notFound ? tr.items.notFound : "", tone: "warning" },
    { text: item.boughtInstead ? tr.items.instead(item.boughtInstead) : "" },
    { text: item.priceMinor == null ? "" : formatMinor(item.priceMinor) },
    // A count never parts from its noun (`docs/UI-app.md` section 3).
    { text: formatQuantity(item).replace(/ /g, "\u00A0") },
    item.extra ?? { text: "" },
    { text: item.note ?? "" },
    { text: item.people ?? "" },
  ];
  return parts.filter((part) => part.text);
}

/** For a row's accessible label, which a screen reader hears in place of what the row draws. */
export function itemDetail(item: ShownItem): string {
  return detailOf(item)
    .map((part) => part.text)
    .join(", ");
}

/**
 * What a row says under its name: the states as pills, then the words, which
 * drop under the pills where the two do not fit side by side. A function and
 * not a component, so a long list's rows gain no hook by it.
 */
export function detailLine(parts: readonly DetailPart[], palette: Palette): ReactNode {
  const states = parts.filter((part) => part.tone);
  const words = parts.filter((part) => !part.tone).map((part) => part.text).join(tr.common.separator);
  const line = [type.small, { color: palette.textSecondary }];
  if (states.length === 0) return words ? <Text style={line}>{words}</Text> : null;
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: spacing.sm, rowGap: offset.tight }}>
      {states.map(({ text, tone }) => (
        <StatusPill key={text} tone={tone!} label={text} />
      ))}
      {words ? <Text style={[line, { flexShrink: 1 }]}>{words}</Text> : null}
    </View>
  );
}

/**
 * An item's tile, name, and a line under it (`docs/UI-app.md` section 3), as every
 * row that shows an item draws them; `struck` is the basket's line through a
 * ticked one. The tile's tone is the product's, not the row's: history keeps
 * its own copy of a bought item, and "Süt" should wear one tone on its list
 * and in every shop.
 */
export function ItemLabel({ item, struck = false }: { item: ShownItem; struck?: boolean }) {
  const { palette } = useTheme();
  return (
    <>
      <Tile id={foldName(item.name)} name={item.name} picture={pictureOf(item.name)} photo={item.photo} size={itemRow.tile} />
      <View style={{ flex: 1, minWidth: 0, gap: offset.tight }}>
        <ItemName name={item.name} struck={struck} checkedAt={item.checkedAt} />
        {detailLine(detailOf(item), palette)}
      </View>
    </>
  );
}

type TextLine = { x: number; y: number; width: number; height: number };

/**
 * The name, and its strike drawn across each line it wraps to (`docs/UI-app.md`
 * section 4). The phone measures each line; the web does not, and sets the
 * strike at once there, as with reduced motion.
 */
function ItemName({ name, struck, checkedAt }: { name: string; struck: boolean; checkedAt: string | null }) {
  const { palette } = useTheme();
  const reduced = useReducedMotion();
  const [lines, setLines] = useState<readonly TextLine[]>([]);
  const [drawn] = useState(() => new Animated.Value(1));
  const measured = Platform.OS !== "web";
  useEffect(() => {
    if (!struck || reduced || checkedAt == null || Date.now() - Date.parse(checkedAt) > strike.freshMs) return drawn.setValue(1);
    drawn.setValue(0);
    Animated.timing(drawn, { toValue: 1, duration: motion.standard, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [struck, reduced, checkedAt, drawn]);
  return (
    <View>
      <Text
        onTextLayout={(event) => {
          const next = event.nativeEvent.lines.map(({ x, y, width, height }) => ({ x, y, width, height }));
          if (JSON.stringify(next) !== JSON.stringify(lines)) setLines(next);
        }}
        style={[
          type.body,
          {
            fontWeight: weight.medium,
            color: struck ? palette.textSecondary : palette.textStrong,
            textDecorationLine: struck && !measured ? "line-through" : "none",
          },
        ]}
      >
        {name}
      </Text>
      {struck && measured
        ? lines.map((line, at) => (
            <Animated.View
              key={at}
              pointerEvents="none"
              style={{
                position: "absolute",
                left: line.x,
                top: line.y + line.height * strike.at,
                width: line.width,
                height: strike.thickness,
                backgroundColor: palette.textSecondary,
                transformOrigin: "left",
                transform: [{ scaleX: drawn }],
              }}
            />
          ))
        : null}
    </View>
  );
}

/** Sorting is a mode: the grips would crowd every row in the aisle. */
export function SortToggle({ sorting, canSort, onChange }: { sorting: boolean; canSort: boolean; onChange: (sorting: boolean) => void }) {
  return sorting ? (
    <IconButton icon={Check} text={tr.items.sortDone} label={tr.items.sortDone} tone="primary" onPress={() => onChange(false)} />
  ) : (
    <IconButton icon={ArrowUpDown} label={tr.items.sort} disabled={!canSort} onPress={() => onChange(true)} />
  );
}

/** `SortSections` with each aisle's heading over its rows. */
export const headed = <T,>(sections: readonly Section<T>[]) =>
  sections.map(({ key, aisle, items }, at) => ({ key, items, header: aisle ? <AisleHeader aisle={aisle} first={at === 0} /> : null }));

export function AisleHeader({ aisle, first }: { aisle: Aisle | "other"; first: boolean }) {
  return <SectionHeader stacked flush={first}>{tr.catalogue.aisles[aisle]}</SectionHeader>;
}

