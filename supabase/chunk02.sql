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
create table if not exists public.community_comments (
id uuid primary key default gen_random_uuid(),
post_id uuid references public.community_posts(id) on delete cascade,
author_id uuid references auth.users(id) on delete cascade,
author_name text,
body text,
created_at timestamptz not null default now()
);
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