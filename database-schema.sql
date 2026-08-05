-- ============================================================
--  MY COINS — database schema for Premier O'quv Markazi
--  Paste this whole thing into Supabase SQL Editor and Run.
--  It (1) drops the old unused tables, then (2) builds fresh.
-- ============================================================

-- ---------- 1. drop old tables (irreversible) ----------
drop table if exists homework cascade;
drop table if exists pay_admins cascade;
drop table if exists pay_groups cascade;
drop table if exists pay_notifications cascade;
drop table if exists pay_payments cascade;
drop table if exists pay_students cascade;
drop table if exists payments cascade;
drop table if exists pc_activity cascade;
drop table if exists pc_applications cascade;
drop table if exists pc_groups cascade;
drop table if exists pc_referrals cascade;
drop table if exists pc_students cascade;
drop table if exists pc_teachers cascade;
drop table if exists students cascade;

-- ---------- 2. build the coin app ----------

-- team: owner, admins, teachers. tg_id links to a real Telegram account.
create table mc_team (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  handle      text,
  role        text not null default 'teacher' check (role in ('owner','admin','teacher')),
  tg_id       bigint unique,               -- Telegram user id, set when they open the bot
  created_at  timestamptz default now()
);

-- groups, with per-group fee + due day + payment coin reward
create table mc_groups (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  branch        text not null default 'Yangiariq',
  fee           integer not null default 0,      -- so'm
  due_day       integer not null default 5,      -- day of month
  payment_coin  integer not null default 5,      -- coins auto-given on payment
  created_at    timestamptz default now()
);

-- which teachers teach which groups (many-to-many: a teacher can hold several)
create table mc_teacher_groups (
  teacher_id  uuid references mc_team(id) on delete cascade,
  group_id    uuid references mc_groups(id) on delete cascade,
  primary key (teacher_id, group_id)
);

-- students. tg_id links to their Telegram account once they join.
create table mc_students (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  phone       text,
  group_id    uuid references mc_groups(id) on delete set null,
  tg_id       bigint unique,
  balance     integer not null default 0,   -- spendable, never resets
  month_coins integer not null default 0,   -- earned this cycle, for the leaderboard
  created_at  timestamptz default now()
);

-- coin ledger: every award/dock is one row. balance = sum of these.
create table mc_ledger (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid references mc_students(id) on delete cascade,
  amount      integer not null,             -- + earn, - dock
  reason      text not null,
  note        text,
  awarded_by  uuid references mc_team(id) on delete set null,
  created_at  timestamptz default now()
);

-- saved award reasons the admin can edit (dropdown list)
create table mc_reasons (
  id     uuid primary key default gen_random_uuid(),
  label  text not null unique
);

-- payments: one row per student per cycle. registering it auto-awards a coin (app logic).
create table mc_payments (
  id           uuid primary key default gen_random_uuid(),
  student_id   uuid references mc_students(id) on delete cascade,
  cycle        text not null,               -- e.g. 'August 2026'
  amount       integer not null,
  collected_by uuid references mc_team(id) on delete set null,
  created_at   timestamptz default now(),
  unique (student_id, cycle)
);

-- attendance: one row per group per date. absent_ids = who was NOT present.
create table mc_attendance (
  id         uuid primary key default gen_random_uuid(),
  group_id   uuid references mc_groups(id) on delete cascade,
  date       date not null,
  absent_ids uuid[] not null default '{}',
  taken_by   uuid references mc_team(id) on delete set null,
  created_at timestamptz default now(),
  unique (group_id, date)
);

-- join applications from students browsing groups
create table mc_applications (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  phone      text,
  group_id   uuid references mc_groups(id) on delete cascade,
  tg_id      bigint,
  created_at timestamptz default now()
);

-- closed monthly income snapshots (built automatically when a cycle ends)
create table mc_income_history (
  id         uuid primary key default gen_random_uuid(),
  cycle      text not null unique,
  collected  integer not null,
  expected   integer not null,
  students   integer not null,
  created_at timestamptz default now()
);

-- pending invite links for new admins/teachers
create table mc_invites (
  id         uuid primary key default gen_random_uuid(),
  role       text not null check (role in ('admin','teacher')),
  code       text not null unique,
  used       boolean not null default false,
  created_at timestamptz default now()
);

-- ---------- 3. seed the essentials ----------
-- the owner (that's you). tg_id gets filled when you first open the bot.
insert into mc_team (name, handle, role) values ('Umrbek', '@umrbektp', 'owner');

-- starter award reasons
insert into mc_reasons (label) values
  ('Payment on time'), ('Good participation'), ('Friend referral'),
  ('Good homework'), ('Passed a test'), ('Absent');

-- helpful indexes
create index on mc_students (group_id);
create index on mc_ledger (student_id);
create index on mc_payments (cycle);
create index on mc_attendance (group_id, date);
