# CSD Implementation 2

Implementation site for Career Strategy & Design: a header, a home page (text and calls to action on the
left, a vertical milestone timeline on the right), and a Supabase database behind it. It reuses the
Blueprint look from `../CSD_Implementation` (tokens, shell, workstream palette) and starts everything else fresh.

```
supabase/   SQL you run in the Supabase SQL editor (see below)
scripts/    generators for the seed and org-email SQL
app/        the site (Vite + React + TypeScript + Blueprint)
```

## 1. Set up the database (DaveOS Supabase project)

Run these in the SQL editor, in order:

| File | What it does | Re-runnable? |
|------|--------------|--------------|
| `01_schema.sql` | tables, constraints, triggers, the 5 statuses, the 9 workstreams | yes (drops and recreates its own tables, so **it erases data**) |
| `02_rls.sql` | public read, admin-only write, submissions rules | yes |
| `03_seed_sample.sql` | invented sample data, all flagged `is_sample` | yes |
| `07_workstream_architecture.sql` | workstream **lead** and **partners**, and a milestone **completed date**. **Run once on an existing database**; a fresh setup gets it from `01_schema.sql` | yes |
| `06_notes_admin_only.sql` | makes notes admin-only (except updates). **Run once on an existing database**; a fresh setup gets it from `02_rls.sql` | yes |
| `05_org_emails.sql` | loads the 2,081 valid Suffolk addresses (private table) | yes |
| `04_clear_sample.sql` | **removes all sample data** when development is done | yes |

Then make yourself an admin: create a user in Authentication, and run

```sql
insert into admins (user_id) select id from auth.users where email = 'YOUR_EMAIL';
```

## 2. Connect the site

Copy `app/.env.example` to `app/.env` and fill in the project URL and **anon** key (Project Settings, API).
The anon key is meant to be public. Never put the service-role key in this project.

```
cd app
npm install
npm run dev      # http://localhost:5173
npm run build    # static files in app/dist, deployable to GitHub Pages
```

Routing uses hashes (`/#/milestone/<id>`), so it works on any static host.

## Rules the database enforces

* Milestones fall on weekdays only.
* A milestone must be dated strictly after everything it depends on (this also rules out cycles).
* A milestone lead must be a person; a person can belong only to units/groups.
* Notes, files and links attach to at most one parent (real foreign keys).
* Visitors add public comments through `post_comment()` (anonymous by default; an optional email is stored admin-only and never shown). The older `submissions` table (Suffolk email required) is no longer used.
* Rows are archived (`archived_on`), not deleted. Visitors never see archived rows.

## Refreshing generated files

```
node scripts/build-seed.mjs                       # edit the data inside, then re-run
node scripts/build-org-emails.mjs path/to/Office365_OrgChart.csv
```

The seed generator refuses to write data that breaks the weekday or dependency rules.

## Known limits

* Anyone can type a colleague's email on a form; the check proves the address exists, not that the sender owns it.
* `is_suffolk_email()` can be called by anyone, so it can be used to test whether a given address is on the list.
* Comments are rate-limited across all visitors (10 per 10 minutes, 40 per hour); there is no per-person limit.

## Timeline (home page, right half)

* Zoom Month / Term / Year; Jump to Today or any term; filter by workstream; search milestones.
* Milestones closer together than one card height (always true for same-day milestones) collapse into a cluster marker; click it to expand a stack. Zooming in splits clusters.
* The plus button opens a spotlight: other milestones fade out, a "Depends on" card sits above and "Required for" below. Esc or X closes it. "Open Milestone Details" opens `/#/milestone/<id>` in the same tab (read-only for now); its Back link returns to the timeline with that milestone still focused.
* Admins (signed in, listed in `admins`) can drag a diamond to a new weekday. It snaps to weekdays, shows the date beside the cursor, and stops at the day after everything it depends on / the day before everything that requires it. The database enforces the same rule.
* Sign in from the gear (top right of the header) with a Supabase Auth email + password.
* Do not add the `lucide-react` package: importing it makes the Vite dev server pre-bundle ~1,700 icons and hang on startup. `src/components/icons.tsx` holds the few icons in use as inline SVG.

## Layout and navigation

* No sidebar. Every page has the same header: blue logo plus title and subtitle (click either to go home), then icons for Updates, Milestones, and Implementation Partners, a search icon (opens a site-wide search of pages, workstreams, milestones, tasks, decisions, and partners; notes are not searched), and a settings gear (dark mode, sign in/out).
* The home page is split 50/50: header and text on the left, the timeline running top to bottom on the right. Other pages show a back link, then the page heading, then content.
* Timeline view state (zoom, workstream filter, search text, focused milestone) is stored in the URL, e.g. `/#/?z=month&ws=<id>&q=rubric&m=<id>`.
* The timeline controls stay on one row; below about 560px of panel width the dropdowns show icons only.

## Workstream icons

Each workstream has a color (`hex_code`) and a Lucide icon name (`lucide_icon`). Icons come from the `lucide-static` package as raw SVG
files listed in `app/src/components/WorkstreamIcon.tsx`. To use a new icon, add one import line and one map entry there (an unknown
name shows a plain circle). Still do not install or import `lucide-react`.

## Milestone page (editing and private notes)

* `/#/milestone/<id>` shows a milestone to everyone. Signed-in admins see the same page as a form: name, date (weekdays only), status, workstream, lead, description, dependencies (only milestones whose dates make the link valid are offered), success criteria, tasks, decisions and open questions (Mark decided / Reopen), files and links, and an Archive button. Text saves when you leave a field or press Enter.
* Admins also get a **Notes** section. Notes are rows in the `notes` table with `is_update = false`. Visitors never receive them: row-level security returns only `is_update = true` notes to anyone who is not an admin, so this is enforced by the database, not just hidden by the page.
* Removing something archives it (`archived_on`); it is not deleted. Dependencies are the exception and are deleted.
* Not editable yet: who is responsible for a task or decision, meetings, and adding brand-new milestones.

## Milestone page behavior notes

* Visitors and admins see the same layout; for an admin each value is click-to-edit, sections get outlined "+ Task"-style buttons that reveal a field, and a private Notes log appears (one text field, newest first; Enter or the paper plane sends, Shift+Enter makes a new line).
* Real admins can preview the visitor view with the "View as visitor" switch on the milestone page or in the gear menu. The choice is remembered for the browser session.
* Dependencies: a prerequisite must be dated strictly before the milestone and a dependent strictly after. The "+ Prerequisite" / "+ Dependent" buttons are disabled, with a tooltip, when no milestone fits (for example, nothing can come before the earliest milestone).
* Dates: a milestone has one date (its target). A task has a due date and a completed date; visitors see only the one that applies (due while open, completed once done).

## Site structure: workstreams own milestones

* Header icons: **Workstreams**, Updates, Implementation Partners, search, settings. (`/#/milestones` redirects to Workstreams.)
* `/#/workstreams` shows every workstream (colored icon, name, Lead, Partners, description) with a collapsible **Milestones (done/total)** list. Admins get **+ Workstream** (name, description, color, icon) and a **+ Milestone** button on each workstream (it creates a Not-started milestone dated today or the next weekday, then opens its page).
* `/#/workstreams/<id>` is a workstream's own page: admins edit name, lead, partners, description, color and icon; the milestone list is always open.
* `/#/milestone/<id>` keeps one stable address per milestone. Its breadcrumb is **Home > Workstreams > Workstream > Milestone**; Home returns to the timeline with the milestone focused.
* **Partners** = the offices, units, and groups doing the work (not individual people). Each workstream has one **Lead** (a person).
* Dates: a milestone has a target date and, once Complete, a completed date. The timeline always plots the **target** date. Visitors see the completed date when a milestone is Complete, and the target date until then. Marking a milestone Complete records today as its completed date; leaving Complete clears it.
