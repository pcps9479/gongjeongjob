create extension if not exists pgcrypto;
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