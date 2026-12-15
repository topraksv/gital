-- What sharing lets each person do (migrations 5 and 6): an owner, an editor, a
-- viewer and someone outside. `sync_rls.sql`'s harness: fixtures as postgres,
-- every assertion as the role a request would carry, and a rollback at the end.
begin;

set local role postgres;
set local search_path = extensions, public, pg_catalog;

select extensions.plan(55);

create function pg_temp.exec_sqlstate(command text)
returns text
language plpgsql
as $$
begin
  execute command;
  return null;
exception when others then
  return sqlstate;
end $$;

-- What a device's push is: PostgREST's upsert of the whole row, on its id.
create function pg_temp.push_member(member uuid, gone boolean, new_role text)
returns text
language plpgsql
as $$
begin
  insert into public.list_members (id, list_id, user_id, role, name, deleted_at, tombstone_version)
  select m.id, m.list_id, m.user_id, new_role, m.name,
         case when gone then now() end, m.tombstone_version + (gone)::int
    from public.list_members m where m.id = member
  on conflict (id) do update set
    role = excluded.role, name = excluded.name,
    deleted_at = excluded.deleted_at, tombstone_version = excluded.tombstone_version;
  return null;
exception when others then
  return sqlstate;
end $$;

create function pg_temp.act_as(person uuid)
returns void
language sql
as $$
  select set_config('request.jwt.claim.sub', person::text, true);
$$;

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  ('00000000-0000-0000-0000-000000000000', '10000000-0000-4000-8000-000000000001',
   'authenticated', 'authenticated', 'gital-share-a@example.invalid', '', now(),
   '{"provider":"email","providers":["email"]}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', '20000000-0000-4000-8000-000000000002',
   'authenticated', 'authenticated', 'gital-share-b@example.invalid', '', now(),
   '{"provider":"email","providers":["email"]}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', '30000000-0000-4000-8000-000000000003',
   'authenticated', 'authenticated', 'gital-share-c@example.invalid', '', now(),
   '{"provider":"email","providers":["email"]}', '{}', now(), now());

-- The shape.
select is(
  (select count(*) from information_schema.role_table_grants
    where table_schema = 'public' and table_name = 'list_members'
      and (grantee = 'anon' or (grantee = 'authenticated' and privilege_type not in ('SELECT','INSERT','UPDATE')))),
  0::bigint,
  'a signed-in request reads members and updates them, through an upsert''s insert'
);
select is(
  (select count(*) from information_schema.role_table_grants
    where table_schema = 'public' and table_name = 'list_invites' and grantee in ('anon', 'authenticated')),
  0::bigint,
  'invitations are the server''s alone'
);

-- A's list, with one thing on it.
set local role authenticated;
select pg_temp.act_as('10000000-0000-4000-8000-000000000001');
insert into public.lists (id, name) values ('a0000000-0000-7000-8000-00000000000a', 'Market');
insert into public.items (id, list_id, name) values ('a1000000-0000-7000-8000-00000000000a', 'a0000000-0000-7000-8000-00000000000a', 'süt');
-- What a device's push of a new list is: PostgREST's upsert, returning the
-- row, which the select policy must pass in the statement that inserts it.
select is(
  pg_temp.exec_sqlstate($$insert into public.lists (id, name) values ('a0000000-0000-7000-8000-00000000000c', 'Pazar')
    on conflict (id) do update set name = excluded.name returning id$$),
  null,
  'a device pushes a new list as PostgREST does: an upsert that returns its row'
);

select pg_temp.act_as('20000000-0000-4000-8000-000000000002');
select is((select count(*) from public.items), 0::bigint, 'B sees nothing of A''s list before an invitation');
select is(
  pg_temp.exec_sqlstate($$select public.create_list_invite('a0000000-0000-7000-8000-00000000000a', 'editor', 'B')$$),
  '42501',
  'only the owner invites'
);

select pg_temp.act_as('10000000-0000-4000-8000-000000000001');
create temp table invites (who text primary key, token text) on commit drop;
insert into invites values ('B', public.create_list_invite('a0000000-0000-7000-8000-00000000000a', 'editor', 'Ömer'));
insert into invites values ('C', public.create_list_invite('a0000000-0000-7000-8000-00000000000a', 'viewer', 'Ömer'));
select ok((select bool_and(token ~ '^[0-9a-f]{64}$') from invites), 'an invitation is 256 random bits, as hex');
select is(
  (select role || ':' || name from public.list_members where user_id = '10000000-0000-4000-8000-000000000001'),
  'owner:Ömer',
  'the first invitation makes the owner a member too'
);
select is(
  pg_temp.exec_sqlstate($$select public.create_list_invite('a0000000-0000-7000-8000-00000000000a', 'owner', 'Ömer')$$),
  '22023',
  'no invitation makes another owner'
);

-- B joins as an editor.
select pg_temp.act_as('20000000-0000-4000-8000-000000000002');
select is(
  pg_temp.exec_sqlstate($$select public.accept_list_invite('0000000000000000000000000000000000000000000000000000000000000000', 'B')$$),
  '22023',
  'a made-up token opens nothing'
);
select is(
  (select public.accept_list_invite((select token from invites where who = 'B'), 'Deniz')),
  'a0000000-0000-7000-8000-00000000000a'::uuid,
  'B joins by the link, and learns which list'
);
select is((select count(*) from public.items), 1::bigint, 'B now reads what is on the list');
select is((select count(*) from public.list_members), 2::bigint, 'and who is in it');
-- A photo is read through a live row only (migration 23). The item comes
-- first: a stored photo B cannot read would be dropped from B's row.
set local role postgres;
insert into public.items (id, list_id, name, photo_id) values
  ('a6000000-0000-7000-8000-00000000000a', 'a0000000-0000-7000-8000-00000000000a', 'peynir', 'f9000000-0000-7000-8000-00000000000f');
insert into storage.objects (bucket_id, name, owner_id) values
  ('photos', 'f9000000-0000-7000-8000-00000000000f/full.jpg', '10000000-0000-4000-8000-000000000001');
set local role authenticated;
select is((select count(*) from storage.objects where bucket_id = 'photos'), 1::bigint, 'B reads the photo of an item on the list');
set local role postgres;
update public.items set deleted_at = now() where id = 'a6000000-0000-7000-8000-00000000000a';
set local role authenticated;
select is((select count(*) from storage.objects where bucket_id = 'photos'), 0::bigint, 'and not once the item is gone: a tombstone shows no photo');
insert into public.items (id, list_id, name, photo_id) values
  ('a7000000-0000-7000-8000-00000000000a', 'a0000000-0000-7000-8000-00000000000a', 'peynir', 'f9000000-0000-7000-8000-00000000000f');
select is(
  (select photo_id from public.items where id = 'a7000000-0000-7000-8000-00000000000a'),
  'f9000000-0000-7000-8000-00000000000f'::uuid,
  'B''s move of the item, tombstone first, keeps the photo A took'
);
-- Gone again, so the counts below are the list's own.
set local role postgres;
delete from public.items where id in ('a6000000-0000-7000-8000-00000000000a', 'a7000000-0000-7000-8000-00000000000a');
select set_config('storage.allow_delete_query', 'true', true);
delete from storage.objects where name = 'f9000000-0000-7000-8000-00000000000f/full.jpg';
select set_config('storage.allow_delete_query', 'false', true);
set local role authenticated;
select lives_ok(
  $$insert into public.items (id, list_id, name) values ('b1000000-0000-7000-8000-00000000000b', 'a0000000-0000-7000-8000-00000000000a', 'ekmek')$$,
  'an editor adds to the list'
);
update public.lists set deleted_at = now(), tombstone_version = 1 where id = 'a0000000-0000-7000-8000-00000000000a';
select is(
  (select deleted_at from public.lists where id = 'a0000000-0000-7000-8000-00000000000a'),
  null,
  'an editor cannot delete the owner''s list'
);
update public.list_members set role = 'owner', seen_at = now() where user_id = '20000000-0000-4000-8000-000000000002';
select is(
  (select role from public.list_members where user_id = '20000000-0000-4000-8000-000000000002'),
  'editor',
  'nor make themselves its owner'
);
select isnt(
  (select seen_at from public.list_members where user_id = '20000000-0000-4000-8000-000000000002'),
  null,
  'though they keep when they last looked'
);
update public.list_members set name = 'X', role = 'viewer' where user_id = '10000000-0000-4000-8000-000000000001';
select is(
  (select role || ':' || name from public.list_members where user_id = '10000000-0000-4000-8000-000000000001'),
  'owner:Ömer',
  'nor touch the owner''s row'
);

select is(
  pg_temp.exec_sqlstate($$insert into public.list_members (list_id, user_id, role) values ('a0000000-0000-7000-8000-00000000000a', '30000000-0000-4000-8000-000000000003', 'editor')$$),
  '42501',
  'a member writes nobody new into the list'
);

-- An editor cannot carry a row off into a list of their own (migration 20).
select pg_temp.act_as('20000000-0000-4000-8000-000000000002');
insert into public.lists (id, name) values ('b0000000-0000-7000-8000-00000000000b', 'Benim');
update public.items set list_id = 'b0000000-0000-7000-8000-00000000000b' where id = 'a1000000-0000-7000-8000-00000000000a';
select is(
  (select list_id from public.items where id = 'a1000000-0000-7000-8000-00000000000a'),
  'a0000000-0000-7000-8000-00000000000a'::uuid,
  'an editor''s update of a row''s list leaves it in the shared list'
);
select is(
  (select count(*) from pg_catalog.pg_trigger
    where tgname = 'keep_row_list'
      and tgrelid in ('public.shops'::regclass, 'public.items'::regclass, 'public.wishes'::regclass, 'public.wish_links'::regclass)),
  4::bigint,
  'every list-scoped row keeps its list'
);
reset role;
delete from public.lists where id = 'b0000000-0000-7000-8000-00000000000b';
set local role authenticated;

-- C joins as a viewer; the link B used is spent.
select pg_temp.act_as('30000000-0000-4000-8000-000000000003');
select is(
  pg_temp.exec_sqlstate($$select public.accept_list_invite((select token from invites where who = 'B'), 'C')$$),
  '22023',
  'an invitation works once'
);
select is(
  (select public.accept_list_invite((select token from invites where who = 'C'), 'Ayşe')),
  'a0000000-0000-7000-8000-00000000000a'::uuid,
  'C joins as a viewer'
);
select is((select count(*) from public.items), 2::bigint, 'a viewer reads the list');
select is(
  pg_temp.exec_sqlstate($$insert into public.items (id, list_id, name) values ('c1000000-0000-7000-8000-00000000000c', 'a0000000-0000-7000-8000-00000000000a', 'yağ')$$),
  '42501',
  'but adds nothing'
);
update public.items set name = 'kahve' where id = 'a1000000-0000-7000-8000-00000000000a';
select is(
  (select name from public.items where id = 'a1000000-0000-7000-8000-00000000000a'),
  'süt',
  'and changes nothing'
);
select is(
  pg_temp.exec_sqlstate($$update public.list_members set seen_at = 'infinity' where user_id = auth.uid()$$),
  '23514',
  'nor marks a time no device can read, which would stop every member''s pull'
);

-- The owner changes C's role and removes C, as a device sends it; C cannot come back by itself.
select pg_temp.act_as('10000000-0000-4000-8000-000000000001');
select is(
  pg_temp.push_member((select id from public.list_members where user_id = '30000000-0000-4000-8000-000000000003'), false, 'owner'),
  null,
  'a push naming a second owner is taken'
);
select is(
  (select role from public.list_members where user_id = '30000000-0000-4000-8000-000000000003'),
  'viewer',
  'but makes none: an owner row can never leave or be removed'
);
select is(
  pg_temp.push_member((select id from public.list_members where user_id = '30000000-0000-4000-8000-000000000003'), false, 'editor'),
  null,
  'the owner''s device changes a role by its push'
);
select is((select role from public.list_members where user_id = '30000000-0000-4000-8000-000000000003'), 'editor', 'and the role is changed');
update public.list_members set deleted_at = now(), tombstone_version = 1 where user_id = '30000000-0000-4000-8000-000000000003';
update public.list_members set deleted_at = now(), tombstone_version = 1 where user_id = '10000000-0000-4000-8000-000000000001';
select is(
  (select deleted_at from public.list_members where user_id = '10000000-0000-4000-8000-000000000001'),
  null,
  'the owner does not leave their own list'
);
select pg_temp.act_as('30000000-0000-4000-8000-000000000003');
select is((select count(*) from public.items), 0::bigint, 'a removed member reads nothing more');
select isnt(
  (select deleted_at from public.list_members where user_id = '30000000-0000-4000-8000-000000000003'),
  null,
  'but sees their own removal, so the device can let the list go'
);
update public.list_members set deleted_at = null where user_id = '30000000-0000-4000-8000-000000000003';
select is((select count(*) from public.items), 0::bigint, 'and cannot undo it');

-- B leaves, as the device sends it.
select pg_temp.act_as('20000000-0000-4000-8000-000000000002');
select is(
  pg_temp.push_member((select id from public.list_members where user_id = '20000000-0000-4000-8000-000000000002'), true, 'editor'),
  null,
  'a member''s device leaves by its push'
);
select is((select count(*) from public.lists), 0::bigint, 'a member who leaves reads the list no more');

-- Realtime (migration 6): each change on a list is told on its private channel,
-- which only its members hear, and where only they say they are shopping.
reset role;
select ok(
  (select count(*) > 0 from realtime.messages
    where topic = 'list:a0000000-0000-7000-8000-00000000000a' and event = 'moved' and private and extension = 'broadcast' and payload ? 'by'),
  'a change on a list is told on the list''s private channel, with who made it'
);
set local role authenticated;
select set_config('realtime.topic', 'list:a0000000-0000-7000-8000-00000000000a', true);
select pg_temp.act_as('10000000-0000-4000-8000-000000000001');
select ok((select count(*) > 0 from realtime.messages), 'its members hear it');
select is(
  pg_temp.exec_sqlstate($$insert into realtime.messages (topic, extension, event, payload, private) values ('list:a0000000-0000-7000-8000-00000000000a', 'presence', 'presence', '{}', true)$$),
  '42501',
  'nobody says on it that they are shopping: that is read from ticks (migration 17)'
);
select is(
  pg_temp.exec_sqlstate($$insert into realtime.messages (topic, extension, event, payload, private) values ('list:a0000000-0000-7000-8000-00000000000a', 'broadcast', 'moved', '{}', true)$$),
  '42501',
  'but only the server says the list moved'
);
select pg_temp.act_as('30000000-0000-4000-8000-000000000003');
select is((select count(*) from realtime.messages), 0::bigint, 'someone no longer in the list hears nothing');
select is(
  pg_temp.exec_sqlstate($$insert into realtime.messages (topic, extension, event, payload, private) values ('list:a0000000-0000-7000-8000-00000000000a', 'presence', 'presence', '{}', true)$$),
  '42501',
  'nor says anything there'
);
select set_config('realtime.topic', 'list:not-a-list', true);
select is((select count(*) from realtime.messages), 0::bigint, 'a topic that names no list is nobody''s');
select set_config('realtime.topic', '', true);

-- Migration 17: the one who left is told on their own channel, which only they hear.
reset role;
select ok(
  (select count(*) > 0 from realtime.messages
    where topic = 'user:20000000-0000-4000-8000-000000000002' and event = 'moved' and private and payload ->> 'list' = 'a0000000-0000-7000-8000-00000000000a'),
  'someone who leaves a list is told on their own channel'
);
set local role authenticated;
select set_config('realtime.topic', 'user:20000000-0000-4000-8000-000000000002', true);
select pg_temp.act_as('20000000-0000-4000-8000-000000000002');
select ok((select count(*) > 0 from realtime.messages), 'and hears it');
select pg_temp.act_as('10000000-0000-4000-8000-000000000001');
select is((select count(*) from realtime.messages), 0::bigint, 'nobody else does');
select set_config('realtime.topic', '', true);

-- And a push of many rows is told once.
reset role;
create temp table heard_before as select count(*) as n from realtime.messages where topic = 'list:a0000000-0000-7000-8000-00000000000a';
insert into public.items (id, list_id, name)
select gen_random_uuid(), 'a0000000-0000-7000-8000-00000000000a', 'bulk ' || n from generate_series(1, 3) n;
select is(
  (select count(*) from realtime.messages where topic = 'list:a0000000-0000-7000-8000-00000000000a') - (select n from heard_before),
  1::bigint,
  'three rows in one push are one nudge'
);
set local role authenticated;

-- An invitation past its week opens nothing.
select pg_temp.act_as('10000000-0000-4000-8000-000000000001');
insert into invites values ('late', public.create_list_invite('a0000000-0000-7000-8000-00000000000a', 'editor', 'Ömer'));
reset role;
update public.list_invites set expires_at = now() - interval '1 second';
set local role authenticated;
select pg_temp.act_as('20000000-0000-4000-8000-000000000002');
select is(
  pg_temp.exec_sqlstate($$select public.accept_list_invite((select token from invites where who = 'late'), 'B')$$),
  '22023',
  'an invitation expires'
);

select pg_temp.act_as('10000000-0000-4000-8000-000000000001');
select ok(
  (select count(*) = 1 from public.sync_cursors() where table_name = 'list_members' and max_id is not null),
  'the change probe counts members'
);
select lives_ok(
  $$update public.lists set deleted_at = now(), tombstone_version = 1 where id = 'a0000000-0000-7000-8000-00000000000a'$$,
  'the owner deletes their list'
);
select isnt(
  (select deleted_at from public.lists where id = 'a0000000-0000-7000-8000-00000000000a'),
  null,
  'and it is deleted'
);
select is(
  pg_temp.exec_sqlstate($$select public.create_list_invite('a0000000-0000-7000-8000-00000000000a', 'editor', 'Ömer')$$),
  '42501',
  'a deleted list invites no one'
);

select * from extensions.finish();
rollback;
