/** Gital's mark, the basket woven into a G, with its leaf. The drawing and its timeline are `brand-art.ts`; what plays them is the kit's. */

import { brandOf } from "../kit/ui/brand-mark";

export const { BrandMark, LAUNCH_HEIGHT, preloadBrandMark } = brandOf({ launch: 149, aspect: { large: 0.968, small: 0.968 }, load: () => import("./brand-art") });
