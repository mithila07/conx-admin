# ConX admin: rules for this repo

Taken from the handoff doc (3 Dec 2026, updated 4 Dec for the v2 pharmacy manager Home). They apply to every change.

## Build rules

- Polaris web components first. Build a custom component only when Polaris has none.
- No hex values outside `src/styles/tokens.css`, and no inline colours. Everything reads a `--conx-*` token.
- The admin brand is violet, the same hue as the chart ink (changed 4 Dec 2026 from the handoff doc's mint). Primary buttons are deep violet (`--conx-primary`) with white text (`--conx-on-primary`), at least 4.5:1 in every state, flat with a subtle gradient and no shadow or glow. Secondary buttons are white with violet text and a soft violet outline; pressed toggles, selected tabs and options use `--conx-selected-bg` with violet text; checkboxes, radios and switches fill with the primary. Links and the focus ring use `--conx-emphasis`; the dark sidebar is violet-black with a light violet marker (`--conx-shell-accent`).
- The primary violet never marks success. Success always shows a tick and a label, in the Polaris success tone.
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
- Super Admin work is parked until the pharmacy manager side is signed off.
- `/dev/components` is a review-only screen. It is in no menu and is removed before porting to ConX.

## How it fits together

- `src/styles/tokens.css`: the only colour values. `:root` holds the ConX clinical defaults; `[data-workspace='admin']` overrides the "where am I" colours.
- `src/styles/polaris-bridge.ts`: maps Polaris's private, build-hashed custom properties to `--conx-*` tokens at start-up. If Polaris changes its build, the bridge re-reads the hash. If it can't, the app still renders in stock Polaris colours and `/dev/components` shows "Polaris bridge off".
- `src/types/contract.ts`: the data contract from the handoff doc. Mocks in `src/mocks/` follow it. Add `?state=loading|empty|error` to any URL to force a state.
- Icons: Flaticon UIcons, regular straight (`fi fi-rs-NAME`), through `components/ui/Icon.tsx`. Polaris components take Polaris icon names.
- Motion: Motion (`motion/react`) with critically damped springs from `lib/motion.ts`. £ figures roll with NumberFlow (`@number-flow/react`) through `components/ui/Money.tsx`. Reduced motion falls back to fades. Animate UI was considered and not used: it needs shadcn, Tailwind and Radix.
- £ explanations: `Basis` in `components/ui/Money.tsx`, a real button with a Polaris `s-tooltip` via `interestfor`.
