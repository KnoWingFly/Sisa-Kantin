-- Phase 1: enums, tables, constraints and indexes (SPEC section 6).
-- Money is integer IDR. Timestamps are timestamptz (UTC).

create extension if not exists pgcrypto with schema extensions;

-- Private schema for helper functions. It is not exposed through the Data API.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

create type public.user_role as enum ('student', 'canteen', 'admin');
create type public.app_language as enum ('id', 'en');
create type public.listing_status as enum ('draft', 'active', 'closed', 'expired');
create type public.order_status as enum ('reserved', 'picked_up', 'expired', 'cancelled');

create table public.canteens (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  location text not null default '' check (char_length(location) <= 200),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  role public.user_role not null default 'student',
  canteen_id uuid references public.canteens (id) on delete restrict,
  preferred_language public.app_language not null default 'id',
  created_at timestamptz not null default now(),
  -- A canteen account always belongs to exactly one canteen; other roles never do.
  constraint profiles_role_canteen_check check (
    (role = 'canteen' and canteen_id is not null) or (role <> 'canteen' and canteen_id is null)
  )
);
create index profiles_canteen_id_idx on public.profiles (canteen_id);

create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  canteen_id uuid not null references public.canteens (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  normal_price integer not null check (normal_price > 0 and normal_price <= 10000000),
  category text not null default '' check (char_length(category) <= 60),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  -- Target for the composite foreign key on listings (listing canteen = menu item canteen).
  constraint menu_items_id_canteen_key unique (id, canteen_id)
);
create index menu_items_canteen_id_idx on public.menu_items (canteen_id);

create table public.daily_logs (
  id uuid primary key default gen_random_uuid(),
  menu_item_id uuid not null references public.menu_items (id) on delete cascade,
  log_date date not null,
  produced integer not null check (produced >= 0 and produced <= 100000),
  sold integer not null check (sold >= 0),
  leftover integer generated always as (produced - sold) stored,
  is_simulated boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint daily_logs_sold_le_produced check (sold <= produced),
  constraint daily_logs_menu_item_date_key unique (menu_item_id, log_date)
);

create table public.listings (
  id uuid primary key default gen_random_uuid(),
  menu_item_id uuid not null,
  canteen_id uuid not null,
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '' check (char_length(description) <= 1000),
  photo_path text check (photo_path is null or char_length(photo_path) <= 300),
  quantity_total integer not null check (quantity_total > 0 and quantity_total <= 10000),
  quantity_available integer not null,
  discount_price integer not null check (discount_price >= 0),
  pickup_deadline timestamptz not null,
  status public.listing_status not null default 'active',
  is_simulated boolean not null default false,
  created_at timestamptz not null default now(),
  constraint listings_menu_item_canteen_fkey foreign key (menu_item_id, canteen_id)
    references public.menu_items (id, canteen_id) on delete cascade,
  constraint listings_quantity_check check (
    quantity_available >= 0 and quantity_available <= quantity_total
  )
);
create index listings_canteen_id_idx on public.listings (canteen_id);
create index listings_status_deadline_idx on public.listings (status, pickup_deadline);
create index listings_menu_item_id_idx on public.listings (menu_item_id);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete restrict,
  student_id uuid not null references public.profiles (id) on delete cascade,
  quantity integer not null check (quantity between 1 and 3),
  unit_normal_price integer not null check (unit_normal_price > 0),
  unit_discount_price integer not null check (unit_discount_price >= 0),
  -- 8 chars from an alphabet without 0/O/1/I.
  pickup_code text not null unique check (pickup_code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  status public.order_status not null default 'reserved',
  created_at timestamptz not null default now(),
  picked_up_at timestamptz,
  constraint orders_picked_up_at_check check ((status = 'picked_up') = (picked_up_at is not null)),
  constraint orders_price_check check (unit_discount_price < unit_normal_price)
);
create index orders_listing_id_idx on public.orders (listing_id);
create index orders_student_status_idx on public.orders (student_id, status);

create table public.predictions (
  id uuid primary key default gen_random_uuid(),
  menu_item_id uuid not null references public.menu_items (id) on delete cascade,
  target_date date not null,
  predicted_leftover numeric(10, 2) not null check (predicted_leftover >= 0),
  suggested_production integer not null check (suggested_production >= 0),
  suggested_discount_percent integer not null check (suggested_discount_percent between 0 and 90),
  sample_count integer not null default 0 check (sample_count >= 0),
  inputs_simulated boolean not null default false,
  model_version text not null check (char_length(model_version) between 1 and 40),
  created_at timestamptz not null default now(),
  constraint predictions_item_date_version_key unique (menu_item_id, target_date, model_version)
);

create table public.ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('listing_draft')),
  created_at timestamptz not null default now()
);
create index ai_usage_user_created_idx on public.ai_usage (user_id, created_at);
