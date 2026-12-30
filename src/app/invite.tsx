import { useEffect, useState } from "react";
import { Platform, View } from "react-native";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import LogIn from "lucide-react-native/icons/log-in";

import { useSession } from "../kit/auth/session";
import { useCollections, useLists, useMemberName, usePantry } from "../data/hooks";
import type { PantryItem } from "../data/pantry";
import { setMemberName } from "../data/settings";
import { NAME_MAX } from "../kit/domain/names";
import { tr } from "../i18n/tr";
import { pantryToBring, syncNow } from "../sync/engine";
import { acceptInvite, answerOffer, heldInvite, inviteFromPage, inviteTokenFrom, peekInvite, useOffers, type InvitePeek, type ListOffer } from "../sync/sharing";
import { Body, Button, Card, ChoiceTile, Notice, Screen, TextField } from "../ui/components";
import { appError } from "../kit/ui/dialog";
import { successNotice } from "../kit/ui/haptics";
import { radioGroupKeys } from "../kit/ui/keys";
import { navigateBack } from "../kit/ui/navigation";
import { TabButton } from "../ui/selection-actions";
import { controlSize, spacing } from "../ui/theme";
import { showNotice } from "../kit/ui/undo";

/** The page's own gap parts its blocks, and a card's stands in for the rest. */
const CARD = { marginBottom: 0, gap: spacing.lg } as const;

type Joined = { id: string; kind: InvitePeek["kind"] };
type Peeked = Awaited<ReturnType<typeof peekInvite>>;
type Accept = (name: string, bring: readonly PantryItem[] | undefined) => Promise<{ listId: string } | { refused: string }>;

/** Joining by an invitation (SPEC 1.4, 12.13) in one press, after the page says what and from whom.
 *  The phone, in Expo Go, is not the link's target, so it arrives here with the link pasted. */
export default function InviteScreen() {
  const params = useLocalSearchParams<{ token?: string; offer?: string }>();
  // `String`: an address that names `token` twice hands over a list.
  const [linked] = useState<string | null>(
    () => (params.token ? inviteTokenFrom(String(params.token)) : null) ?? (Platform.OS === "web" && typeof location !== "undefined" ? inviteFromPage(location) : null),
  );
  // Held as the screen opened with it, since answering takes it out of the store.
  const [offer] = useState(() => (params.offer ? (useOffers.getState().received.find((held) => held.listId === params.offer) ?? null) : undefined));
  const [joined, setJoined] = useState<Joined | null>(null);

  // Held in memory from here: in the address bar, a reload would send the
  // token to the host's logs, and history would keep it.
  useEffect(() => {
    if (Platform.OS === "web" && (location.search || location.hash)) history.replaceState(null, "", location.pathname);
  }, []);

  return (
    <Screen back="/" title={tr.sharing.joinTitle} width="focus">
      {joined ? (
        <JoinedTo joined={joined} />
      ) : offer !== undefined ? (
        <Offered offer={offer} onJoined={setJoined} />
      ) : (
        <Invitation linked={linked} onJoined={setJoined} />
      )}
    </Screen>
  );
}

/**
 * Kiler is the household's once the join's sync has run. A list arrives with
 * that sync, and the screen then becomes it; until then it says it will.
 */
function JoinedTo({ joined }: { joined: Joined }) {
  const lists = useLists();
  const collections = useCollections();
  if (joined.kind === "pantry") return <Redirect href="/pantry" />;
  if (lists.updatedAt == null || collections.updatedAt == null) return null;
  if (lists.data.some((list) => list.id === joined.id)) return <Redirect href={{ pathname: "/list/[id]", params: { id: joined.id } }} />;
  if (collections.data.some((collection) => collection.id === joined.id)) return <Redirect href={{ pathname: "/collection/[id]", params: { id: joined.id } }} />;
  return (
    <View style={{ gap: spacing.lg }}>
      <Card style={CARD}>
        <Body>{tr.sharing.joinedLater}</Body>
      </Card>
      <TabButton tab="/" />
    </View>
  );
}

/** An invitation that cannot be joined: why, and the way on. */
function Refused({ text }: { text: string }) {
  return (
    <View>
      <Notice tone="error" text={text} />
      <TabButton tab="/" />
    </View>
  );
}

/** The link the page opened with, or one pasted here, and what it is to. */
function Invitation({ linked, onJoined }: { linked: string | null; onJoined: (joined: Joined) => void }) {
  const router = useRouter();
  const [typed, setTyped] = useState("");
  const token = linked ?? inviteTokenFrom(typed);
  const { peek, again } = usePeek(token);
  // A link's refusal stays on this device: the server takes a link up or lets it lapse, and has no answer for one turned down (SPEC 1.4). So nothing is said to have been told.
  const decline = async () => {
    await heldInvite({ take: true });
    navigateBack(router, "/");
  };
  return (
    <View style={{ gap: spacing.lg }}>
      {linked ? null : (
        <Card style={CARD}>
          <Body>{tr.sharing.joinPaste}</Body>
          <TextField
            label={tr.sharing.joinLink}
            value={typed}
            onChangeText={setTyped}
            autoCapitalize="none"
            autoCorrect={false}
            error={typed.trim() !== "" && !token ? tr.sharing.joinLinkInvalid : null}
          />
        </Card>
      )}
      {peek === null ? <Refused text={tr.sharing.errInvite} /> : null}
      {peek && "refused" in peek ? (
        <View style={{ gap: spacing.lg }}>
          <Notice tone="error" text={peek.refused} />
          <Button label={tr.common.retry} onPress={again} />
        </View>
      ) : null}
      {token && peek && !("refused" in peek) ? <Join invite={peek} accept={(name, bring) => acceptInvite(token, name, bring)} decline={decline} onJoined={onJoined} /> : null}
    </View>
  );
}

/** An offer made in the app (SPEC 1.4); `null` when it was answered or withdrawn before the screen opened. */
function Offered({ offer, onJoined }: { offer: ListOffer | null; onJoined: (joined: Joined) => void }) {
  const router = useRouter();
  if (!offer) return <Refused text={tr.sharing.errInvite} />;

  const decline = async () => {
    const answer = await answerOffer(offer.listId, false, "");
    if ("refused" in answer) return void appError(answer.refused);
    showNotice(tr.sharing.declined);
    navigateBack(router, "/");
  };
  const accept: Accept = async (name, bring) => {
    const answer = await answerOffer(offer.listId, true, name, bring);
    return "refused" in answer ? answer : { listId: offer.listId };
  };

  return (
    <View style={{ gap: spacing.lg }}>
      <Join invite={{ kind: offer.kind, name: offer.listName, inviter: offer.fromName }} accept={accept} decline={decline} onJoined={onJoined} />
    </View>
  );
}

/** What `token` is to, asked once per token and `again` when the asking failed; `undefined` while it is being asked. */
function usePeek(token: string | null): { peek: Peeked | undefined; again: () => void } {
  const [peeked, setPeeked] = useState<{ token: string; answer: Peeked } | null>(null);
  const [asked, setAsked] = useState(0);
  useEffect(() => {
    if (!token) return;
    let current = true;
    peekInvite(token).then(
      (answer) => current && setPeeked({ token, answer }),
      () => current && setPeeked({ token, answer: { refused: tr.sharing.errGeneric } }),
    );
    return () => {
      current = false;
    };
  }, [token, asked]);
  const again = () => {
    setPeeked(null);
    setAsked(asked + 1);
  };
  // An answer about another token, while the next is being asked, is no answer.
  return { peek: peeked?.token === token ? peeked.answer : undefined, again };
}

/** The refusals that are no answer from the server. */
const LOST = new Set<string>([tr.sync.errNetwork, tr.sharing.errGeneric]);

/** One press waits on the other, so a join and a refusal never cross. */
function Join({ invite, accept, decline, onJoined }: { invite: InvitePeek; accept: Accept; decline: () => Promise<void>; onJoined: (joined: Joined) => void }) {
  const userId = useSession((s) => s.userId) ?? "";
  const own = usePantry();
  const known = useMemberName();
  const [named, setNamed] = useState("");
  const [bring, setBring] = useState<boolean | null>(null);
  const [busy, setBusy] = useState<"join" | "decline" | null>(null);
  // The answer to a join was lost: the server may hold it, so there is nothing left here to decline.
  const [unsure, setUnsure] = useState(false);
  const name = known ?? named.trim();
  const choosing = invite.kind === "pantry" && own.data.length > 0;

  const hold = async (press: "join" | "decline", work: () => Promise<void>) => {
    setBusy(press);
    try {
      await work();
    } catch {
      void appError(tr.sharing.errGeneric);
    }
    setBusy(null);
  };
  const join = async () => {
    if (!known) await setMemberName(name);
    // Each product goes as the stock the device counted; joining empty sends none.
    const counted = invite.kind !== "pantry" ? undefined : bring ? await pantryToBring(userId) : [];
    if (counted === null) return void appError(tr.sharing.errGeneric);
    const answer = await accept(name, counted);
    if ("refused" in answer) {
      if (LOST.has(answer.refused)) setUnsure(true);
      return void appError(answer.refused);
    }
    successNotice();
    await syncNow(userId).catch(() => false);
    onJoined({ id: answer.listId, kind: invite.kind });
  };

  return (
    <>
      <Card style={CARD}>
        <Body>
          {tr.sharing.invitedTo(invite.inviter, invite.kind, invite.name)} {invite.kind === "pantry" ? tr.sharing.joinPantryBody : tr.sharing.joinBody}
        </Body>
        {known ? null : <TextField label={tr.sharing.nameTitle} value={named} onChangeText={setNamed} maxLength={NAME_MAX} examples={tr.placeholders.memberName} />}
        {choosing ? (
          <View role="radiogroup" {...radioGroupKeys()} accessibilityLabel={tr.sharing.bringChoice} style={{ flexDirection: "row", gap: spacing.sm }}>
            <ChoiceTile
              label={tr.sharing.bring}
              description={tr.sharing.bringHint(own.data.length)}
              selected={bring === true}
              minHeight={controlSize.minimumTarget}
              onPress={() => setBring(true)}
            />
            <ChoiceTile
              label={tr.sharing.bringNone}
              description={tr.sharing.bringNoneHint}
              selected={bring === false}
              minHeight={controlSize.minimumTarget}
              onPress={() => setBring(false)}
            />
          </View>
        ) : null}
      </Card>
      <View style={{ gap: spacing.sm }}>
        <Button
          label={tr.sharing.joinAccept}
          icon={LogIn}
          loading={busy === "join"}
          disabled={own.updatedAt == null || busy !== null || name === "" || (choosing && bring == null)}
          onPress={() => void hold("join", join)}
        />
        {unsure ? (
          <Body muted>{tr.sharing.joinUnsure}</Body>
        ) : (
          <Button label={tr.sharing.decline} variant="ghost" loading={busy === "decline"} disabled={busy !== null} onPress={() => void hold("decline", decline)} />
        )}
      </View>
    </>
  );
}
