-- ============================================================================
-- Task due dates must be on or before the milestone's target date; success criteria get a description field.
-- Run this ONCE on a database that already has 01-09. Safe to re-run. Existing rows are NOT checked, only future changes.
-- ============================================================================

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
