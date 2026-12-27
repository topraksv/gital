/**
 * A row that flashes when an entry merges into it. The motion every member
 * shares is in `motion.ts`, which the kit writes.
 */

import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Platform } from "react-native";

import { useReducedMotion } from "../kit/ui/motion";
import { motion } from "./theme";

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
