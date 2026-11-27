-- ============================================================
-- GroupConnect — Supabase Database Schema (Prompt 2B)
-- Run this in your Supabase SQL Editor:
-- https://supabase.com/dashboard/project/<your-project-id>/sql
-- ============================================================

-- Ensure pgcrypto extension is available for UUID generation
create extension if not exists "pgcrypto";

-- ------------------------------------------------------------
-- 1. PROFILES TABLE
-- ------------------------------------------------------------
-- Stores user identity, display name, and avatar appearance
create table if not exists public.profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  nickname text not null check (char_length(nickname) >= 1 and char_length(nickname) <= 16),
  appearance jsonb not null default '{"body":"male","skin":"ivory","hair":"short","hairColor":"brown","outfit":"outfit_blue_tshirt_jeans"}'::jsonb,
  character_created boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Migration support for existing tables
alter table public.profiles add column if not exists character_created boolean not null default false;

-- Enable Row Level Security
alter table public.profiles enable row level security;

-- Profiles RLS: A user can select, insert, and update ONLY their own row
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Trigger: Reject any direct profile update that modifies body, skin, or hair once character_created is true
create or replace function public.check_character_lock()
returns trigger
language plpgsql
as $$
begin
  if old.character_created = true then
    if (new.appearance->>'body' is distinct from old.appearance->>'body') or
       (new.appearance->>'skin' is distinct from old.appearance->>'skin') or
       (new.appearance->>'hair' is distinct from old.appearance->>'hair') or
       (new.appearance->>'hairColor' is distinct from old.appearance->>'hairColor') then
      raise exception 'Character body, skin, and hair are locked and cannot be changed after creation';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists tr_check_character_lock on public.profiles;
create trigger tr_check_character_lock
  before update on public.profiles
  for each row execute function public.check_character_lock();


-- ------------------------------------------------------------
-- 2. OFFICES TABLE
-- ------------------------------------------------------------
-- Virtual workspaces created by users
create table if not exists public.offices (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) >= 1 and char_length(name) <= 40),
  owner_id uuid references auth.users(id) on delete cascade not null,
  invite_code text unique not null default substr(md5(random()::text || clock_timestamp()::text), 1, 12),
  layout jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Enable Row Level Security
alter table public.offices enable row level security;

-- Offices RLS:
-- 1. Select ONLY if the user has a membership
drop policy if exists "offices_select_member" on public.offices;
create policy "offices_select_member"
  on public.offices for select
  using (
    exists (
      select 1 from public.memberships m
      where m.office_id = offices.id
        and m.user_id = auth.uid()
    )
  );

-- 2. Delete ONLY if the caller is the office owner
drop policy if exists "offices_delete_owner" on public.offices;
create policy "offices_delete_owner"
  on public.offices for delete
  using (owner_id = auth.uid());

-- NOTE: No direct INSERT or UPDATE policies are created for public.offices.
-- Direct inserts/updates from the client are forbidden. Creation happens via security-definer function.

-- ------------------------------------------------------------
-- 3. MEMBERSHIPS TABLE
-- ------------------------------------------------------------
-- Links users to offices they own or joined via invite
create table if not exists public.memberships (
  user_id uuid references auth.users(id) on delete cascade not null,
  office_id uuid references public.offices(id) on delete cascade not null,
  joined_at timestamptz not null default now(),
  primary key (user_id, office_id)
);

-- Enable Row Level Security
alter table public.memberships enable row level security;

-- Memberships RLS: Select and delete ONLY own rows. No direct insert.
drop policy if exists "memberships_select_own" on public.memberships;
create policy "memberships_select_own"
  on public.memberships for select
  using (user_id = auth.uid());

drop policy if exists "memberships_delete_own" on public.memberships;
create policy "memberships_delete_own"
  on public.memberships for delete
  using (user_id = auth.uid());

-- NOTE: No direct INSERT policy for public.memberships.
-- Memberships are inserted strictly via security-definer functions.

-- ------------------------------------------------------------
-- 4. SECURITY-DEFINER FUNCTIONS
-- ------------------------------------------------------------

-- Function 1: create_office
-- Creates an office with owner = auth.uid() and adds an owner membership row
create or replace function public.create_office(p_name text)
returns public.offices
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trimmed text;
  v_office public.offices;
begin
  -- Validate authenticated caller
  if auth.uid() is null then
    raise exception 'Unauthorized: must be logged in to create an office';
  end if;

  v_trimmed := trim(coalesce(p_name, ''));
  if char_length(v_trimmed) < 1 or char_length(v_trimmed) > 40 then
    raise exception 'Office name must be between 1 and 40 characters';
  end if;

  -- Create the office
  insert into public.offices (name, owner_id)
  values (v_trimmed, auth.uid())
  returning * into v_office;

  -- Add the owner's membership
  insert into public.memberships (user_id, office_id)
  values (auth.uid(), v_office.id)
  on conflict (user_id, office_id) do nothing;

  return v_office;
end;
$$;

-- Grant execution to authenticated users
grant execute on function public.create_office(p_name text) to authenticated;

-- Function 2: join_office
-- Finds an office by 12-char invite code, adds a membership, and returns the office
create or replace function public.join_office(p_code text)
returns public.offices
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean_code text;
  v_office public.offices;
begin
  -- Validate authenticated caller
  if auth.uid() is null then
    raise exception 'Unauthorized: must be logged in to join an office';
  end if;

  v_clean_code := trim(coalesce(p_code, ''));
  if v_clean_code = '' then
    raise exception 'Invite code cannot be empty';
  end if;

  -- Look up office by invite code
  select * into v_office
  from public.offices
  where invite_code = v_clean_code;

  if v_office.id is null then
    raise exception 'Office not found: invalid invite code "%"', v_clean_code;
  end if;

  -- Insert membership (idempotent if already a member)
  insert into public.memberships (user_id, office_id)
  values (auth.uid(), v_office.id)
  on conflict (user_id, office_id) do nothing;

  return v_office;
end;
$$;

-- Grant execution to authenticated users
grant execute on function public.join_office(p_code text) to authenticated;

-- Function 3: remove_office
-- If caller is the owner: deletes the office (cascade drops memberships)
-- If caller is non-owner: deletes caller's membership from that office
create or replace function public.remove_office(p_office_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_office public.offices;
begin
  -- Validate authenticated caller
  if auth.uid() is null then
    raise exception 'Unauthorized: must be logged in to remove an office';
  end if;

  select * into v_office
  from public.offices
  where id = p_office_id;

  if v_office.id is null then
    -- Check if user just has a membership to remove
    delete from public.memberships
    where office_id = p_office_id and user_id = auth.uid();
    return true;
  end if;

  if v_office.owner_id = auth.uid() then
    -- Owner deletes office for everyone (memberships cascade)
    delete from public.offices where id = p_office_id;
    return true;
  else
    -- Non-owner deletes only their own membership
    delete from public.memberships
    where office_id = p_office_id and user_id = auth.uid();
    return true;
  end if;
end;
$$;

-- Grant execution to authenticated users
grant execute on function public.remove_office(p_office_id uuid) to authenticated;

-- ------------------------------------------------------------
-- 5. AUTH TRIGGER FOR PROFILE CREATION
-- ------------------------------------------------------------
-- Automatically creates a profile record when a user signs up via Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nickname text;
  v_appearance jsonb;
begin
  v_nickname := coalesce(
    new.raw_user_meta_data->>'nickname',
    split_part(new.email, '@', 1),
    'Alex'
  );
  -- Constrain nickname length to 1-16 chars
  v_nickname := substr(v_nickname, 1, 16);

  v_appearance := coalesce(
    new.raw_user_meta_data->'appearance',
    '{"body":"male","skin":"ivory","hair":"short","hairColor":"brown","outfit":"outfit_blue_tshirt_jeans"}'::jsonb
  );

  insert into public.profiles (id, nickname, appearance, character_created)
  values (new.id, v_nickname, v_appearance, false)
  on conflict (id) do update set
    updated_at = now();

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------
-- 6. RPC: UPDATE OUTFIT (WARDROBE CHANGING ROOM)
-- ------------------------------------------------------------
-- Changes ONLY outfit fields (outfit, shoes, accessory) while preserving body, skin, and hair
create or replace function public.update_outfit(p_outfit jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_current public.profiles%rowtype;
  v_new_appearance jsonb;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Unauthorized: must be logged in to update outfit';
  end if;

  select * into v_current from public.profiles where id = v_user_id;
  if v_current.id is null then
    raise exception 'Profile not found';
  end if;

  -- Lock invariant: body, skin, and hair MUST remain exactly as previously stored
  v_new_appearance := jsonb_build_object(
    'body', v_current.appearance->>'body',
    'skin', v_current.appearance->>'skin',
    'hair', v_current.appearance->>'hair',
    'hairColor', v_current.appearance->>'hairColor',
    'outfit', coalesce(p_outfit->>'outfit', v_current.appearance->>'outfit')
  );

  if p_outfit ? 'shoes' then
    v_new_appearance := jsonb_set(v_new_appearance, '{shoes}', p_outfit->'shoes');
  end if;
  if p_outfit ? 'accessory' then
    v_new_appearance := jsonb_set(v_new_appearance, '{accessory}', p_outfit->'accessory');
  end if;

  update public.profiles
  set appearance = v_new_appearance,
      updated_at = now()
  where id = v_user_id;

  return v_new_appearance;
end;
$$;

grant execute on function public.update_outfit(jsonb) to authenticated;

