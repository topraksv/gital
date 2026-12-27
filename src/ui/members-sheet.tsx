/** Who a list, collection or Kiler is shared with (SPEC 1.2, 1.4, 7.8, 12.13); only the owner changes it. */

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Text, View, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import Eye from "lucide-react-native/icons/eye";
import Link from "lucide-react-native/icons/link";
import LogOut from "lucide-react-native/icons/log-out";
import Pencil from "lucide-react-native/icons/pencil";
import Share from "lucide-react-native/icons/share";
import Trash from "lucide-react-native/icons/trash";
import UserMinus from "lucide-react-native/icons/user-minus";
import UserPlus from "lucide-react-native/icons/user-plus";
import Users from "lucide-react-native/icons/users";

import { useHeldPantry, useMembers, useSettings, useShoppingTicks } from "../data/hooks";
import { leaveList, removeMember, roleOf, setMemberRole, type Member } from "../data/members";
import type { MemberRole } from "../parts/schema";
import { memberNameOf, setMemberName } from "../data/settings";
import { NAME_MAX } from "../kit/domain/names";
import { tr } from "../i18n/tr";
import { announce, nextExpiry, shoppersNow } from "../domain/shopping";
import { kv, kvSwitch } from "../kit/services/kv";
import { shareText } from "../kit/services/share";
import { syncNow } from "../sync/engine";
import { inviteLink, inviteToList, type InviteRole } from "../sync/sharing";
import { useSession } from "../kit/auth/session";
import { useModalAccessibility } from "../kit/ui/accessibility";
import { Body, Button, ChoiceTile, IconButton, Notice, SectionHeader, TextField, Tile } from "./components";
import { radioGroupKeys } from "../kit/ui/keys";
import { Actions, DialogShell, appConfirm, appError } from "../kit/ui/dialog";
import { selectionTap } from "../kit/ui/haptics";
import { navigateBack } from "../kit/ui/navigation";
import { Press } from "../kit/ui/press";
import { interactionSurface } from "../kit/ui/interaction";
import { controlSize, iconSize, iconStroke, itemRow, radius, spacing, type, useTheme } from "./theme";
import { clearUndo, showNotice } from "../kit/ui/undo";

/**
 * From where a record's header holds the word "Davet et" beside the invite
 * mark (about 50 px more), measured in the browser on 2026-10-02: a list's six
 * controls leave 0 px free at 360, 20 at 390 and 60 at 430; a collection's
 * four, its order labelled, leave about 75 at 390. Kiler's has room at 360.
 * Measured at the system's text size: a larger one grows the words and not the
 * marks, so the width is read in its units, which errs toward the mark alone.
 */
const INVITE_WORD_WIDTH = { list: 430, collection: 390, household: 360 } as const;

function inviteWordFits(viewport: { width: number; fontScale: number }, header: keyof typeof INVITE_WORD_WIDTH): boolean {
  return viewport.width / Math.max(1, viewport.fontScale) >= INVITE_WORD_WIDTH[header];
}

/** This person's part in a list: a viewer reads it and changes nothing (SPEC 1.4). */
export function useShare(listId: string) {
  const userId = useSession((s) => s.userId) ?? "";
  const members = useMembers(listId);
  const role = roleOf(members.data, userId);
  return { members, userId, role, viewer: role === "viewer" };
}

/** An empty list's hint: an editor's points at the field above, which a viewer has not got. */
export const emptyHintFor = (viewer: boolean, editorHint: string) => (viewer ? tr.sharing.emptyToViewer : editorHint);

/** What only an editor or the owner is offered; a viewer sees `fallback` in its place. */
export function EditorsOnly({ viewer, fallback = null, children }: { viewer: boolean; fallback?: ReactNode; children: ReactNode }) {
  return viewer ? fallback : children;
}

/** Read outside the render: a run lapsing is the one change no data announces, so the lapse count asks again. */
const clockNow = (_lapse: number) => Date.now();

/** The people shopping this person's lists now (SPEC 1.6), read from ticks. */
export function useShoppingNow() {
  const userId = useSession((s) => s.userId) ?? "";
  const ticks = useShoppingTicks(userId).data;
  const [lapse, setLapse] = useState(0);
  const shoppers = useMemo(
    () => shoppersNow(ticks, userId, clockNow(lapse)).map((shopper) => ({ ...shopper, name: shopper.name || tr.sharing.unnamed })),
    [ticks, userId, lapse],
  );
  const expiry = nextExpiry(shoppers);
  useEffect(() => {
    if (expiry == null) return;
    const timer = setTimeout(() => setLapse((n) => n + 1), Math.max(expiry - Date.now(), 0));
    return () => clearTimeout(timer);
  }, [expiry]);
  return shoppers;
}

/** Ayarlar's switch for the banner alone, kept per device as stay-awake is: the list still says who is shopping. */
const notices = kvSwitch("gital.shoppingNotices");

export function useShoppingNoticesAllowed(): boolean {
  return useSyncExternalStore(notices.subscribe, notices.get, notices.get);
}

export const setShoppingNoticesAllowed = notices.set;

/** The runs already told, with whose account told them: a cold start inside a run said it again. */
const TOLD_KEY = "gital.shoppingTold";

async function toldRuns(userId: string): Promise<ReadonlySet<string>> {
  try {
    const stored = JSON.parse((await kv.get(TOLD_KEY)) ?? "null") as { user: string; runs: string[] } | null;
    return new Set(stored?.user === userId ? stored.runs : []);
  } catch {
    return new Set();
  }
}

/**
 * One banner per list, person and run, mounted once by the Lists tab, which stays mounted under every
 * pushed screen. A run seen while the switch is off still counts as told.
 */
export function useShoppingNotices(shoppers: ReturnType<typeof useShoppingNow>): void {
  const userId = useSession((s) => s.userId) ?? "";
  const told = useRef<{ user: string; runs: ReadonlySet<string> } | null>(null);
  useEffect(() => {
    let current = true;
    void (async () => {
      const runs = told.current?.user === userId ? told.current.runs : await toldRuns(userId);
      if (!current) return;
      const next = announce(shoppers, runs);
      told.current = { user: userId, runs: next.announced };
      if (next.fresh.length === 0 && runs.size === next.announced.size) return;
      void kv.set(TOLD_KEY, JSON.stringify({ user: userId, runs: [...next.announced] })).catch(() => {});
      if (notices.get() && next.fresh.length) showNotice(tr.sharing.shoppingNotice(next.fresh.map((shopper) => shopper.name)));
    })();
    return () => {
      current = false;
    };
  }, [shoppers, userId]);
}

async function confirmLeave(title: string, message: string, listId: string, userId: string, left: string, after?: () => void): Promise<void> {
  if (!(await appConfirm(title, message, tr.sharing.leaveConfirm))) return;
  try {
    await leaveList(listId, userId);
    showNotice(left);
    after?.();
  } catch {
    void appError(tr.errors.saveFailed);
  }
}

/**
 * A shared record's header actions. `crowded`: another control has put its word in the header, so the
 * invite mark drops its own. The server forgets a leaver at once; the device lets go at the next sync.
 */
export function PeopleActions({
  list,
  userId,
  role,
  back,
  crowded = false,
  deleteLabel,
  onDelete,
  children,
}: {
  list: { id: string; name: string };
  userId: string;
  role: MemberRole;
  back: "/" | "/wishes";
  crowded?: boolean;
  deleteLabel: string;
  onDelete: () => void;
  children: ReactNode;
}) {
  const router = useRouter();
  const viewport = useWindowDimensions();
  const [open, setOpen] = useState(false);
  const leave = () =>
    confirmLeave(tr.sharing.leaveTitle, tr.sharing.leaveMessage(list.name), list.id, userId, tr.sharing.left(list.name), () => navigateBack(router, back));
  return (
    <>
      {/* The owner's sheet is where an invitation is made, so its mark says so, in a word where the header has room; anyone else's only lists the people. */}
      <IconButton
        icon={role === "owner" ? UserPlus : Users}
        text={role === "owner" && !crowded && inviteWordFits(viewport, back === "/" ? "list" : "collection") ? tr.sharing.invite : undefined}
        label={role === "owner" ? tr.sharing.inviteOpen(list.name) : tr.sharing.open(list.name)}
        onPress={() => setOpen(true)}
      />
      {children}
      {role === "owner" ? (
        <IconButton icon={Trash} label={deleteLabel} tone="danger" onPress={onDelete} />
      ) : (
        <IconButton icon={LogOut} label={tr.sharing.leave(list.name)} tone="danger" onPress={() => void leave()} />
      )}
      {open ? <MembersSheet list={list} userId={userId} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/**
 * Kiler's people (SPEC 12.13): the household this device holds, whose id is
 * its owner's. The owner invites and removes; a member leaves, and goes on
 * with an empty Kiler of their own. Nobody deletes it, and it has no viewers.
 */
export function HouseholdActions({ userId, crowded = false, children }: { userId: string; crowded?: boolean; children: ReactNode }) {
  const held = useHeldPantry(userId);
  const home = held.data[0]?.id ?? userId;
  // An undo offered in the last Kiler would take back rows that went with it,
  // and fail; the engine that switches cannot reach the bar, this screen can.
  const heldHome = useRef(held.data[0]?.id);
  useEffect(() => {
    const now = held.data[0]?.id;
    if (heldHome.current != null && now != null && now !== heldHome.current) clearUndo();
    heldHome.current = now ?? heldHome.current;
  }, [held.data]);
  const viewport = useWindowDimensions();
  // The word waits for the read: until then a member's Kiler would wear the owner's.
  const word = home === userId && held.updatedAt != null && !crowded && inviteWordFits(viewport, "household");
  const [open, setOpen] = useState(false);
  const leave = () => confirmLeave(tr.sharing.leaveHousehold, tr.sharing.leaveHouseholdMessage, home, userId, tr.sharing.leftHousehold);
  return (
    <>
      {children}
      <IconButton
        icon={home === userId ? UserPlus : Users}
        text={word ? tr.sharing.invite : undefined}
        label={home === userId ? tr.sharing.inviteOpen(tr.tabs.pantry) : tr.sharing.open(tr.tabs.pantry)}
        onPress={() => setOpen(true)}
      />
      {home === userId ? null : <IconButton icon={LogOut} label={tr.sharing.leaveHousehold} tone="danger" onPress={() => void leave()} />}
      {open ? <MembersSheet list={{ id: home, name: tr.tabs.pantry }} userId={userId} household onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function MembersSheet({ list, userId, household = false, onClose }: { list: { id: string; name: string }; userId: string; household?: boolean; onClose: () => void }) {
  const titleRef = useModalAccessibility(true, list.id);
  const members = useMembers(list.id);
  // A household's owner is the person whose id it is, even before anyone is in it.
  const owner = household ? list.id === userId : roleOf(members.data, userId) === "owner";
  const router = useRouter();
  const openPerson = (member: Member) => {
    onClose();
    router.push({ pathname: "/person/[id]", params: { id: member.userId, list: list.id, name: member.name } });
  };
  return (
    <DialogShell title={tr.sharing.title} titleRef={titleRef} onDismiss={onClose}>
      <View style={{ marginTop: spacing.sm }}>
        {members.updatedAt != null && members.data.length === 0 ? <Body muted>{tr.sharing.alone}</Body> : null}
        {members.data.map((member) => (
          <MemberRow
            key={member.id}
            member={member}
            me={member.userId === userId}
            manage={owner && member.role !== "owner"}
            roles={!household}
            onOpen={member.userId === userId ? undefined : () => openPerson(member)}
          />
        ))}
      </View>
      {owner ? <Invite list={list} household={household} /> : null}
      <Actions>
        <Button label={tr.common.done} onPress={onClose} />
      </Actions>
    </DialogShell>
  );
}

/** `onOpen` is the person's access to what this person owns (SPEC 1.4), for anyone but oneself. */
function MemberRow({ member, me, manage, roles, onOpen }: { member: Member; me: boolean; manage: boolean; roles: boolean; onOpen?: () => void }) {
  const { palette } = useTheme();
  const name = member.name || tr.sharing.unnamed;
  const act = (work: () => Promise<void>) => () =>
    work().then(selectionTap, () => appError(tr.errors.saveFailed));
  const remove = async () => {
    if (await appConfirm(tr.sharing.removeTitle, tr.sharing.removeMessage(name), tr.sharing.removeConfirm)) await act(() => removeMember(member.id))();
  };
  const viewer = member.role === "viewer";
  const who = (
    <>
      <Tile id={member.userId} name={name} size={itemRow.tile} round />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={[type.body, { color: palette.textStrong }]}>
          {me ? tr.sharing.you(name) : name}
        </Text>
        <Text style={[type.small, { color: palette.textSecondary }]}>{tr.sharing.roles[member.role]}</Text>
      </View>
    </>
  );
  const row = { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.sm } as const;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
      {onOpen ? (
        <Press
          accessibilityRole="button"
          accessibilityLabel={tr.sharing.openPerson(name)}
          onPress={onOpen}
          style={(state) => ({ ...row, borderRadius: radius.md, ...interactionSurface(palette, state) })}
        >
          {who}
          <ChevronRight accessible={false} size={iconSize.control} color={palette.textSecondary} strokeWidth={iconStroke.regular} />
        </Press>
      ) : (
        <View style={row}>{who}</View>
      )}
      {manage ? (
        <>
          {roles ? (
            <IconButton
              icon={viewer ? Pencil : Eye}
              label={viewer ? tr.sharing.makeEditor(name) : tr.sharing.makeViewer(name)}
              onPress={act(() => setMemberRole(member.id, viewer ? "editor" : "viewer"))}
            />
          ) : null}
          <IconButton icon={UserMinus} label={tr.sharing.remove(name)} tone="danger" onPress={() => void remove()} />
        </>
      ) : null}
    </View>
  );
}

/** One link per person, made on the server. Everything stays inside the sheet: a prompt or alert over this modal did not show in Expo Go. */
function Invite({ list, household }: { list: { id: string; name: string }; household: boolean }) {
  const { palette } = useTheme();
  const userId = useSession((s) => s.userId);
  const known = memberNameOf(useSettings().data);
  const [typed, setTyped] = useState("");
  const [role, setRole] = useState<InviteRole>("editor");
  const [link, setLink] = useState<string | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const name = known ?? typed.trim();

  const make = async () => {
    if (!known) await setMemberName(name);
    const made = await inviteToList(list.id, role, name, () => (userId ? syncNow(userId) : Promise.resolve()));
    if ("refused" in made) return setRefused(made.refused);
    selectionTap();
    const url = inviteLink(made.token);
    setLink(url);
    return url;
  };
  const [attempted, setAttempted] = useState(false);
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);
  const create = async () => {
    if (name === "") return setAttempted(true);
    setBusy(true);
    setRefused(null);
    const url = await make().catch(() => setRefused(tr.sharing.errGeneric));
    setBusy(false);
    // Not over a sheet closed meanwhile. Quiet when it fails: a browser lets the press lapse while the server makes the link, and the button under it shares again.
    if (url && here.current) await share(url, true);
  };

  const share = async (url: string, quiet = false) => {
    const text = household ? tr.sharing.householdInviteText(url) : tr.sharing.inviteText(list.name, url);
    try {
      if ((await shareText(text)) === "clipboard") showNotice(tr.sharing.inviteCopied);
    } catch {
      if (!quiet) void appError(tr.errors.shareFailed);
    }
  };

  const choose = (next: InviteRole) => {
    setRole(next);
    // A link already made carries the role it was made with.
    setLink(null);
  };

  return (
    <View style={{ marginTop: spacing.sm, gap: spacing.sm }}>
      <SectionHeader>{household ? tr.sharing.inviteHousehold : tr.sharing.invite}</SectionHeader>
      {/* Everyone in a household keeps it: it has no one who only looks. */}
      {household ? null : (
        <View role="radiogroup" {...radioGroupKeys()} accessibilityLabel={tr.sharing.inviteRole} style={{ flexDirection: "row", gap: spacing.sm }}>
          {(["editor", "viewer"] as const).map((choice) => (
            <ChoiceTile
              key={choice}
              label={tr.sharing.roles[choice]}
              selected={role === choice}
              // The link on its way carries the role it was asked for with.
              disabled={busy}
              minHeight={controlSize.minimumTarget}
              onPress={() => choose(choice)}
            />
          ))}
        </View>
      )}
      <Body muted>{tr.sharing.inviteHint}</Body>
      {known ? null : (
        <TextField
          label={tr.sharing.nameTitle}
          value={typed}
          onChangeText={setTyped}
          maxLength={NAME_MAX}
          examples={tr.placeholders.memberName}
          error={attempted && name === "" ? tr.forms.nameRequired : null}
        />
      )}
      {refused ? <Notice tone="error" text={refused} /> : null}
      {link ? (
        <View style={{ gap: spacing.sm }}>
          <Text selectable numberOfLines={1} ellipsizeMode="middle" style={[type.small, { color: palette.textSecondary, backgroundColor: palette.surfaceAlt, borderRadius: radius.sm, padding: spacing.md }]}>
            {link}
          </Text>
          <Button label={tr.sharing.inviteShare} icon={Share} onPress={() => share(link)} />
        </View>
      ) : (
        <Button label={tr.sharing.inviteCreate} icon={Link} loading={busy} disabled={busy} onPress={create} />
      )}
    </View>
  );
}
