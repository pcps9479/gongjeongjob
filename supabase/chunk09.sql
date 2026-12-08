create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
insert into public.profiles (id, nickname, trade, region, career_years)
values (
new.id,
coalesce(new.raw_user_meta_data ->> 'name', split_part(coalesce(new.email, '회원'), '@', 1)),
new.raw_user_meta_data ->> 'trade',
new.raw_user_meta_data ->> 'region',
nullif(new.raw_user_meta_data ->> 'career_years', '')::int
)
on conflict (id) do nothing;
return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
uid uuid := auth.uid();
begin
if uid is null then
raise exception 'not authenticated';
end if;
delete from public.profiles where id = uid;
delete from public.blocks where blocker_id = uid;
delete from auth.users where id = uid;
end;
$$;
revoke all on function public.delete_my_account() from public;
grant execute on function public.delete_my_account() to authenticated;