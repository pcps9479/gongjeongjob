create or replace function public.increment_post_likes(p_post_id uuid, p_delta int)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
next_count int;
begin
if auth.uid() is null then
raise exception 'not authenticated';
end if;
update public.community_posts
set likes_count = greatest(0, coalesce(likes_count, 0) + p_delta)
where id = p_post_id
returning likes_count into next_count;
return coalesce(next_count, 0);
end;
$$;
revoke all on function public.increment_post_likes(uuid, int) from public;
grant execute on function public.increment_post_likes(uuid, int) to authenticated;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('images', 'images', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = true;
drop policy if exists images_public_read on storage.objects;
create policy images_public_read on storage.objects for select using (bucket_id = 'images');
drop policy if exists images_auth_insert on storage.objects;
create policy images_auth_insert on storage.objects for insert to authenticated with check (bucket_id = 'images');
drop policy if exists images_owner_update on storage.objects;
create policy images_owner_update on storage.objects for update to authenticated using (bucket_id = 'images' and owner = auth.uid());