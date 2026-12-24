-- Kinroot signs people in with emailed codes and never sets a password, but
-- Supabase still accepts a password sign-up for any address. On its auth
-- servers before v2.198.0, someone could sign up with another person's email
-- and a password of their own, wait for that person to join with a code, and
-- then sign in as them with the password. This clears any password set before
-- the email address was proven, whatever version Supabase runs.

create function private.clear_unproven_password() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.encrypted_password := '';
  return new;
end;
$$;

create trigger kinroot_clear_unproven_password
  before update of email_confirmed_at on auth.users
  for each row when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
  execute function private.clear_unproven_password();
