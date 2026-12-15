-- A photo is read through a live row only, as a document's file is in Fiala.
-- A tombstone keeps its photo's id so an undo names nothing new, and so it
-- kept the photo readable to the list it left: an item moved to a private
-- list, or deleted, still showed its photo to every member of the old one.
-- The uploader reads their own through the policy's owner clause, and the app
-- fetches photos for live rows alone (`src/kit/sync/photos.ts` NAMED), so an
-- undo and a pull lose nothing.

begin;

create or replace function public.can_see_photo(photo uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select photo is not null and (
    exists (select 1 from public.items i where i.photo_id = photo and i.deleted_at is null)
    or exists (select 1 from public.wishes w where w.photo_id = photo and w.deleted_at is null)
    or exists (select 1 from public.shops s where s.photo_id = photo and s.deleted_at is null)
  );
$$;

-- A row keeps a photo its writer cannot read when a row they can read names
-- it, a tombstone included: moving an item or a box writes the tombstone
-- before the row that names the photo again, and a member who did not take
-- the photo would lose it on the server. This lets anyone who reads the
-- tombstone, a viewer included, name its photo on a row of a list they write
-- and read it there: they could read it before this migration, and it takes a
-- hand-made request, where the passive read above is gone.
create or replace function private.forget_unseen_photo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated'
     and new.photo_id is not null
     and (tg_op = 'INSERT' or new.photo_id is distinct from old.photo_id)
     and private.photo_stored(new.photo_id)
     and not exists (
       select 1 from storage.objects o
        where o.bucket_id = 'photos' and public.photo_of_object(o.name) = new.photo_id
     )
     and not (
       exists (select 1 from public.items r where r.photo_id = new.photo_id)
         or exists (select 1 from public.wishes r where r.photo_id = new.photo_id)
         or exists (select 1 from public.shops r where r.photo_id = new.photo_id)
     ) then
    new.photo_id := null;
  end if;
  return new;
end;
$$;

commit;
