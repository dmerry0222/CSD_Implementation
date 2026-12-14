-- ============================================================================
-- Public comments. Run ONCE on a database that already has 01-11. Safe to re-run (it never drops the table).
--
--   comments        what visitors see: the comment, an optional display name, the admin's public reply, and what it is about.
--   comment_emails  the commenter's optional email. Admins only: visitors can neither read nor write it.
--   post_comment()  the ONLY way a visitor adds a comment (there is no insert policy on the tables). It checks the input,
--                   enforces a rate limit, and writes both tables, so the email can never end up in the public table.
--
-- (Replies live in comment_replies, added by 14_comment_replies.sql; 14 also removes the reply columns below.)
-- A hidden comment is an archived one (archived_on set): visitors do not see it or its reply; admins still do.
-- Not in 01_schema.sql / 02_rls.sql: for a fresh install run 01 to 12 in order.
-- ============================================================================

create table if not exists comments (
  id            uuid primary key default gen_random_uuid(),
  created_on    timestamptz not null default now(),
  last_modified timestamptz not null default now(),
  archived_on   timestamptz,
  is_archived   boolean generated always as (archived_on is not null) stored,
  is_sample     boolean not null default false,
  body          text not null check (char_length(body) between 1 and 5000),
  display_name  text check (display_name is null or char_length(display_name) between 1 and 60),   -- null = Anonymous
  milestone_id  uuid references milestones (id),     -- what the comment is about (both null = a general comment)
  workstream_id uuid references workstreams (id),
  reply         text check (reply is null or char_length(reply) between 1 and 5000),               -- the admin's public answer
  replied_on    timestamptz
);

create table if not exists comment_emails (
  comment_id uuid primary key references comments (id) on delete cascade,
  email      text not null check (char_length(email) between 3 and 254 and email like '%_@_%')
);

create index if not exists comments_created_idx on comments (created_on desc);

drop trigger if exists touch on comments;
create trigger touch before update on comments for each row execute function touch_row();

-- ------------------------------------------------------------------ row-level security
alter table comments enable row level security;
alter table comment_emails enable row level security;
drop policy if exists "public read" on comments;
drop policy if exists "admin write" on comments;
drop policy if exists "admin all" on comment_emails;
create policy "public read" on comments for select using (archived_on is null or is_admin());
create policy "admin write" on comments for all using (is_admin()) with check (is_admin());
create policy "admin all" on comment_emails for all using (is_admin()) with check (is_admin());

-- ------------------------------------------------------------------ the one way in
create or replace function post_comment(
  p_body text, p_name text default null, p_email text default null,
  p_milestone uuid default null, p_workstream uuid default null
) returns void language plpgsql security definer set search_path = public as $$
declare
  v_body  text := btrim(coalesce(p_body, ''));
  v_name  text := nullif(btrim(coalesce(p_name, '')), '');
  v_email text := nullif(btrim(coalesce(p_email, '')), '');
  v_id    uuid;
begin
  if char_length(v_body) = 0 then raise exception 'Please write a comment first.'; end if;
  if char_length(v_body) > 5000 then raise exception 'That comment is too long (5,000 characters at most).'; end if;
  if v_name is not null and char_length(v_name) > 60 then raise exception 'Names can be 60 characters at most.'; end if;
  if v_email is not null and (char_length(v_email) > 254 or v_email not like '%_@_%') then raise exception 'That email address does not look right.'; end if;

  -- Rate limit (across everyone, since visitors are anonymous): at most 10 in 10 minutes and 40 in an hour.
  if (select count(*) from comments where created_on > now() - interval '10 minutes') >= 10
     or (select count(*) from comments where created_on > now() - interval '1 hour') >= 40 then
    raise exception 'Many comments are coming in right now. Please try again in a few minutes.';
  end if;

  insert into comments (body, display_name, milestone_id, workstream_id)
  values (v_body, v_name, p_milestone, p_workstream) returning id into v_id;
  if v_email is not null then insert into comment_emails (comment_id, email) values (v_id, v_email); end if;
end $$;

revoke all on function post_comment(text, text, text, uuid, uuid) from public;
grant execute on function post_comment(text, text, text, uuid, uuid) to anon, authenticated;
