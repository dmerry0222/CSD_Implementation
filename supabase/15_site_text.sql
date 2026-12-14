-- ============================================================================
-- Editable page text (the home page intro heading and body). Run ONCE on a database that already has 01-14. Safe to re-run.
-- Visitors read it; only admins write. A missing row means the page shows its built-in default text.
-- Keys used by the site: intro_heading, intro_body (paragraphs separated by a blank line).
-- ============================================================================

create table if not exists site_text (
  key           text primary key,
  value         text not null,
  last_modified timestamptz not null default now()
);

drop trigger if exists touch on site_text;
create trigger touch before update on site_text for each row execute function touch_row();

alter table site_text enable row level security;
drop policy if exists "public read" on site_text;
drop policy if exists "admin write" on site_text;
create policy "public read" on site_text for select using (true);
create policy "admin write" on site_text for all using (is_admin()) with check (is_admin());
