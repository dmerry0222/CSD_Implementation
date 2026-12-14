-- ============================================================================
-- Extra workstream icons: Lucide icons an admin adds from the icon picker (name + the icon's SVG text).
-- Run this ONCE on a database that already has 01-07. Safe to re-run. It adds one table; no data is touched.
-- ============================================================================

create table if not exists icons (
  name       text primary key,
  svg        text not null check (svg like '<svg%'),
  created_on timestamptz not null default now()
);

alter table icons enable row level security;
drop policy if exists "public read" on icons;
drop policy if exists "admin write" on icons;
create policy "public read" on icons for select using (true);
create policy "admin write" on icons for all using (is_admin()) with check (is_admin());
