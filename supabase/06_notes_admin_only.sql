-- ============================================================================
-- Make notes admin-only (except updates). Run this ONCE on a database that already ran an earlier 02_rls.sql;
-- a fresh setup gets the same rules from 02_rls.sql. Safe to re-run. Run it BEFORE adding real private notes.
-- ============================================================================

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
