/**
 * What the shared session (`src/kit/auth/session.ts`) does with this app's own parts, beside the photos and the outbox it
 * handles itself: what else only this device holds, what else of the account's lives in Storage, and which device-local
 * preferences another account must not inherit. Gital holds nothing beyond them.
 */
import type { SessionParts } from "../kit/auth/session";
import { recordDeviceLogin, setAccountFrozen } from "../kit/data/settings";
import { cancelReminders } from "../kit/services/reminders";

export const SESSION_PARTS: SessionParts = {
  unsent: [],
  purge: [],
  forget: [],
  close: [cancelReminders],
  erase: [],
  flush: [],
  frozen: (_owner, frozen) => setAccountFrozen(frozen),
  deviceLogin: recordDeviceLogin,
};
