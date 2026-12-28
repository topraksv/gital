/**
 * Gital's charts (`docs/SPEC.md` 11.8, `docs/UI-app.md` section 6): six months'
 * totals, the month's aisles, a product's price over time and a shop's
 * progress as a ring: a bar shape, line weight and markers without axes, which
 * serve long series. A finger moving across the months or the prices reads one of
 * them out; the figures under them stay written for whoever does not.
 *
 * A mark mounted as an event grows from nothing; one arriving with its screen
 * is drawn where it stands, and after that it springs from what was last
 * drawn to the new value (`docs/UI-app.md` section 4).
 */

import { useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Polyline } from "react-native-svg";

import { formatMinor, formatMinorShort } from "../domain/money";
import { tr } from "../i18n/tr";
import { useArrivesMoving } from "./components";
import { useScrub } from "../kit/ui/chart-scrub";
import { useSpringTo } from "../kit/ui/motion";
import { borderWidth, chart, circle, radius, spacing, type, useTheme, weight } from "./theme";

type Month = { start: string; spentMinor: number | null };

/** Six months, so a season shows and a phone's width still gives each month its figure; `tr.history.months` names it. */
export const MONTHS = 6;

/** A share that grows from nothing when it mounts as an event, and springs to each new value after. */
function useShare(share: number, native = true): Animated.Value {
  const moving = useArrivesMoving();
  const [value] = useState(() => new Animated.Value(moving ? 0 : share));
  useSpringTo(value, share, native);
  return value;
}

/** The point being read: the last until a finger chooses another, and the last again if the chosen one is gone. */
function useReading(count: number) {
  const [chosen, setChosen] = useState<number | null>(null);
  const index = Math.min(chosen ?? count - 1, count - 1);
  return { index, scrub: useScrub({ count, index, onIndex: setChosen }) };
}

/** What each of the last six months cost, this one last and read out over the bars until another is chosen; the figures sit under their bars. */
export function MonthBars({ months }: { months: readonly Month[] }) {
  const top = Math.max(...months.map((month) => month.spentMinor ?? 0));
  const { palette } = useTheme();
  const { index, scrub } = useReading(months.length);
  const reading = tr.history.monthSpent(months[index]!);
  // Half a column, as a share of the strip between the first middle and the last.
  const half = `${-50 / (months.length - 1)}%` as const;
  return (
    <View style={{ gap: spacing.sm }}>
      <Text aria-hidden importantForAccessibility="no" style={[type.label, { color: palette.textStrong, fontVariant: ["tabular-nums"] }]}>
        {reading}
      </Text>
      <View>
        <View aria-hidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: "row", gap: spacing.xs }}>
          {months.map((month, at) => (
            <MonthBar
              key={month.start}
              month={month}
              share={!month.spentMinor || top === 0 ? 0 : Math.max(chart.barFloor, month.spentMinor / top)}
              chosen={at === index}
            />
          ))}
        </View>
        {/* A bar is read at its middle, so the strip runs from the first middle to the last: half a column in on each side. */}
        <View style={[StyleSheet.absoluteFill, { flexDirection: "row" }]}>
          <View style={{ flex: 1, pointerEvents: "none" }} />
          <View {...scrub} accessibilityLabel={tr.history.monthsLabel(months)} aria-valuetext={reading} style={[scrub.style, { flex: 2 * (months.length - 1) }]}>
            {/* The outer halves of the first and last bars, whose touches the strip clamps to them. */}
            <View collapsable={false} style={[StyleSheet.absoluteFill, { left: half, right: half }]} />
          </View>
          <View style={{ flex: 1, pointerEvents: "none" }} />
        </View>
      </View>
    </View>
  );
}

function MonthBar({ month, share, chosen }: { month: Month; share: number; chosen: boolean }) {
  const { palette } = useTheme();
  const grown = useShare(share);
  const figure = [type.small, { color: chosen ? palette.textStrong : palette.textSecondary, fontWeight: chosen ? weight.semibold : weight.regular, textAlign: "center" as const }];
  return (
    <View style={{ flex: 1, minWidth: 0, alignItems: "center", gap: spacing.xs }}>
      {/* Slid up inside a clipped column rather than grown, so the spring runs
          on the native driver and the rounded top stays round. */}
      <View style={{ height: chart.bars, alignSelf: "stretch", alignItems: "center", overflow: "hidden", borderBottomWidth: borderWidth.outline, borderColor: palette.border }}>
        <Animated.View
          style={{
            width: chart.barWidth,
            height: chart.bars,
            borderTopLeftRadius: radius.sm,
            borderTopRightRadius: radius.sm,
            backgroundColor: palette.primary,
            transform: [{ translateY: grown.interpolate({ inputRange: [0, 1], outputRange: [chart.bars, 0] }) }],
          }}
        />
      </View>
      <Text numberOfLines={1} style={figure}>
        {tr.history.month(month.start)}
      </Text>
      <Text numberOfLines={1} style={figure}>
        {month.spentMinor == null ? "—" : formatMinorShort(month.spentMinor)}
      </Text>
    </View>
  );
}

/** What each aisle cost this month, the dearest first, each as a bar against the dearest with its figure. */
export function AisleShares({ rows }: { rows: readonly { name: string; spentMinor: number }[] }) {
  const top = Math.max(...rows.map((row) => row.spentMinor));
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={tr.history.aislesLabel(rows)} style={{ gap: spacing.md }}>
      {rows.map((row) => (
        <AisleShare key={row.name} row={row} share={top === 0 ? 0 : Math.max(chart.barFloor, row.spentMinor / top)} />
      ))}
    </View>
  );
}

function AisleShare({ row, share }: { row: { name: string; spentMinor: number }; share: number }) {
  const { palette } = useTheme();
  const grown = useShare(share);
  const [track, setTrack] = useState(0);
  return (
    <View style={{ gap: spacing.xs }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: spacing.sm }}>
        <Text numberOfLines={1} style={[type.small, { flex: 1, minWidth: 0, color: palette.text }]}>
          {row.name}
        </Text>
        <Text style={[type.small, { color: palette.textStrong, fontWeight: weight.semibold }]}>{formatMinorShort(row.spentMinor)}</Text>
      </View>
      {/* Slid rather than widened, so only a transform changes and the spring
          runs on the native driver, which animates no width. */}
      <View onLayout={(event) => setTrack(event.nativeEvent.layout.width)} style={{ height: chart.track, borderRadius: circle(chart.track), backgroundColor: palette.surfaceAlt, overflow: "hidden" }}>
        {track > 0 ? (
          <Animated.View
            style={{
              width: "100%",
              height: chart.track,
              borderRadius: circle(chart.track),
              backgroundColor: palette.primary,
              transform: [{ translateX: grown.interpolate({ inputRange: [0, 1], outputRange: [-track, 0] }) }],
            }}
          />
        ) : null}
      </View>
    </View>
  );
}

/** A product's last prices, oldest first, as a line with a marker on each; the first and the last are written under its ends, and one a finger chooses between them. */
export function PriceLine({ prices }: { prices: readonly number[] }) {
  const { palette } = useTheme();
  const [width, setWidth] = useState(0);
  const { index, scrub } = useReading(prices.length);
  const low = Math.min(...prices);
  const span = Math.max(...prices) - low;
  const inset = chart.marker + chart.lineWidth;
  const points = prices.map((price, at) => ({
    x: inset + (at * (width - inset * 2)) / (prices.length - 1),
    // A price that never moved is a level line through the middle, not the floor.
    y: span === 0 ? chart.line / 2 : inset + (1 - (price - low) / span) * (chart.line - inset * 2),
  }));
  const last = prices.length - 1;
  const written = (at: number) => (
    <Text style={[type.small, { fontVariant: ["tabular-nums"] }, at === index ? { color: palette.textStrong, fontWeight: weight.semibold } : { color: palette.textSecondary }]}>{formatMinor(prices[at]!)}</Text>
  );
  return (
    <View style={{ gap: spacing.xs }}>
      <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={{ height: chart.line }}>
        {width > 0 ? (
          <Svg width={width} height={chart.line}>
            <Polyline
              points={points.map((point) => `${point.x},${point.y}`).join(" ")}
              fill="none"
              stroke={palette.primary}
              strokeWidth={chart.lineWidth}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {points.map((point, at) => (
              <Circle
                key={at}
                cx={point.x}
                cy={point.y}
                r={chart.marker}
                fill={at === index ? palette.primary : palette.surface}
                stroke={palette.primary}
                strokeWidth={chart.lineWidth}
              />
            ))}
          </Svg>
        ) : null}
        {/* Of the points' own width, which stand in from the plot's edges by a marker. */}
        <View {...scrub} accessibilityLabel={tr.items.lastPrices(prices)} aria-valuetext={formatMinor(prices[index]!)} style={[scrub.style, StyleSheet.absoluteFill, { left: inset, right: inset }]} />
      </View>
      <View aria-hidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: "row", justifyContent: "space-between" }}>
        {written(0)}
        {index > 0 && index < last ? written(index) : null}
        {written(last)}
      </View>
    </View>
  );
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * How far a shop has got, as a ring on its list's card. Decoration: the card's
 * line says it in words. The arc is a dash offset, which only the JS driver
 * animates — one element per card keeps that cheap.
 */
export function ProgressRing({ value }: { value: number }) {
  const { palette } = useTheme();
  const drawn = useShare(value, false);
  const r = circle(chart.ring) - chart.ringWidth / 2;
  const length = 2 * Math.PI * r;
  const middle = circle(chart.ring);
  return (
    <View accessible={false} style={{ width: chart.ring, height: chart.ring, transform: [{ rotate: "-90deg" }] }}>
      <Svg width={chart.ring} height={chart.ring}>
        <Circle cx={middle} cy={middle} r={r} fill="none" stroke={palette.surfaceAlt} strokeWidth={chart.ringWidth} />
        <AnimatedCircle
          cx={middle}
          cy={middle}
          r={r}
          fill="none"
          stroke={value === 1 ? palette.success : palette.secondary}
          strokeWidth={chart.ringWidth}
          // A round cap at nothing drawn would still paint a dot.
          strokeLinecap={value > 0 ? "round" : "butt"}
          strokeDasharray={`${length} ${length}`}
          strokeDashoffset={drawn.interpolate({ inputRange: [0, 1], outputRange: [length, 0] })}
        />
      </Svg>
    </View>
  );
}
