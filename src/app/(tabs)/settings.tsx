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
import { isSupabaseConfigured } from "../../kit/sync/supabase";
import { BrandMark } from "../../ui/brand";
import { setShoppingNoticesAllowed, useShoppingNoticesAllowed } from "../../ui/members-sheet";
import { setStayAwakeAllowed, stayAwakeAvailable, useStayAwakeAllowed } from "../../ui/stay-awake";
import { Body, Card, ChoiceTile, ListRow, Screen, SectionHeader, ToggleRow, rowsOf } from "../../ui/components";
import { appError, appPrompt } from "../../kit/ui/dialog";
import { TourModal } from "../../kit/ui/tour";
import { Appearance, SyncCard } from "../../kit/ui/settings-blocks";
import { authHero, controlSize, spacing, type, useTheme } from "../../ui/theme";
import { radioGroupKeys } from "../../kit/ui/keys";
import { leaveAccount } from "../../kit/ui/operation-wait";

/** Cards of rows, each a mark, a name, a line and its control at the trailing edge (`docs/UI.md`
 *  section 1); what changes the account lives a row away, on Hesap Güvenliği. */
export default function SettingsScreen() {
  const [touring, setTouring] = useState(false);
  return (
    <Screen title={tr.tabs.settings} width="workspace">
      <Greeting />
      <SectionHeader>{tr.settings.appSection}</SectionHeader>
      <Appearance>
        {/* What only a phone can do is left off the web rather than explained there. */}
        {remindersAvailable ? <Reminders /> : null}
      </Appearance>
      <Card rows>
        {stayAwakeAvailable ? <StayAwakeRow /> : null}
        <ShoppingNoticesRow />
      </Card>
      {isSupabaseConfigured ? (
        <>
          <SectionHeader>{tr.settings.syncSection}</SectionHeader>
          <SyncCard />
        </>
      ) : null}
      <Card rows>
        <ListRow icon={BookOpen} title={tr.tour.replay} subtitle={tr.tour.replayDesc} chevron onPress={() => setTouring(true)} />
        <ListRow icon={ShieldCheck} title={tr.legal.title} subtitle={tr.legal.subtitle} chevron onPress={() => router.push("/privacy")} />
      </Card>
      {isSupabaseConfigured ? (
        <>
          <SectionHeader>{tr.account.section}</SectionHeader>
          <Card rows>
            <NameRow />
            <ListRow icon={KeyRound} title={tr.account.security} subtitle={tr.account.securityDesc} chevron onPress={() => router.push("/account-security")} />
          </Card>
          <Card rows>
            <ListRow icon={LogOut} title={tr.account.signOut} subtitle={tr.account.signOutDescription} chevron onPress={() => void leaveAccount()} />
          </Card>
        </>
      ) : null}
      {/* Last: the one row here that changes nothing, and a person looking for
          it is looking for the bottom of the page. */}
      <SectionHeader>{tr.feedback.title}</SectionHeader>
      <Card rows>
        <ListRow icon={MessageSquare} title={tr.feedback.title} subtitle={tr.feedback.settingsDesc} chevron onPress={() => router.push("/feedback")} />
      </Card>
      <Body muted style={{ fontSize: type.small.fontSize, textAlign: "center", marginTop: spacing.md }}>{tr.settings.footer}</Body>
      {touring ? <TourModal onClose={() => setTouring(false)} /> : null}
    </Screen>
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
        <Body muted>{tr.settings.welcome(name)}</Body>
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
    <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
      <ToggleRow icon={Bell} title={tr.reminders.title} subtitle={tr.reminders.hint} value={on} onValueChange={turn} />
      {on ? (
        <>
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
              <View role="radiogroup" {...radioGroupKeys()} accessibilityLabel={tr.reminders.time} style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
                {HOURS.map((hour) => (
                  <ChoiceTile
                    key={hour}
                    label={`${String(hour).padStart(2, "0")}:00`}
                    selected={day.hour === hour}
                    minHeight={controlSize.minimumTarget}
                    basis="15%"
                    onPress={() => choose({ ...day, hour, minute: 0 })}
                  />
                ))}
              </View>
            </>
          ) : null}
        </>
      ) : null}
    </View>
  );
}
