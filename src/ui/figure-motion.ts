/**
 * Gital's moving figures: a total that counts to its value and a row that
 * flashes when an entry merges into it. The motion every member shares is in
 * `motion.ts`, which the kit writes.
 */

import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Platform } from "react-native";

import { useReducedMotion } from "../kit/ui/motion";
import { motion } from "./theme";

/**
 * A figure that counts to its value from the one last shown, never from zero
 * (`docs/UI.md` section 7): it arrives at its value, and a change counts
 * across the change. `from` is where a figure that arrives as an event, the
 * celebration's total, starts instead. It never replays on a screen
 * visit.
 */
export function useCountUp(value: number, from?: number): number {
  const reducedMotion = useReducedMotion();
  const [shown, setShown] = useState(from ?? value);
  const last = useRef(from ?? value);
  useEffect(() => {
    const start = last.current;
    last.current = value;
    if (reducedMotion || start === value) {
      setShown(value);
      return;
    }
    const driver = new Animated.Value(0);
    driver.addListener(({ value: fraction }) => setShown(Math.round(start + (value - start) * fraction)));
    const animation = Animated.timing(driver, { toValue: 1, duration: motion.figure, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    animation.start(({ finished }) => finished && setShown(value));
    return () => {
      animation.stop();
      driver.removeAllListeners();
      setShown(value);
    };
  }, [value, reducedMotion]);
  return reducedMotion ? value : shown;
}

/**
 * 1 the moment `key` changes, fading to 0: a row an entry merged into says
 * which one it was. The first value is not a change. Keyed on anything comparable
 * rather than a number.
 */
export function useValueFlash(key: string): Animated.Value {
  const reducedMotion = useReducedMotion();
  const [flash] = useState(() => new Animated.Value(0));
  const previous = useRef(key);
  useEffect(() => {
    const changed = previous.current !== key;
    previous.current = key;
    if (!changed || reducedMotion) return;
    flash.setValue(1);
    const animation = Animated.timing(flash, { toValue: 0, duration: motion.settle, easing: Easing.out(Easing.quad), useNativeDriver: Platform.OS !== "web" });
    animation.start();
    return () => animation.stop();
  }, [key, flash, reducedMotion]);
  return flash;
}
