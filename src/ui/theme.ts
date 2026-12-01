/**
 * The only file allowed to hold a literal colour, size or duration. Everything
 * else names one of these; `tests/ui/design-system-contract.test.ts` enforces
 * both the values and the monopoly.
 *
 * It imports React and never React Native, so the contract test runs in Node.
 */

import type { ListColor } from "../domain/lists";
import { createContext, useContext } from "react";
import { type Palette, type ThemePreference, amberDark, amberLight, controlSize, petrolDark, petrolLight, serviDark, serviLight } from "./kit/theme";

export * from "./kit/theme";

export type PaletteId = "clay" | "ocean" | "forest";

export const DEFAULT_PALETTE_ID: PaletteId = "clay";

export const PALETTES: Record<PaletteId, { light: Palette; dark: Palette }> = {
  clay: { light: amberLight, dark: amberDark },
  ocean: { light: petrolLight, dark: petrolDark },
  forest: { light: serviLight, dark: serviDark },
};

/** A stored preference that names no palette falls back rather than blanking the theme. */
export function resolvePaletteId(value: string | null): PaletteId {
  // `hasOwn`, not `in`: "constructor" is `in` every object.
  return value != null && Object.hasOwn(PALETTES, value) ? (value as PaletteId) : DEFAULT_PALETTE_ID;
}

/** A held row: lifted a little over its neighbours, and drawn above them. */
export const drag = { scale: 1.03, layer: 10 } as const;

/** A list's card on Listeler: its initial on a tone. */
export const listCard = { tile: 46 } as const;

/**
 * A list's own colour (SPEC 1.8): its tile's fill and the initial drawn on
 * it. Fixed hues rather than the palette's roles, which are one family by
 * design — measured 2026-09-26, two roles came within 0.7 ΔE of each other —
 * so the same list keeps its colour whichever family is worn.
 */
export const LIST_HUES: Record<Theme["scheme"], Record<ListColor, { fill: string; ink: string }>> = {
  light: {
    terracotta: { fill: "#F3D6CB", ink: "#8A3B22" },
    mustard: { fill: "#F0E2B0", ink: "#6B5010" },
    green: { fill: "#D5E8CB", ink: "#355C22" },
    teal: { fill: "#C9E4EA", ink: "#1D5864" },
    lavender: { fill: "#DFD7F2", ink: "#4F3D7A" },
    rose: { fill: "#F3D2DE", ink: "#7C2B49" },
  },
  dark: {
    terracotta: { fill: "#4E2A1F", ink: "#F2B9A4" },
    mustard: { fill: "#4A3C16", ink: "#EBD084" },
    green: { fill: "#26402A", ink: "#AED89A" },
    teal: { fill: "#1B3D45", ink: "#9AD2DE" },
    lavender: { fill: "#352B4E", ink: "#C8B7EC" },
    rose: { fill: "#4C2533", ink: "#F0B0C6" },
  },
};

/**
 * The list panel: seven 44-point cells to a row, which fit a 360-point phone
 * edge to edge, so the six colours and the default fill one row and the
 * twenty pictures and the letter three. A cell's ring sits inside it.
 */
export const listSheet = { cell: controlSize.minimumTarget, columns: 7 } as const;

/**
 * The catalogue panel (SPEC 2.12): four products to a row, which leaves each
 * name about 80 points on a 360-point phone, and a tile larger than a row's,
 * since here the picture is what is read first. Every name keeps room for two
 * lines, or a row with a long name stands further from the next than the rest.
 */
export const catalogueSheet = { columns: 4, tile: 56, name: 32 } as const;

/** The calculator pad (`docs/UI.md` section 5): a key's height and the display's, which three lines never resize. */
export const calculatorPad = { keyHeight: 56, displayHeight: 128 } as const;

/** The first-open tour's drawings: a skeleton of the screen each slide names, and its step dots. */
/** `text` holds three lines of body, so the sheet does not jump as a slide's text changes length. */
export const tour = { art: 122, text: 66, line: 5, block: 20, mark: 30, dot: { width: 6, active: 18 } } as const;

/** The finished shop's card (`docs/UI.md` section 7): its tick, and how wide it may grow. */
export const celebration = { tick: 40, cardWidth: 280 } as const;

/** An illustration fills this share of its tile (`docs/UI.md` section 6). */
export const illustrationShare = 0.72;

/**
 * An item's row: a smaller tile than a list's, since a list holds dozens, and
 * the check circle drawn inside its 44-point target (`docs/UI.md` section 6).
 * `swipe` is how far the row travels before a swipe acts (section 8); `slop`
 * is how far a finger moves before the row decides whether it is a swipe or a
 * scroll, gesture-handler's own default.
 */
export const itemRow = { tile: 40, check: 26, swipe: 88, slop: 10 } as const;

/**
 * The basket's line through a name, drawn on the phone a line of text at a
 * time: as thick as the font's own, a little above the middle of each line, as
 * the font sets it; drawn only for a tick this young, so a basket opened later
 * is struck already.
 */
export const strike = { thickness: 1.5, at: 0.55, freshMs: 1500 } as const;

/**
 * The item panel. `quantityWidth` fits "10,5 paket", so − and + never move as
 * it changes. `listColumns` puts at most three lists to a row, so a
 * household's few fit on one or two; every cell, empty ones too, starts from
 * `listCellBasis` and grows by the same share, so a tile's padding cannot
 * make a short last row's tiles wider than the rest.
 */
export const itemPanel = { quantityWidth: 84, listColumns: 3, listCellBasis: "25%" } as const;

/**
 * A photo in a panel (SPEC 8.2): about a third of a phone's height, whatever
 * its proportions. With none, the ways to bring one in are frames `source`
 * tall, each with its icon on a disc.
 */
export const photoPreview = { height: 220, source: 108, disc: 44, icon: 22 } as const;

/**
 * The mark drawing itself (`src/ui/brand.tsx`), on the brand kit's timeline:
 * the G is traced, then its leaf opens from the stem, swinging in by `leafTurn`
 * degrees. Milliseconds from the first frame.
 */
export const brandMark = {
  draw: 900,
  leafAt: 900,
  leaf: 220,
  leafTurn: 8,
  /**
   * A cold start's name under the mark (owner, 2026-10-02): it starts writing
   * as the G is half drawn and finishes with the leaf. Its cap height is the
   * kit's wordmark files' own, not the lockup's 1.6 scaled to the splash mark,
   * which would make the name twice as wide as the mark it sits under.
   */
  wordAt: 450,
  word: 670,
  wordCap: 44,
  /**
   * A cold start's mark: the same timeline stretched to `draw`, the finished
   * mark held for `rest`, then a fade. At the kit's own 1120 ms and a 120 ms
   * fade it was gone before it was seen (owner, 2026-10-02).
   */
  launch: { draw: 2000, rest: 300, fade: 400 },
  /** The kit's own inks; only the G follows the palette. */
  weave: "#C98D4C",
  weaveShade: "#B87C40",
  leafInk: "#8B9583",
  /** What a mask shows through, and what it hides: luminance, never opacity, which a native mask may not read. */
  reveal: "#FFFFFF",
  conceal: "#000000",
} as const;

/**
 * The WebView a wish's page is read in (`src/ui/page-reader.native.tsx`):
 * drawn, since a WebView with no size may never load, but a pixel nobody sees.
 */
export const pageReader = { size: 1 } as const;

/** A screenshot on a report (SPEC 13.1): enough to tell one from another. `edge` is what is sent, where print must read. */
export const screenshot = { thumb: 84, edge: 1600 } as const;

/**
 * The chart grammar (`docs/UI.md` section 12): the
 * month bars' plot, the price line's, the ring on a list's card. A bar with
 * any spend keeps `barFloor` of the plot, so a small month is still a mark.
 */
export const chart = { bars: 88, barFloor: 0.04, barWidth: "56%", line: 56, lineWidth: 2.5, marker: 3.5, ring: 28, ringWidth: 3.5, track: 8 } as const;

interface Theme {
  palette: Palette;
  scheme: "light" | "dark";
  paletteId: PaletteId;
  /** What the person chose; `scheme` is what it resolved to. */
  preference: ThemePreference;
}

export const ThemeContext = createContext<Theme>({
  palette: PALETTES[DEFAULT_PALETTE_ID].light,
  scheme: "light",
  paletteId: DEFAULT_PALETTE_ID,
  preference: "system",
});

export function useTheme(): Theme {
  return useContext(ThemeContext);
}
