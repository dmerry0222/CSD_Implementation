-- ============================================================================
-- CSD Implementation 2: keep stakeholder emails private
-- The stakeholders table is readable by everyone (that is how leads and partners show on the site), which would
-- also expose its email column through the API. This lets visitors read every column EXCEPT email. Signed-in
-- admins keep full access. Run before entering any email on the Partners page. Safe to re-run.
-- If you ever add a column to stakeholders that visitors should see, grant it to anon the same way.
-- ============================================================================

revoke select on stakeholders from anon;
grant select (id, created_on, last_modified, archived_on, is_archived, is_sample, type, name, title, description, url, is_partner, partner_kind)
  on stakeholders to anon;
