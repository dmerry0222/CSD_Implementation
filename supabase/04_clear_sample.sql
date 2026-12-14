-- ============================================================================
-- Remove ALL invented test data (everything flagged is_sample = true), keeping:
--   * the five statuses and nine workstreams
--   * org_emails, admins, and any real rows you added yourself
-- Join-table rows and child rows go with their parents (ON DELETE CASCADE).
-- Run this once site development is done. It is safe to run repeatedly.
-- ============================================================================
begin;
  delete from submissions  where is_sample;
  delete from comments     where is_sample;   -- needs 12_comments.sql applied (cascades their emails)
  delete from links        where is_sample;
  delete from notes        where is_sample;
  delete from decisions    where is_sample;
  delete from tasks        where is_sample;
  delete from meetings     where is_sample;
  delete from events       where is_sample;
  delete from milestones   where is_sample;   -- cascades success_criteria and dependencies
  delete from stakeholders where is_sample;   -- cascades memberships and join rows
commit;
