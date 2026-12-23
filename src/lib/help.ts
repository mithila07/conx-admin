import { useSyncExternalStore } from 'react';
/*
 * Help content (account-and-help-design.md, sections 5 and 6). The assistant answers only from
 * these articles, says which ones it used, refuses clinical questions and hands over to a person.
 * Sample content for review: the real articles come from Healthya's help team.
 */

export const SUPPORT = { phone: '0208 0166 020', tel: '+442080166020', hours: 'Monday to Friday, 9am to 6pm; Saturday, 9am to 1pm' };
export const ILM_URL = 'https://ilm.example.com';

export type HelpCategory = 'rota' | 'users' | 'pgd' | 'services' | 'payments' | 'website';

/** Ordered by what managers set up most (board answer). */
export const CATEGORIES: { id: HelpCategory; label: string; icon: string; line: string }[] = [
  { id: 'rota', label: 'Rota and rooms', icon: 'calendar', line: 'Opening hours, shifts, time away and rooms' },
  { id: 'users', label: 'Users and roles', icon: 'users', line: 'Add your team and choose what they can do' },
  { id: 'pgd', label: 'PGD access', icon: 'file-signature', line: 'Sign PGDs and choose who can deliver a service' },
  { id: 'services', label: 'Services', icon: 'stethoscope', line: 'Switch services on, set prices and messages' },
  { id: 'payments', label: 'Payments and refunds', icon: 'credit-card', line: 'Take payments, refund and set your rules' },
  { id: 'website', label: 'Website', icon: 'globe', line: 'What patients see and book online' },
];

export type Article = {
  id: string;
  category: HelpCategory;
  title: string;
  summary: string;
  steps: string[];
  /** The exact page or setting. */
  there: { label: string; href: string };
  /** An iLM training video, where one exists. */
  video?: string;
  keywords: string[];
};

export const ARTICLES: Article[] = [
  {
    id: 'opening-hours',
    category: 'rota',
    title: 'Set your opening hours',
    summary: 'Opening hours decide when patients can book and what the calendar shows as closed.',
    steps: ['Open Settings, then Opening hours.', 'Tick the days you open and set the times. If you close for lunch, choose Add another time.', 'Add bank holidays and other one-off closures under Closures.', 'Save. Bookings outside the new hours are not moved; the page lists any that clash.'],
    there: { label: 'Opening hours', href: '/pm/settings/opening-hours' },
    keywords: ['open', 'opening', 'hours', 'closed', 'bank holiday', 'lunch', 'times', 'closure'],
  },
  {
    id: 'add-shifts',
    category: 'rota',
    title: 'Put someone on the rota',
    summary: 'Patients can only book a clinician who is on the rota for that time.',
    steps: ['Open Appointments and choose Rota.', 'Choose Add shift, then the person, the days and the times.', 'To repeat last week, choose Copy last week.', 'Shifts show on the calendar straight away.'],
    there: { label: 'Rota', href: '/pm/appointments?view=rota' },
    video: `${ILM_URL}/videos/rota`,
    keywords: ['rota', 'shift', 'shifts', 'schedule', 'clinician', 'working', 'copy week'],
  },
  {
    id: 'time-away',
    category: 'rota',
    title: 'Block time when someone is away',
    summary: 'Training, meetings and leave stop patients booking that person, and the calendar says why.',
    steps: ['Open Appointments and choose Rota.', 'Choose Add time away, then the person, the reason and the times.', 'Bookings already in that time are listed so you can move them in ConX.'],
    there: { label: 'Rota', href: '/pm/appointments?view=rota' },
    keywords: ['away', 'leave', 'holiday', 'training', 'meeting', 'unavailable', 'block', 'time off'],
  },
  {
    id: 'rooms',
    category: 'rota',
    title: 'Add consultation rooms',
    summary: 'Rooms let the calendar show who is in which room, and stop two bookings sharing one.',
    steps: ['Open Settings, then Rota setup.', 'Add each consultation room by name.', 'Choose whether the rota is planned by person or by room.'],
    there: { label: 'Rota setup', href: '/pm/settings/rota-setup' },
    keywords: ['room', 'rooms', 'consultation room', 'rota setup'],
  },
  {
    id: 'invite-user',
    category: 'users',
    title: 'Add a team member',
    summary: 'Each person signs in with their own account, so the record shows who did what.',
    steps: ['Open Settings, then Users and roles.', 'Choose Add user and enter their name and email.', 'Choose a clinical role, a support role, or one of each. Compare roles shows what each one can do.', 'They get an email to set a password. OTPs go to their email; turn on SMS OTP to text them as well.'],
    there: { label: 'Users and roles', href: '/pm/settings/users-and-roles' },
    keywords: ['invite', 'user', 'users', 'team', 'staff', 'add person', 'account', 'login', 'new starter'],
  },
  {
    id: 'roles',
    category: 'users',
    title: 'What each role can do',
    summary: 'Roles decide what someone can see and change. Only a customer support manager can change settings and users.',
    steps: ['Open Settings, then Users and roles.', 'Choose Compare roles to see every role side by side.', 'To change someone’s roles, open the menu in their row and choose Edit.'],
    there: { label: 'Users and roles', href: '/pm/settings/users-and-roles' },
    keywords: ['role', 'roles', 'permission', 'permissions', 'access', 'manager', 'clinician', 'prescriber', 'customer support'],
  },
  {
    id: 'sign-pgd',
    category: 'pgd',
    title: 'Sign a PGD so a service can be offered',
    summary: 'A service is ready to offer once its PGD is signed in iLM and someone trained is on the team.',
    steps: ['Open iLM and find the PGD for the service.', 'Read it and sign it. Each clinician who will deliver the service signs too.', 'Back in Settings, Services shows the service as ready to offer.'],
    there: { label: 'Disabled services', href: '/pm/settings/services?show=off' },
    video: `${ILM_URL}/videos/pgd`,
    keywords: ['pgd', 'sign', 'signed', 'patient group direction', 'ilm', 'not ready', 'expired'],
  },
  {
    id: 'who-delivers',
    category: 'pgd',
    title: 'Choose who can deliver a service',
    summary: 'Only clinicians who are trained and have signed the PGD can be booked for a service.',
    steps: ['Open Settings, then Services, and open the service.', 'In Who and how, tick the clinicians who deliver it.', 'Save. Assign on the Appointments page only offers these people.'],
    there: { label: 'Services', href: '/pm/settings/services' },
    keywords: ['who', 'trained', 'clinician', 'deliver', 'assign', 'booked'],
  },
  {
    id: 'switch-service',
    category: 'services',
    title: 'Switch a service on or off',
    summary: 'A service you switch on can be booked straight away. Switching off keeps the bookings already made.',
    steps: ['Open Settings, then Services.', 'Tick the service and choose Switch on or Switch off.', 'Check the count in the question, then confirm.'],
    there: { label: 'Services', href: '/pm/settings/services' },
    keywords: ['service', 'services', 'switch on', 'switch off', 'enable', 'disable', 'offer'],
  },
  {
    id: 'service-price',
    category: 'services',
    title: 'Change a consultation price',
    summary: 'New prices apply to new bookings. Patients already booked pay what they were quoted.',
    steps: ['Open Settings, then Consultation prices.', 'Change the price. The group and national averages show beside it.', 'Save.'],
    there: { label: 'Consultation prices', href: '/pm/settings/consultation-prices' },
    keywords: ['price', 'prices', 'cost', 'charge', 'fee', 'deposit', 'consultation price'],
  },
  {
    id: 'patient-messages',
    category: 'services',
    title: 'Change the messages patients get',
    summary: 'Confirmations, reminders and aftercare go by email, SMS or both. SMS is billed per message.',
    steps: ['Open Settings, then Notifications.', 'Tick email or SMS for each moment.', 'For a single service, open it in Services and choose Patient messages.'],
    there: { label: 'Notifications', href: '/pm/settings/notifications' },
    keywords: ['reminder', 'reminders', 'message', 'messages', 'sms', 'email', 'text', 'confirmation', 'aftercare', 'notification'],
  },
  {
    id: 'refund',
    category: 'payments',
    title: 'Refund a patient',
    summary: 'You can refund online payments here. Payments taken in the pharmacy are refunded at the till.',
    steps: ['Open Payments and find the payment.', 'Choose Refund. The amount starts at what your refund rules give, and you can lower it.', 'Choose a reason and confirm. The money goes back to the patient’s card.'],
    there: { label: 'Payments', href: '/pm/payments' },
    keywords: ['refund', 'refunds', 'money back', 'return', 'cancel', 'repay'],
  },
  {
    id: 'refund-rules',
    category: 'payments',
    title: 'Set your refund rules',
    summary: 'Refund rules decide how much a patient gets back when they cancel or don’t attend.',
    steps: ['Open Settings, then Refund rules.', 'Set how much is refunded for each amount of notice.', 'Set what happens when a patient doesn’t attend. The examples show the result before you save.'],
    there: { label: 'Refund rules', href: '/pm/settings/refund-rules' },
    keywords: ['refund rules', 'cancellation', 'notice', 'did not attend', 'dna', 'no show', 'policy'],
  },
  {
    id: 'online-payments',
    category: 'payments',
    title: 'Take payments online',
    summary: 'With online payments set up, patients pay when they book.',
    steps: ['Open Settings, then Payment methods.', 'Connect online payments. You’ll be sent to the provider’s secure page.', 'Choose which ways you take payment in the pharmacy.'],
    there: { label: 'Payment methods', href: '/pm/settings/payment-methods' },
    keywords: ['online payment', 'card', 'pay online', 'payment methods', 'payout', 'stripe', 'take payment'],
  },
  {
    id: 'discount-codes',
    category: 'payments',
    title: 'Create a discount code',
    summary: 'A code takes a percentage or an amount off, for every service or the ones you choose.',
    steps: ['Open Settings, then Discount codes.', 'Choose New code. Set the amount, the services and the dates.', 'Save. The code works on your website straight away.'],
    there: { label: 'Discount codes', href: '/pm/settings/discount-codes' },
    keywords: ['discount', 'code', 'voucher', 'offer', 'promotion', 'coupon'],
  },
  {
    id: 'website-services',
    category: 'website',
    title: 'Show a service on your website',
    summary: 'Services switched on with online booking show on your WebX site.',
    steps: ['Open Settings, then Services, and open the service.', 'In Booking, tick Patients can book online.', 'Save. The website updates within a few minutes.'],
    there: { label: 'Services', href: '/pm/settings/services' },
    keywords: ['website', 'webx', 'online booking', 'book online', 'site', 'show'],
  },
  {
    id: 'how-sick-notes-work',
    category: 'website',
    title: 'How sick notes work',
    summary: 'Patients request a note on your website and pay upfront. A Healthya doctor reviews it; you never see the patient’s answers or the note.',
    steps: [
      'A patient requests a note on your website and pays online.',
      'A Healthya doctor reviews it in ConX. They may ask the patient a question.',
      'If approved, the signed note is emailed to the patient as a PDF on your letterhead. You can’t edit it.',
      'If declined, the patient is refunded automatically.',
      'Your page shows the status and payment of every request, and what you earn from each note.',
    ],
    there: { label: 'Sick note settings', href: '/pm/settings/services/sick-notes' },
    keywords: ['sick note', 'sick notes', 'fit note', 'letter', 'travel letter', 'gym letter', 'fit to return', 'doctor', 'letterhead'],
  },
];

export const articleById = (id: string | undefined) => ARTICLES.find((a) => a.id === id);

/* ---------------- Search and the assistant ---------------- */

const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9’' ]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w));
const STOP = new Set(['the', 'and', 'how', 'can', 'what', 'who', 'for', 'our', 'your', 'you', 'does', 'with', 'are', 'this', 'that', 'when', 'where', 'why', 'which', 'from', 'into', 'want', 'need', 'get', 'set', 'there', 'they', 'them', 'have', 'has', 'not', 'patient', 'patients']);

export function scoreArticle(a: Article, q: string) {
  const text = q.toLowerCase();
  let score = 0;
  for (const k of a.keywords) if (text.includes(k)) score += k.includes(' ') ? 4 : 3;
  const hay = `${a.title} ${a.summary} ${a.steps.join(' ')}`.toLowerCase();
  for (const w of words(q)) if (hay.includes(w)) score += 1;
  return score;
}

export function searchArticles(q: string) {
  if (!q.trim()) return [];
  return ARTICLES.map((a) => ({ a, s: scoreArticle(a, q) }))
    .filter((x) => x.s >= 2)
    .sort((x, y) => y.s - x.s)
    .map((x) => x.a);
}

/** Clinical questions go to a clinician or ConX's clinical guidance, never to this assistant. */
const CLINICAL = /\b(dose|doses|dosage|symptom|symptoms|diagnos\w*|side[- ]effects?|interactions?|contraindicat\w*|pregnan\w*|breastfeed\w*|allerg\w*|overdose|safe to take|should (i|they|he|she) take|how much \w+ (can|should)|treat(ment)? for|is it safe|rash|infection|antibiotic\w*|blood pressure reading|bmi of)\b/i;

export type AssistantAnswer =
  | { kind: 'answer'; text: string; steps: string[]; sources: Article[] }
  | { kind: 'clinical' }
  | { kind: 'unknown' };

export function answer(q: string): AssistantAnswer {
  if (CLINICAL.test(q)) return { kind: 'clinical' };
  const hits = searchArticles(q);
  if (hits.length === 0) return { kind: 'unknown' };
  const top = hits[0];
  // A second article is cited only when it matches nearly as well as the first
  const best = scoreArticle(top, q);
  const second = hits[1] && scoreArticle(hits[1], q) >= best * 0.75 ? [hits[1]] : [];
  return { kind: 'answer', text: top.summary, steps: top.steps, sources: [top, ...second] };
}

/* ---------------- The assistant panel: opened from the help menu or any page ---------------- */

let assistantOpen = false;
const assistantListeners = new Set<() => void>();
export function setAssistantOpen(open: boolean) {
  assistantOpen = open;
  assistantListeners.forEach((l) => l());
}
export const useAssistantOpen = () =>
  useSyncExternalStore(
    (l) => {
      assistantListeners.add(l);
      return () => assistantListeners.delete(l);
    },
    () => assistantOpen,
  );

/* ---------------- "Was this helpful?" answers, kept for the session ---------------- */

const HELPFUL = 'conx.help.helpful';
export function helpfulAnswer(id: string): 'yes' | 'no' | null {
  const all = JSON.parse(sessionStorage.getItem(HELPFUL) ?? '{}') as Record<string, 'yes' | 'no'>;
  return all[id] ?? null;
}
export function setHelpful(id: string, v: 'yes' | 'no') {
  const all = JSON.parse(sessionStorage.getItem(HELPFUL) ?? '{}') as Record<string, 'yes' | 'no'>;
  sessionStorage.setItem(HELPFUL, JSON.stringify({ ...all, [id]: v }));
}
