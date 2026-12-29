/** What the family's shared screens draw that is this app's own: a value changes here, never in a kit file. */

import ClipboardList from "lucide-react-native/icons/clipboard-list";
import Heart from "lucide-react-native/icons/heart";
import ListChecks from "lucide-react-native/icons/list-checks";
import ReceiptTurkishLira from "lucide-react-native/icons/receipt-turkish-lira";
import Refrigerator from "lucide-react-native/icons/refrigerator";
import ShoppingCart from "lucide-react-native/icons/shopping-cart";
import type { LucideIcon } from "lucide-react-native";

import { tr } from "../i18n/tr";
import type { TabMotion } from "../kit/ui/tab-bar";

/** The tabs before Settings, which every app ends on. */
export const TABS: readonly { name: string; title: string; Icon: LucideIcon; moves: TabMotion; startsOver?: boolean }[] = [
  { name: "index", title: tr.tabs.lists, Icon: ListChecks, moves: "slide" },
  { name: "pantry", title: tr.tabs.pantry, Icon: Refrigerator, moves: "door" },
  { name: "wishes", title: tr.tabs.wishes, Icon: Heart, moves: "beat" },
  { name: "history", title: tr.tabs.history, Icon: ReceiptTurkishLira, moves: "unroll" },
];

/** The picture under the sign-in greeting: three steps of a household's shopping, the first one lit. */
export const JOURNEY: readonly { Icon: LucideIcon; label: string }[] = [
  { Icon: ClipboardList, label: tr.auth.journeyWrite },
  { Icon: ShoppingCart, label: tr.auth.journeyShop },
  { Icon: Refrigerator, label: tr.auth.journeyRemember },
];
