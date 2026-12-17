/** What the family's shared code reads that is this app's own: a value changes here, never in a kit file. */

/** The app's name as the shared code spells it in this device's keys, files and channels: changing it loses them. */
export const APP = "gital";

/** The name a person reads: the home screen's and a shared link's. */
export const NAME = "Gital";

/** What the phone's scanner reads (`src/kit/services/barcode-scan.native.ts`): the codes on what a grocery sells, and nothing else — any other square on a packet is an advert. */
export const SCAN_CODES = ["ean13", "ean8", "upc_a", "upc_e"] as const;

/** A shared link's large card, served from `public/` (Expo renames what it copies from `assets/`); JPEG, as the card is flat colour. */
export const SOCIAL_CARD: string | null = "og-cover.jpg";

/** The one account of a build with no Supabase, which runs on the device alone. */
export const LOCAL_USER_ID = "local";

/** The key of the reminders' on/off choice, as stored on phones today: changing it turns every phone's reminders off. */
export const REMINDERS_KEY = "gital.reminders.on";
