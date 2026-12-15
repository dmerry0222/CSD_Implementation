# Handoff: CSD Implementation 2

Written for a Claude Code session (or a person) opening this folder cold. Status as of 2026-12-13.

## What this is

A public site tracking the implementation of Suffolk's Career Strategy & Design shared Gen Ed requirement. Visitors see a home page (intro, three recent updates, and a vertical milestone timeline) plus Workstreams and milestone pages. Dave (the owner, an admin) edits content directly on the pages. Data lives in Supabase (the DaveOS project); the site is a static front end (Vite + React + TypeScript + Blueprint 6) meant to be hosted on GitHub Pages. It replaces an earlier site in `../CSD_Implementation`; only that site's Blueprint look (tokens and shell) was carried over.

## Run it

```
cd app
npm install            # first time; slow
npm run dev            # http://localhost:5173 ; first page load takes ~30 s while Vite pre-bundles
npx tsc -b             # type-check (must stay clean)
npx vite build         # production build into app/dist
npx oxlint             # lint (a few style warnings are known and fine)
```

`app/.env` needs `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (see `.env.example`; both are safe to be public). Restart `npm run dev` after editing it. With them blank the site shows "Not connected".

Windows. Shell is PowerShell or Git Bash: use `Remove-Item`, not `rmdir /s /q`, in PowerShell.

## Database state (verify before assuming)

SQL files in `supabase/`, run by hand in the Supabase SQL editor:

| File | Purpose | Safe to re-run? |
|---|---|---|
| `01_schema.sql` | tables, constraints, triggers, 5 statuses, 9 workstreams | **No: drops and recreates tables (erases data)** |
| `02_rls.sql` | row-level security | yes |
| `03_seed_sample.sql` | invented sample data (`is_sample = true`) | re-runnable, but **resets sample rows to the originals** |
| `04_clear_sample.sql` | deletes all sample data | yes; **only for end of testing / before launch** |
| `05_org_emails.sql` | 2,081 valid Suffolk emails (private table) for form validation | yes |
| `06_notes_admin_only.sql` | notes visible to visitors only if `is_update` | yes |
| `07_workstream_architecture.sql` | workstream lead + partners, milestone `completed_on` | yes |
| `09_archive_workstreams.sql` | milestones of archived workstreams (and ones with no workstream) hidden from visitors by RLS; also folded into `02_rls.sql` | yes |
| `10_task_dates.sql` | task due date must be on/before its milestone's target (and the target can't move before a task's due date); `success_criteria.description`; also appended to `01_schema.sql` | yes |
| `12_comments.sql` | public comments: `comments`, private `comment_emails`, and the `post_comment()` function (the only way a visitor adds one; rate-limited). **Not yet applied to the live database as of 2026-12-13** (the Comments page shows "not available yet" until it is) | yes |
| `14_comment_replies.sql` | several public replies per comment: `comment_replies` table; copies any old single reply from `comments.reply` and drops those columns. Run after 12, before 13. **Not yet applied to the live database as of 2026-12-13** (until it is, the Comments page works but shows no replies and admins cannot add them) | yes |
| `15_site_text.sql` | `site_text` (key, value): editable page text, currently the home intro (`intro_heading`, `intro_body`). Public read, admin write. **Not yet applied to the live database as of 2026-12-13**: until it is, admins' intro edits fail with an error toast and the page shows its built-in text | yes |
| `13_sample_comments.sql` | three invented comments (`is_sample`); `04_clear_sample.sql` removes them | re-runnable, replaces only sample comments |
| `16_clear_all_content.sql` | **launch reset**: deletes ALL content (sample or not): milestones and everything under them, updates, comments, stakeholders, meetings, events. Keeps statuses, the workstreams, admins, org_emails, icons, site_text. Irreversible; run once, deliberately. Prefer this to 04 (which only removes `is_sample` rows). | yes |
| `17_stakeholder_email_private.sql` | Visitors can read every `stakeholders` column except `email` (column-level grant; admins unaffected). Run before entering emails on the Partners page. Because of it the app selects an explicit column list for stakeholders (`PEOPLE_COLS` in `useTimelineData.ts`); never `select('*')` on that table for visitors. Safe to re-run. |
| `08_icons.sql` | `icons` table: Lucide icons an admin adds from the picker (name + SVG) | yes |

On 2026-12-13 a check with the anon key showed **06 and 07 had NOT yet been applied** to the live database (visitors could read 3 private notes; `workstream_partners` returned 404). Dave was told to run them. Re-check:

```
# from app/ , with .env loaded: private notes visible to a signed-out visitor should be 0 after 06
curl -s "$VITE_SUPABASE_URL/rest/v1/notes?select=is_update&archived_on=is.null" -H "apikey: $VITE_SUPABASE_ANON_KEY" -H "Authorization: Bearer $VITE_SUPABASE_ANON_KEY"
# should be 200, not 404, after 07
curl -s -o /dev/null -w "%{http_code}" "$VITE_SUPABASE_URL/rest/v1/workstream_partners?select=*&limit=1" -H "apikey: $VITE_SUPABASE_ANON_KEY" -H "Authorization: Bearer $VITE_SUPABASE_ANON_KEY"
```

Dave has been editing the live sample milestones (dates, descriptions). Treat live data as his.

**Admin:** a Supabase Auth user (email + password) whose id is in the `admins` table. Sign in from the gear menu in the header. Admin is enforced by the database (`is_admin()` in RLS), not just by the UI.

### Data model (all content tables: `id uuid`, `created_on`, `last_modified`, `archived_on` (null = active), `is_archived`, `is_sample`)

* `workstreams` (name, description, `hex_code`, `lucide_icon`, `sort_order`, `lead_id` -> person) and `workstream_partners` (workstream, stakeholder; units/groups only).
* `milestones` (name, description, `workstream_id`, `lead_id`, `status_id`, `on_date` = **target date**, `completed_on`, `sort_order`), `milestone_dependencies` (stored once: `milestone_id` depends on `depends_on_id`; "Required for" is the reverse), `success_criteria`.
* `statuses`: Not started (gray), In progress (blue), Delayed (yellow), Blocked (red), Complete (green). Status is **set by hand**; nothing computes it.
* `stakeholders` (type person | unit | group; title/email only for people; `is_partner`, `partner_kind`), `stakeholder_memberships`.
* `tasks` (`due_on`, `is_complete`, `completed_on`), `decisions` (`is_decided` false = an open question; `raised_on`, `decided_on`, `outcome`), `meetings` + join tables (schema only, no UI yet), `notes` (`is_update` true = public home-page update; false = private admin note on a milestone), `links` ("Files and Links"), `events` (neutral dots on the timeline), `submissions` (older design: email required, admin-only read; **unused now**, comments use `comments` below), `comments` (public: body, optional `display_name`, optional `milestone_id`/`workstream_id`; **hidden = archived**) `comment_replies` (the admin's public replies, several per comment; removing one archives it) and `comment_emails` (admin-only; the commenter's optional email, never shown), `org_emails` (private), `admins`.

Rules the database enforces (don't duplicate them loosely in the UI; the UI mirrors them for friendliness): milestones fall on **weekdays only**; a milestone is dated **strictly after everything it depends on** (also rules out cycles); leads must be people; partners must not be people; notes/links/etc. attach to at most one parent; rows are **archived, not deleted** (except dependency and partner join rows); visitors never see archived rows or private notes; visitors add comments only through `post_comment()` (no insert policy exists; max 10 per 10 minutes and 40 per hour across everyone), and the commenter's email lives in an admin-only table so a public read can never return it.

## Front end map (`app/src`)

* `main.tsx`, `App.tsx`: providers (react-query, `HashRouter`, auth) and routes: `/` home, `/workstreams`, `/workstreams/:id`, `/milestone/:id`, `/updates`, `/comments` (not in the menu on purpose: reached from the home page's "Comments Page" button, search, or a breadcrumb), a stub for `/partners`. Hash routing so it works on GitHub Pages.
* `shell/`: `Header` (title row: logo/title, search, gear; below it a button menu: Home, Workstreams, Implementation Partners, Updates, Curriculum (external, new tab)), `GlobalSearch`, `PageFrame` (header + Blueprint `Breadcrumbs`, used by every non-home page), `toaster`.
* `pages/`: `Home` (intro, Updates list, Comments placeholder, and the timeline on the right half), `Workstreams`, `WorkstreamPage`, `MilestoneDetails`.
* `features/timeline/`: `Timeline.tsx` (everything: zoom, filter, search, clustering, focus mode, admin drag, URL state), `Rail.tsx` (sticky term/month headers + date numbers), `FocusPanel`, `Pieces`, `Dropdown`. Pure logic in `lib/timeline/dates.ts` (weekday math, terms) and `layout.ts` (clustering, drag window, geometry constants).
* `features/milestone/`: `Inline.tsx` (click-to-edit text/select/date that looks like view text), `Sections.tsx` (criteria, tasks, decisions/questions, links, dependencies, private notes; outlined "+ Thing" buttons reveal a field).
* `features/comments/`: `CommentForm` (one text box, optional name and email, a Preview step showing exactly how it will appear, then Post; a hidden `website` field is the bot trap), `CommentDialog` (the form in a modal, opened by the "Share a Comment" header button, shown on every page except home), `CommentView`, `context.ts` (what the page being viewed is about: the pill reads "Commenting on: Workstream › Milestone" and can be cleared). Admins get a "+ Update" button on the Updates page (`features/updates/UpdateDialog.tsx`: title, date, text; saves a note with `is_update`); the same dialog edits an update (admin "Edit update" button above its text on the Updates page) and has a two-click Delete that archives it. The home intro heading and body are click-to-edit for admins (`useSiteText`, `site_text` table; a blank line in the body starts a new paragraph; the defaults live in `pages/Home.tsx`). The space around the home page's hairline dividers is the CSS variable `--home-rule-gap`.
* `pages/Comments.tsx` mirrors Updates (list + reading pane, search, date range, All/Unanswered/Answered); admins also reply, hide/show, and see the private email. `hooks/useComments.ts`.
* `components/ShortDateInput.tsx`: typed m/d/yy box plus a calendar button that opens the browser's own date picker (hidden native `<input type="date">`, no date-picker dependency). Used by the Updates and Comments filters, which stay on one row.
* Timeline events (key dates that are not milestones): a dot on the line with its name and short date written beside it, starting at the card column (`CARD_X`), no card, not interactive for visitors. Labels slide down past any milestone card or earlier label they would cover (`placeEvents` in `lib/timeline/layout.ts`; the dot stays on the true date). Admins get a "+ Event" button in the timeline toolbar; clicking an event's dot or label opens `EventDialog` (label, date, Delete = archive, two clicks). `events.description` and `events.url` still exist but are unused. Events are hidden while a milestone is in focus.
* Workstreams page: cards are ordered by `workstreams.sort_order`; admins get left/right arrows on each card that renumber the list 1..n. "Expand all" / "Collapse all" buttons sit on the breadcrumb row. An admin previewing as a visitor sees an amber "Viewing as visitor" button in the header (click to go back).
* `features/workstream/`: `MilestonesPanel` (done/total list with "+ Milestone"), `WorkstreamInfo` (lead, partners, description), `WorkstreamDialog` (create / color + icon).
* `hooks/`: `useAuth` (session, `isAdmin`, `realAdmin`, view-as-visitor switch), `useTimelineData` (fetches all content once; partners tolerant of a missing table), `useLatestUpdate` (`useRecentUpdates`), `useMilestoneNotes`.
* `lib/`: `supabase.ts` (client; null if env missing), `useWrite.ts` (`useWrite` runs a write, toasts the database's error message, refreshes data; `useCreate` inserts and returns the id).
* Icon picker: `WorkstreamDialog` searches `src/data/lucide-index.json` (names + tags only; regenerate with `node scripts/build-icon-index.mjs`), and Add fetches that one SVG from jsDelivr, cleans it (`lib/svg.ts`) and saves it to `icons`. `useExtraIcons` in `WorkstreamIcon.tsx` loads them; needs 08 applied.
* `types/db.ts`: row types, hand-maintained to match the SQL.
* `styles/`: `tokens.css` (+ `tokens/tokens.ts`, which writes Blueprint variables at runtime), `app.css`, `timeline.css`. The interface runs at **90% scale** via CSS `zoom`.

## Behavior decisions already made (keep unless Dave changes them)

* **Archiving a workstream** (button at the bottom of its page; restore from the Workstreams page) keeps its milestones linked to it but hides them from visitors. Milestones whose workstream is archived, or that have none, form the admin-only **Unassigned** card on the Workstreams page (absent when empty). `useTimelineData` also filters these (and their tasks, etc.) out while an admin previews as a visitor; real visitors are protected by RLS (09).

* Timeline is **proportional** (px per weekday: month 46, term 22, year 6), weekdays only, terms = Spring (Jan-Apr), Summer (May-Aug), Fall (Sep-Dec). Milestones closer than one card height, including same-day ones, **cluster** into a stacked-diamond marker that expands into a bracketed stack. Completed milestones stay plotted at their **target** date; visitors see the completed date as text once Complete.
* **Click a card to focus** it (spotlight: others fade, "Depends on" above, "Required for" below, diamond locked to the title's first line); **click outside, X, or Esc closes**. Elements that count as "inside" carry `data-tl-keep`.
* Timeline view state lives in the URL query: `#/?z=month|year&ws=<id>&m=<milestoneId>`. `patch()` in `Timeline.tsx` chains updates through a ref (several URL changes can happen before a re-render).
* Admin: drag a diamond to reschedule (snaps to weekdays, clamped by dependencies, auto-scrolls). "View as visitor" (gear menu or milestone page) previews the public view and hides all edit controls.
* On the milestone page every criterion, task, question and decision is a clickable row that opens `ItemDialog` (description, status, dates, responsible people; editable by admins, read-only for visitors). Rows themselves are not editable inline. Visitors see task/criterion checkboxes as non-interactive (`.ro-check`). Open questions are listed before decisions (page and focus card).
* Milestone page for admins looks like the view page; values become click-to-edit; sections have outlined "+ Task"-style buttons; **Notes** is a private log (single text field with a send icon, newest first).
* "Partners" means the offices/units/groups doing the work in a workstream (same concept as the Implementation Partners page). Each workstream has one Lead (a person).
* Workstream icon + color identify a workstream (accent colors on cards were removed; the icon carries the color). The nine identity colors: Cobalt #2865CC, Antique Gold #B18412, Cerulean #149AC5, Burnt Orange #C56525, Turquoise #008F9E, Royal Amethyst #843DB5, Deep Peacock #006B68, Deep Raspberry #B83265, Midnight Indigo #39306D. Status colors are separate and must never reuse these.
* Global search covers pages, workstreams, milestones, tasks, decisions/questions, and partners. Notes are deliberately not searched. People are not searched yet (no page for them).

## Deploy (GitHub Pages)

`.github/workflows/deploy.yml` builds `app/` (`npm ci`, `npm run build` = type-check + bundle) and publishes `app/dist` to GitHub Pages on every push to `main` (or by hand from the Actions tab). One-time setup in the GitHub repo: (1) Settings > Secrets and variables > Actions > **New repository secret**, twice: `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (same values as `app/.env`; both are public by design; never the service-role key); (2) Settings > Pages > Build and deployment > Source: **GitHub Actions**. The site then lives at `https://dmerry0222.github.io/CSD_Implementation/` (hash routing and `base: './'` make the subfolder work). Without the secrets the deployed site says "Not connected". The staff email list (`supabase/05_org_emails.sql`) is gitignored on purpose; regenerate it with `scripts/build-org-emails.mjs`.

## Gotchas (each one bit us)

* **`lucide-react` hangs the dev server** (pre-bundles ~1,700 icons). Use `lucide-static` raw SVGs; add an import + map entry in `WorkstreamIcon.tsx`. Inline SVG for a few UI icons is in `components/icons.tsx`.
* **CSS `zoom` (90%) skews mouse math.** Mouse coordinates are screen pixels; layout math is CSS pixels. The drag code calibrates with `getBoundingClientRect().height / offsetHeight`; do the same for any new pointer math, and divide `100vh` by `--tk-ui-scale`.
* `String.replace()` treats `$$` specially. When generating SQL that contains `$$` (function bodies), use slicing or a replacer function, not a replacement string.
* Blueprint renders the breadcrumb "Home" as a `<button>`, not `<a>`; style `button.bp6-breadcrumb`.
* Native `<input type="date">` fires change on every keystroke, so `InlineDate` commits on blur/Enter only.
* Pre-migration tolerance: the app reads `lead_id`, `completed_on`, and `workstream_partners` defensively (`'completed_on' in m`, optional types, partners fetch ignoring errors) so it kept working before 07 was applied. Once 07 is confirmed everywhere, those guards can be simplified.
* `useSearchParams` setters do not chain between renders; use the `patch()` helper pattern.
* Changing a file with a script that truncates then writes can leave Vite's dev server serving an empty module ("does not provide an export named ..."); `touch` the file to fix it.
* Never leave a Vite dev server running that you started; stop it by PID (`netstat -ano | grep :PORT`, then `taskkill //PID n //F`) unless Dave asked for it to stay up. If a second server errors with "Found another Vite dev process", an old one is still running.

## Testing

There is **no automated test suite in the repo yet** (see roadmap). Past verification was done with throwaway scripts using `puppeteer-core` driving the installed Chrome (`C:/Program Files/Google/Chrome/Application/chrome.exe`, headless) against the dev server:

* `page.setRequestInterception(true)`: answer every `POST/PATCH/DELETE` to `/rest/v1/` locally (and record it) so the live database is never written; answer `/rpc/is_admin` with `true`; for an admin session, seed `localStorage["sb-<project-ref>-auth-token"]` with a fake unexpired session and rewrite the `Authorization` header on read requests to the anon key; mock `GET workstream_partners` / `notes` as needed.
* For SQL, `@electric-sql/pglite` (in-process Postgres) with a tiny stub of Supabase's `auth.uid()` and `anon`/`authenticated` roles validated every file in `supabase/` (fresh install, migration on an old-shaped DB, RLS as anon / admin / non-admin).
* Generators: `node scripts/build-seed.mjs` (rewrites `03_seed_sample.sql`; refuses data that breaks weekday/dependency rules) and `node scripts/build-org-emails.mjs <OrgChart.csv>` (rewrites `05_org_emails.sql`).

## Working style with Dave

Visual and iterative: he looks at the running site and sends batches of tweaks. For big changes he first asks for opinions and risks ("don't build, just share your thoughts"); do that, then build once he decides. He prefers the simplest approach. Report outcomes plainly, including what was not tested.


## Implementation Partners page

`pages/Partners.tsx` and `features/partners/PartnerDialog.tsx`. Public view: entries with `is_partner`, grouped Inside/Outside Suffolk (`partner_kind`), each with description, link, memberships (only other partners are named to visitors) and workstreams (partner links plus workstreams they lead). Admins get + Person / + Group, an edit pencil per card, a "Not shown on this page" section for non-partners, and a two-click Delete that archives and clears any workstream lead. Memberships are rewritten on each save (delete then insert). The admin dialog reads the email in a separate query because visitors cannot. Partner flag is off by default.
