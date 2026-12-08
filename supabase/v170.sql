-- ============================================================
-- 공정잡 v1.7.0 마이그레이션
-- 프로젝트: auvvxrshohnyviglmnoh
-- 적용: 2026-12-09 Supabase Dashboard > SQL Editor (성공)
-- 내용: 역매칭(available_slots) · 내 팀(team_favorites) · 섭외 요청(scout_requests)
--       · 공수달력 시공 사진 증빙(calendar_entries.photo_urls)
-- ============================================================

-- 1) 공수 기록에 시공 사진 증빙 URL 배열 추가 (선택 항목)
alter table public.calendar_entries
  add column if not exists photo_urls text[];

-- 2) 역매칭: 기술자가 공개한 빈 날짜 (누구나 읽기 = 발주처가 조회)
create table if not exists public.available_slots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  work_date text not null,
  created_at timestamptz not null default now(),
  unique (user_id, work_date)
);
create index if not exists available_slots_date_idx on public.available_slots (work_date);

alter table public.available_slots enable row level security;
create policy available_slots_read on public.available_slots for select using (true);
create policy available_slots_add on public.available_slots for insert to authenticated
  with check (auth.uid() = user_id);
create policy available_slots_remove on public.available_slots for delete to authenticated
  using (auth.uid() = user_id);

-- 3) 내 팀 즐겨찾기 (본인만)
create table if not exists public.team_favorites (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  technician_id text not null,
  technician_name text,
  created_at timestamptz not null default now(),
  unique (owner_id, technician_id)
);

alter table public.team_favorites enable row level security;
create policy team_favorites_own on public.team_favorites for all to authenticated
  using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- 4) 섭외 요청 (발주처가 보내고, 당사자만 확인)
create table if not exists public.scout_requests (
  id uuid primary key default gen_random_uuid(),
  contractor_id uuid not null references auth.users(id) on delete cascade,
  technician_id text,
  technician_user_id uuid references auth.users(id) on delete set null,
  technician_name text,
  job_id text,
  job_title text,
  message text,
  status text,
  created_at timestamptz not null default now()
);

alter table public.scout_requests enable row level security;
create policy scout_requests_add on public.scout_requests for insert to authenticated
  with check (auth.uid() = contractor_id);
create policy scout_requests_read on public.scout_requests for select to authenticated
  using (auth.uid() = contractor_id or auth.uid() = technician_user_id);
