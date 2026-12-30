import { useEffect, useState } from "react";
import { View } from "react-native";
import Bell from "lucide-react-native/icons/bell";
import ShoppingBasket from "lucide-react-native/icons/shopping-basket";
import SunMedium from "lucide-react-native/icons/sun-medium";

import { useMemberName } from "../../data/hooks";
import { setMemberName } from "../../data/settings";
import type { ShoppingDay } from "../../domain/reminders";
import { tr } from "../../i18n/tr";
import { readReminderPreferences, saveShoppingDay, type ReminderPreferences } from "../../services/reminder-preferences";
import { disableReminders, enableReminders, remindersAvailable, replanReminders } from "../../kit/services/reminders";
import { setShoppingNoticesAllowed, useShoppingNoticesAllowed } from "../../ui/members-sheet";
import { setStayAwakeAllowed, stayAwakeAvailable, useStayAwakeAllowed } from "../../ui/stay-awake";
import { Body, ChoiceTile, ToggleRow, rowsOf } from "../../ui/components";
import { appError } from "../../kit/ui/dialog";
import { SettingsPage } from "../../kit/ui/settings-page";
import { useWaitingRecords } from "../../kit/ui/waiting-records";
import { Chips } from "../../kit/ui/tiles";
import { controlSize, spacing } from "../../ui/theme";
import { radioGroupKeys } from "../../kit/ui/keys";
import { leaveAccount } from "../../kit/ui/operation-wait";

/** The family's settings page, with Gital's rows in it (`docs/UI.md` section 12). */
export default function SettingsScreen() {
  return (
    <SettingsPage
      person={{ name: useMemberName(), onRename: setMemberName }}
      device={
        <>
          {/* What only a phone can do is left off the web rather than explained there. */}
          {stayAwakeAvailable ? <StayAwakeRow /> : null}
          <ShoppingNoticesRow />
          {remindersAvailable ? <Reminders /> : null}
        </>
      }
      waiting={useWaitingRecords()}
      signOut={{ onPress: () => void leaveAccount(), description: tr.account.signOutDescription }}
      footer={tr.settings.footer}
    />
  );
}

function StayAwakeRow() {
  const on = useStayAwakeAllowed();
  return <ToggleRow icon={SunMedium} title={tr.settings.stayAwake} subtitle={tr.settings.stayAwakeHint} value={on} onValueChange={setStayAwakeAllowed} />;
}

function ShoppingNoticesRow() {
  const on = useShoppingNoticesAllowed();
  return <ToggleRow icon={ShoppingBasket} title={tr.settings.shoppingNotices} subtitle={tr.settings.shoppingNoticesHint} value={on} onValueChange={setShoppingNoticesAllowed} />;
}

/** The hours a shopping day can ring at: a market's morning, noon, and after work. */
const HOURS = [9, 10, 12, 17, 19] as const;
const DAY_COLUMNS = 4;

/**
 * Reminders on or off, and the shopping day (SPEC 12.1). The switch is what
 * asks the phone for permission, so it is never asked unprompted.
 */
function Reminders() {
  const [preferences, setPreferences] = useState<ReminderPreferences | null>(null);
  useEffect(() => void readReminderPreferences().then(setPreferences, () => setPreferences({ on: false, day: null })), []);
  if (!preferences) return null;
  const { on, day } = preferences;
  // Drawn at once, and put back to what the phone ended with: refused, or failed.
  const turn = (next: boolean) => {
    setPreferences({ on: next, day });
    (next ? enableReminders(null) : disableReminders().then(() => false)).then(
      (allowed) => {
        if (next && !allowed) {
          setPreferences({ on: false, day });
          void appError(tr.reminders.denied);
        }
      },
      () => {
        void readReminderPreferences().then(setPreferences, () => {});
        void appError(tr.errors.saveFailed);
      },
    );
  };
  const choose = (next: ShoppingDay | null) => {
    setPreferences({ on, day: next });
    saveShoppingDay(next)
      .then(() => replanReminders(null))
      .catch(() => appError(tr.errors.saveFailed));
  };
  const days = [[null, tr.reminders.noDay, tr.reminders.noDay] as const, ...tr.reminders.weekdays];
  return (
    <View>
      <ToggleRow icon={Bell} title={tr.reminders.title} subtitle={tr.reminders.hint} value={on} onValueChange={turn} />
      {on ? (
        <View style={{ gap: spacing.sm, paddingBottom: spacing.md }}>
          <Body>{tr.reminders.day}</Body>
          <View role="radiogroup" {...radioGroupKeys()} accessibilityLabel={tr.reminders.day} style={{ gap: spacing.sm }}>
            {rowsOf(days, DAY_COLUMNS).map((row, at) => (
              <View key={at} style={{ flexDirection: "row", gap: spacing.sm }}>
                {row.map(([weekday, short, full]) => (
                  <ChoiceTile
                    key={short}
                    label={short}
                    accessibilityLabel={full}
                    selected={(day?.weekday ?? null) === weekday}
                    minHeight={controlSize.minimumTarget}
                    basis="20%"
                    onPress={() => choose(weekday == null ? null : { weekday, hour: day?.hour ?? HOURS[1], minute: 0 })}
                  />
                ))}
              </View>
            ))}
          </View>
          {day ? (
            <>
              <Body>{tr.reminders.time}</Body>
              <Chips
                label={tr.reminders.time}
                options={HOURS.map((hour) => ({ id: hour, name: `${String(hour).padStart(2, "0")}.00` }))}
                chosen={day.hour as (typeof HOURS)[number]}
                onChoose={(hour) => choose({ ...day, hour, minute: 0 })}
              />
            </>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
