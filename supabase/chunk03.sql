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