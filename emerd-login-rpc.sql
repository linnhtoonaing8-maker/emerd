-- EmerD — Login lookup RPC (fix for RLS blocking phone login)
-- Problem: the app logs in by phone. It first looks up the profile by phone
-- to find the email, then calls signInWithPassword. After RLS was enabled,
-- that lookup runs while the user is still signed OUT, so RLS returns
-- 0 rows and login always says "User မတွေ့ပါ" — even for admin1, which
-- is still in the database and linked to an Auth user.
-- Fix: a security-definer function that returns ONLY the safe profile
-- columns (the same USER_COLS the app already selects) for one exact
-- phone number. It bypasses RLS, but only for that one phone, and it
-- never returns password / wallet / subscription fields.
-- Run this in Supabase Dashboard -> SQL Editor, then use the updated
-- emerd-fixed.html / emerd-fixed-bundled.html (login now calls this RPC
-- first and falls back to the direct select if the RPC is not there yet).

create or replace function public.profile_for_phone(p_phone text)
returns jsonb
language sql
security definer
stable
set search_path = public
as $$
  select jsonb_build_object(
    'id', u.id,
    'code_id', u.code_id,
    'name', u.name,
    'phone', u.phone,
    'email', u.email,
    'role', u.role,
    'shop_name', u.shop_name,
    'address', u.address,
    'tier', u.tier,
    'completed_orders', u.completed_orders,
    'cancel_count', u.cancel_count,
    'is_verified', u.is_verified,
    'is_suspended', u.is_suspended,
    'sub_expiry', u.sub_expiry,
    'created_at', u.created_at
  )
  from public.users u
  where u.phone = p_phone
  limit 1;
$$;

grant execute on function public.profile_for_phone(text) to anon, authenticated;

-- Test it (replace the phone with a real one, e.g. admin's phone):
-- select public.profile_for_phone('0900000001');
-- It should return one JSON object for that phone, and null for an unknown phone.
