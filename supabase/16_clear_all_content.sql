-- ============================================================================
-- LAUNCH RESET: remove ALL content, sample AND anything you entered yourself, so you can start fresh.
-- (04_clear_sample.sql only removes rows flagged is_sample; this one removes everything below regardless of the flag.)
--
-- DELETED: milestones (with their success criteria, dependencies, tasks, decisions/questions, notes, links), updates,
--          comments (with replies and private emails), people/units/groups ("stakeholders") and their memberships,
--          workstream leads and partners, meetings, timeline events, old-style submissions.
-- KEPT:    the five statuses, the nine workstreams themselves (name, color, icon, description), admin accounts,
--          the Suffolk email list, icons you added from the picker, and the edited home-page intro text.
--
-- This cannot be undone (there is no recycle bin). Run it ONCE, on purpose, when you are ready to start with real data.
-- Everything runs as a single transaction: if anything fails, nothing is deleted.
-- ============================================================================
begin;
  delete from comments;       -- first: comments point at milestones. Replies and private emails go with them
  delete from submissions;
  delete from links;
  delete from notes;          -- includes every update and every private milestone note
  delete from decisions;      -- before stakeholders (a decision can name who raised it)
  delete from tasks;
  delete from meetings;
  delete from events;
  delete from milestones;     -- cascades success criteria and dependencies
  delete from stakeholders;   -- cascades memberships, partners and responsible-people rows; workstream leads become empty
commit;

-- What is left (milestones, stakeholders, comments, notes... should all say 0; workstreams should say 9 or your own count):
select 'milestones' as what, count(*) from milestones
union all select 'stakeholders', count(*) from stakeholders
union all select 'notes (updates and private)', count(*) from notes
union all select 'comments', count(*) from comments
union all select 'workstreams (kept)', count(*) from workstreams
union all select 'statuses (kept)', count(*) from statuses;
