/**
 * What the shared session (`src/kit/auth/session.ts`) does with this app's own parts, beside the photos and the outbox it
 * handles itself: what else only this device holds, what else of the account's lives in Storage, and which device-local
 * preferences another account must not inherit. Gital holds nothing beyond them.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

export const SESSION_PARTS: {
  unsent: readonly (() => Promise<number>)[];
  purge: readonly ((supabase: SupabaseClient) => Promise<void>)[];
  forget: readonly (() => Promise<void>)[];
} = { unsent: [], purge: [], forget: [] };
