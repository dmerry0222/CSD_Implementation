-- ============================================================================
-- CSD Implementation 2: schema
-- Run in the Supabase SQL editor (DaveOS project). Safe to re-run: it drops and
-- recreates only the objects it owns, in the `public` schema.
--
-- Conventions
--   * Every content table has: id (uuid), created_on, last_modified (auto),
--     archived_on (null = active), is_archived (generated), is_sample (test data).
--   * "Archive" instead of delete: set archived_on = now().
--   * is_sample = true marks invented test data; 04_clear_sample.sql removes it.
--   * Milestones fall on weekdays only. A milestone must be strictly later than
--     everything it depends on (enforced by trigger, which also rules out cycles).
-- ============================================================================


-- ---------------------------------------------------------------- clean slate
drop table if exists
  submissions, events, links, notes, meeting_milestones, meeting_stakeholders,
  decision_stakeholders, decisions, task_stakeholders, tasks, meetings,
  success_criteria, milestone_dependencies, milestones, stakeholder_memberships,
  stakeholders, statuses, workstreams, workstream_partners, admins, org_emails
  cascade;
drop type if exists stakeholder_type, submission_kind, submission_state cascade;
drop function if exists touch_row() cascade;
drop function if exists is_admin() cascade;
drop function if exists is_suffolk_email(text) cascade;
drop function if exists check_milestone_order() cascade;
drop function if exists check_membership_types() cascade;
drop function if exists check_milestone_lead() cascade;
drop function if exists check_partner_type() cascade;

create type stakeholder_type as enum ('person', 'unit', 'group');
create type submission_kind  as enum ('story', 'comment');
create type submission_state as enum ('new', 'reviewed', 'archived');

-- ----------------------------------------------------------- shared helpers
create function touch_row() returns trigger language plpgsql as $$
begin
  new.last_modified := now();
  return new;
end $$;

-- Who may write. Add yourself after creating your Auth user (see README).
create table admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_on timestamptz not null default now()
);

create function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where user_id = auth.uid());
$$;

-- Private list of valid Suffolk addresses (loaded by 05_org_emails.sql). No public read policy exists;
-- the only door is the boolean function below.
create table org_emails (
  email text primary key check (email = lower(email))
);

create function is_suffolk_email(addr text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from org_emails where email = lower(btrim(addr)));
$$;

-- ----------------------------------------------------------------- lookups
create table workstreams (
  id            uuid primary key default gen_random_uuid(),
  created_on    timestamptz not null default now(),
  last_modified timestamptz not null default now(),
  archived_on   timestamptz,
  is_archived   boolean generated always as (archived_on is not null) stored,
  name          text not null,
  description   text not null default '',
  hex_code      text not null check (hex_code ~ '^#[0-9A-Fa-f]{6}$'),
  lucide_icon   text not null default 'circle',
  sort_order    int  not null default 0
);

-- Status list. Fixed vocabulary with a color each; not content, so no is_sample.
create table statuses (
  id            uuid primary key default gen_random_uuid(),
  created_on    timestamptz not null default now(),
  last_modified timestamptz not null default now(),
  archived_on   timestamptz,
  is_archived   boolean generated always as (archived_on is not null) stored,
  key           text not null unique,
  name          text not null,
  hex_code      text not null check (hex_code ~ '^#[0-9A-Fa-f]{6}$'),
  sort_order    int  not null default 0
);

-- ------------------------------------------------------------ stakeholders
create table stakeholders (
  id            uuid primary key default gen_random_uuid(),
  created_on    timestamptz not null default now(),
  last_modified timestamptz not null default now(),
  archived_on   timestamptz,
  is_archived   boolean generated always as (archived_on is not null) stored,
  is_sample     boolean not null default false,
  type          stakeholder_type not null,
  name          text not null,
  title         text,
  email         text,
  description   text not null default '',
  url           text,
  -- Implementation Partners page: flag a stakeholder as a partner, and whether inside or outside Suffolk.
  is_partner    boolean not null default false,
  partner_kind  text check (partner_kind in ('internal', 'external')),
  -- title/email only make sense for people
  constraint person_only_fields check (type = 'person' or (title is null and email is null))
);

-- Belongs_to: a person belongs to units/groups. Only person -> unit/group links are allowed.
create table stakeholder_memberships (
  person_id uuid not null references stakeholders (id) on delete cascade,
  group_id  uuid not null references stakeholders (id) on delete cascade,
  primary key (person_id, group_id),
  check (person_id <> group_id)
);

create function check_membership_types() returns trigger language plpgsql as $$
begin
  if (select type from stakeholders where id = new.person_id) <> 'person' then
    raise exception 'person_id must reference a stakeholder of type person';
  end if;
  if (select type from stakeholders where id = new.group_id) = 'person' then
    raise exception 'group_id must reference a unit or group, not a person';
  end if;
  return new;
end $$;
create trigger membership_types before insert or update on stakeholder_memberships
  for each row execute function check_membership_types();

-- --------------------------------------------------------------- milestones
create table milestones (
  id            uuid primary key default gen_random_uuid(),
  created_on    timestamptz not null default now(),
  last_modified timestamptz not null default now(),
  archived_on   timestamptz,
  is_archived   boolean generated always as (archived_on is not null) stored,
  is_sample     boolean not null default false,
  name          text not null,
  description   text not null default '',
  workstream_id uuid references workstreams (id),
  lead_id       uuid references stakeholders (id),            -- must be a person (trigger below)
  status_id     uuid not null references statuses (id),
  on_date       date not null,                -- the TARGET date: where the milestone sits on the timeline and what dependency rules use
  completed_on  date,                         -- the actual completion date, once the status is Complete
  -- tie-break for milestones that share a day (and for clusters): lower sorts first
  sort_order    int not null default 0,
  constraint weekday_only check (extract(isodow from on_date) between 1 and 5)
);
create index milestones_date_idx on milestones (on_date);

create function check_milestone_lead() returns trigger language plpgsql as $$
begin
  if new.lead_id is not null and (select type from stakeholders where id = new.lead_id) <> 'person' then
    raise exception 'A lead must be a person';
  end if;
  return new;
end $$;
create trigger milestone_lead before insert or update of lead_id on milestones
  for each row execute function check_milestone_lead();

-- ------------------------------------------------ workstream lead and partners
-- Lead: one person per workstream. Partners: the offices, units, and groups doing the work (not individual people).
alter table workstreams add column if not exists lead_id uuid references stakeholders (id) on delete set null;

create table if not exists workstream_partners (
  workstream_id  uuid not null references workstreams (id) on delete cascade,
  stakeholder_id uuid not null references stakeholders (id) on delete cascade,
  primary key (workstream_id, stakeholder_id)
);

create or replace function check_partner_type() returns trigger language plpgsql as $$
begin
  if (select type from stakeholders where id = new.stakeholder_id) = 'person' then
    raise exception 'A workstream partner must be an office, unit, or group, not an individual person';
  end if;
  return new;
end $$;
drop trigger if exists partner_type on workstream_partners;
create trigger partner_type before insert or update on workstream_partners
  for each row execute function check_partner_type();

-- reuses the person-only check written for milestone leads (it only looks at NEW.lead_id)
drop trigger if exists workstream_lead on workstreams;
create trigger workstream_lead before insert or update of lead_id on workstreams
  for each row execute function check_milestone_lead();
-- Stored once. "Depends on" = rows where milestone_id = X. "Required for" = rows where depends_on_id = X.
create table milestone_dependencies (
  milestone_id  uuid not null references milestones (id) on delete cascade,
  depends_on_id uuid not null references milestones (id) on delete cascade,
  primary key (milestone_id, depends_on_id),
  check (milestone_id <> depends_on_id)
);
create index milestone_dependencies_rev_idx on milestone_dependencies (depends_on_id);

-- A milestone must fall strictly after everything it depends on. Strict ordering makes cycles impossible.
create function check_milestone_order() returns trigger language plpgsql as $$
declare bad text;
begin
  if tg_table_name = 'milestone_dependencies' then
    select m.name into bad
      from milestones a, milestones m
     where a.id = new.milestone_id and m.id = new.depends_on_id and m.on_date >= a.on_date;
    if bad is not null then
      raise exception 'Dependency "%" must be dated before the milestone that depends on it', bad;
    end if;
  else  -- milestones: a date change
    select d.name into bad
      from milestone_dependencies x join milestones d on d.id = x.depends_on_id
     where x.milestone_id = new.id and d.on_date >= new.on_date limit 1;
    if bad is not null then
      raise exception 'Must be dated after "%", which it depends on', bad;
    end if;
    select d.name into bad
      from milestone_dependencies x join milestones d on d.id = x.milestone_id
     where x.depends_on_id = new.id and d.on_date <= new.on_date limit 1;
    if bad is not null then
      raise exception 'Must be dated before "%", which requires it', bad;
    end if;
  end if;
  return new;
end $$;
create trigger dep_order before insert or update on milestone_dependencies
  for each row execute function check_milestone_order();
create trigger milestone_order before update of on_date on milestones
  for each row when (old.on_date is distinct from new.on_date) execute function check_milestone_order();

create table success_criteria (
  id            uuid primary key default gen_random_uuid(),
  created_on    timestamptz not null default now(),
  last_modified timestamptz not null default now(),
  archived_on   timestamptz,
  is_archived   boolean generated always as (archived_on is not null) stored,
  is_sample     boolean not null default false,
  milestone_id  uuid not null references milestones (id) on delete cascade,
  text          text not null,
  is_met        boolean not null default false,
  sort_order    int not null default 0
);

-- ------------------------------------------------------------------ meetings
create table meetings (
  id            uuid primary key default gen_random_uuid(),
  created_on    timestamptz not null default now(),
  last_modified timestamptz not null default now(),
  archived_on   timestamptz,
  is_archived   boolean generated always as (archived_on is not null) stored,
  is_sample     boolean not null default false,
  name          text not null,
  description   text not null default '',
  on_date       date not null
);
create table meeting_stakeholders (
  meeting_id     uuid not null references meetings (id) on delete cascade,
  stakeholder_id uuid not null references stakeholders (id) on delete cascade,
  primary key (meeting_id, stakeholder_id)
);
create table meeting_milestones (
  meeting_id   uuid not null references meetings (id) on delete cascade,
  milestone_id uuid not null references milestones (id) on delete cascade,
  primary key (meeting_id, milestone_id)
);

-- ---------------------------------------------------------- tasks / decisions
create table tasks (
  id            uuid primary key default gen_random_uuid(),
  created_on    timestamptz not null default now(),
  last_modified timestamptz not null default now(),
  archived_on   timestamptz,
  is_archived   boolean generated always as (archived_on is not null) stored,
  is_sample     boolean not null default false,
  milestone_id  uuid references milestones (id) on delete cascade,
  meeting_id    uuid references meetings (id) on delete set null,
  name          text not null,
  description   text not null default '',
  due_on        date,
  is_complete   boolean not null default false,   -- reads as Complete / Incomplete
  completed_on  date
);
create table task_stakeholders (               -- Responsible_for
  task_id        uuid not null references tasks (id) on delete cascade,
  stakeholder_id uuid not null references stakeholders (id) on delete cascade,
  primary key (task_id, stakeholder_id)
);

-- Open questions are decisions with is_decided = false.
create table decisions (
  id            uuid primary key default gen_random_uuid(),
  created_on    timestamptz not null default now(),
  last_modified timestamptz not null default now(),
  archived_on   timestamptz,
  is_archived   boolean generated always as (archived_on is not null) stored,
  is_sample     boolean not null default false,
  milestone_id  uuid references milestones (id) on delete cascade,
  meeting_id    uuid references meetings (id) on delete set null,
  name          text not null,
  description   text not null default '',
  raised_on     date,
  is_decided    boolean not null default false,   -- reads as Decided / Open question
  decided_on    date,
  outcome       text not null default '',
  submitted_by  uuid references stakeholders (id)
);
create table decision_stakeholders (           -- Responsible_for
  decision_id    uuid not null references decisions (id) on delete cascade,
  stakeholder_id uuid not null references stakeholders (id) on delete cascade,
  primary key (decision_id, stakeholder_id)
);

-- ---------------------------------------------------- notes, files and links
-- Real foreign keys instead of a "type + id" pair, so the database can verify every attachment.
-- At most one parent is set; a note with no parent is a site-wide note. is_update = shows on the home page feed.
create table notes (
  id            uuid primary key default gen_random_uuid(),
  created_on    timestamptz not null default now(),
  last_modified timestamptz not null default now(),
  archived_on   timestamptz,
  is_archived   boolean generated always as (archived_on is not null) stored,
  is_sample     boolean not null default false,
  name          text not null,
  description   text not null default '',
  on_date       date not null default current_date,
  is_update     boolean not null default false,
  workstream_id uuid references workstreams (id) on delete cascade,
  milestone_id  uuid references milestones (id) on delete cascade,
  meeting_id    uuid references meetings (id) on delete cascade,
  task_id       uuid references tasks (id) on delete cascade,
  decision_id   uuid references decisions (id) on delete cascade,
  constraint one_parent check (num_nonnulls(workstream_id, milestone_id, meeting_id, task_id, decision_id) <= 1)
);

create table links (                            -- "Files and Links"
  id            uuid primary key default gen_random_uuid(),
  created_on    timestamptz not null default now(),
  last_modified timestamptz not null default now(),
  archived_on   timestamptz,
  is_archived   boolean generated always as (archived_on is not null) stored,
  is_sample     boolean not null default false,
  title         text not null,
  url           text not null,
  kind          text not null default 'link' check (kind in ('file', 'link')),
  workstream_id uuid references workstreams (id) on delete cascade,
  milestone_id  uuid references milestones (id) on delete cascade,
  meeting_id    uuid references meetings (id) on delete cascade,
  note_id       uuid references notes (id) on delete cascade,
  constraint one_parent check (num_nonnulls(workstream_id, milestone_id, meeting_id, note_id) <= 1)
);

-- Neutral dots on the timeline ("Course registration opens", etc.). Not milestones, not Jump-to targets.
create table events (
  id            uuid primary key default gen_random_uuid(),
  created_on    timestamptz not null default now(),
  last_modified timestamptz not null default now(),
  archived_on   timestamptz,
  is_archived   boolean generated always as (archived_on is not null) stored,
  is_sample     boolean not null default false,
  name          text not null,
  description   text not null default '',
  on_date       date not null,
  url           text
);

-- --------------------------------------------------- public submissions (CTAs)
-- Anyone may insert (with a valid Suffolk email); only admins may read. See 02_rls.sql.
create table submissions (
  id            uuid primary key default gen_random_uuid(),
  created_on    timestamptz not null default now(),
  last_modified timestamptz not null default now(),
  archived_on   timestamptz,
  is_archived   boolean generated always as (archived_on is not null) stored,
  is_sample     boolean not null default false,
  kind          submission_kind not null,
  workstream_id uuid references workstreams (id),         -- optional topic for a comment/question
  email         text not null,
  body          text not null check (char_length(body) between 1 and 5000),
  details       jsonb not null default '{}'::jsonb,        -- story-intake fields, once that form is designed
  state         submission_state not null default 'new'
);

-- ----------------------------------------------------- last_modified triggers
do $$
declare t text;
begin
  foreach t in array array[
    'workstreams','statuses','stakeholders','milestones','success_criteria','meetings',
    'tasks','decisions','notes','links','events','submissions'
  ] loop
    execute format('create trigger touch before update on %I for each row execute function touch_row()', t);
  end loop;
end $$;

-- ------------------------------------------------------------ the statuses
insert into statuses (key, name, hex_code, sort_order) values
  ('not-started', 'Not started', '#8C95A1', 1),   -- gray
  ('in-progress', 'In progress', '#2D72D2', 2),   -- blue
  ('delayed',     'Delayed',     '#E5B72E', 3),   -- yellow
  ('blocked',     'Blocked',     '#CD4246', 4),   -- red
  ('complete',    'Complete',    '#238551', 5);   -- green

-- ----------------------------------------------------------- the workstreams
-- The nine permanent identities from workstream-color-palette.md. These are real, not sample data.
insert into workstreams (name, hex_code, lucide_icon, sort_order, description) values
  ('Governance & Administration',        '#2865CC', 'landmark',        1, ''),
  ('Curriculum & Instruction',           '#B18412', 'book-open',       2, ''),
  ('Technology & Data',                  '#149AC5', 'database',        3, ''),
  ('Work-Based Learning & Partnerships', '#C56525', 'handshake',       4, ''),
  ('Career Center Service Delivery',     '#008F9E', 'compass',         5, ''),
  ('Advising & Student Success',         '#843DB5', 'users',           6, ''),
  ('Assessment & Evaluation',            '#006B68', 'chart-column',    7, ''),
  ('Admissions & Marketing',             '#B83265', 'megaphone',       8, ''),
  ('Advancement & Alumni',               '#39306D', 'heart-handshake', 9, '');

-- ------------------------------------------------------------ task dates and criteria descriptions (also in 10_task_dates.sql)
-- ---------------------------------------------- task due dates never fall after the milestone's target date
create or replace function check_task_due() returns trigger language plpgsql as $$
declare target date;
begin
  if new.due_on is not null and new.milestone_id is not null then
    select on_date into target from milestones where id = new.milestone_id;
    if target is not null and new.due_on > target then
      raise exception 'A task cannot be due after its milestone''s target date (%)', to_char(target, 'Mon DD, YYYY');
    end if;
  end if;
  return new;
end $$;
drop trigger if exists task_due on tasks;
create trigger task_due before insert or update of due_on, milestone_id on tasks
  for each row execute function check_task_due();

-- ... and a milestone's target date cannot move earlier than the latest due date of its (active) tasks
create or replace function check_milestone_tasks() returns trigger language plpgsql as $$
declare latest date;
begin
  select max(due_on) into latest from tasks where milestone_id = new.id and archived_on is null;
  if latest is not null and latest > new.on_date then
    raise exception 'A task is due % ; move or change it before setting an earlier target date', to_char(latest, 'Mon DD, YYYY');
  end if;
  return new;
end $$;
drop trigger if exists milestone_tasks on milestones;
create trigger milestone_tasks before update of on_date on milestones
  for each row when (new.on_date < old.on_date) execute function check_milestone_tasks();

-- ---------------------------------------------- success criteria get a description like tasks and decisions have
alter table success_criteria add column if not exists description text not null default '';

-- ------------------------------------------------------------ criterion met-on date (also in 11_criterion_met_on.sql)
alter table success_criteria add column if not exists met_on date;
