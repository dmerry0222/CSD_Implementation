# CSD Implementation 2

Read `HANDOFF.md` first (what exists, how it works, gotchas, current state), then `ROADMAP.md` (what to build next).

Rules that cost real time when forgotten:

* **Never install or import `lucide-react`.** It makes the Vite dev server hang on startup. Icons come from `lucide-static` as raw SVG, listed in `app/src/components/WorkstreamIcon.tsx`.
* **Never put the Supabase service-role key anywhere in this project.** Only the URL and anon key go in `app/.env`.
* **Do not re-run `supabase/01_schema.sql`, `03_seed_sample.sql`, or `04_clear_sample.sql` against the live database** without asking Dave. 01 erases everything, 03 resets the sample data, 04 deletes it. Dave has been editing the live sample data.
* Test by intercepting writes (see HANDOFF.md, "Testing"). Do not write to the live database from tests.
* Dave prefers the simplest approach (few dependencies, plain tools) and likes to hear your opinion and risks before a large change is built.
* UI uses Blueprint 6 components and the `--tk-*` CSS tokens in `app/src/styles/tokens.css`; avoid raw colors and pixel values in CSS where a token exists.
