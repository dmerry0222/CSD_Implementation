-- ============================================================================
-- Success criteria get a "met on" date, like tasks have a completed date. Run ONCE on a database that already has 01-10.
-- Safe to re-run. Criteria already marked met are given the date they were last changed.
-- ============================================================================

alter table success_criteria add column if not exists met_on date;
-- criteria already marked met get the date they were last changed (the best date available)
update success_criteria set met_on = last_modified::date where is_met and met_on is null;
