-- ============================================================================
-- CSD Implementation 2: row-level security
--   * Everyone (signed out included) can READ active content. Admins also see archived rows.
--   * Only admins can WRITE content.
--   * notes: visitors see ONLY notes flagged is_update (the home-page updates); every other note is admin-only.
--   * submissions: anyone can INSERT a row if the email is on the Suffolk list; only admins can read/change.
--   * org_emails / admins: no public access at all (is_suffolk_email() is the only door).
-- Run after 01_schema.sql. Safe to re-run.
-- ============================================================================

do $$
declare t text;
begin
  -- content tables that carry archived_on
  foreach t in array array[
    'workstreams','statuses','stakeholders','milestones','success_criteria','meetings',
    'tasks','decisions','events'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "public read" on %I', t);
    execute format('drop policy if exists "admin write" on %I', t);
    execute format('create policy "public read" on %I for select using (archived_on is null or is_admin())', t);
    execute format('create policy "admin write" on %I for all using (is_admin()) with check (is_admin())', t);
  end loop;

  -- join tables (no archive flag)
  foreach t in array array[
    'stakeholder_memberships','milestone_dependencies','meeting_stakeholders','meeting_milestones',
    'task_stakeholders','decision_stakeholders','workstream_partners'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "public read" on %I', t);
    execute format('drop policy if exists "admin write" on %I', t);
    execute format('create policy "public read" on %I for select using (true)', t);
    execute format('create policy "admin write" on %I for all using (is_admin()) with check (is_admin())', t);
  end loop;
end $$;

-- notes: visitors read ONLY notes flagged is_update (they feed the home-page update). All other notes, such as the
-- private notes on a milestone page, are visible to admins only. Writes are admin-only.
alter table notes enable row level security;
drop policy if exists "public read" on notes;
drop policy if exists "admin write" on notes;
create policy "public read" on notes for select using ((is_update and archived_on is null) or is_admin());
create policy "admin write" on notes for all using (is_admin()) with check (is_admin());

-- links: public unless attached to a note the visitor cannot see (the subquery is itself subject to the notes policy above).
alter table links enable row level security;
drop policy if exists "public read" on links;
drop policy if exists "admin write" on links;
create policy "public read" on links for select
  using ((archived_on is null and (note_id is null or exists (select 1 from notes n where n.id = links.note_id))) or is_admin());
create policy "admin write" on links for all using (is_admin()) with check (is_admin());

-- submissions
alter table submissions enable row level security;
drop policy if exists "anyone can submit" on submissions;
drop policy if exists "admin all" on submissions;
create policy "anyone can submit" on submissions for insert
  with check (is_suffolk_email(email) and state = 'new' and archived_on is null and is_sample = false);
create policy "admin all" on submissions for all using (is_admin()) with check (is_admin());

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

-- private tables: RLS on, no policies = no access (security-definer functions bypass this)
alter table org_emails enable row level security;
alter table admins     enable row level security;

-- grants: Supabase gives anon/authenticated table access by default; RLS above does the restricting.
grant execute on function is_suffolk_email(text) to anon, authenticated;
grant execute on function is_admin() to anon, authenticated;
