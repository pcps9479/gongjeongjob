-- ============================================================
-- 공정잡(gongjeongjob) Supabase 스키마 v1.6.0
-- 프로젝트: auvvxrshohnyviglmnoh (Northeast Asia / Seoul)
-- 실행 위치: Supabase Dashboard > SQL Editor
-- ============================================================
create extension if not exists pgcrypto;

-- ---------- 1. profiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text,
  trade text,
  region text,
  career_years int,
  verified boolean not null default false,
  ontime_rate int not null default 100,
  unpaid_count int not null default 0,
  no_show_count int not null default 0,
  created_at timestamptz not null default now()
);

-- ---------- 2. jobs ----------
create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references auth.users(id) on delete cascade,
  author_name text,
  trade text,
  sub_trades text[],
  title text,
  region text,
  pay_type text,
  pay_amount int,
  headcount text,
  work_date text,
  conditions text,
  is_urgent boolean not null default false,
  ontime_rate int not null default 100,
  unpaid_count int not null default 0,
  rating numeric not null default 4.8,
  status text not null default 'open',
  created_at timestamptz not null default now()
);

-- ---------- 3. technicians ----------
create table if not exists public.technicians (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references auth.users(id) on delete cascade,
  name text,
  trade text,
  sub_trades text[],
  career_years int,
  region text,
  pay_amount int,
  available_date text,
  skills text,
  bio text,
  no_show_count int not null default 0,
  verified boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- 4. community_posts ----------
create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references auth.users(id) on delete cascade,
  author_name text,
  category text,
  trade text,
  title text,
  body text,
  likes_count int not null default 0,
  created_at timestamptz not null default now()
);

-- ---------- 5. community_comments ----------
create table if not exists public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid references public.community_posts(id) on delete cascade,
  author_id uuid references auth.users(id) on delete cascade,
  author_name text,
  body text,
  created_at timestamptz not null default now()
);

-- ---------- 6. market_items ----------
create table if not exists public.market_items (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references auth.users(id) on delete cascade,
  author_name text,
  trade text,
  region text,
  title text,
  price int,
  negotiable boolean not null default false,
  status text not null default '판매중',
  description text,
  image_urls text[],
  created_at timestamptz not null default now()
);

-- ---------- 7. calendar_entries (공수달력) ----------
create table if not exists public.calendar_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  work_date text,
  site_name text,
  mandays numeric,
  daily_rate int,
  paid boolean not null default false,
  trade text,
  status text not null default '예정',
  memo text,
  created_at timestamptz not null default now()
);

-- ---------- 8. reports (신고) ----------
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references auth.users(id) on delete cascade,
  target_type text,
  target_id text,
  target_author_id uuid,
  reason text,
  detail text,
  created_at timestamptz not null default now()
);

-- ---------- 9. blocks (차단) ----------
create table if not exists public.blocks (
  id uuid primary key default gen_random_uuid(),
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_user_id uuid not null,
  created_at timestamptz not null default now(),
  unique (blocker_id, blocked_user_id)
);

create index if not exists jobs_created_idx on public.jobs (created_at desc);
create index if not exists technicians_created_idx on public.technicians (created_at desc);
create index if not exists community_posts_created_idx on public.community_posts (created_at desc);
create index if not exists community_comments_post_idx on public.community_comments (post_id, created_at);
create index if not exists market_items_created_idx on public.market_items (created_at desc);
create index if not exists calendar_entries_user_idx on public.calendar_entries (user_id, work_date);
create index if not exists blocks_blocker_idx on public.blocks (blocker_id);

-- ============================================================
-- RLS
-- ============================================================
alter table public.profiles enable row level security;
alter table public.jobs enable row level security;
alter table public.technicians enable row level security;
alter table public.community_posts enable row level security;
alter table public.community_comments enable row level security;
alter table public.market_items enable row level security;
alter table public.calendar_entries enable row level security;
alter table public.reports enable row level security;
alter table public.blocks enable row level security;

-- profiles: 누구나 읽기, 본인만 쓰기
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select using (true);
drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles for insert to authenticated with check (auth.uid() = id);
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists profiles_delete on public.profiles;
create policy profiles_delete on public.profiles for delete to authenticated using (auth.uid() = id);

-- jobs: 읽기 공개(guest 포함) / 쓰기 본인
drop policy if exists jobs_select on public.jobs;
create policy jobs_select on public.jobs for select using (true);
drop policy if exists jobs_insert on public.jobs;
create policy jobs_insert on public.jobs for insert to authenticated with check (auth.uid() = author_id);
drop policy if exists jobs_update on public.jobs;
create policy jobs_update on public.jobs for update to authenticated using (auth.uid() = author_id) with check (auth.uid() = author_id);
drop policy if exists jobs_delete on public.jobs;
create policy jobs_delete on public.jobs for delete to authenticated using (auth.uid() = author_id);

-- technicians
drop policy if exists technicians_select on public.technicians;
create policy technicians_select on public.technicians for select using (true);
drop policy if exists technicians_insert on public.technicians;
create policy technicians_insert on public.technicians for insert to authenticated with check (auth.uid() = author_id);
drop policy if exists technicians_update on public.technicians;
create policy technicians_update on public.technicians for update to authenticated using (auth.uid() = author_id) with check (auth.uid() = author_id);
drop policy if exists technicians_delete on public.technicians;
create policy technicians_delete on public.technicians for delete to authenticated using (auth.uid() = author_id);

-- community_posts
drop policy if exists posts_select on public.community_posts;
create policy posts_select on public.community_posts for select using (true);
drop policy if exists posts_insert on public.community_posts;
create policy posts_insert on public.community_posts for insert to authenticated with check (auth.uid() = author_id);
drop policy if exists posts_update on public.community_posts;
create policy posts_update on public.community_posts for update to authenticated using (auth.uid() = author_id) with check (auth.uid() = author_id);
drop policy if exists posts_delete on public.community_posts;
create policy posts_delete on public.community_posts for delete to authenticated using (auth.uid() = author_id);

-- community_comments
drop policy if exists comments_select on public.community_comments;
create policy comments_select on public.community_comments for select using (true);
drop policy if exists comments_insert on public.community_comments;
create policy comments_insert on public.community_comments for insert to authenticated with check (auth.uid() = author_id);
drop policy if exists comments_delete on public.community_comments;
create policy comments_delete on public.community_comments for delete to authenticated using (auth.uid() = author_id);

-- market_items
drop policy if exists market_select on public.market_items;
create policy market_select on public.market_items for select using (true);
drop policy if exists market_insert on public.market_items;
create policy market_insert on public.market_items for insert to authenticated with check (auth.uid() = author_id);
drop policy if exists market_update on public.market_items;
create policy market_update on public.market_items for update to authenticated using (auth.uid() = author_id) with check (auth.uid() = author_id);
drop policy if exists market_delete on public.market_items;
create policy market_delete on public.market_items for delete to authenticated using (auth.uid() = author_id);

-- calendar_entries: 본인만
drop policy if exists calendar_select on public.calendar_entries;
create policy calendar_select on public.calendar_entries for select to authenticated using (auth.uid() = user_id);
drop policy if exists calendar_insert on public.calendar_entries;
create policy calendar_insert on public.calendar_entries for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists calendar_update on public.calendar_entries;
create policy calendar_update on public.calendar_entries for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists calendar_delete on public.calendar_entries;
create policy calendar_delete on public.calendar_entries for delete to authenticated using (auth.uid() = user_id);

-- reports: 접수는 누구나(로그인), 조회는 본인 신고만
drop policy if exists reports_insert on public.reports;
create policy reports_insert on public.reports for insert to authenticated with check (auth.uid() = reporter_id);
drop policy if exists reports_select on public.reports;
create policy reports_select on public.reports for select to authenticated using (auth.uid() = reporter_id);

-- blocks: 본인 차단 목록만
drop policy if exists blocks_select on public.blocks;
create policy blocks_select on public.blocks for select to authenticated using (auth.uid() = blocker_id);
drop policy if exists blocks_insert on public.blocks;
create policy blocks_insert on public.blocks for insert to authenticated with check (auth.uid() = blocker_id);
drop policy if exists blocks_delete on public.blocks;
create policy blocks_delete on public.blocks for delete to authenticated using (auth.uid() = blocker_id);

-- ============================================================
-- Functions / Triggers
-- ============================================================

-- 가입 시 profiles 자동 생성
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

-- 회원탈퇴: 본인 계정(auth.users) 삭제 → 연관 데이터 cascade 삭제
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

-- 좋아요 수 증감 RPC (RLS 때문에 남의 글 likes_count 를 직접 못 바꾸므로)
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

-- ============================================================
-- Storage: images (public)
-- ============================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('images', 'images', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = true;

drop policy if exists images_public_read on storage.objects;
create policy images_public_read on storage.objects for select using (bucket_id = 'images');
drop policy if exists images_auth_insert on storage.objects;
create policy images_auth_insert on storage.objects for insert to authenticated with check (bucket_id = 'images');
drop policy if exists images_owner_update on storage.objects;
create policy images_owner_update on storage.objects for update to authenticated using (bucket_id = 'images' and owner = auth.uid());
drop policy if exists images_owner_delete on storage.objects;
create policy images_owner_delete on storage.objects for delete to authenticated using (bucket_id = 'images' and owner = auth.uid());
