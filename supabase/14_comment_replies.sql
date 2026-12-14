-- ============================================================================
-- Several public replies per comment. Run ONCE on a database that already has 12_comments.sql. Safe to re-run.
--
-- Adds comment_replies (visitors read them; only admins write). Any single reply already stored on a comment
-- (comments.reply / replied_on) is copied here, then those two columns are dropped. A removed reply is archived
-- (archived_on set), like everything else, so visitors stop seeing it.
-- ============================================================================

create table if not exists comment_replies (
  id            uuid primary key default gen_random_uuid(),
  created_on    timestamptz not null default now(),
  last_modified timestamptz not null default now(),
  archived_on   timestamptz,
  is_archived   boolean generated always as (archived_on is not null) stored,
  is_sample     boolean not null default false,
  comment_id    uuid not null references comments (id) on delete cascade,
  body          text not null check (char_length(body) between 1 and 5000)
);
create index if not exists comment_replies_comment_idx on comment_replies (comment_id, created_on);

drop trigger if exists touch on comment_replies;
create trigger touch before update on comment_replies for each row execute function touch_row();

alter table comment_replies enable row level security;
drop policy if exists "public read" on comment_replies;
drop policy if exists "admin write" on comment_replies;
-- visible unless archived, and only while the comment itself is visible (the subquery is subject to the comments policy)
create policy "public read" on comment_replies for select
  using ((archived_on is null and exists (select 1 from comments c where c.id = comment_replies.comment_id)) or is_admin());
create policy "admin write" on comment_replies for all using (is_admin()) with check (is_admin());

-- carry over the old single replies, then drop the old columns
do $$
begin
  if exists (select 1 from information_schema.columns where table_name = 'comments' and column_name = 'reply') then
    insert into comment_replies (comment_id, body, created_on, is_sample)
      select id, reply, coalesce(replied_on, created_on), is_sample from comments where reply is not null;
    alter table comments drop column reply, drop column replied_on;
  end if;
end $$;
