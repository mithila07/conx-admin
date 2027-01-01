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
| `/pm/sick-notes`, `/pm/sick-notes/:id` | Sick note requests reviewed by Healthya doctors. Add `?sicknotes=off` to see the branch without the add-on (`?sicknotes=on` to undo) |
| `/pm/campaigns` | Campaigns overview: what needs you, what campaigns brought in, what's going out. `?recall=off` or `requested` shows the page without the add-on, `?recall=on` undoes it; `?send=off` shows it to someone who needs approval to send |
| `/pm/campaigns/all`, `/all/:id` | Every campaign, and one campaign: overview, audience patient by patient, message, results |
| `/pm/campaigns/new` | New campaign in four steps (prefilled from `?service`, `?list`, `?from`, `?draft`, or `?source` with `ids`; `?source=nominate` and `details` ask for a nomination or missing details) |
| `/pm/campaigns/audiences`, `/:id`, `/new` | Audiences, the patients in one, and the builder. Old `/pm/recall` addresses redirect |
| `/pm/campaigns/templates` | Ready wording for each channel |
| `/pm/patients/contacts` | Contacts to fix |
| `/pm/communications` | Messages sent (automatic and by staff), failed messages, calls and website enquiries |
| `/pm/payments`, `/pm/payments/:id` | Every payment and refund, worked out from appointments, orders and sick notes. Refund and receipt open in the detail |
| `/pm/reports`, `/pm/reports/:id` | Money, clinical quality, health assessments and compared with your group. Period and comparison live in the URL |
| `/pm/account/profile`, `/billing`, `/products` | Profile and security, Billing and usage, Healthya products (account menu). Add `?billing=none`, `failed` or `viewer` to Billing |
| `/pm/help`, `/pm/help/articles/:id`, `/pm/help/request`, `/pm/help/issues` | Help and FAQ, Request a feature, Report an issue (help menu). Ask the assistant opens a panel from the help menu |
| `/signed-out` | Where Sign out goes |
| `/dev/components` | Review-only screen: every shared component in every state. In no menu. Remove before porting. |
| `/dev/astryx` | Review-only screen for the move from Polaris to Astryx: buttons, money and search fields, badges, banners, and three pieces rebuilt. In no menu. Remove before porting. |

Rules for working in this repo are in [CLAUDE.md](CLAUDE.md).

## Sample values to confirm

- Home free slots (23 Dec 2026 to 29 Dec 2026): 76 free, 6 in the next 48 hours, £17.24 average per booked slot, quietest Tuesday afternoon (21 free), 47 patients eligible for a travel vaccine second dose. Closed days follow the opening hours sample (stocktake 24 Dec, Christmas Day, Sunday). The back end needs the free-slots endpoint in `home-free-slots.md` §5.

- Home's "ConX brought in …× what it costs" (Riverside Pharmacy, this week): licence £90 and Recall £25 a month at a week's share (× 12 ÷ 52), 7 private consultations at £1.50 (was £2.00), 70 texts at 4p, 21 NHS consultations free; income £340 private and £315 NHS. Prices match Settings › Plan and billing.


- Plan and billing: Direct Debit set-up in Ryft takes up to 3 working days with 3 working days' notice before each payment; failed payments retry after 3 days; prices exclude VAT at 20%; the plan is called "ConX for pharmacy"; private consultation £1.50 each (was £2.00), SMS 4p, Recall £25 a month, WebX from £30 and myPharmacy from £20 a month; the Ryft single sign-on address (`RYFT_SSO_URL` in `src/lib/billing.ts`) is a sample.

- Medicine pricing: the dm+d packs and Drug Tariff prices in `src/lib/dmd.ts` are a sample; the real list comes from the NHSBSA dm+d and the monthly Drug Tariff.

Each one now shows a sample value on screen until someone supplies the real one.

| Sample value | Where | Needed from |
| --- | --- | --- |
| Repo name | This README | Engineering |
| When a trend counts as Steady (sample: within ±5%) | Every trend, `STEADY_PCT` in `src/lib/format.ts` | Product |
| Goal types per role (sample: branch total £, pharmacist £ from consultations, technician services completed, dispenser overdue orders recovered) | Pharmacy manager Home: goals | Clinical lead |
| Sick notes awareness wording | `SICK_NOTES_WORDS` in `src/lib/recall.ts` | Clinical lead |
| When audiences refresh (sample: 06:00 every day) | `AUDIENCE_REFRESH` in `src/lib/recall.ts` | Engineering |
| NHS prescription nominations (sample: 2,874 here, 1,121 elsewhere, 896 none), and whether ConX can read them for every patient | Campaigns overview, Patients: Your patient data | Engineering / PMR |
| Nomination request: who may be asked, the wording, the consent needed and how the patient confirms it, checked against the NHS terms of service | Campaigns: New campaign, Templates | Compliance / DPO |
| Records with only a mobile or email (sample: 412), the wording that asks for details, and the secure form that runs the PDS check (not built) | Campaigns overview, New campaign | Product / DPO / Engineering |
| The booking link carrying the campaign and service into ConX, so the appointment and consultation open on that service (shown here, not connected) | Campaigns: New campaign | Engineering |
| WhatsApp read receipts: whether Vonage gives us them (sample: shown as read), and WhatsApp approval of each template | Campaigns: results, Templates | Engineering |
| Your patient data: 4,891 registered, 3,118 active in 12 months, 4,733 PDS checked at 09:14, age and sex counts, missing mobile 641, email 1,102 and consent 874 | Patients, `health` in `src/mocks/patients.json` | Data |
| The patients listed in each audience and campaign (made up from the counts, the same every time) | `src/lib/campaignPatients.ts` | Data |
| CSV import of patients (not built: needs the data protection officer) | Patients | DPO |
| Standard list of reports | Reports | Product |
| When the PMR last synced and when details were last checked with NHS (samples: 3 Dec 2026, 07:00 and 06:00) | Patients header; Home, Contacts to fix | Engineering |
| Opened and tapped figures per channel, and the email, WhatsApp and text split of each planned send | Campaigns: results, Going out | Engineering |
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
| Appointments due, started, saved, prescriptions issued, how they were booked and average time | Pharmacy manager Home: Money this week | Product / data team, from the usage export |
| Six weeks of consultations by service, and by condition for Pharmacy First and contraception | Pharmacy manager Home: Service history | Data team, from the usage export |
| National averages (all pharmacies on ConX) for leak rates, income per consultation and share kept | Pharmacy manager Home: Money lost, Against your group | Data team |
| Patient sources ConX can record (PMR system, GP referral, repeat prescription, walk-in, NHS 111, online booking) | Pharmacy manager Home: Patients | Product / data team |
| Rules for when a patient is due a follow-up, per service | Pharmacy manager Home: Patients to invite | Clinical lead |
| Team member names, goals and rewards | Pharmacy manager Home: Team goals | Made up; real ones come from the manager |
| Repeat interval per service (sample: blood pressure 90 days, weight management 30, flu 365, contraception 90, ear wax 180) | Patients: Due back view and tile | Clinical lead |
| Months without a visit before a patient counts as lapsed (sample: 12) | Patients: Lapsed view | Product |
| Duplicate match rule (sample: same mobile and date of birth, or same email and name) | Patients: Possible duplicates, banner, Add patient check | Product / DPO |
| Preference fields on the record (sample: preferred contact, language) | Patient record, Overview | Product |
| Consent rules by purpose | Patient record, Messages and consent | DPO |
| Whether managers see ethnicity (hidden for now) and what "Corporate Name" is (hidden for now) | Patient record | DPO |
| Which patient details each export includes (exports stay on these tables, decided 1 Jan 2027; the patient list itself has none) | Appointments, Orders, Sick notes, Contacts to fix, audiences and campaigns | Product / DPO |
| Which details a manager may edit (sample: mobile, email, address, postcode) | Patient record, Edit details | Product |
| Address and GP surgery lookups (sample lists) | Add patient | Engineering |
| How the NHS lookup (PDS) is reached: staff smartcard or application access | Add patient: Find on NHS (a mock today, `src/lib/pds.ts`) | Engineering / NHS England onboarding |
| Most matches shown from a search by details (sample: 5) | Add patient: several matches | Product |
| Whether a manager may add a patient whose NHS record is restricted (sample: yes, without address or GP) | Add patient: restricted record | DPO |
| How often a record is rechecked with NHS records | Add patient records the check time; nothing rechecks yet | Product / DPO |
| Days before a setup counts as stalled | Super Admin Home, Clients in their first 4 weeks | Customer support |
| Client health thresholds for setup, usage, payment and support | Super Admin Home, Client health | Product |
| Which settings are account-wide, and who can change them (sample: Medicine pricing is shared and the manager can change it; Document fees is shared and only the account owner can) | Settings: "All branches" badge, read-only banner | Product |
| What each of the five roles can do (sample: a 7-row table; the pharmacy manager is shown as Customer support manager) | Settings: Users and roles, Compare roles | Clinical lead |
| Logs and activities per user (sample entries and IP addresses), the Healthya support person's name (sample: Tom Reid) | Settings: Users and roles | Engineering |
| What "Show All Completed Appointments" does (left out of Settings; the brief moves it to Appointments) | Not on screen | Product |
| Whether the over-£50 markup of 250% is intended (the page warns about it) | Settings: Medicine pricing | Account owner |
| Recommended refund rules (sample: 100% over 24 hours, 50% from 24 to 2 hours, 0% under 2 hours and for did not attend) | Settings: Refund rules | Product |
| What a manager can change in Payment methods (sample: nothing; the card provider name, payout account and schedule are made up) | Settings: Payment methods | Product / finance |
| SMS price per message (sample: 4p) | Settings: Notifications | Finance |
| Pharmacy details fields (sample: trading name, legal name, ODS code, GPhC premises number, address, contact, logo). Only the contact details can be changed by the branch | Settings: Pharmacy details | Product |
| Nation for bank holidays (sample: England and Wales) | Settings: Opening hours | Product |
| How long search keeps matching the old menu names (sample: always) | Settings search | Product |
| iLM training per user (sample: modules done of total) and service readiness from iLM (PGD signed, team trained) | Settings: Services, Appointments: Rota | iLM team |
| The date each user joined (sample) | Settings: Users and roles | Engineering |
| Plan name, next invoice date and account owner (sample) | Settings: Plan and products | Finance |
| How long a new user's password link lasts (sample: 7 days) and SMS length limit for templates (sample: 320 characters) | Settings: Add user, Message templates | Engineering |
| NHS fee per service (sample: Pharmacy First £15.00, blood pressure check £10.00, contraception £18.00, NHS flu £9.58) | Settings: Services list and service page, Price and payment | Product / NHS contract |
| Allowed journey step orders (sample: Sign up and Questionnaire can swap; Book appointment always last. Weight management asks its questions first, as on the live build) | Settings: service page, Patient journey | Product / clinical lead |
| Whether ConX supports a length per appointment type (sample: yes, set per type) | Settings: service page, Who and how | Engineering |
| Booking rule defaults (sample: shortest notice 2 hours, furthest ahead 8 weeks, 12 for vaccinations) | Settings: service page, Booking rules | Product |
| The service catalogue (sample: 161 services in 12 categories, 35 offered; most are generated from a name list, with sample prices and one or two appointment types) | Settings: Services list | Product, from the ConX service catalogue |
| How many services a page shows (sample: 25) | Settings: Services list | Product |
| Whether aftercare can go by SMS (sample: yes, off by default) | Settings: service page, Patient messages | Engineering |
| What happens to bookings when a PGD expires (sample: new bookings pause, booked ones stay) | Settings: service page, expired PGD banner | Clinical lead |
| Default due-back interval per service (sample: weight management 1 month, B12 3 months, blood pressure and contraception 12 months; 3 months when switched on) | Settings: service page, Follow-up | Clinical lead |
| Questionnaire names and versions, and who can be chosen to deliver a service (sample: prescribers, pharmacists and nurses who finished the iLM training) | Settings: service page, Who and how, Patient journey | Clinical lead / iLM team |
| Whether "Copy settings to another branch" copies straight away or as a draft there (sample: straight away; review build shows a message only) | Settings: service page, More menu | Product |
| Appointment status mapping, 12 to 7 (sample: Pending Payment → Awaiting payment; Booked and Follow Up → Booked with a Follow-up tag; Patient Arrived and Ready For Call → Waiting; On Call → In consultation; Call Ended, In Review and Finished → Completed with an In review tag; Not Attended and Patient Not Arrived → Did not attend) | Appointments: badges, Status filter | Product team |
| What "AdHoc" under Booked By means (sample: "Ad hoc, by the clinician") | Appointments: list, detail, Booked through filter | Product team |
| What the "DMS stage 1" unavailability reason is (sample: "Discharge medicines (DMS stage 1)") | Appointments: calendar, Rota, Add unavailability | Product team |
| Whether managers may see consultation recordings, transcriptions and chats (sample: no, the detail only links to ConX) | Appointments: detail, Consultation record | Clinical lead / IG |
| Book an appointment: admin portal or ConX (sample: hands off to ConX, "Book in ConX ↗" and free slots open ConX with the time and clinician) | Appointments: header, free slots, Reschedule, Rebook | Product team |
| Booking sources (sample: Website, In pharmacy, Phone, Ad hoc) | Appointments: Booked through filter | Product team |
| Calendar time scale (sample: the shortest consultation offered, 10 minutes; free slots are counted at the same length) | Appointments: calendar, Free slots tile | Product team |
| Who Assign gives bookings to (sample: active team members on the rota, trained for the service, not booked or away; fewest bookings that day first. People who haven't signed in yet are left out) | Appointments: Assign, Assign clinician | Product team |
| ConX booking and appointment addresses (sample: `conx.example.com/bookings/new?start=…&clinicianId=…`) | Appointments: free slots, Book in ConX, Open in ConX | Engineering |
| When an unpaid order is overdue (sample: 14 days from the order date) | Orders: Overdue tile and badges | Product team |
| Receipt (sample: Preview and Print use the browser's print; no PDF) | Orders: receipt step | Product team |
| Which channels send "Order ready to collect" (sample: from Settings › Notifications, the "order" row) | Orders: Dispense, Resend | Product team |
| Order amounts and medicine prices (sample: Menveo and other prices worked out from Medicine pricing; #9566 at 2 × £1.50) | Orders: list and detail | Pharmacy / product |
| Sick note prices and averages (sample: work £25, travel £30, gym £20, fit to return £25; group and national averages made up) | Settings: Sick notes, Sick notes page | Product / finance |
| Branch's share of each sick note fee (sample: 40%) and Healthya's review target (sample: 4 hours) | Sick notes: Your income, Taking longer than usual | Finance / clinical lead |
| Whether staff can resend a note email, and whether patients can pay at the counter (sample: resend yes, counter no) | Sick notes: detail | Product |
| Which messages are sent and by which channel, and whether push is used (sample: SMS and email only) | Communications | Engineering |
| Whether WebX website enquiries reach ConX admin (sample: yes, 4 enquiries) | Communications: Enquiries | WebX team |
| Delivery failure reasons from the SMS and email providers (sample wording) | Communications: Failed | Engineering |
| Card failure reasons and when payouts reach the bank (sample wording, no payout schedule shown) | Payments | Finance |
| The real amount for order #9566 (stored as £1.1e28; left out of every total and flagged) | Payments, Orders | Support / finance |
| Where patient feedback would come from (not collected; the report shows "Not set up yet") | Reports: Patient feedback | Product |
| Where health assessment results come from, and the quality score formula (sample: on-time, attended and recorded rates averaged) | Reports: Health assessments, Clinical quality, Compared with your group | Data team / clinical lead |
| National average for an account with one branch (sample: national shown alone, no group) | Reports: Compared with your group | Data team |
| PDF export of a report (sample: the browser's print, saved as PDF) | Reports: Export | Engineering |
| Whether two-step sign-in and signing out a device are supported, and the method (sample: yes, text message) | Account: Profile and security | Engineering |
| Session lock choices (sample: 5, 15, 30 or 60 minutes idle) and password rules (sample: 12 characters, mixed case, a number) | Account: Profile and security | Engineering / IG |
| Metered items and unit prices (sample: SMS 4p, sick note fee, card processing fee) | Account: Billing and usage | Finance, from the price book |
| What a branch with no plan on record is on (sample: "legacy terms") | Account: Billing, `?billing=none` | Finance |
| The payment provider's page for card or Direct Debit details (sample: `pay.example.com`, provider not named) | Account: Billing, Update | Finance |
| Invoice PDFs (sample: a plain page printed by the browser) | Account: Billing, Download PDF | Finance / engineering |
| Account owner's name (sample: Martin Hale) | Account: Billing, read-only banner | Comes from the account |
| Support phone hours (sample: Monday to Friday 9am to 6pm, Saturday 9am to 1pm) and the iLM address | Help menu, Help, Billing | Customer support / iLM team |
| Help articles: titles, steps, screenshots and iLM videos (17 sample articles) | Help, assistant | Healthya help team |
| Which Healthya products a branch can have, including Sick notes, and their value lines | Account: Healthya products, Home product bar | Head of partnerships |
| Audiences, counts and prices (10 services, 2,084 patients you can contact, £54,563.74 waiting) and the 7 sample campaigns | Campaigns, Home: Eligible patients | Product / data |
| Message costs (sample: SMS 4p a 160-character part, email free; WhatsApp 3p, a sample nobody has confirmed), each campaign's monthly budget (sample: £40 suggested) and the account-wide limit (sample £60) | Campaigns: New campaign, results, Settings: Campaigns | Finance |
| Branded email per service: Healthya's default words, and the pharmacy's address and phone in the footer (sample) | Campaigns: New campaign, Message | Healthya brand / product |
| Who checks email wording that names a prescription-only medicine (not built yet) | Campaigns: New campaign | Compliance |
| Data protection sign-off for care reminders (sample: approved 12 Nov 2026) | Campaigns: New campaign, checks | DPO |
| Free slots per service, next 14 days (sample) | Campaigns: audiences, New campaign | Comes from the rota |
| Approval needed over 100 patients; automatic campaigns go at 09:30; a service needs 3 free slots to keep sending; one follow-up after 3 days, then no other campaign for a set time (not agreed yet: the setting shows 14 days as a sample, other screens give no number) | Campaigns: New campaign, Settings: Campaigns | Product / compliance |
| WhatsApp: the order (sample: email, then WhatsApp, then text), the two approved wordings, the number, how many patients said it's fine (1,026), and the consent question asked at the counter | Campaigns: New campaign, Contacts to fix, Settings: Campaigns | Product / DPO |
| Consent wording version (sample: v3, Nov 2026) and contact counts (3,247, 1,486 and 158) | Contacts to fix | DPO / data |
| Last week's empty slots (sample: 58) and average time for video and phone (samples) | Home: Money | Data |
| Finding mobiles from NHS records for patients with none (sample: a confirm and a toast; nothing is looked up) | Contacts to fix | Product / NHS integration |
| Reach by channel (sample: about 75% of due patients have a mobile) and patient list counts (sample, the same rules always give the same count) | Campaigns: audiences | Data |
| The mobile a test message goes to (sample: the signed-in user's) | Campaigns: New campaign, Send me a test | Product |

## Decisions to confirm

- **Main menu follows the README sitemap** (16 Dec 2026): Home, Patients, Appointments, Orders, Sick notes, Recall, Communications, Payments, Reports. Services and Clinical quality left the menu: services are in Settings, and clinical quality is a report. Sick notes shows only while the branch has the add-on.
- **No seats on Billing and usage.** The brief's Seats section is left out: ConX is priced per branch.
- **The assistant is a rule-based mock** (`answer()` in `src/lib/help.ts`): it matches help articles by keyword and refuses questions that look clinical. The real one must answer only from approved help content in the same way.
- **Milestones on pharmacy manager Home** (21 Dec 2026) start with six essential steps, then the money milestones. The dates and which steps are done are sample values to confirm. The money milestones are (first £500 week, every service priced, 12 weeks with nothing left to recover, first online booking). The v2 brief moved the clinical milestones to the ConX dashboard.
- **Compare with** on pharmacy manager Home offers previous period only; group averages live in Where money leaks and Against your group.
- **Team goals and rewards** (7 Dec 2026) reverse the brief's "no rewards, managers only" rule. Rewards are free text the manager chooses; ConX only tracks progress. Goals tied to individual sales need a check against GPhC guidance on targets and incentives before this ships.
- **Build audit, 17 Dec 2026 (build-audit.md)**. Fixed: the New campaign NaN and blocked Send (B2); Recall bookings dated before the invite (B6); Home's Earn more naming services that were selling (B3); EC shown as bookable with an expired PGD, now "Paused" in the Services list with a Home alert (B4); sick notes counted in full on Payments, now the branch's 40% share (B5); SMS opens, the funnel headline and follow-up counts (H1 to H3); "can contact" counted after consent everywhere (H4); Find mobiles from NHS records removed until the DPO rules on it (H5); Care reminder only for NHS services or a private course of treatment (H6); preview patient and "due again" wording (H7); sensitive services unnamed in texts (H9); like-for-like comparison on Payments (H10); Home's online income, overdue orders and missed appointments now match Orders, Appointments and Payments; This week as the default period on Patients, Orders, Payments and Recall; Services opens on Offered; a Paused tab on Campaigns; no warning icon or nav badge on Sick notes; page titles on Account and Help; Invite now on a patient's Next due.
- **Not done from the audit, and why**: one shared data fixture behind every page (B1) is a rebuild of the mocks, so only the contradictions the audit named were fixed; SMS for transactional messages (H8) needs a decision on the default channel; payouts, NHS claims and a Recall report are new pages; the Astryx swap of the shell, tabs, filter bar and tiles (6a) is its own piece of work, and its `defineTheme` step is against this repo's rule that `tokens.css` is the only colour source; Reports › Group still ranks the account's own branches, which CLAUDE.md allows; Reports' earned-before-refunds (M8) and calendar name truncation (L3) are still open.
- **Campaigns is the source for Home's campaign cards** (updated 23 Dec 2026): Campaigns this week, Eligible patients (top three) and Contacts to fix read the same store as the Campaigns pages, so the figures always match.
- **Audiences on Home are sorted by what the available appointments can take** (23 Dec 2026): patients you can invite or free slots, whichever is fewer, × your price.
- **Campaign entry points**: Appointments, Patients, a patient's record, a service's Follow-up section and Home's cards all open New campaign with the audience filled in.
- **Patients to contact is not added to Untapped.** Its £ sits on its own card so the summary total does not change; decide whether it should count.
- **No seats.** ConX is priced per branch with unlimited users, so "Is ConX paying off?" drops the brief's seats paid, seats used and unused-seat cost (removed from `conxValue` in `contract.ts`). It shows income minus plan cost instead. Super Admin Home still has a "Seats used" tile from the brief; it needs rethinking when Super Admin work resumes.

- **One Super Admin Home with a team filter**, as the doc says, until it's decided whether each team gets its own.
- **Super Admin Home extras beyond the contract** (marked EXTENSION in `contract.ts`): client sizes, open issues by age, last week's contacts, and failed payments with retry status. The doc asks for retry status, but the contract only has a count.
- **Picking one client** on Super Admin Home keeps that client's own rows and scales the platform counts by its share of live branches. That's a stand-in for the mock only; the real API filters by client.

- **Super Admin menu groups.** "Support" comes from the brief. "Teams" (Clinical team, Finance) and "Platform" (Client operations, Communications, Recall controls, Directories, Reports) are my own grouping.
- **Funnel chart** is plain HTML, not Recharts. Recharts has no horizontal funnel with a group-average marker per step, and this keeps one chart library for real charts.
- **Moving to Astryx** (decided 9 Dec 2026): `@astryxdesign/core` is in beta (0.7.21). Pin the version, and upgrade it on purpose: Astryx changes between minor versions. Its colours and font come from `src/styles/astryx-theme.css`, which reads `tokens.css`. Every page has moved, and Polaris has been removed: its script, types, colour bridge and the old `Dropdown` and popover helpers are gone (9 Dec 2026).
