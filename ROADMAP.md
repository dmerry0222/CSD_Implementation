# Roadmap

Ordered roughly by value. Nothing here is built unless marked done in `HANDOFF.md`.

## Before anything else

1. Confirm `06_notes_admin_only.sql` and `07_workstream_architecture.sql` are applied to the live database (checks are in `HANDOFF.md`). 06 is a privacy fix.
2. Confirm Dave can sign in as admin and edit (the admin row exists in `admins`).

## Next up (Dave's stated direction)

* **Comments: built, needs `12_comments.sql` (and optionally `13`) run in the Supabase SQL editor.** Possible follow-ups: an unanswered-count badge for the admin, showing a comment count on milestone/workstream pages, a "Comments" link where faculty already look (emails, meeting materials). Decided: comments are public and anonymous by default, email optional and never shown, replies public, private matters go by email; no redaction feature (hide or leave up).
* **Updates page** (`/updates`) exists as a log; admins can add an update ("+ Update"); editing and archiving existing ones is still to do.
* **Implementation Partners page** (`/partners`): built. Partners grouped inside/outside Suffolk; admins add (+ Person, + Group), edit and delete (archive) entries, and see a "Not shown on this page" list of non-partners such as leads. Needs `17_stakeholder_email_private.sql` before any email is entered. Not built: a lookup against the staff email list (skipped on purpose), a partner count or filter.
* **Workstream administration:** archive/restore is built; reordering is built too (left/right arrows on each card on the Workstreams page, admin only, renumbering `sort_order` 1..n); move milestones between workstreams is already a dropdown on the milestone page.

## Timeline

* List-view toggle: the same milestones collapsed to a plain chronological list (Dave asked for this as "stage 2").
* Timeline **events** can be added, edited and deleted from the UI (admin). Not built: dragging an event to a new date, descriptions or links on events, labels that avoid an expanded milestone cluster.
* Show who/what a cluster contains more richly; keyboard navigation for clusters; touch drag for admins.
* Optional cues (visual only, never automatic status changes): flag a milestone whose date has passed and is not Complete; warn when a milestone depends on something Blocked or Delayed.

## Milestone and task detail

* Responsible people for tasks and decisions (join tables `task_stakeholders`, `decision_stakeholders` exist; no UI).
* Meetings (tables exist; no UI): meetings linked to tasks, decisions, milestones, and attendees.
* Success criteria ordering (drag or arrows); task/decision lists sorted sensibly.
* Show decided/raised dates on decisions.

## Search

* Add people (once there is a page to open) and make results open the right place (partners -> that partner, not just the page).

## Hardening and launch

* Run `04_clear_sample.sql` once testing is done to remove invented data; add the real content. Replace the placeholder intro text in `pages/Home.tsx`.
* Deploy: build with `npx vite build` (base is `./`, hash routing); host on GitHub Pages; supply the Supabase URL and anon key at build time (CI secrets or a committed `.env.production`; both values are public by design).
* Security review: `is_suffolk_email()` is callable by anyone (can confirm whether an address is on the list); comments are rate-limited only globally (a flood can lock out real commenters briefly); confirm sign-ups are disabled in Supabase Auth so strangers cannot create accounts; consider an audit log of date changes.
* Accessibility pass: non-home pages have no `h1` (the breadcrumb's current crumb is the heading visually), dark-mode contrast check, keyboard path through timeline and forms, reduced motion.
* Narrow screens: the home page stacks; check the milestone page and workstream cards at phone width.
* Remove the pre-migration tolerance code listed in `HANDOFF.md` once every environment has 07.

## Engineering hygiene

* Add automated tests: Vitest for `lib/timeline/dates.ts` and `layout.ts` (pure and easy), Playwright (or the existing puppeteer approach, formalized) for the timeline interactions and the admin editing flows with write interception. A pglite-based SQL test for `supabase/` files.
* Generate `types/db.ts` from the schema (or keep a check that it matches).
* Resolve the three known lint warnings (React context exports, one effect that sets state).
* Consider a single migrations folder with numbered, idempotent files (already the convention) and a short "what's applied" note in `HANDOFF.md` each time one is added.
