import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import Bell from "lucide-react-native/icons/bell";
import BookOpen from "lucide-react-native/icons/book-open";
import KeyRound from "lucide-react-native/icons/key-round";
import LogOut from "lucide-react-native/icons/log-out";
import MessageSquare from "lucide-react-native/icons/message-square";
import ShieldCheck from "lucide-react-native/icons/shield-check";
import ShoppingBasket from "lucide-react-native/icons/shopping-basket";
import SunMedium from "lucide-react-native/icons/sun-medium";
import UserRoundPen from "lucide-react-native/icons/user-round-pen";

import { useMemberName } from "../../data/hooks";
import { setMemberName } from "../../data/settings";
import { partOfDay } from "../../kit/domain/dates";
import { NAME_MAX } from "../../kit/domain/names";
import type { ShoppingDay } from "../../domain/reminders";
import { tr } from "../../i18n/tr";
import { readReminderPreferences, saveShoppingDay, type ReminderPreferences } from "../../services/reminder-preferences";
import { disableReminders, enableReminders, remindersAvailable, replanReminders } from "../../kit/services/reminders";
import { BrandMark } from "../../ui/brand";
import { setShoppingNoticesAllowed, useShoppingNoticesAllowed } from "../../ui/members-sheet";
import { setStayAwakeAllowed, stayAwakeAvailable, useStayAwakeAllowed } from "../../ui/stay-awake";
import { Body, Card, ChoiceTile, ListRow, ToggleRow, rowsOf } from "../../ui/components";
import { appError, appPrompt } from "../../kit/ui/dialog";
import { TourModal } from "../../kit/ui/tour";
import { SettingsPage } from "../../kit/ui/settings-page";
import { Chips } from "../../kit/ui/tiles";
import { authHero, controlSize, spacing, type, useTheme } from "../../ui/theme";
import { radioGroupKeys } from "../../kit/ui/keys";
import { leaveAccount } from "../../kit/ui/operation-wait";

/** The family's settings page, with Gital's rows in it (`docs/UI.md` section 12). */
export default function SettingsScreen() {
  const [touring, setTouring] = useState(false);
  return (
    <>
      <SettingsPage
        greeting={<Greeting />}
        device={
          <>
            {/* What only a phone can do is left off the web rather than explained there. */}
            {stayAwakeAvailable ? <StayAwakeRow /> : null}
            <ShoppingNoticesRow />
            {remindersAvailable ? <Reminders /> : null}
          </>
        }
        account={
          <>
            <Card rows>
              <NameRow />
              <ListRow icon={KeyRound} title={tr.account.security} subtitle={tr.account.securityDesc} chevron onPress={() => router.push("/account-security")} />
            </Card>
            <Card rows>
              <ListRow icon={LogOut} title={tr.account.signOut} subtitle={tr.account.signOutDescription} chevron onPress={() => void leaveAccount()} />
            </Card>
          </>
        }
        help={
          <>
            <ListRow icon={BookOpen} title={tr.tour.replay} subtitle={tr.tour.replayDesc} chevron onPress={() => setTouring(true)} />
            <ListRow icon={ShieldCheck} title={tr.legal.title} subtitle={tr.legal.subtitle} chevron onPress={() => router.push("/privacy")} />
            <ListRow icon={MessageSquare} title={tr.feedback.title} subtitle={tr.feedback.settingsDesc} chevron onPress={() => router.push("/feedback")} />
          </>
        }
        footer={tr.settings.footer}
      />
      {touring ? <TourModal onClose={() => setTouring(false)} /> : null}
    </>
  );
}

/** Under the page's own title, so the five tabs keep one title line. The tab stays mounted, so the
 *  hour is read again on the hour. */
function Greeting() {
  const { palette } = useTheme();
  const name = useMemberName();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const next = new Date(now);
    next.setHours(now.getHours() + 1, 0, 0, 0);
    const timer = setTimeout(() => setNow(new Date()), next.getTime() - now.getTime());
    return () => clearTimeout(timer);
  }, [now]);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
      <BrandMark height={authHero.mark} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text accessibilityRole="header" aria-level={2} style={[type.heading, { color: palette.textStrong }]}>
          {tr.settings.greeting[partOfDay(now)]}
        </Text>
        <Body muted style={type.small}>{tr.settings.welcome(name)}</Body>
      </View>
    </View>
  );
}

/** The name the people a list is shared with see: asked beside the first invitation, put right here. */
function NameRow() {
  const name = useMemberName();
  const rename = async () => {
    const typed = await appPrompt(tr.settings.name, tr.settings.nameMessage, { confirmLabel: tr.common.save, initialValue: name ?? "", maxLength: NAME_MAX });
    if (typed != null) await setMemberName(typed).catch(() => appError(tr.errors.saveFailed));
  };
  return <ListRow icon={UserRoundPen} title={tr.settings.name} subtitle={tr.settings.nameDesc(name)} chevron onPress={() => void rename()} />;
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
