# ConX admin

The admin portal for pharmacy managers (`/pm`) and Healthya Super Admin (`/admin`). Phase 1 covers the shared components and the two Home pages.

```
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check and build
```

| Route | What it is |
| --- | --- |
| `/pm/home` | Pharmacy manager Home (Step 4, not built yet) |
| `/admin/home` | Super Admin Home (Step 5, not built yet) |
| `/pm/patients` | Patient list: summary, saved views, search and filters (all kept in the URL) |
| `/pm/patients/:id` | Patient record: summary, history, payments, messages and consent, activity. `16326` has the full mock |
| `/pm/settings`, `/pm/settings/:id` | Settings for one branch: 16 settings in two panes, each with its own address. Add `?save=fail` to see a failed save |
| `/dev/components` | Review-only screen: every shared component in every state. In no menu. Remove before porting. |
| `/dev/astryx` | Review-only screen for the move from Polaris to Astryx: buttons, money and search fields, badges, banners, and three pieces rebuilt. In no menu. Remove before porting. |

Rules for working in this repo are in [CLAUDE.md](CLAUDE.md).

## Sample values to confirm

Each one now shows a sample value on screen until someone supplies the real one.

| Sample value | Where | Needed from |
| --- | --- | --- |
| Repo name | This README | Engineering |
| Where ConX sets its custom palette | `src/styles/tokens.css` header | Engineering |
| Signed-in user's name | `src/lib/sample.ts`, top bar | Comes from auth |
| Product request response time (days) | Product card, "Requested" state | Customer support |
| Days before an unpaid order counts as overdue | Pharmacy manager Home, Recover this week | Product |
| Sample prices | Pharmacy manager Home: mock prices behind every £, footer and Income by service | Product, from a real price list |
| NHS fee table | Pharmacy manager Home: Earned for NHS services | Product / NHS contract |
| Untapped estimate rule for trending services | Pharmacy manager Home, Earn more | Product |
| Healthya product list, and what myPharmacy does | Products bar | Head of partnerships |
| ConX plan cost per branch, per week, from the price book | Is ConX paying off? | Finance |
| When managers look at money (Monday, month end, bank statement) | Decides the default period and whether a weekly email is worth building | Research with 5 managers |
| National averages (all pharmacies on ConX) for leak rates, income per consultation and share kept | Pharmacy manager Home: Money lost, Against your group | Data team |
| Patient sources ConX can record (PMR system, GP referral, repeat prescription, walk-in, NHS 111, online booking) | Pharmacy manager Home: Patients | Product / data team |
| Rules for when a patient is due a follow-up, per service | Pharmacy manager Home: Patients to contact | Clinical lead |
| Team member names, goals and rewards | Pharmacy manager Home: Team goals | Made up; real ones come from the manager |
| Repeat interval per service (sample: blood pressure 90 days, weight management 30, flu 365, contraception 90, ear wax 180) | Patients: Due back view and tile | Clinical lead |
| Months without a visit before a patient counts as lapsed (sample: 12) | Patients: Lapsed view | Product |
| Duplicate match rule (sample: same mobile and date of birth, or same email and name) | Patients: Possible duplicates, banner, Add patient check | Product / DPO |
| Preference fields on the record (sample: preferred contact, language) | Patient record, Overview | Product |
| Consent rules by purpose | Patient record, Messages and consent | DPO |
| Whether managers see ethnicity (hidden for now) and what "Corporate Name" is (hidden for now) | Patient record | DPO |
| Whether managers can export the patient list (no export for now) | Patients | DPO |
| Which details a manager may edit (sample: mobile, email, address, postcode) | Patient record, Edit details | Product |
| Address and GP surgery lookups (sample lists) | Add patient | Engineering |
| How the NHS lookup (PDS) is reached: staff smartcard or application access | Add patient: Find on NHS (a mock today, `src/lib/pds.ts`) | Engineering / NHS England onboarding |
| Most matches shown from a search by details (sample: 5) | Add patient: several matches | Product |
| Whether a manager may add a patient whose NHS record is restricted (sample: yes, without address or GP) | Add patient: restricted record | DPO |
| How often a record is rechecked with NHS records | Add patient records the check time; nothing rechecks yet | Product / DPO |
| Days before a setup counts as stalled | Super Admin Home, Clients in their first 4 weeks | Customer support |
| Client health thresholds for setup, usage, payment and support | Super Admin Home, Client health | Product |
| Which settings are account-wide, and who can change them (sample: Medicine pricing is shared and the manager can change it; Document fees is shared and only the account owner can) | Settings: "All branches" badge, read-only banner | Product |
| Today's roles mapped to the new role names, and what each can do (sample: 6 roles and a 7-row table) | Settings: Users and roles, Compare roles | Clinical lead |
| What "Show All Completed Appointments" does (left out of Settings; the brief moves it to Appointments) | Not on screen | Product |
| Whether the over-£50 markup of 250% is intended (the page warns about it) | Settings: Medicine pricing | Account owner |
| Recommended refund rules (sample: 100% over 24 hours, 50% from 24 to 2 hours, 0% under 2 hours and for did not attend) | Settings: Refund rules | Product |
| What a manager can change in Payment methods (sample: nothing; the card provider name, payout account and schedule are made up) | Settings: Payment methods | Product / finance |
| SMS price per message (sample: 4p) | Settings: Notifications | Finance |
| Pharmacy details fields (sample: trading name, legal name, GPhC premises number, address, contact, logo) | Settings: Pharmacy details | Product |
| Nation for bank holidays (sample: England and Wales) | Settings: Opening hours | Product |
| How long search keeps matching the old menu names (sample: always) | Settings search | Product |
| iLM training per user (sample: modules done of total) and service readiness from iLM (PGD signed, team trained) | Settings: Users and roles, Services | iLM team |
| Plan name, next invoice date and account owner (sample) | Settings: Plan and products | Finance |
| Invite expiry (sample: 7 days) and SMS length limit for templates (sample: 320 characters) | Settings: Invite user, Message templates | Engineering |

## Decisions to confirm

- **Milestones stay on pharmacy manager Home**, reframed around money (first £500 week, every service priced, 12 weeks with nothing left to recover, first online booking). The v2 brief moved the clinical milestones to the ConX dashboard.
- **Compare with** on pharmacy manager Home offers previous period only; group averages live in Where money leaks and Against your group.
- **Team goals and rewards** (7 Dec 2026) reverse the brief's "no rewards, managers only" rule. Rewards are free text the manager chooses; ConX only tracks progress. Goals tied to individual sales need a check against GPhC guidance on targets and incentives before this ships.
- **Patients to contact is not added to Untapped.** Its £ sits on its own card so the summary total does not change; decide whether it should count.
- **No seats.** ConX is priced per branch with unlimited users, so "Is ConX paying off?" drops the brief's seats paid, seats used and unused-seat cost (removed from `conxValue` in `contract.ts`). It shows income minus plan cost instead. Super Admin Home still has a "Seats used" tile from the brief; it needs rethinking when Super Admin work resumes.

- **One Super Admin Home with a team filter**, as the doc says, until it's decided whether each team gets its own.
- **Super Admin Home extras beyond the contract** (marked EXTENSION in `contract.ts`): client sizes, open issues by age, last week's contacts, and failed payments with retry status. The doc asks for retry status, but the contract only has a count.
- **Picking one client** on Super Admin Home keeps that client's own rows and scales the platform counts by its share of live branches. That's a stand-in for the mock only; the real API filters by client.

- **Super Admin menu groups.** "Support" comes from the brief. "Teams" (Clinical team, Finance) and "Platform" (Client operations, Communications, Recall controls, Directories, Reports) are my own grouping.
- **Funnel chart** is plain HTML, not Recharts. Recharts has no horizontal funnel with a group-average marker per step, and this keeps one chart library for real charts.
- **Moving to Astryx** (decided 9 Dec 2026): `@astryxdesign/core` is in beta (0.7.21). Pin the version, and upgrade it on purpose: Astryx changes between minor versions. Its colours and font come from `src/styles/astryx-theme.css`, which reads `tokens.css`. Every page has moved, and Polaris has been removed: its script, types, colour bridge and the old `Dropdown` and popover helpers are gone (9 Dec 2026).
