-- EmerD — Registration fixes, part 2: database columns (2026-12-02)
-- Run this in Supabase Dashboard -> SQL Editor BEFORE using the
-- updated Pages version. All statements are IF NOT EXISTS / safe
-- to run again.
-- 1) Columns the app now saves on registration: KYC photo paths,
--    plus the profile fields mapUserRow already reads (dob, nrc,
--    vehicle, location, wallet, rating, admin note).
alter table public.users add column if not exists nrc_photo_path text;
alter table public.users add column if not exists selfie_photo_path text;
alter table public.users add column if not exists dob text;
alter table public.users add column if not exists nrc text;
alter table public.users add column if not exists vehicle text;
alter table public.users add column if not exists lat double precision;
alter table public.users add column if not exists lng double precision;
alter table public.users add column if not exists wallet_balance numeric default 0;
alter table public.users add column if not exists locked_amount numeric default 0;
alter table public.users add column if not exists security_deposit numeric default 10000;
alter table public.users add column if not exists rating numeric default 5.0;
alter table public.users add column if not exists admin_note text;
-- 2) Link the test shop created on 2026-12-02 (SHP-001, Rabbit shop)
--    to its Auth user, so RLS / KYC-read works for it. The app now
--    links new registrations automatically; this fixes the one
--    created before that fix.
update public.users u
set auth_user_id = a.id
from auth.users a
where lower(u.email) = lower(a.email)
  and u.auth_user_id is null;
