/**
 * The price field and the quantity that open the calculator (`docs/SPEC.md` 4.4). The pad
 * is the kit's, its own chunk on the web, so the entry carries
 * neither it nor its arithmetic. `React.lazy` was rejected: it keeps a failed
 * load for the session, and offline, before the worker has the chunk, the
 * load fails.
 */

import { useEffect, useEffectEvent, useRef, useState, type ReactNode, type RefObject } from "react";
import { AccessibilityInfo, Keyboard, Platform, Pressable, StyleSheet, Text, View, type StyleProp, type TextInputProps, type ViewInstance, type ViewStyle } from "react-native";
import CalculatorIcon from "lucide-react-native/icons/calculator";

import { formatQuantity, quantityMilliOf, type Quantity, type Unit } from "../domain/items";
import { formatMinor, formatMinorInput, formatPriceInput, minorOf } from "../domain/money";
import { tr } from "../i18n/tr";
import { FieldError, FieldLabel, TextField, fieldAccessoryStyle } from "./components";
import { appError } from "../kit/ui/dialog";
import { interactionSurface } from "../kit/ui/interaction";
import { controlSize, iconSize, iconStroke, itemPanel, radius, spacing, type, useTheme, weight } from "./theme";

type Pad = typeof import("../kit/ui/calculator-pad").default;
const loadPad = () => import("../kit/ui/calculator-pad").then((module) => module.default);

/**
 * A field that takes a price in kuruş, typed the Turkish way or worked out on
 * the calculator at its trailing edge, whose result writes back.
 */
export function PriceField({
  value,
  onChangeText,
  onResult,
  label,
  named = false,
  error,
  style,
  ...props
}: Omit<TextInputProps, "value" | "onChangeText" | "style"> & {
  value: string;
  onChangeText: (typed: string) => void;
  /** The calculator's result, after it has gone to `onChangeText`: a field that writes on leaving is never focused for it. */
  onResult?: (text: string) => void;
  label: string;
  /** Draws the label above the field, as `TextField`'s own does; the accessory is laid against the field alone. */
  named?: boolean;
  /** Under the field, not inside `TextField`: there the error would stretch the calculator's column over it. */
  error?: string | null;
  examples?: readonly string[];
  style?: StyleProp<ViewStyle>;
}) {
  const { palette } = useTheme();
  const [toggle, pad, mark] = useCalculator(undefined, (minor) => {
    const text = formatMinorInput(minor);
    onChangeText(text);
    onResult?.(text);
  });
  return (
    <View style={style}>
      {named ? <FieldLabel>{label}</FieldLabel> : null}
      <View>
        <TextField
          {...props}
          value={value}
          onChangeText={(typed) => onChangeText(formatPriceInput(typed))}
          accessibilityLabel={label}
          keyboardType="decimal-pad"
          inputMode="decimal"
          style={{ paddingRight: controlSize.minimumTarget }}
        />
        {/* The bare mark, centred in the field's own right
            padding, its box the whole 44-point column so the web has a target
            `hitSlop` would not give it. */}
        <Pressable
          ref={mark}
          accessibilityRole="button"
          accessibilityLabel={tr.calc.open(label)}
          aria-expanded={pad != null}
          accessibilityState={{ expanded: pad != null }}
          onPress={toggle}
          style={(state) => fieldAccessoryStyle(palette, state)}
        >
          <CalculatorIcon accessible={false} size={iconSize.control} color={palette.textSecondary} strokeWidth={iconStroke.regular} />
        </Pressable>
      </View>
      {error ? <FieldError text={error} /> : null}
      {pad}
    </View>
  );
}

/**
 * A quantity that opens the calculator, drawn as a field's own face so the
 * number reads as something to edit, as tall as the − and + faces beside it
 * inside the same target. A plain Pressable: focus goes back to it by its ref, which `Press` does not take.
 */
export function QuantityFace({ ref, quantity, quiet = false, open, onPress }: { ref: RefObject<ViewInstance | null>; quantity: Quantity; quiet?: boolean; open: boolean; onPress: () => void }) {
  const { palette } = useTheme();
  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={tr.calc.open(`${tr.items.quantity} ${formatQuantity(quantity)}`)}
      aria-expanded={open}
      accessibilityState={{ expanded: open }}
      onPress={onPress}
      style={{ minWidth: itemPanel.quantityWidth, minHeight: controlSize.minimumTarget, justifyContent: "center" }}
    >
      {(state) => (
        <View
          style={{
            height: controlSize.compact,
            paddingHorizontal: spacing.sm,
            justifyContent: "center",
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: palette.controlBorder,
            borderRadius: radius.sm,
            ...interactionSurface(palette, state, { base: palette.surfaceAlt }),
          }}
        >
          <Text
            accessibilityLiveRegion="polite"
            style={[type.body, { fontWeight: weight.medium, textAlign: "center", color: quiet ? palette.textSecondary : palette.text }]}
          >
            {formatQuantity(quantity)}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

/**
 * The calculator of a price or, given a `unit`, of a quantity in thousandths of it: what opens and closes it, the
 * pad to draw under its field while it is open, and the ref of the control that opened it, which takes focus back.
 */
export function useCalculator(unit: Unit | undefined, onResult: (value: number) => void): [toggle: () => void, pad: ReactNode, mark: RefObject<ViewInstance | null>] {
  const [Pad, setPad] = useState<Pad | null>(null);
  const mark = useRef<ViewInstance>(null);
  // Fetched while the field is on screen, so the worker has the chunk before
  // the first offline start rather than only after the first calculation.
  useEffect(() => void loadPad().catch(() => {}), []);
  const close = () => {
    setPad(null);
    if (!mark.current) return;
    if (Platform.OS === "web") (mark.current as unknown as HTMLElement).focus();
    else AccessibilityInfo.sendAccessibilityEvent(mark.current, "focus");
  };
  const toggle = () => {
    if (Pad) return close();
    Keyboard.dismiss();
    loadPad().then(
      (loaded) => setPad(() => loaded),
      () => void appError(tr.errors.openFailed),
    );
  };
  useEscape(Pad != null, mark, close);
  const pad = Pad ? (
    <View style={{ marginTop: spacing.sm }}>
      <Pad
        toValue={unit ? quantityMilliOf : minorOf}
        show={(value) => (unit ? formatQuantity({ quantityMilli: value, unit }) : formatMinor(value))}
        unusable={unit ? tr.calc.notQuantity : tr.calc.unusable}
        onResult={(value) => {
          onResult(value);
          close();
        }}
      />
    </View>
  ) : null;
  return [toggle, pad, mark];
}

/** Escape closes the pad and not the sheet around it, which react-native-web closes on the document's keyup: as the kit's date field does. */
function useEscape(open: boolean, within: RefObject<ViewInstance | null>, onEscape: () => void): void {
  const escaped = useEffectEvent(onEscape);
  useEffect(() => {
    if (!open || Platform.OS !== "web") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const top = Array.from(document.querySelectorAll('[aria-modal="true"]')).at(-1);
      if (top && !top.contains(within.current as unknown as Node)) return;
      event.stopImmediatePropagation();
      escaped();
    };
    window.addEventListener("keyup", onKey, true);
    return () => window.removeEventListener("keyup", onKey, true);
  }, [open, within]);
}
