-- ============================================================================
-- Workstream architecture: lead and partners on each workstream, and a completed date on each milestone.
-- Run this ONCE on a database that already has 01-06. A fresh setup gets the same objects from 01_schema.sql.
-- Safe to re-run. It changes structure only; no data is touched.
-- ============================================================================

alter table milestones add column if not exists completed_on date;

-- one person-only check serves both milestone leads and workstream leads (message made generic)
create or replace function check_milestone_lead() returns trigger language plpgsql as $$
begin
  if new.lead_id is not null and (select type from stakeholders where id = new.lead_id) <> 'person' then
    raise exception 'A lead must be a person';
  end if;
  return new;
end $$;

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
-- row-level security for the new table: everyone reads, only admins write
alter table workstream_partners enable row level security;
drop policy if exists "public read" on workstream_partners;
drop policy if exists "admin write" on workstream_partners;
create policy "public read" on workstream_partners for select using (true);
create policy "admin write" on workstream_partners for all using (is_admin()) with check (is_admin());
