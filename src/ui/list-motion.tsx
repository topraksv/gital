/**
 * A row on the web does not swipe: pulling gesture-handler into the entry
 * bundle would cost every visitor the download for a cosmetic gain — the
 * boundary `keyboard-safe.tsx` draws too. A pointer ticks with the circle and
 * deletes from the item panel, the swipe's twins (`docs/UI.md` section 8).
 */
import type { ReactNode } from "react";

import { SwipeSides, type RowAction } from "./components";

/** Declared here and imported by the `.native` file, so callers are checked against the real contract. A side with no action does not travel. */
export interface RowSwipeProps {
  children: ReactNode;
  right?: RowAction;
  left?: RowAction;
}

export function GestureRoot({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

// No swipe here, but a row's sides are still offered to a screen reader.
export function RowSwipe({ children, right, left }: RowSwipeProps) {
  return <SwipeSides.Provider value={{ right, left }}>{children}</SwipeSides.Provider>;
}
