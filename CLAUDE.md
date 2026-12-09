# ConX admin: rules for this repo

Taken from the handoff doc (3 Dec 2026, updated 4 Dec for the v2 pharmacy manager Home). They apply to every change.

## Build rules

- Astryx first (`@astryxdesign/core`; decided 9 Dec 2026, replacing Polaris). Build a custom component only when Astryx has none. Every page is on Astryx (moved 9 Dec 2026), and Polaris was removed the same day: no Polaris script, tags, types or bridge. Don't bring it back.
- No hex values outside `src/styles/tokens.css`, and no inline colours. Everything reads a `--conx-*` token.
- The admin brand is violet, the same hue as the chart ink (changed 4 Dec 2026 from the handoff doc's mint). Primary buttons are deep violet (`--conx-primary`) with white text (`--conx-on-primary`), at least 4.5:1 in every state, flat with a subtle gradient and no shadow or glow. Secondary buttons are white with violet text and a soft violet outline; pressed toggles, selected tabs and options use `--conx-selected-bg` with violet text; checkboxes, radios and switches fill with the primary. Links and the focus ring use `--conx-emphasis`; the dark sidebar is violet-black with a light violet marker (`--conx-shell-accent`).
- The primary violet never marks success. Success always shows a tick and a label, in the success tone.
- One chart library (Recharts). Chart titles state the finding, not the metric.
- Colour palette: five bright identity hues (violet, sunflower, lime, sky, rose), each with tint, ink and text steps in `tokens.css`. Inks are fills only; words and small icons use the `-text` step. All five inks are equally vivid so they read as one family; status green, red and yellow are bright too, with text steps that still pass 4.5:1. No orange anywhere. Chart slots `--conx-chart-1..5` are in a validated fixed order; never cycle them. Pharmacy manager charts use only violet (money in), rose (money lost), grey (comparison) and the hatch (potential). Empty tracks and "potential" use the hatch texture. Status hues are reserved and never used for identity.
- Every number shows its period and what it is compared with.
- Benchmarks use averages only and never name another pharmacy. Show two wherever a benchmark appears: the group average, and the national average (every pharmacy on the ConX platform).
- Super Admin screens show no patient-identifiable data.
- Every data component has loading, empty and error states.
- Copy is plain British English, sentence case, no exclamation marks.
- No `[REPLACE]` placeholders on screen (changed 4 Dec 2026). Where a real value is still unknown, show plausible sample data, and list it in the README under "Sample values to confirm".
- Check at 1440 and 1280 wide, and keyboard-only.

## Scope for phase 1

- Pharmacy manager Home is a money page: what the branch earned, lost and could earn more. Every figure is in pounds, tied to the pharmacy's own prices, labelled with its period, and shows how it was worked out on hover or focus.
- No clinical tasks, charts or rates on pharmacy manager Home. Today, the consultations chart, the appointment journey, DNA and outcome rates move to the ConX dashboard.
- Untapped and Earn more figures are a minimum ("at least"), never a promise.
- Home leaves out the NHS gateway band until ConX records the gateway outcome.
- Gamification: up to 3 weekly branch money goals, a streak of weeks with nothing left to recover, and money milestones. Always on, never speed.
- Team goals (added 7 Dec 2026): the manager sets one goal in pounds per team member and chooses the reward. Home shows each person's progress and whether the reward is earned, so the manager can assess the team. Only the manager sees it.
- Patients on Home (added 7 Dec 2026): new and returning patients, and where they came from (PMR system, GP referral, repeat prescription, walk-in, NHS 111, online booking), each source with its £. Counts and £ only; Home names no patient.
- Patients to contact (added 7 Dec 2026): patients due a follow-up by service (blood pressure recheck, weight management review and so on), with the count, an "at least" £ and a link to the list of who to contact. This is the one exception to "no clinical tasks" below.
- The look stays as built (soft palette, glass cards). The brief's "no extra shadows or gradients" line doesn't apply here.
- Patients (`/pm/patients`, `/pm/patients/:id`, built 8 Dec 2026 from `patients-design.md`): the manager's customer list and record. No clinical notes, outcomes or documents; those stay in ConX behind one link. Never show a security answer or ethnicity. Opening a record never starts a call; the view is logged silently. Account status and phone verification are always two separate fields. Test accounts are left out of every count. Tables are the Astryx `Table` with rows composed by hand; fields, menus, popovers, chips, badges and pagination are Astryx too, and modals use `components/astryx/Modal.tsx`. Custom only where Astryx has none: tabs, the side sheet and the summary tiles.
- Add patient (updated 9 Dec 2026 from `add-patient-modal-update.md`): a modal (`components/astryx/Modal.tsx`) that looks the patient up on NHS records first (Find on NHS, Check details, Add contact details). Details from NHS records are read-only; manual entry is the fallback and is saved as "Not checked with NHS". The lookup is a mock in `src/lib/pds.ts`. Still to build: the record's NHS badge with "Check with NHS", and the list's Source filter.
- Settings (`/pm/settings`, `/pm/settings/:id`, built 8 Dec 2026 from `settings-design.md`): one branch's setup in two panes, 16 settings, each with its own address. Every page goes through `Frame` (`src/pages/pm/settings/frame.tsx`): title and one sentence, one save bar, the question before leaving with unsaved changes, when it takes effect, who changed it last. Fields are edited in place; no row-level Edit buttons. Prices, markup, discounts and refund rules show the result before saving. Custom components are only SettingsNav, SaveBar, HoursRow and SentenceRule; the rest is Astryx. `Block` is a flat card with a heading; `Dialog` wraps the shared Modal, with its buttons in `footer`. Where the brief and this file disagree, this file wins: no products bar, violet not mint, no `[REPLACE]` on screen, no seats on Plan and products. The app uses a data router (`createBrowserRouter`) because the unsaved-changes question needs `useBlocker`.
- Gradient washes, glass cards and tinted glows are for Home only (8 Dec 2026). Every other page is flat: white surfaces, hairline borders, no gradients. The Healthya products bar is on Home only too.
- Super Admin work is parked until the pharmacy manager side is signed off.
- `/dev/components` is a review-only screen. It is in no menu and is removed before porting to ConX.
- `/dev/astryx` is a review-only screen for the Astryx move: the foundation (buttons, money, search, badges, banners) and three pieces rebuilt (Users table, Add patient step 1, Opening hours). In no menu; removed with `/dev/components`.

## How it fits together

- `src/styles/tokens.css`: the only colour values. `:root` holds the ConX clinical defaults; `[data-workspace='admin']` overrides the "where am I" colours.
- `src/lib/patients.ts`: patient formatting, the saved-view rules, and a review-only in-memory store so add, edit, merge and log-a-call can be tried on mock data. The real API replaces the store.
- `src/lib/settings.ts`: the list of settings, the field helpers `num`, `text` and `ticked` (they take the value an Astryx field hands back; an empty number is NaN), the search (titles, keywords, old menu names) and a review-only store for drafts and saves. Mocks are one file per setting in `src/mocks/settings/`. Add `?save=fail` to a settings URL to see a failed save.
- `src/types/contract.ts`: the data contract from the handoff doc. Mocks in `src/mocks/` follow it. Add `?state=loading|empty|error` to any URL to force a state.
- Dropdowns (9 Dec 2026): never `s-select` or a native `<select>`, because both draw the browser's own list. Use the Astryx `Selector`. Switches are Astryx `Switch`; never a custom toggle.
- Icons: Flaticon UIcons, regular straight (`fi fi-rs-NAME`), through `components/ui/Icon.tsx`. Pass `<Icon />` to Astryx `icon`/`startIcon` props. Astryx's own icons (chevrons, close, ticks, status) are Flaticon too, through `components/astryx/icons.tsx`.
- Astryx setup (9 Dec 2026): `main.tsx` loads `@astryxdesign/core/astryx.css`, then `src/styles/astryx-theme.css`, which points every Astryx token at a `--conx-*` token and sets the button, badge and selected-state rules above. No Astryx theme package and no `defineTheme`, so `tokens.css` stays the only colour source. `base.css` keeps its element defaults in `@layer reset`, so Astryx wins over them; our `.cx-*` classes stay unlayered. `components/astryx/AstryxProvider.tsx` wraps every route: `en-GB` (24-hour times, British dates) and in-app links through React Router. Astryx has no money or search field: use `components/astryx/MoneyInput.tsx` (NumberInput, £, 2 decimals, empty is null) and `SearchInput.tsx` (TextInput with the search icon). A field's error goes through `errorStatus(message)` in `components/astryx/status.ts`. Don't run `astryx init`: it rewrites this file.
- Motion: Motion (`motion/react`) with critically damped springs from `lib/motion.ts`. £ figures roll with NumberFlow (`@number-flow/react`) through `components/ui/Money.tsx`. Reduced motion falls back to fades. Animate UI was considered and not used: it needs shadcn, Tailwind and Radix.
- £ explanations: `Basis` in `components/ui/Money.tsx`, a real button with an Astryx `Tooltip` beside it (`anchorRef`, so no wrapping `<div>` and it can sit inside a sentence). It opens on hover and on focus.
