/**
 * The server half of sync, as the engine meets it through supabase-js: the
 * PostgREST calls it makes, the two RPCs, Storage and the session. It keeps
 * what `supabase/migrations/00000000000003_sync.sql` decides — the server's
 * clock in microseconds, one `now()` per statement, the delete generation,
 * who may read and write which row, a personal row keyed by its person, a
 * list's members and their invitations (migration 5), the household Kiler
 * (migration 12), offers in the app (migration 13), and a statement that
 * fails whole — so the engine is tested against the rules it will meet, and
 * `supabase/tests/sync_rls.sql` proves the real server keeps the same ones.
 */

import { createHash } from "node:crypto";
import { CloudCore, micros, PHOTOS, timestamptz, type Failure, type Reply, type Row } from "./cloud-core";

const PERSONAL = new Set(["products", "sets", "set_items", "pantry_items", "pantry_moves", "settings"]);
const PANTRY = new Set(["pantry_items", "pantry_moves"]);
const LIST_CHILDREN = new Set(["shops", "items", "wishes", "wish_links"]);
const FRESH_OVER_LIVE = new Set(["shops", "items", "products", "pantry_items"]);
const TABLES = ["lists", "list_members", "shops", "items", "wishes", "wish_links", "products", "sets", "set_items", "pantry_items", "pantry_moves", "settings"];

export class FakeCloud extends CloudCore {
  constructor() {
    super({
      tables: TABLES,
      container: "list_id",
      timestamps: ["created_at", "deleted_at", "checked_at", "bought_at", "finished_at"],
      buckets: { photos: { ...PHOTOS, tables: ["items", "wishes", "shops"] } },
    });
  }

  protected override stamp(table: string, row: Row, uid: string): void {
    if (table === "lists") row.owner_id ??= uid;
    if (PERSONAL.has(table)) row.user_id ??= uid;
  }

  /**
   * Migration 14: shops and items are keyed by their list too. Written again
   * rather than imported from `src/kit/sync/rows.ts`, so a key the client gets
   * wrong is one this server does not have.
   */
  protected override keyColumns(table: string): string[] {
    if (PERSONAL.has(table)) return ["user_id", "id"];
    return table === "shops" || table === "items" ? ["list_id", "id"] : ["id"];
  }

  private readonly invites = new Map<string, { list: string; role: string }>();
  /** Offers by `list|invitee`: who made each, and as what. */
  private readonly offers = new Map<string, { list: string; role: string; by: string; to: string }>();

  private isOwner(list: unknown, uid: string): boolean {
    return this.tables.get("lists")!.get(String(list))?.owner_id === uid;
  }

  private membership(list: unknown, uid: string): Row | undefined {
    return this.rows("list_members").find((row) => row.list_id === list && row.user_id === uid && row.deleted_at == null);
  }

  /** `private.my_pantry()`: the household the person joined, else their own Kiler. */
  private home(uid: string): string {
    const joined = this.rows("list_members").find(
      (row) => row.user_id === uid && row.role !== "owner" && row.deleted_at == null && this.tables.get("lists")!.get(String(row.list_id))?.kind === "pantry",
    );
    return joined ? String(joined.list_id) : uid;
  }

  /** Whose a personal row is: a pantry row the Kiler's the person is in. */
  private scopeOf(table: string, uid: string): string {
    return PANTRY.has(table) ? this.home(uid) : uid;
  }

  private canRead(list: unknown, uid: string): boolean {
    return this.isOwner(list, uid) || this.membership(list, uid) != null;
  }

  private canWrite(list: unknown, uid: string): boolean {
    return this.isOwner(list, uid) || this.membership(list, uid)?.role === "editor";
  }

  protected override visible(table: string, row: Row, uid: string): boolean {
    if (table === "lists") return this.canRead(row.id, uid);
    if (table === "list_members") return row.user_id === uid || this.canRead(row.list_id, uid);
    if (LIST_CHILDREN.has(table)) return this.canRead(row.list_id, uid);
    return row.user_id === this.scopeOf(table, uid);
  }

  protected override writable(table: string, row: Row, uid: string, old: Row | undefined): boolean {
    if (table === "lists") return old ? this.canWrite(old.id, uid) : row.owner_id === uid && row.kind !== "pantry";
    if (table === "list_members") return old != null && (old.user_id === uid || this.isOwner(old.list_id, uid));
    if (LIST_CHILDREN.has(table)) return this.canWrite(row.list_id, uid);
    return row.user_id === this.scopeOf(table, uid);
  }

  /** `private.keep_live_values` (migration 16), then the triggers `keep_list_owner` and `guard_list_member`: what a write may not change. */
  protected override guard(table: string, staged: Row, old: Row | undefined, uid: string): Row | void {
    if (!old) return;
    let next = staged;
    // A row made afresh over a live one fills only what it lacks: the columns the client sent as null stay as they were.
    if (FRESH_OVER_LIVE.has(table) && old.deleted_at == null && next.deleted_at == null && micros(String(next.created_at)) !== micros(String(old.created_at))) {
      next = { ...old, ...Object.fromEntries(Object.entries(next).filter(([, value]) => value != null)), created_at: old.created_at };
    }
    const keepDelete = () => Object.assign(next, { deleted_at: old.deleted_at, tombstone_version: old.tombstone_version });
    if (table === "lists") {
      Object.assign(next, { owner_id: old.owner_id, kind: old.kind });
      if (old.owner_id !== uid) keepDelete();
    }
    if (table === "list_members") {
      Object.assign(next, { list_id: old.list_id, user_id: old.user_id });
      if (old.role === "owner") {
        next.role = "owner";
        keepDelete();
      } else if (!this.isOwner(old.list_id, uid)) next.role = old.role;
      if (old.deleted_at != null) keepDelete();
      if (old.user_id !== uid) Object.assign(next, { name: old.name, seen_at: old.seen_at });
    }
    return next;
  }

  protected override refused(table: string, _row: Row, next: Row, old: Row | undefined, uid: string): boolean {
    return (old != null && !this.writable(table, old, uid, old)) || !this.writable(table, next, uid, old);
  }

  protected override violates(_table: string, next: Row): boolean {
    return typeof next.name === "string" && ([...next.name].length < 1 || [...next.name].length > 200);
  }

  /**
   * `private.join_household`: refused (and the token kept) while the person is
   * in another household or others are in theirs; otherwise what they brought
   * arrives as counted, and their own Kiler is emptied.
   */
  private joinHousehold(household: string, uid: string, pantry: unknown): Failure | "joined" | "already" {
    if (this.home(uid) === household) return "already";
    if (pantry == null) return { message: "this version cannot join a household", code: "ZK003" };
    if (this.home(uid) !== uid) return { message: "in another household", code: "ZK001" };
    if (this.rows("list_members").some((row) => row.list_id === uid && row.role !== "owner" && row.deleted_at == null)) {
      return { message: "others are in this Kiler", code: "ZK002" };
    }
    for (const [token, invite] of this.invites) if (invite.list === uid) this.invites.delete(token);
    for (const [key, offer] of this.offers) if (offer.list === uid) this.offers.delete(key);
    for (const entry of pantry as Row[]) {
      const held = this.tables.get("pantry_items")!.get(`${household}|${String(entry.id)}`);
      if (!held) {
        this.serverWrite("pantry_items", { user_id: household, id: entry.id, name: entry.name, list_id: entry.list_id, expires_on: entry.expires_on, sort_order: 0 });
      } else if (held.deleted_at != null) {
        this.serverWrite("pantry_items", { ...held, deleted_at: null });
      }
      if (Number(entry.quantity_milli) > 0) {
        this.serverWrite("pantry_moves", { user_id: household, id: crypto.randomUUID(), pantry_item_id: entry.id, quantity_milli: entry.quantity_milli, unit: entry.unit });
      }
    }
    for (const table of PANTRY) {
      for (const row of this.rows(table)) {
        if (row.user_id === uid && row.deleted_at == null) {
          this.serverWrite(table, { ...row, deleted_at: timestamptz(this.clock), tombstone_version: Number(row.tombstone_version) + 1 });
        }
      }
    }
    return "joined";
  }

  /**
   * `private.admit`: the person joins `list` as `role`, the offer to them
   * going with it. A refusal changes nothing, as the statement it fails rolls back.
   */
  private admit(list: string, role: string, uid: string, name: unknown, pantry: unknown): Failure | null {
    if (!this.isOwner(list, uid)) {
      const joined = this.tables.get("lists")!.get(list)?.kind === "pantry" ? this.joinHousehold(list, uid, pantry) : null;
      if (typeof joined === "object" && joined) return joined;
      if (joined !== "already") {
        const held = this.rows("list_members").find((row) => row.list_id === list && row.user_id === uid);
        this.serverWrite("list_members", { ...held, id: held?.id ?? crypto.randomUUID(), list_id: list, user_id: uid, role, name: name ?? "", seen_at: held?.seen_at ?? null, deleted_at: null });
      }
    }
    this.offers.delete(`${list}|${uid}`);
    return null;
  }

  private isLive(list: string): boolean {
    const row = this.tables.get("lists")!.get(list);
    return row != null && row.deleted_at == null;
  }

  /** `private.my_offers()`: a hash of the offers to `uid` on live lists, null when none waits. */
  private offersHash(uid: string): string | null {
    const mine = [...this.offers.values()].filter((offer) => offer.to === uid && this.isLive(offer.list));
    if (mine.length === 0) return null;
    const hex = createHash("md5").update(mine.map((offer) => `${offer.list}:${offer.role}`).sort().join(",")).digest("hex");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  /** A person's own list is their household's Kiler, made on first use, and only for editors. */
  private openKiler(uid: string, role: unknown): Reply | null {
    if (this.home(uid) !== uid) return { data: null, error: { message: "in another household", code: "ZK001" } };
    if (role !== "editor") return { data: null, error: { message: "a household has no viewers", code: "22023" } };
    if (!this.tables.get("lists")!.has(uid)) {
      this.serverWrite("lists", { id: uid, owner_id: uid, name: "Kiler", kind: "pantry", color: null, icon: null, pantry: true });
    }
    return null;
  }

  private ensureOwnerMember(list: string, uid: string, name: unknown) {
    if (!this.rows("list_members").some((row) => row.list_id === list && row.user_id === uid)) {
      this.serverWrite("list_members", { id: crypto.randomUUID(), list_id: list, user_id: uid, role: "owner", name: name ?? "", seen_at: null });
    }
  }

  /** `offer_list`: the owner of a live list, to someone in a live list with them and not yet in this one. */
  private offerList(uid: string, args: Record<string, unknown>): Reply {
    const invalid = (message: string) => ({ data: null, error: { message, code: "22023" } });
    const list = String(args.list);
    const person = typeof args.person === "string" ? args.person : null;
    if (args.role == null) {
      if (person && this.isOwner(list, uid)) this.offers.delete(`${list}|${person}`);
      return { data: null, error: null };
    }
    if (args.role !== "editor" && args.role !== "viewer") return invalid("invalid role");
    if (list === uid) {
      const refused = this.openKiler(uid, args.role);
      if (refused) return refused;
    }
    if (!this.isOwner(list, uid) || !this.isLive(list)) return { data: null, error: { message: "not the owner of this list", code: "42501" } };
    if (!person || person === uid) return invalid("an offer is to someone else");
    if (this.membership(list, person)) return { data: null, error: { message: "already in this list", code: "ZK004" } };
    const shared = this.rows("list_members").some(
      (theirs) => theirs.user_id === person && theirs.deleted_at == null && this.isLive(String(theirs.list_id)) && this.membership(theirs.list_id, uid),
    );
    if (!shared) return { data: null, error: { message: "shares no list with you", code: "ZK005" } };
    this.ensureOwnerMember(list, uid, args.owner_name);
    this.offers.set(`${list}|${person}`, { list, role: String(args.role), by: uid, to: person });
    return { data: null, error: null };
  }

  /** `answer_offer`: decline deletes the offer; accept admits, and a refusal leaves it waiting. */
  private answerOffer(uid: string, args: Record<string, unknown>): Reply {
    const invalid = (message: string) => ({ data: null, error: { message, code: "22023" } });
    const list = String(args.list);
    const offer = this.offers.get(`${list}|${uid}`);
    if (typeof args.accept !== "boolean") return invalid("accept or decline");
    if (!offer) return invalid("offer not found");
    if (!args.accept) {
      this.offers.delete(`${list}|${uid}`);
      return { data: null, error: null };
    }
    if (!this.isLive(list)) return invalid("offer not found");
    const refused = this.admit(list, offer.role, uid, args.member_name, args.pantry);
    return refused ? { data: null, error: refused } : { data: list, error: null };
  }

  protected override rpc(name: string, args: Record<string, unknown>, uid: string): Reply | null {
    const invalid = (message: string) => ({ data: null, error: { message, code: "22023" } });
    if (name === "create_list_invite") {
      const list = String(args.list);
      if (args.invite_role !== "editor" && args.invite_role !== "viewer") return invalid("invalid role");
      if (list === uid) {
        const refused = this.openKiler(uid, args.invite_role);
        if (refused) return refused;
      }
      if (!this.isOwner(list, uid) || this.tables.get("lists")!.get(list)?.deleted_at != null) {
        return { data: null, error: { message: "not the owner of this list", code: "42501" } };
      }
      this.ensureOwnerMember(list, uid, args.owner_name);
      const token = crypto.randomUUID().replaceAll("-", "") + crypto.randomUUID().replaceAll("-", "");
      this.invites.set(token, { list, role: String(args.invite_role) });
      return { data: token, error: null };
    }
    if (name === "peek_list_invite") {
      const invite = this.invites.get(String(args.token));
      const list = invite && this.tables.get("lists")!.get(invite.list);
      const owner = list && this.rows("list_members").find((row) => row.list_id === list.id && row.role === "owner");
      return { data: list ? [{ kind: list.kind, name: list.name, inviter: owner?.name ?? "" }] : [], error: null };
    }
    if (name === "accept_list_invite") {
      const invite = this.invites.get(String(args.token));
      if (!invite) return invalid("invite not found");
      const refused = this.admit(invite.list, invite.role, uid, args.member_name, args.pantry);
      if (refused) return { data: null, error: refused };
      this.invites.delete(String(args.token));
      return { data: invite.list, error: null };
    }
    if (name === "offer_list") return this.offerList(uid, args);
    if (name === "answer_offer") return this.answerOffer(uid, args);
    if (name === "list_offers") {
      const offers = [...this.offers.values()].filter((offer) => (offer.to === uid || offer.by === uid) && this.isLive(offer.list));
      return {
        data: offers.map((offer) => {
          const list = this.tables.get("lists")!.get(offer.list)!;
          const owner = this.rows("list_members").find((row) => row.list_id === offer.list && row.user_id === list.owner_id);
          return { list_id: offer.list, list_name: list.name, kind: list.kind, role: offer.role, from_name: owner?.name ?? "", to_user: offer.to };
        }),
        error: null,
      };
    }
    return null;
  }

  protected override cursorRows(uid: string): Row[] {
    return [
      { table_name: "pantry_home", max_updated_at: null, max_id: this.home(uid) },
      { table_name: "offers", max_updated_at: null, max_id: this.offersHash(uid) },
    ];
  }
}
