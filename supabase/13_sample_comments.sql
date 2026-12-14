-- ============================================================================
-- A few invented comments (is_sample = true) so the Comments page has something to show while you build.
-- Run after 12_comments.sql and 14_comment_replies.sql. Safe to re-run: it replaces only the sample comments, never real ones.
-- 04_clear_sample.sql removes them at launch.
-- ============================================================================
delete from comments where is_sample;   -- their replies go with them

insert into comments (id, is_sample, created_on, body, display_name, workstream_id) values
  ('bb000000-0000-4000-8000-000000000001', true, now() - interval '9 days', 'Will there be a way to see how the learning outcomes map to courses that already exist?', null,
   (select id from workstreams where name = 'Curriculum & Instruction')),
  ('bb000000-0000-4000-8000-000000000002', true, now() - interval '4 days', 'I teach a section of a related course and would like to help pilot this. Who should I talk to?', 'A faculty member', null),
  ('bb000000-0000-4000-8000-000000000003', true, now() - interval '1 day', 'Is there a plan for how transfer students will meet the requirement?', null, null);

insert into comment_replies (is_sample, comment_id, body, created_on) values
  (true, 'bb000000-0000-4000-8000-000000000001', 'Thanks for this suggestion. We will look into it.', now() - interval '8 days'),
  (true, 'bb000000-0000-4000-8000-000000000001', 'Update: a mapping view is now planned and will be linked from the Curriculum & Instruction workstream.', now() - interval '2 days');
