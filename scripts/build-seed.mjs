// Generates supabase/03_seed_sample.sql: invented sample data, all flagged is_sample = true.
//   node scripts/build-seed.mjs
// Edit the data below and re-run. The script refuses to write if any milestone lands on a weekend
// or is not strictly after everything it depends on (the same rules the database enforces).
// All people, units, and organizations here are fictional.
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

// ---------------------------------------------------------------- helpers
const KIND = { st: 'a1', ms: 'a2', mt: 'a3', tk: 'a4', dc: 'a5', nt: 'a6', lk: 'a7', ev: 'a8', sc: 'a9', sb: 'aa' }
const ids = {}
const uid = (kind, key) => {
  ids[kind] ??= new Map()
  if (!ids[kind].has(key)) ids[kind].set(key, ids[kind].size + 1)
  return `${KIND[kind]}000000-0000-4000-8000-${ids[kind].get(key).toString(16).padStart(12, '0')}`
}
const q = (s) => (s == null ? 'null' : `'${String(s).replace(/'/g, "''")}'`)
const d = (s) => (s == null ? 'null' : `'${s}'`)
const b = (v) => (v ? 'true' : 'false')
const isWeekday = (s) => { const n = new Date(`${s}T12:00:00Z`).getUTCDay(); return n >= 1 && n <= 5 }
const ws = (name) => `(select id from workstreams where name = ${q(name)})`
const stat = (key) => `(select id from statuses where key = ${q(key)})`

const W = {
  gov: 'Governance & Administration', cur: 'Curriculum & Instruction', tech: 'Technology & Data',
  wbl: 'Work-Based Learning & Partnerships', cc: 'Career Center Service Delivery', adv: 'Advising & Student Success',
  asm: 'Assessment & Evaluation', adm: 'Admissions & Marketing', alu: 'Advancement & Alumni',
}

// ------------------------------------------------------------ stakeholders
const people = [
  ['avery',  'Avery Okafor',   'Director of Curriculum Operations',  'avery.okafor@example.edu'],
  ['jordan', 'Jordan Whitfield', 'Associate Dean for Academic Programs', 'jordan.whitfield@example.edu'],
  ['priya',  'Priya Raman',    'Senior Data Analyst',                'priya.raman@example.edu'],
  ['marcus', 'Marcus Delgado', 'Employer Partnerships Manager',      'marcus.delgado@example.edu'],
  ['elena',  'Elena Voss',     'Advising Lead',                      'elena.voss@example.edu'],
  ['tomas',  'Tomas Brandt',   'Assessment Coordinator',             'tomas.brandt@example.edu'],
  ['sam',    'Sam Ito',        'Marketing Manager',                  'sam.ito@example.edu'],
  ['nadia',  'Nadia Haddad',   'Alumni Engagement Officer',          'nadia.haddad@example.edu'],
  ['rowan',  'Rowan Pike',     'Registrar Liaison',                  'rowan.pike@example.edu'],
  ['lena',   'Lena Park',      'Director of Career Services',        'lena.park@example.edu'],
]
// [key, type, name, description, is_partner, partner_kind, url]
const orgs = [
  ['senate',   'group', 'Faculty Senate',                 'Elected faculty governance body.', true,  'internal', null],
  ['registrar','unit',  "Registrar's Office",             'Catalog, scheduling, and student records.', true, 'internal', null],
  ['it',       'unit',  'Information Technology',         'Systems, integrations, and data access.', true, 'internal', null],
  ['steer',    'group', 'Gen Ed Steering Committee',      'Cross-campus committee guiding implementation.', false, null, null],
  ['council',  'group', 'Harbor Regional Employer Council', 'Regional employers advising on work-based learning.', true, 'external', 'https://example.org/employer-council'],
  ['alumni',   'group', 'Alumni Mentor Circle',           'Volunteer alumni mentors.', true, 'external', null],
]
const memberOf = { avery: ['steer'], jordan: ['steer', 'senate'], priya: ['it'], marcus: ['council'], elena: ['steer'], rowan: ['registrar', 'steer'], nadia: ['alumni'] }

// -------------------------------------------------------------- milestones
// key, name, workstream, lead, status, date, depends_on[], description
const ms = [
  ['charter',  'Charter approved by steering committee', W.gov, 'jordan', 'complete',    '2026-12-09', [], 'The steering committee formally adopts the implementation charter and workstream structure.'],
  ['timeline', 'Implementation timeline published',      W.gov, 'avery',  'complete',    '2026-12-11', ['charter'], 'First public version of this timeline goes live.'],
  ['clos',     'Course learning outcomes drafted',       W.cur, 'avery',  'in-progress', '2027-01-20', ['charter'], 'Draft shared learning outcomes for the Career Strategy and Design requirement, ready for faculty comment. This is deliberately a long description so the focused card has a few lines of text to wrap across.'],
  ['datareq',  'Data requirements gathered',             W.tech, 'priya', 'in-progress', '2027-01-20', ['timeline'], 'Collect reporting and integration needs from each workstream.'],
  ['facdev',   'Faculty development series announced',   W.cur, 'jordan', 'not-started', '2027-01-29', ['clos'], 'Announce the spring and summer faculty development sessions.'],
  ['outreach', 'Employer partner outreach begins',       W.wbl, 'marcus', 'in-progress', '2027-02-03', ['timeline'], 'First round of invitations to regional employers.'],
  ['advmap',   'Advising workflow mapped',               W.adv, 'elena',  'not-started', '2027-02-03', ['timeline'], 'Map how advisors will introduce and track the requirement.'],
  ['msgdraft', 'Student-facing messaging drafted',       W.adm, 'sam',    'not-started', '2027-02-04', ['clos'], 'Plain-language descriptions for web and print.'],
  ['assess',   'Assessment framework approved',          W.asm, 'tomas',  'delayed',     '2027-02-05', ['clos'], 'Rubrics and evidence plan approved by the steering committee.'],
  ['sisfields','Student information system fields specified', W.tech, 'priya', 'blocked', '2027-02-26', ['datareq'], 'Define the attributes needed to flag and report on the requirement.'],
  ['catalog',  'Registrar approves catalog language',    W.gov, 'rowan',  'not-started', '2027-03-12', ['facdev', 'assess'], 'Final catalog copy approved.'],
  ['pilot',    'Pilot sections scheduled',               W.cur, 'avery',  'not-started', '2027-04-02', ['catalog', 'sisfields'], 'Pilot sections for fall are placed in the schedule of classes.'],
  ['intake',   'Career Center intake process live',      W.cc,  'lena',   'not-started', '2027-04-16', ['advmap'], 'New intake and appointment flow goes live.'],
  ['panel',    'Employer panel pilot',                   W.wbl, 'marcus', 'not-started', '2027-05-12', ['outreach', 'intake'], 'First employer panel for pilot students.'],
  ['comms',    'Admitted-student communications launch', W.adm, 'sam',    'not-started', '2027-06-02', ['msgdraft', 'catalog'], 'Admitted students hear about the requirement.'],
  ['orient',   'Fall 2027 faculty orientation',          W.cur, 'jordan', 'not-started', '2027-08-25', ['pilot', 'facdev'], 'Orientation for faculty teaching pilot sections.'],
  ['mentors',  'Alumni mentor network opens',            W.alu, 'nadia',  'not-started', '2027-09-15', ['panel'], 'Mentor matching opens to pilot students.'],
  ['firstdata','First assessment data pull',             W.asm, 'tomas',  'not-started', '2027-10-15', ['assess', 'orient'], 'First pull of assessment evidence from pilot sections.'],
  ['review',   'Year-one review',                        W.gov, 'avery',  'not-started', '2027-12-10', ['firstdata', 'mentors'], 'Steering committee reviews year-one results.'],
]

// Validate the same rules the database enforces.
const byKey = new Map(ms.map((m) => [m[0], m]))
for (const [key, , , , , date, deps] of ms) {
  if (!isWeekday(date)) throw new Error(`${key}: ${date} is a weekend`)
  for (const dep of deps) {
    const dd = byKey.get(dep)?.[5]
    if (!dd) throw new Error(`${key}: unknown dependency ${dep}`)
    if (dd >= date) throw new Error(`${key} (${date}) must be after ${dep} (${dd})`)
  }
}

// ---------------------------------------------------------- child records
const criteria = {
  clos: [['Outcomes reviewed by at least three departments', true], ['Outcomes map to the shared rubric', true], ['Faculty comment period closed', false], ['Final wording approved by steering committee', false]],
  pilot: [['At least 12 sections scheduled', false], ['Sections cover three divisions', false]],
  panel: [['Six employers confirmed', false], ['Student feedback survey drafted', false]],
}
// milestone, name, due, complete, completed_on, responsible[]
const tasks = [
  ['clos', 'Collect departmental feedback', '2027-01-12', true,  '2027-01-11', ['avery']],
  ['clos', 'Draft rubric crosswalk',        '2027-01-14', true,  '2027-01-13', ['tomas']],
  ['clos', 'Circulate draft to faculty',    '2027-01-15', true,  '2027-01-15', ['jordan']],
  ['clos', 'Hold two open comment sessions','2027-01-19', false, null,         ['avery', 'jordan']],
  ['clos', 'Summarize comments',            '2027-01-20', false, null,         ['avery']],
  ['clos', 'Prepare steering committee packet', '2027-01-20', false, null,    ['avery']],
  ['pilot','Collect section requests',      '2027-03-19', false, null,         ['avery']],
  ['pilot','Confirm classroom needs',       '2027-03-26', false, null,         ['rowan']],
  ['intake','Configure scheduling tool',    '2027-04-02', false, null,         ['lena', 'priya']],
]
// milestone, name, outcome-or-null, raised, decided_on, submitted_by, responsible[]
const decisions = [
  ['clos', 'Use one shared rubric across divisions', 'Adopt a single four-level rubric; divisions may add examples.', '2026-12-14', '2027-01-06', 'jordan', ['avery']],
  ['clos', 'Number of required outcomes', 'Five outcomes, down from seven.', '2026-12-14', '2027-01-08', 'avery', ['avery']],
  ['clos', 'Name of the requirement in the catalog', 'Keep "Career Strategy and Design".', '2026-12-15', '2027-01-08', 'sam', ['jordan']],
  ['clos', 'Pass/fail option', 'No: graded only.', '2026-12-18', '2027-01-11', 'elena', ['jordan']],
  ['clos', 'Should transfer students receive credit for prior career courses?', null, '2027-01-04', null, 'rowan', ['rowan', 'avery']],
  ['clos', 'Who reviews outcomes after year one?', null, '2027-01-04', null, 'tomas', ['tomas']],
  ['clos', 'Can existing courses be adapted instead of created?', null, '2027-01-07', null, 'jordan', ['avery', 'jordan']],
  ['pilot','How many sections should pilot in fall?', null, '2027-02-01', null, 'avery', ['avery']],
  ['sisfields', 'Which office owns the requirement flag?', null, '2027-02-02', null, 'priya', ['priya', 'rowan']],
]
// parent type, parent key, title, url, kind
const links = [
  ['milestone', 'clos', 'Draft outcomes (shared document)', 'https://example.org/docs/outcomes-draft', 'file'],
  ['milestone', 'clos', 'Rubric crosswalk', 'https://example.org/docs/rubric-crosswalk', 'file'],
  ['milestone', 'clos', 'Comment form', 'https://example.org/forms/outcomes-comments', 'link'],
  ['milestone', 'clos', 'Benchmark: peer institutions', 'https://example.org/benchmarks', 'link'],
  ['milestone', 'clos', 'Faculty Senate agenda', 'https://example.org/senate/agenda', 'link'],
  ['milestone', 'clos', 'Charter (approved)', 'https://example.org/docs/charter', 'file'],
  ['milestone', 'pilot', 'Section request template', 'https://example.org/docs/section-request', 'file'],
  ['milestone', 'panel', 'Employer invitation letter', 'https://example.org/docs/employer-invite', 'file'],
]
// key, name, description, date, stakeholders[], milestones[]
const meetings = [
  ['m1', 'Steering committee: December', 'Charter adoption and workstream owners.', '2026-12-09', ['jordan', 'avery', 'elena', 'rowan'], ['charter', 'timeline']],
  ['m2', 'Outcomes working session', 'Reviewed first draft of learning outcomes.', '2027-01-06', ['avery', 'jordan', 'tomas'], ['clos']],
  ['m3', 'Employer council kickoff', 'Introduced the requirement to regional employers.', '2027-02-10', ['marcus', 'lena'], ['outreach', 'panel']],
]
// date, title, body, is_update, parent
const longUpdate = 'The steering committee approved the implementation charter and the nine workstreams. Each workstream now has a named lead, a first set of milestones, and a place on the shared timeline. Over the next six weeks the curriculum workstream will circulate draft learning outcomes for faculty comment, technology and data will gather reporting needs from every workstream, and employer outreach will begin in earnest. We will post a short update here after each steering committee meeting, and every milestone on the timeline links to the people and documents behind it. If you have a question or a story to share, use the buttons on this page.'
const notes = [
  ['2026-12-12', 'Charter approved; timeline is live', longUpdate, true, null],
  ['2026-11-20', 'Workstream leads confirmed', 'Leads have been named for all nine workstreams.', true, null],
  ['2026-10-30', 'Steering committee formed', 'The Gen Ed Steering Committee held its first meeting.', true, null],
  ['2027-01-06', 'Wording concern from Senate', 'Several senators asked that "career" be paired with "strategy" in all headings.', false, ['milestone', 'clos']],
  ['2027-01-06', 'Follow-ups from outcomes session', 'Tomas to circulate the crosswalk before the comment period.', false, ['meeting', 'm2']],
]
// name, description, date, url
const events = [
  ['Spring term begins', '', '2027-01-19', null],
  ['Fall registration opens', 'Students begin selecting fall courses.', '2027-04-05', 'https://example.org/registration'],
  ['Spring term ends', '', '2027-04-30', null],
  ['Summer term begins', '', '2027-05-03', null],
  ['Fall term begins', '', '2027-09-01', null],
  ['Spring registration opens', '', '2027-11-01', 'https://example.org/registration'],
]
const submissions = [
  ['story', null, 'sam.ito@example.edu', 'A student told me her internship changed how she saw her major.', { consent: true }],
  ['comment', W.cur, 'avery.okafor@example.edu', 'Will there be a way to see how outcomes map to existing courses?', {}],
]

for (const e of events) if (!isWeekday(e[2])) throw new Error(`event on weekend: ${e[0]} ${e[2]}`)

// ------------------------------------------------------------------ emit
const out = []
const P = (s) => out.push(s)
P('-- ============================================================================')
P('-- Invented sample data (generated by scripts/build-seed.mjs). Do not edit by hand.')
P('-- Everything here is flagged is_sample = true. Remove it all with 04_clear_sample.sql.')
P('-- Run after 01_schema.sql (and 02_rls.sql). Runs as the SQL-editor owner, so RLS does not apply.')
P('-- ============================================================================')
P('begin;')
P('-- clear any previous sample load so this file can be re-run')
P(readFileClear())
P('')

function readFileClear() {
  return [
    'delete from submissions where is_sample; delete from links where is_sample; delete from notes where is_sample;',
    'delete from decisions where is_sample; delete from tasks where is_sample; delete from meetings where is_sample;',
    'delete from events where is_sample; delete from milestones where is_sample; delete from stakeholders where is_sample;',
  ].join('\n')
}

P('-- stakeholders')
for (const [k, name, title, email] of people)
  P(`insert into stakeholders (id, is_sample, type, name, title, email) values ('${uid('st', k)}', true, 'person', ${q(name)}, ${q(title)}, ${q(email)});`)
for (const [k, type, name, desc, partner, kind, url] of orgs)
  P(`insert into stakeholders (id, is_sample, type, name, description, is_partner, partner_kind, url) values ('${uid('st', k)}', true, '${type}', ${q(name)}, ${q(desc)}, ${b(partner)}, ${q(kind)}, ${q(url)});`)
for (const [person, groups] of Object.entries(memberOf))
  for (const g of groups) P(`insert into stakeholder_memberships (person_id, group_id) values ('${uid('st', person)}', '${uid('st', g)}');`)

P('\n-- milestones (inserted in date order; dependencies after, so the order trigger sees every row)')
let order = 0
for (const [k, name, wsName, lead, status, date, , desc] of [...ms].sort((a, b) => a[5].localeCompare(b[5])))
  P(`insert into milestones (id, is_sample, name, description, workstream_id, lead_id, status_id, on_date, sort_order) values ('${uid('ms', k)}', true, ${q(name)}, ${q(desc)}, ${ws(wsName)}, '${uid('st', lead)}', ${stat(status)}, '${date}', ${order++});`)
for (const [k, , , , , , deps] of ms)
  for (const dep of deps) P(`insert into milestone_dependencies (milestone_id, depends_on_id) values ('${uid('ms', k)}', '${uid('ms', dep)}');`)

P('\n-- success criteria')
for (const [k, list] of Object.entries(criteria))
  list.forEach(([text, met], i) => P(`insert into success_criteria (id, is_sample, milestone_id, text, is_met, sort_order) values ('${uid('sc', k + i)}', true, '${uid('ms', k)}', ${q(text)}, ${b(met)}, ${i});`))

P('\n-- meetings')
for (const [k, name, desc, date, people_, mss] of meetings) {
  P(`insert into meetings (id, is_sample, name, description, on_date) values ('${uid('mt', k)}', true, ${q(name)}, ${q(desc)}, '${date}');`)
  for (const p of people_) P(`insert into meeting_stakeholders (meeting_id, stakeholder_id) values ('${uid('mt', k)}', '${uid('st', p)}');`)
  for (const m of mss) P(`insert into meeting_milestones (meeting_id, milestone_id) values ('${uid('mt', k)}', '${uid('ms', m)}');`)
}

P('\n-- tasks')
tasks.forEach(([m, name, due, done, doneOn, who], i) => {
  const id = uid('tk', i)
  P(`insert into tasks (id, is_sample, milestone_id, name, due_on, is_complete, completed_on) values ('${id}', true, '${uid('ms', m)}', ${q(name)}, '${due}', ${b(done)}, ${d(doneOn)});`)
  for (const w of who) P(`insert into task_stakeholders (task_id, stakeholder_id) values ('${id}', '${uid('st', w)}');`)
})

P('\n-- decisions (is_decided = false are the open questions)')
decisions.forEach(([m, name, outcome, raised, decidedOn, by, who], i) => {
  const id = uid('dc', i)
  P(`insert into decisions (id, is_sample, milestone_id, name, outcome, raised_on, is_decided, decided_on, submitted_by) values ('${id}', true, '${uid('ms', m)}', ${q(name)}, ${q(outcome ?? '')}, '${raised}', ${b(!!decidedOn)}, ${d(decidedOn)}, '${uid('st', by)}');`)
  for (const w of who) P(`insert into decision_stakeholders (decision_id, stakeholder_id) values ('${id}', '${uid('st', w)}');`)
})

P('\n-- notes (is_update = true appear in the home-page update feed)')
notes.forEach(([date, name, body, isUpdate, parent], i) => {
  const col = parent ? { milestone: 'milestone_id', meeting: 'meeting_id' }[parent[0]] : null
  const val = parent ? uid(parent[0] === 'milestone' ? 'ms' : 'mt', parent[1]) : null
  P(`insert into notes (id, is_sample, name, description, on_date, is_update${col ? `, ${col}` : ''}) values ('${uid('nt', i)}', true, ${q(name)}, ${q(body)}, '${date}', ${b(isUpdate)}${col ? `, '${val}'` : ''});`)
})

P('\n-- files and links')
links.forEach(([, m, title, url, kind], i) =>
  P(`insert into links (id, is_sample, title, url, kind, milestone_id) values ('${uid('lk', i)}', true, ${q(title)}, ${q(url)}, '${kind}', '${uid('ms', m)}');`))

P('\n-- timeline events (neutral dots)')
events.forEach(([name, desc, date, url], i) =>
  P(`insert into events (id, is_sample, name, description, on_date, url) values ('${uid('ev', i)}', true, ${q(name)}, ${q(desc)}, '${date}', ${q(url)});`))

P('\n-- submissions')
submissions.forEach(([kind, wsName, email, body, details], i) =>
  P(`insert into submissions (id, is_sample, kind, workstream_id, email, body, details) values ('${uid('sb', i)}', true, '${kind}', ${wsName ? ws(wsName) : 'null'}, ${q(email)}, ${q(body)}, ${q(JSON.stringify(details))}::jsonb);`))

P('\ncommit;')

const file = join(root, 'supabase', '03_seed_sample.sql')
writeFileSync(file, out.join('\n') + '\n')
console.log(`wrote ${file}: ${ms.length} milestones, ${people.length + orgs.length} stakeholders, ${tasks.length} tasks, ${decisions.length} decisions`)
