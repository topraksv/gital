/**
 * The finished shop's celebration (SPEC 3.11, `docs/UI-app.md` section 4), the finish's only feedback:
 * confetti, an overlay and an undo bar beside it were confusing together.
 */

import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import Check from "lucide-react-native/icons/check";
import RotateCcw from "lucide-react-native/icons/rotate-ccw";

import { useShops } from "../data/hooks";
import { formatMinor, spentByMonth } from "../domain/money";
import { tr } from "../i18n/tr";
import { MONTHS, MonthBars } from "./charts";
import { Button, SuccessPop, announce, cardEdge } from "./components";
import { selectionTap } from "../kit/ui/haptics";
import { Figure } from "../kit/ui/figure";
import { pane } from "../kit/ui/glass";
import { useReduceTransparency } from "../kit/ui/glass-state";
import { useReducedMotion } from "../kit/ui/motion";
import { celebration, circle, iconSize, iconStroke, radius, spacing, type, useTheme } from "./theme";

export interface ShopSummary {
  bought: number;
  /** What the basket's prices came to; `null` when nothing was priced. */
  spentMinor: number | null;
  /** What was not bought and stays on the list. */
  stayed: number;
  /** What went to the pantry (SPEC 12.5); none when the list's switch is off. */
  stocked: number;
}

export function FinishedCard({ summary, onUndo }: { summary: ShopSummary; onUndo: () => Promise<void> }) {
  const { palette, scheme } = useTheme();
  const [undoing, setUndoing] = useState(false);
  // The month is read here, once the finish has written its shop: the list
  // screen has no reason to watch every shop.
  const months = spentByMonth(useShops().data, new Date(), MONTHS);
  const month = months.at(-1)!.spentMinor;
  const reducedMotion = useReducedMotion();
  const flat = useReduceTransparency();
  // Drawn at nothing for one frame: a `Figure` rolls only from a value it has shown.
  const [counted, setCounted] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setCounted(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  useEffect(() => announce(`${tr.celebration.title}. ${tr.celebration.bought(summary.bought)}`), [summary]);
  const undo = async () => {
    if (undoing) return;
    selectionTap();
    setUndoing(true);
    await onUndo().finally(() => setUndoing(false));
  };
  return (
    <SuccessPop>
      {/* Announced as the undo bar it replaced was: for a screen reader it is the finish's only confirmation. */}
      <View
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
        style={{
          ...pane(scheme, "card", flat),
          ...cardEdge(scheme),
          alignSelf: "center",
          width: "100%",
          maxWidth: celebration.cardWidth,
          marginTop: spacing.lg,
          borderRadius: radius.xl,
          padding: spacing.lg,
          alignItems: "center",
          gap: spacing.xs,
        }}
      >
        <View
          style={{
            width: celebration.tick,
            height: celebration.tick,
            borderRadius: circle(celebration.tick),
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: palette.success,
          }}
        >
          <Check accessible={false} size={iconSize.headerBack} color={palette.surface} strokeWidth={iconStroke.mark} />
        </View>
        <Text accessibilityRole="header" aria-level={2} style={[type.sectionTitle, { color: palette.textStrong }]}>
          {tr.celebration.title}
        </Text>
        {summary.spentMinor == null ? null : (
          <Figure value={formatMinor(counted || reducedMotion ? summary.spentMinor : 0)} label={formatMinor(summary.spentMinor)} style={{ color: palette.textStrong }} />
        )}
        <Text style={[type.body, { color: palette.text, textAlign: "center" }]}>{tr.celebration.bought(summary.bought)}</Text>
        {summary.stayed > 0 ? (
          <Text style={[type.body, { color: palette.textSecondary, textAlign: "center" }]}>{tr.celebration.stayed(summary.stayed)}</Text>
        ) : null}
        {summary.stocked > 0 ? (
          <Text style={[type.body, { color: palette.textSecondary, textAlign: "center" }]}>{tr.celebration.stocked(summary.stocked)}</Text>
        ) : null}
        {month == null ? null : (
          // Mounted with the card, so the bars rise with it; they open on this month and what it has come to.
          <View style={{ alignSelf: "stretch", marginTop: spacing.sm }}>
            <MonthBars months={months} />
          </View>
        )}
        <View style={{ marginTop: spacing.sm }}>
          <Button label={tr.common.undo} icon={RotateCcw} variant="ghost" size="sm" loading={undoing} onPress={() => void undo()} />
        </View>
      </View>
    </SuccessPop>
  );
}
