/** The primitives every screen is built from: screens, cards, fields, rows, tiles, buttons and notices. */

import { type ComponentProps, createContext, Fragment, type ReactNode, useContext, useEffect, useState } from "react";
import type { LucideIcon } from "lucide-react-native";
import { alpha, circle, controlSize, density, emptyState, font, iconSize, iconStroke, illustrationShare, itemRow, LIST_HUES, listCard, motion, offset, radius, spacing, strike, tileRadius, type, useTheme } from "./theme";
import { Animated, Easing, Image, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import { Press } from "./press";
import { tr } from "../i18n/tr";
import { interactionBleed, interactionSurface } from "./interaction";
import type { ListColor, ListIcon } from "../domain/lists";
import { type Aisle, pictureOf, type ProductPicture } from "../domain/catalogue";
import { initialOf, tileTone } from "../domain/names";
import { LIST_PICTURES } from "./list-look";
import { PRODUCT_IMAGES } from "./product-pictures";
import { foldName, formatQuantity, type ItemChange } from "../domain/items";
import { formatMinor } from "../domain/money";
import { useReducedMotion, useWaitBreath } from "./motion";
import { webKeys } from "./keys";
import DatabaseZap from "lucide-react-native/icons/database-zap";
import { Body, Button, CheckMark, Notice, ScopePainted, SectionHeader, TextField, Toggle, cardEdge, usePulledOnce } from "./kit/components";

export * from "./kit/components";

/**
 * Where things arrive. An entrance mounted with the scope came with the screen
 * and is drawn at rest; one mounted after the scope painted is an event —
 * typed, ticked, restored by undo, or synced in — and plays, so a screen
 * arriving never animates as a whole (`docs/UI.md` section 7). Decided at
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

/** A card heading: its mark in a soft square, a name, and a line on what the card does, over the card's own controls. */
export function PanelHeader({ icon: Icon, title, description }: { icon: LucideIcon; title: string; description?: string }) {
  const { palette } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.md, marginBottom: spacing.md }}>
      <View
        accessible={false}
        style={{
          width: PANEL_MARK,
          height: PANEL_MARK,
          borderRadius: radius.sm,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: palette.primarySoft,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: palette.primary + alpha.edge,
        }}
      >
        <Icon accessible={false} size={iconSize.control} color={palette.accentText} strokeWidth={iconStroke.regular} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text accessibilityRole="header" aria-level={2} style={[type.body, { color: palette.textStrong, fontFamily: font.semibold }]}>
          {title}
        </Text>
        {description ? <Text style={[type.small, { color: palette.textSecondary, marginTop: offset.tight }]}>{description}</Text> : null}
      </View>
    </View>
  );
}

/** The mark beside a card's heading. */
const PANEL_MARK = controlSize.compact;

/**
 * A settings row: a mark, a name, one line under it, and what it does at the trailing edge — a chevron to open, a switch, a button.
 * Inside a `rows` card the pressed fill bleeds to the card's sides.
 */
export function ListRow({
  icon: Icon,
  iconColor,
  title,
  subtitle,
  right,
  chevron = false,
  onPress,
}: {
  icon?: LucideIcon;
  iconColor?: string;
  title: string;
  subtitle?: string;
  right?: ReactNode;
  chevron?: boolean;
  onPress?: () => void;
}) {
  const { palette } = useTheme();
  // A row that opens something holds its own control beside it, not inside:
  // inside, a screen reader reads the row as one button and never reaches it,
  // and the web nests a button in a button.
  const beside = onPress != null && right != null;
  const content = (
    <View style={{ paddingVertical: spacing.md - 2 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
        {Icon ? <Icon accessible={false} size={iconSize.control} color={iconColor ?? palette.accentText} strokeWidth={iconStroke.regular} /> : null}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[type.body, { color: palette.text, fontFamily: font.medium }]}>{title}</Text>
          {subtitle ? <Text style={[type.small, { color: palette.textSecondary, marginTop: offset.hair }]}>{subtitle}</Text> : null}
        </View>
        {beside ? null : right}
        {chevron ? <ChevronRight accessible={false} size={iconSize.control} color={palette.textSecondary} strokeWidth={iconStroke.regular} /> : null}
      </View>
    </View>
  );
  if (!onPress) return content;
  const row = (
    <Press
      accessibilityRole="button"
      accessibilityLabel={tr.common.withDetail(title, subtitle ?? "")}
      onPress={onPress}
      style={(state) => ({ ...interactionBleed(), borderRadius: radius.sm, ...interactionSurface(palette, state) })}
    >
      {content}
    </Press>
  );
  if (!beside) return row;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
      <View style={{ flex: 1, minWidth: 0 }}>{row}</View>
      {right}
    </View>
  );
}

/** A switch in a settings row: the row names it, the switch is the control. */
export function ToggleRow({ icon, title, subtitle, value, onValueChange, disabled }: {
  icon?: LucideIcon;
  title: string;
  subtitle?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  return <ListRow icon={icon} title={title} subtitle={subtitle} right={<Toggle label={title} value={value} onValueChange={onValueChange} disabled={disabled} />} />;
}

/** How a tile is dressed: a list's own colour and picture, when it has them (SPEC 1.8). */
type TileLook = { color?: ListColor | null; icon?: ListIcon | null; picture?: ProductPicture; photo?: string | null };

/**
 * A tile: a record's picture — a list's own, or a catalogue product's —
 * or its first letter, on its colour, or on one of the theme's three soft
 * tones, picked by its id, until it has one (`docs/UI.md` section 6).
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

type DetailPart = { text: string; tone?: "errorText" | "warningText" | "accentText" };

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
 * whether it was not found, which a ticked item never is, each in its own
 * colour; then what was bought in its place, what was paid, its quantity and
 * its note.
 */
function detailOf(item: ShownItem): DetailPart[] {
  const parts: DetailPart[] = [
    { text: item.fresh ? tr.sharing.fresh : "", tone: "accentText" },
    { text: item.urgent && item.checkedAt == null ? tr.items.urgent : "", tone: "errorText" },
    { text: item.notFound ? tr.items.notFound : "", tone: "warningText" },
    { text: item.boughtInstead ? tr.items.instead(item.boughtInstead) : "" },
    { text: item.priceMinor == null ? "" : formatMinor(item.priceMinor) },
    // A count never parts from its noun (`docs/UI.md` section 6).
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
 * An item's tile, name, and a line under it (`docs/UI.md` section 6), as every
 * row that shows an item draws them; `struck` is the basket's line through a
 * ticked one. The tile's tone is the product's, not the row's: history keeps
 * its own copy of a bought item, and "Süt" should wear one tone on its list
 * and in every shop.
 */
export function ItemLabel({ item, struck = false }: { item: ShownItem; struck?: boolean }) {
  const { palette } = useTheme();
  const parts = detailOf(item);
  return (
    <>
      <Tile id={foldName(item.name)} name={item.name} picture={pictureOf(item.name)} photo={item.photo} size={itemRow.tile} />
      <View style={{ flex: 1, minWidth: 0, gap: offset.tight }}>
        <ItemName name={item.name} struck={struck} checkedAt={item.checkedAt} />
        {parts.length > 0 ? (
          <Text style={[type.small, { color: palette.textSecondary }]}>
            {parts.map((part, at) => (
              <Fragment key={at}>
                {at > 0 ? tr.common.separator : null}
                {part.tone ? <Text style={{ fontFamily: font.semibold, color: palette[part.tone] }}>{part.text}</Text> : part.text}
              </Fragment>
            ))}
          </Text>
        ) : null}
      </View>
    </>
  );
}

type TextLine = { x: number; y: number; width: number; height: number };

/**
 * The name, and its strike drawn across each line it wraps to (`docs/UI.md`
 * section 7). The phone measures each line; the web does not, and sets the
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
            fontFamily: font.medium,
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

/** What a swipe to one side does: its mark and colour while the thumb pulls, and what it runs on release. */
export interface RowAction {
  icon: LucideIcon;
  tone: "secondary" | "primary" | "destructive";
  /** What a screen reader is offered in place of the swipe. */
  label: string;
  run: () => void;
}

/**
 * The sides of the `RowSwipe` a row sits in, so its press offers them to a
 * screen reader as well: a gesture is never the only way (`docs/UI.md`
 * section 8). Empty outside a swipe, and while a selection holds it still.
 */
export const SwipeSides = createContext<{ right?: RowAction; left?: RowAction }>({});

/**
 * A row's press besides the tap: long press on a phone and right-click on the
 * web both choose it, with the browser's menu kept out of it, and a screen
 * reader is offered its swipes and "Seç".
 */
function useRowPress(onLongPress: (() => void) | undefined): object {
  const { right, left } = useContext(SwipeSides);
  const actions = [
    right ? { name: "swipeRight", label: right.label, run: right.run } : null,
    left ? { name: "swipeLeft", label: left.label, run: left.run } : null,
    onLongPress ? { name: "select", label: tr.selection.select, run: onLongPress } : null,
  ].filter((action) => action != null);
  return {
    onLongPress,
    ...(onLongPress && typeof document !== "undefined"
      ? { onContextMenu: (event: { preventDefault: () => void }) => { event.preventDefault(); onLongPress(); } }
      : null),
    ...(actions.length
      ? {
          accessibilityActions: actions.map(({ name, label }) => ({ name, label })),
          onAccessibilityAction: (event: { nativeEvent: { actionName: string } }) =>
            actions.find((action) => action.name === event.nativeEvent.actionName)?.run(),
        }
      : null),
  };
}

/**
 * A row card's leading half: its tile and text, opening the thing's panel. A
 * plain Pressable, since shrinking half a card opens a gap at its edge
 * (`src/ui/press.tsx`); it takes the card's left corners, so a press fill and
 * the focus ring follow them rather than being cut.
 */
// `disabled` is a viewer's row on a shared list (SPEC 1.4): read, never changed.
export function RowOpen({
  label,
  hint,
  onPress,
  onLongPress,
  selected,
  disabled = false,
  children,
}: {
  label: string;
  hint: string;
  onPress: () => void;
  onLongPress?: () => void;
  /** Defined while a selection is under way: whether this row is in it. */
  selected?: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  const { palette } = useTheme();
  const press = useRowPress(onLongPress);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      {...press}
      style={(state) => ({
        flex: 1,
        minWidth: 0,
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        padding: density.list.cardPadding,
        borderTopLeftRadius: radius.lg,
        borderBottomLeftRadius: radius.lg,
        ...interactionSurface(palette, state, { base: selected ? palette.primarySoft : undefined }),
      })}
    >
      {children}
    </Pressable>
  );
}

/**
 * A row card's tick at its trailing edge, a checkbox that Space presses on the
 * web. While a selection is under way, `selected` is what it ticks, in the
 * accent; a row with nothing to finish, Kiler's, has a tick only then.
 */
export function RowTick({
  checked = false,
  selected,
  label,
  onToggle,
  disabled = false,
}: {
  checked?: boolean;
  selected?: boolean;
  label: string;
  onToggle: () => void;
  disabled?: boolean;
}) {
  const { palette } = useTheme();
  const choosing = selected !== undefined;
  const ticked = selected ?? checked;
  const off = disabled && !choosing;
  return (
    <Pressable
      accessibilityRole="checkbox"
      aria-checked={ticked}
      accessibilityState={{ checked: ticked, disabled: off }}
      accessibilityLabel={label}
      disabled={off}
      onPress={onToggle}
      {...(off ? null : webKeys({ " ": onToggle }, { repeats: false }))}
      style={(state) => ({
        minWidth: controlSize.minimumTarget,
        paddingHorizontal: spacing.md,
        alignItems: "center",
        justifyContent: "center",
        borderTopRightRadius: radius.lg,
        borderBottomRightRadius: radius.lg,
        ...interactionSurface(palette, state),
      })}
    >
      <CheckMark checked={ticked} tone={choosing ? "select" : "done"} />
    </Pressable>
  );
}

/**
 * A card that opens a screen: its tile, its name, one line under it and a
 * chevron. A list on Listeler, a finished shop on Geçmiş. A `figure`, what a
 * shop cost, ends the name's line as a receipt's total does: at the end of
 * the line under it, or beside both lines, that line wrapped at 360 dp.
 */
export function LinkCard({
  tileId,
  look,
  title,
  detail,
  figure,
  accessory,
  badge,
  hint,
  onOpen,
  onLongPress,
  selected,
}: {
  onLongPress?: () => void;
  /** Defined while a selection is under way: the chevron gives way to the circle that says whether this card is in it. */
  selected?: boolean;
  figure?: string;
  /** Beside the title, in the accent: what is new on a shared list (SPEC 1.9). */
  badge?: string | null;
  /** Drawn before the chevron: a list's ring of its shop so far. */
  accessory?: ReactNode;
  look?: TileLook;
  /** What the tile's tone is taken from, so a shop wears its list's tone. */
  tileId: string;
  title: string;
  detail: string;
  hint: string;
  onOpen: () => void;
}) {
  const { palette } = useTheme();
  const press = useRowPress(onLongPress);
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={tr.common.withDetail(title, tr.common.withDetail(badge ?? "", tr.common.withDetail(detail, figure ?? "")))}
      accessibilityHint={hint}
      accessibilityState={{ selected }}
      onPress={onOpen}
      {...press}
      style={(state) => ({
        ...cardEdge(palette),
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        ...interactionSurface(palette, state, { base: selected ? palette.primarySoft : palette.surface }),
      })}
    >
      <Tile id={tileId} name={title} size={listCard.tile} color={look?.color} icon={look?.icon} />
      <View style={{ flex: 1, minWidth: 0, gap: offset.tight }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
          <Text style={[type.body, { color: palette.textStrong, fontFamily: font.semibold, flex: 1 }]}>{title}</Text>
          {/* Helix's badge: a view for the pill, its words centred in it. A Text
              wearing the fill was its bare line box, unrounded on iOS and with
              Android's font padding above the glyphs, so its words sat off the title's line. */}
          {badge ? (
            <View style={{ backgroundColor: palette.primarySoft, borderRadius: radius.full, paddingHorizontal: spacing.sm, paddingVertical: offset.tuck }}>
              <Text style={[type.small, { color: palette.accentText, fontFamily: font.semibold }]}>{badge}</Text>
            </View>
          ) : null}
          {figure ? <Text style={[type.body, { color: palette.textStrong, fontFamily: font.semibold }]}>{figure}</Text> : null}
        </View>
        <Text style={[type.small, { color: palette.textSecondary }]}>{detail}</Text>
      </View>
      {accessory}
      {selected === undefined ? (
        <ChevronRight accessible={false} size={iconSize.control} color={palette.textSecondary} strokeWidth={iconStroke.regular} />
      ) : (
        <CheckMark checked={selected} tone="select" />
      )}
    </Press>
  );
}

/**
 * The add row atop a list: the field takes the width and its buttons follow
 * at its height. Enter adds and keeps the keyboard up (SPEC 2.1); React Native
 * Web reads `blurOnSubmit` and not `submitBehavior`, so the older prop.
 */
export function EntryRow({ children, ...field }: ComponentProps<typeof TextField> & { children: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
      <TextField blurOnSubmit={false} returnKeyType="done" style={{ flex: 1 }} {...field} />
      {children}
    </View>
  );
}

export function AisleHeader({ aisle, first }: { aisle: Aisle | "other"; first: boolean }) {
  return <SectionHeader flush={first}>{tr.catalogue.aisles[aisle]}</SectionHeader>;
}

/**
 * What a screen shows while its reads keep failing. The live queries retry on
 * their own; the button retries now.
 */
export function ReadFailed({ queries }: { queries: readonly { retry: () => void }[] }) {
  return (
    <EmptyState
      icon={DatabaseZap}
      title={tr.errors.readFailedTitle}
      hint={tr.errors.readFailedHint}
      action={<Button label={tr.common.retry} onPress={() => queries.forEach((query) => query.retry())} />}
    />
  );
}

/** A record's screen once its read has answered without it: the record is gone, which an empty screen would not say (Fiala's). */
export function Missing({ query, text, found = false }: { query: { status: string; retry: () => void }; text: string; /** The record is there and only waits on the rest of the screen. */ found?: boolean }) {
  if (found || query.status === "loading") return null;
  return query.status === "error" ? <ReadFailed queries={[query]} /> : <Notice tone="error" text={text} />;
}

/**
 * The shape a tab's cards keep while a signed-in device's first pull runs,
 * where "nothing yet" would be a lie (`docs/UI.md` §7 rule 4). Nothing for 350 ms, then three
 * cards that pulse slowly, held still under Reduce Motion, since the shape is
 * the message. Scenery to a screen reader.
 */
function CardsSkeleton({ tile }: { tile: number }) {
  const { palette } = useTheme();
  const pulse = useWaitBreath(motion.skeleton.pulse, 0);
  if (!pulse) return null;
  const block = (width: number | `${number}%`, height: number, corner: number) => (
    <Animated.View
      style={{ width, height, borderRadius: corner, backgroundColor: palette.surfaceAlt, opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [...motion.skeleton.opacity] }) }}
    />
  );
  return (
    <View accessible={false} aria-hidden style={{ gap: density.list.rowGap }}>
      {[0, 1, 2].map((row) => (
        <View key={row} style={{ ...cardEdge(palette), flexDirection: "row", alignItems: "center", gap: spacing.md }}>
          {block(tile, tile, tileRadius(tile))}
          <View style={{ flex: 1, gap: spacing.xs }}>
            {block(motion.skeleton.lines[0], type.body.fontSize, radius.sm)}
            {block(motion.skeleton.lines[1], type.small.fontSize, radius.sm)}
          </View>
        </View>
      ))}
    </View>
  );
}

/**
 * What a screen says when it has nothing to show, and the way out of it. It
 * grows to centre itself, so on a tall window the sentence is not left against
 * the header with the page empty beneath it; on a phone it is the padded block
 * it would have been anyway. It does not animate in: it is what a page is,
 * and a page does not replay an entrance on every visit (`docs/UI.md` §7).
 */
export function EmptyState({
  icon: Icon,
  title,
  hint,
  action,
  skeleton,
}: {
  icon: LucideIcon;
  title: string;
  hint: string;
  action?: ReactNode;
  /** A tab's card tile: until this device's first pull, the cards it waits for, not "nothing". */
  skeleton?: number;
}) {
  const { palette } = useTheme();
  const pulled = usePulledOnce();
  if (skeleton != null && !pulled) return <CardsSkeleton tile={skeleton} />;
  return (
    <View style={{ flexGrow: 1, justifyContent: "center", padding: spacing.xxl, alignItems: "center", gap: spacing.sm }}>
      <View
        style={{
          width: emptyState.disc,
          height: emptyState.disc,
          borderRadius: circle(emptyState.disc),
          backgroundColor: palette.surfaceAlt,
          alignItems: "center",
          justifyContent: "center",
          marginBottom: spacing.xs,
        }}
      >
        <Icon accessible={false} size={emptyState.icon} color={palette.textSecondary} strokeWidth={iconStroke.quiet} />
      </View>
      <Text accessibilityRole="header" aria-level={2} style={[type.heading, { color: palette.text, textAlign: "center" }]}>
        {title}
      </Text>
      <Body muted style={{ textAlign: "center" }}>
        {hint}
      </Body>
      {action ? <View style={{ marginTop: spacing.md }}>{action}</View> : null}
    </View>
  );
}
