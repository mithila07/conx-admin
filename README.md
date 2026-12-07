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
| `/dev/components` | Review-only screen: every shared component in every state. In no menu. Remove before porting. |

Rules for working in this repo are in [CLAUDE.md](CLAUDE.md).

## Sample values to confirm

Each one now shows a sample value on screen until someone supplies the real one.

| Sample value | Where | Needed from |
| --- | --- | --- |
| Repo name | This README | Engineering |
| Polaris version to pin | `index.html` (loaded unversioned from Shopify's CDN today) | Engineering: same version ConX clinical ships |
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
| Days before a setup counts as stalled | Super Admin Home, Clients in their first 4 weeks | Customer support |
| Client health thresholds for setup, usage, payment and support | Super Admin Home, Client health | Product |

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
- **Polaris theming** relies on private, build-hashed variables. The runtime bridge finds the hash on start-up, so a Polaris update doesn't silently break the colours. Pinning the version (above) makes it stable.
