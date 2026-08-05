-- ============================================================
--  MY COINS — access policies (Row Level Security)
--  Run this AFTER the schema script, in the same SQL Editor.
--
--  NOTE ON SECURITY:
--  These policies allow the app (using the publishable key) to
--  read and write all mc_ tables. This is the right setting to
--  get the app WORKING first — it's how the prototype talks to
--  real data. It is permissive: anyone with the key + table
--  names could read/write. That's acceptable while we build and
--  test with your own students, but BEFORE wide rollout we will
--  tighten these so students can only see their own data and
--  only admins can award coins. Flagging this now so it's a
--  deliberate choice, not a surprise.
-- ============================================================

-- turn RLS on (it already is by default) and add permissive policies
do $$
declare t text;
begin
  foreach t in array array[
    'mc_team','mc_groups','mc_teacher_groups','mc_students','mc_ledger',
    'mc_reasons','mc_payments','mc_attendance','mc_applications',
    'mc_income_history','mc_invites'
  ]
  loop
    execute format('alter table %I enable row level security;', t);
    execute format('drop policy if exists dev_all_read on %I;', t);
    execute format('drop policy if exists dev_all_write on %I;', t);
    execute format('create policy dev_all_read on %I for select using (true);', t);
    execute format('create policy dev_all_write on %I for all using (true) with check (true);', t);
  end loop;
end $$;
