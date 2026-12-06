/** Gital's tour drawings, one per slide, and whether this account already holds lists. */

import { View, type DimensionValue } from "react-native";
import Check from "lucide-react-native/icons/check";
import Plus from "lucide-react-native/icons/plus";

import { readLists } from "../data/lists";
import { circle, iconSize, iconStroke, radius, spacing, tour, type Palette } from "../ui/theme";
import { Frame, Line } from "../kit/ui/tour-frame";

/** An account that already holds a list is not new (`docs/SPEC.md` 13.2, `isNewSignup`). */
export async function holdsData(): Promise<boolean> {
  return (await readLists()).length > 0;
}

/** A row as the list draws it: its picture, its name, and its circle ticked or not. */
function Row({ palette, ticked = false, width }: { palette: Palette; ticked?: boolean; width: DimensionValue }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.xs, borderRadius: radius.sm, backgroundColor: palette.surface }}>
      <View style={{ width: tour.block, height: tour.block, borderRadius: radius.sm, backgroundColor: palette.primarySoft }} />
      <View style={{ flex: 1 }}>
        <Line width={width} color={ticked ? palette.textMuted : palette.textSecondary} />
      </View>
      <Mark palette={palette} ticked={ticked} size={tour.block} />
    </View>
  );
}

function Mark({ palette, ticked, size }: { palette: Palette; ticked: boolean; size: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: circle(size),
        alignItems: "center",
        justifyContent: "center",
        borderWidth: ticked ? 0 : tour.line / 2,
        borderColor: palette.border,
        backgroundColor: ticked ? palette.secondary : undefined,
      }}
    >
      {ticked ? <Check accessible={false} size={iconSize.compact} color={palette.onSecondary} strokeWidth={iconStroke.mark} /> : null}
    </View>
  );
}


export function Artwork({ step, palette }: { step: number; palette: Palette }) {
  if (step === 0) {
    // Lists: cards in their own colours.
    const tones = [palette.primarySoft, palette.secondarySoft, palette.tertiarySoft];
    return (
      <Frame palette={palette}>
        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          {tones.map((tone, at) => (
            <View key={at} style={{ flex: 1, gap: spacing.xs, padding: spacing.sm, borderRadius: radius.md, backgroundColor: palette.surface }}>
              <View style={{ width: tour.mark, height: tour.mark, borderRadius: radius.sm, backgroundColor: tone }} />
              <Line width="80%" color={palette.textStrong} />
              <Line width="50%" color={palette.textSecondary} />
            </View>
          ))}
        </View>
      </Frame>
    );
  }
  if (step === 1) {
    // The one field, and what it made.
    return (
      <Frame palette={palette}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
          <View style={{ flex: 1, padding: spacing.sm, borderRadius: radius.sm, backgroundColor: palette.surface }}>
            <Line width="70%" color={palette.textSecondary} />
          </View>
          <View style={{ width: tour.mark, height: tour.mark, borderRadius: radius.sm, alignItems: "center", justifyContent: "center", backgroundColor: palette.primary }}>
            <Plus accessible={false} size={iconSize.control} color={palette.onPrimary} strokeWidth={iconStroke.mark} />
          </View>
        </View>
        <Row palette={palette} width="45%" />
        <Row palette={palette} width="30%" />
      </Frame>
    );
  }
  if (step === 2) {
    // The aisle: what is taken is ticked, what is left is not.
    return (
      <Frame palette={palette}>
        <Row palette={palette} width="40%" />
        <Row palette={palette} ticked width="55%" />
        <Row palette={palette} ticked width="35%" />
      </Frame>
    );
  }
  if (step === 3) {
    // The finish: the card that celebrates it.
    return (
      <Frame palette={palette}>
        <View style={{ alignSelf: "center", alignItems: "center", gap: spacing.xs, padding: spacing.sm, width: "60%", borderRadius: radius.md, backgroundColor: palette.surface }}>
          <Mark palette={{ ...palette, secondary: palette.success }} ticked size={tour.mark} />
          <Line width="70%" color={palette.textStrong} />
          <Line width="45%" color={palette.textSecondary} />
        </View>
      </Frame>
    );
  }
  // What it remembers: a price's history and the offers under the field.
  return (
    <Frame palette={palette}>
      <View style={{ gap: spacing.xs, padding: spacing.sm, borderRadius: radius.md, backgroundColor: palette.surface }}>
        <Line width="60%" color={palette.textSecondary} />
        <Line width="40%" color={palette.warning} />
      </View>
      <View style={{ flexDirection: "row", gap: spacing.xs }}>
        {["30%", "25%", "20%"].map((width) => (
          <View key={width} style={{ width: width as DimensionValue, padding: spacing.sm, borderRadius: radius.full, backgroundColor: palette.primarySoft }}>
            <Line width="80%" color={palette.primaryText} />
          </View>
        ))}
      </View>
    </Frame>
  );
}
