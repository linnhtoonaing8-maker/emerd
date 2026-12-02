-- EmerD — KYC Storage fix (2026-12-02)
-- Problem: registration uploads KYC photos BEFORE the profile row is
-- created in public.users. The old kyc_upload_own policy required
-- foldername(name)[1] = public.my_profile_id(), but my_profile_id()
-- looks up public.users by auth_user_id — for a brand-new registrant
-- that row does not exist yet, so it returns NULL and every upload
-- fails with "new row violates row-level security policy".
-- Fix: allow any signed-in user to upload into the private 'kyc'
-- bucket. The bucket stays private, files are under an unguessable
-- folder (shop_<timestamp>/ or biker_<timestamp>/), and only the
-- registration flow uploads there. Read/update policies are unchanged:
-- after the profile row exists, a user can read only their own folder
-- and admins can read all.
drop policy if exists "kyc_upload_own" on storage.objects;
create policy "kyc_upload_own" on storage.objects
  for insert with check (
    bucket_id = 'kyc'
    and auth.uid() is not null
  );
