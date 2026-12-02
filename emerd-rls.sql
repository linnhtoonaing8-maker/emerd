-- EmerD — Row Level Security (RLS), fixed version
-- Run this in Supabase Dashboard -> SQL Editor, after you have read README.md.
-- This file does NOT fix everything by itself: the app still does some checks
-- in the browser, and those checks can be bypassed. RLS is the server-side
-- safety net. Sensitive admin actions (verify KYC, change tier, top-up wallet,
-- extend subscription, suspend) must go through an Edge Function with the
-- service-role key. Never put the service-role key in this HTML file.
--
-- IMPORTANT — profile id vs auth.uid():
-- The current app uses a custom profile id (shop_... / biker_...) in
-- public.users.id, NOT auth.uid(). RLS policies below are written against a
-- new column, public.users.auth_user_id, which links a profile row to its
-- Supabase Auth user. You MUST run section 1 and link every real profile
-- to its Auth user (section 2) before these policies will let anyone in.
-- Until a profile is linked, its owner will see no rows at all. That is
-- intentional: fail closed, not open.

-- ============================================================
-- 1. Link column
-- ============================================================
alter table public.users
  add column if not exists auth_user_id uuid references auth.users(id);

-- Optional: one Auth user per profile.
create unique index if not exists users_auth_user_id_unique
  on public.users(auth_user_id) where auth_user_id is not null;

-- ============================================================
-- 2. Link existing profiles to Auth users (RUN ONCE, CHECK FIRST)
-- ============================================================
-- This matches by email. Run the SELECT first and check every row by hand.
-- Do NOT run the UPDATE blindly if two profiles share an email, or if an
-- email in public.users does not belong to that Auth user.
--
-- select u.id as profile_id, u.email as profile_email,
--        a.id as auth_user_id, a.email as auth_email
--   from public.users u
--   join auth.users a on lower(a.email) = lower(u.email);
--
-- update public.users u
--    set auth_user_id = a.id
--   from auth.users a
--  where lower(a.email) = lower(u.email)
--    and u.auth_user_id is null;
--
-- After linking, delete every demo/seed profile from public.users
-- (the old demo accounts from the original file) and delete their
-- Auth users too if any were created for them. Do this in the Dashboard,
-- not from the app.

-- ============================================================
-- 3. Helpers
-- ============================================================
-- The profile id of the signed-in user, or null.
create or replace function public.my_profile_id()
returns text
language sql
security definer
stable
as $$
  select id from public.users where auth_user_id = auth.uid() limit 1;
$$;

-- True when the signed-in user is an admin profile.
create or replace function public.is_emerd_admin()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.users
    where auth_user_id = auth.uid() and role = 'admin'
  );
$$;

-- ============================================================
-- 4. Enable RLS
-- ============================================================
alter table public.users enable row level security;
alter table public.orders enable row level security;
alter table public.notifications enable row level security;
-- If these tables exist in your project, enable them too:
-- alter table public.subscriptions enable row level security;
-- alter table public.disputes enable row level security;

-- ============================================================
-- 5. public.users
-- ============================================================
drop policy if exists "users_select_own_or_admin" on public.users;
create policy "users_select_own_or_admin" on public.users
  for select using (
    auth_user_id = auth.uid() or public.is_emerd_admin()
  );

drop policy if exists "users_insert_own" on public.users;
create policy "users_insert_own" on public.users
  for insert with check (
    auth_user_id = auth.uid()
  );

drop policy if exists "users_update_own_or_admin" on public.users;
create policy "users_update_own_or_admin" on public.users
  for update using (
    auth_user_id = auth.uid() or public.is_emerd_admin()
  ) with check (
    auth_user_id = auth.uid() or public.is_emerd_admin()
  );

-- Sensitive columns (is_verified, tier, is_suspended, sub_expiry,
-- wallet_balance, locked_amount, security_deposit, completed_orders,
-- cancel_count) must NOT be changeable from the browser by an ordinary
-- user. The trigger below blocks a signed-in (non-service-role) user
-- from changing them unless they are an admin. An Edge Function using
-- the service-role key has auth.uid() = null, so it is not blocked by
-- this trigger — that is the intended admin path.
create or replace function public.prevent_sensitive_user_change()
returns trigger
language plpgsql
security definer
as $$
begin
  if auth.uid() is not null and not public.is_emerd_admin() then
    if (old.is_verified is distinct from new.is_verified)
      or (old.tier is distinct from new.tier)
      or (old.is_suspended is distinct from new.is_suspended)
      or (old.sub_expiry is distinct from new.sub_expiry)
      or (old.wallet_balance is distinct from new.wallet_balance)
      or (old.locked_amount is distinct from new.locked_amount)
      or (old.security_deposit is distinct from new.security_deposit)
      or (old.completed_orders is distinct from new.completed_orders)
      or (old.cancel_count is distinct from new.cancel_count)
    then
      raise exception 'Sensitive user fields can only be changed by an admin (Edge Function).';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists users_prevent_sensitive_change on public.users;
create trigger users_prevent_sensitive_change
  before update on public.users
  for each row execute function public.prevent_sensitive_user_change();

-- ============================================================
-- 6. public.orders
--    Assumed columns: id, shop_id (profile id), biker_id (profile id),
--    status, and the other order fields the app already uses.
--    Adjust shop_id / biker_id names if your table differs.
-- ============================================================
drop policy if exists "orders_select_shop_biker_admin" on public.orders;
create policy "orders_select_shop_biker_admin" on public.orders
  for select using (
    public.is_emerd_admin()
    or shop_id = public.my_profile_id()
    or biker_id = public.my_profile_id()
    or (status = 'pending' and public.my_profile_id() is not null)
  );

drop policy if exists "orders_insert_shop" on public.orders;
create policy "orders_insert_shop" on public.orders
  for insert with check (
    shop_id = public.my_profile_id()
  );

drop policy if exists "orders_update_shop_biker_admin" on public.orders;
create policy "orders_update_shop_biker_admin" on public.orders
  for update using (
    public.is_emerd_admin()
    or shop_id = public.my_profile_id()
    or biker_id = public.my_profile_id()
  ) with check (
    public.is_emerd_admin()
    or shop_id = public.my_profile_id()
    or biker_id = public.my_profile_id()
  );

-- NOTE: the update policy above still lets a shop/biker change the
-- status, price or fee from the browser. For money-critical changes
-- (accepting an order, marking it delivered, unlocking money) use a
-- Postgres function / Edge Function that checks the current status
-- in the database and changes it in one transaction. Do not rely on
-- the browser check alone.

-- ============================================================
-- 7. public.notifications
--    Assumed columns: id, role ('shop'/'biker'/'admin'), title, body,
--    order_id, read, created_at. There is no per-user id on this table
--    in the current app, so the policy below is role-based, not
--    per-user. If you add a user_id / profile_id column, tighten it
--    to that column instead.
-- ============================================================
drop policy if exists "notifications_select_own_role" on public.notifications;
create policy "notifications_select_own_role" on public.notifications
  for select using (
    public.is_emerd_admin()
    or role = (select role from public.users where auth_user_id = auth.uid() limit 1)
  );

drop policy if exists "notifications_insert_system" on public.notifications;
create policy "notifications_insert_system" on public.notifications
  for insert with check (
    public.is_emerd_admin()
    or public.my_profile_id() is not null
  );

-- ============================================================
-- 8. Storage — private 'kyc' bucket (create the bucket first)
-- ============================================================
-- In the Dashboard: Storage -> Create bucket -> name: kyc -> Private.
-- Then run the policies below. They let a signed-in user upload only
-- under a folder named with their own profile id, and read only their
-- own files (admins can read all). The app uses signed URLs, so do
-- NOT make this bucket public.
--
-- create policy "kyc_upload_own" on storage.objects
--   for insert with check (
--     bucket_id = 'kyc'
--     and (storage.foldername(name))[1] = public.my_profile_id()
--   );
-- create policy "kyc_read_own_or_admin" on storage.objects
--   for select using (
--     bucket_id = 'kyc'
--     and (public.is_emerd_admin()
--       or (storage.foldername(name))[1] = public.my_profile_id())
--   );
-- create policy "kyc_update_own" on storage.objects
--   for update using (
--     bucket_id = 'kyc'
--     and (storage.foldername(name))[1] = public.my_profile_id()
--   ) with check (
--     bucket_id = 'kyc'
--     and (storage.foldername(name))[1] = public.my_profile_id()
--   );

-- ============================================================
-- 9. After running this file
-- ============================================================
-- 1) Link profiles (section 2) and delete demo profiles.
-- 2) Test with a real shop login: you should see only your own orders.
--    Test with a biker login: you should see pending orders and your own.
--    Test signed out: you should see nothing from users/orders.
-- 3) If the app suddenly shows no data, the profile is probably not
--    linked yet (auth_user_id is null). Link it, then try again.
-- 4) Keep the service-role key out of this HTML file, out of git,
--    and only in the Edge Function / server environment.
