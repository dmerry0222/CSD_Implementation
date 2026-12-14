-- ============================================================================
-- Archiving workstreams: milestones of an archived workstream (and milestones with no workstream) become invisible to visitors.
-- Run this ONCE on a database that already has 01-08. Safe to re-run. It changes access rules only; no data is touched.
-- Archiving itself needs no schema change: it sets workstreams.archived_on, like every other archived row.
-- ============================================================================

-- ------------------------------------------------ archived workstreams hide their milestones from visitors
-- A milestone is visible to visitors only if it belongs to a workstream that is not archived. Milestones with no workstream
-- ("Unassigned") are therefore admin-only too. Everything attached to a milestone follows it: the subqueries below are themselves
-- subject to the milestones policy. Admins still see everything.
drop policy if exists "public read" on milestones;
create policy "public read" on milestones for select using (
  is_admin()
  or (archived_on is null and exists (select 1 from workstreams w where w.id = milestones.workstream_id and w.archived_on is null))
);

do $$
declare t text;
begin
  foreach t in array array['success_criteria','tasks','decisions'] loop
    execute format('drop policy if exists "public read" on %I', t);
    execute format('create policy "public read" on %I for select using ((archived_on is null and (milestone_id is null or exists (select 1 from milestones m where m.id = %I.milestone_id))) or is_admin())', t, t);
  end loop;
end $$;

drop policy if exists "public read" on notes;
create policy "public read" on notes for select using (
  (is_update and archived_on is null and (milestone_id is null or exists (select 1 from milestones m where m.id = notes.milestone_id)))
  or is_admin()
);

drop policy if exists "public read" on links;
create policy "public read" on links for select using (
  (archived_on is null
    and (note_id is null or exists (select 1 from notes n where n.id = links.note_id))
    and (milestone_id is null or exists (select 1 from milestones m where m.id = links.milestone_id)))
  or is_admin()
);

drop policy if exists "public read" on milestone_dependencies;
create policy "public read" on milestone_dependencies for select using (
  is_admin()
  or (exists (select 1 from milestones m where m.id = milestone_dependencies.milestone_id)
      and exists (select 1 from milestones m where m.id = milestone_dependencies.depends_on_id))
);
