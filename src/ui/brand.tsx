/**
 * Gital's mark, the woven G with its leaf, drawn as vectors so it is sharp at
 * any size and can draw itself: the brand kit's timeline traces
 * the G under a widening mask, then opens the leaf from its stem. Once the
 * intro ends the mask is dropped, so the resting mark is the kit's exact
 * drawing. The G takes the palette's accent, as the kit's petrol and servi
 * marks do. `named` writes the name under it, left to right, as a cold start
 * shows it. Decoration: hidden from assistive technology on a wrapper, since
 * an SVG drops the props that would hide it. Reduced motion draws it at rest.
 * The art is a lazy chunk, as Helix's and Fiala's are, so the first screen
 * does not wait for it; the moving parts are the kit's (`mark-intro`), off the
 * JavaScript thread on a phone.
 */

import { useId } from "react";
import { View } from "react-native";
import Svg, { ClipPath, Defs, G, Mask, Path } from "react-native-svg";

import { DrawStroke, Unfold, useIntro, WrittenName } from "../kit/ui/mark-intro";
import { lazyArt, MARK_HIDDEN } from "../kit/ui/mark-parts";
import { brandMark, PALETTES, useTheme } from "./theme";

/** The drawing's width over its height (`ASPECT` in `brand-art.ts`), known before its chunk arrives. */
const MARK_ASPECT = 291.62 / 289.66;

/** A cold start's mark, 150 wide. */
export const LAUNCH_HEIGHT = 150 / MARK_ASPECT;

const { preload, useArt } = lazyArt(() => import("./brand-art"));
export const preloadBrandMark = preload;

/** The kit's timeline, from the first frame to the leaf at rest. */
const MARK_DRAW_MS = brandMark.leafAt + brandMark.leaf;

/**
 * The name as the kit's wordmark files set it, turned from beside the mark to
 * under it with the lockup's gap: half the mark's width at the name's size.
 * Its pen's soft edge is half a cap.
 */
const WORD_GAP = (1.6 * brandMark.wordCap * MARK_ASPECT) / 2;

/** `duration` is the whole intro, the kit's timeline scaled evenly to fit.
 *  Omitted, the mark is drawn at rest: it draws itself on a cold start and nowhere else.
 *  `onDrawn` is called after its last frame, by the clock that draws it. */
export function BrandMark({ height, duration, named = false, onDrawn }: { height: number; duration?: number; named?: boolean; onDrawn?: () => void }) {
  const { palette, paletteId } = useTheme();
  const drawing = useArt();
  const intro = useIntro({ duration, natural: MARK_DRAW_MS, ready: drawing !== undefined, onDrawn });
  // `useId` answers with colons, which a `url(#…)` reference cannot hold.
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const width = Math.round(height * MARK_ASPECT);
  if (!drawing) return <View {...MARK_HIDDEN} style={{ width, height }} />;
  const { G: G_SHAPE, G_DRAW, G_DRAW_LENGTH, G_DRAW_WIDTH, LEAF, LEAF_PIVOT, LEAF_TRANSFORM, VIEW_BOX, WEAVE_DARK, WEAVE_LIGHT, WEAVE_OUTLINE, WORDMARK, WORDMARK_BOX, WORDMARK_CAP } = drawing;
  const leaf = <Path d={LEAF} fill={brandMark.leafInk} fillRule="evenodd" transform={LEAF_TRANSFORM} />;
  return (
    <View {...MARK_HIDDEN} style={{ width, height }}>
      <Svg width={width} height={height} viewBox={VIEW_BOX}>
        <Defs>
          <ClipPath id={`${id}c`}>
            <Path d={G_SHAPE} />
          </ClipPath>
          {intro && (
            <Mask id={`${id}m`}>
              <DrawStroke intro={intro} stroke={{ d: G_DRAW, width: G_DRAW_WIDTH, length: G_DRAW_LENGTH }} span={{ at: 0, for: brandMark.draw }} cap="butt" />
            </Mask>
          )}
        </Defs>
        <G mask={intro ? `url(#${id}m)` : undefined}>
          <Path d={G_SHAPE} fill={PALETTES[paletteId].light.primary} fillRule="evenodd" />
          <G clipPath={`url(#${id}c)`}>
            <Path d={WEAVE_LIGHT} fill={brandMark.weave} stroke={brandMark.weave} strokeWidth={WEAVE_OUTLINE} strokeLinejoin="round" />
            <Path d={WEAVE_DARK} fill={brandMark.weaveShade} stroke={brandMark.weaveShade} strokeWidth={WEAVE_OUTLINE} strokeLinejoin="round" />
          </G>
        </G>
        {intro ? (
          <Unfold intro={intro} pivot={LEAF_PIVOT} turn={-brandMark.leafTurn} span={{ at: brandMark.leafAt, for: brandMark.leaf }}>
            {leaf}
          </Unfold>
        ) : (
          leaf
        )}
      </Svg>
      {/* Hung below the mark's box, so the mark keeps the place the native splash gave it. */}
      {named && (
        <View style={{ position: "absolute", top: height + WORD_GAP, left: (width - WORDMARK_BOX[2] * (brandMark.wordCap / WORDMARK_CAP)) / 2 }}>
          <WrittenName
            id={id}
            intro={intro}
            span={{ at: brandMark.wordAt, for: brandMark.word }}
            art={{ d: WORDMARK, box: WORDMARK_BOX, cap: WORDMARK_CAP }}
            cap={brandMark.wordCap}
            edge={0.5}
            ink={palette.textStrong}
          />
        </View>
      )}
    </View>
  );
}
