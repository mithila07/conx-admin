/**
 * Mock data contract, from the handoff doc ("Mock data contract", 3 Dec 2026).
 * Both dashboards read these shapes, so swapping in the real API later only changes useMock.
 *
 * Two optional fields are added beyond the doc, both marked EXTENSION:
 *  - ActionItem.ageDays: Super Admin sorts "oldest first within a severity", which needs an age.
 *  - Metric.periodLabel: every number shows its period on screen.
 *  - Metric.history: last 8 weeks, oldest first, for the trend curve on a stat tile.
 *  - ActionItem.basis: Recover rows show how their £ was worked out.
 *  - PmHome.weeks / milestones: the streak's last 12 weeks and the money milestones.
 *  - PmHome.products[].iLM team rows: the iLM chip's panel lists modules unlocked per team member.
 *  - AdminHome: client sizes, support by age, finance retry detail (see the type).
 */

// Shared
export type Period = {
  preset: 'today' | 'this-week' | 'last-7' | 'last-30' | 'this-month' | 'custom';
  from: string;
  to: string;
};
export type Compare = 'group-average' | 'previous-period' | 'none';
export type Tone = 'success' | 'warning' | 'critical' | 'info' | 'neutral';

export type Metric = {
  id: string;
  label: string;
  value: number | null; // null = not captured
  unit: 'count' | 'percent' | 'gbp' | 'days';
  higherIsBetter: boolean;
  compareValue: number | null;
  compareLabel: string; // 'group average', 'last week'
  periodLabel?: string; // EXTENSION: 'This week'
  history?: number[]; // EXTENSION: last 8 weeks, oldest first
};

export type Team = 'support' | 'clinical' | 'finance';

export type ActionItem = {
  id: string;
  title: string; // '2 consultations started but not saved'
  count: number;
  valueGbp?: number; // ranks the list
  severity: Tone;
  team?: Team; // Super Admin only
  href: string; // opens the filtered list
  ageDays?: number; // EXTENSION: oldest first within a severity
};

export type JourneyStage = 'booked' | 'attended' | 'saved' | 'outcome' | 'follow-up';

/** Gallery-only product card states (the v1 product list). */
export type ProductState = 'active' | 'not-active' | 'requested' | 'suggested';

// Money: every £ carries its comparison and how it was worked out (shown on hover).
export type Money = {
  gbp: number;
  compareGbp: number | null; // same figure for the comparison
  compareLabel: string; // 'last week', 'group average'
  basis: string; // shown on hover: how it was worked out
};

export type PmProductId = 'conx' | 'ilm' | 'webx' | 'recall' | 'mypharmacy';
export type PmProductState = 'in-use' | 'not-in-use' | 'requested';

export type LeakCause = 'no-show' | 'late-cancel' | 'unsaved' | 'unpaid' | 'refund';
export type PatientSource = 'pmr' | 'gp-referral' | 'repeat-prescription' | 'walk-in' | 'nhs-111' | 'online-booking';
export type OpportunityKind = 'idle-service' | 'trending-service' | 'price-below-average' | 'free-capacity' | 'product';

// Pharmacy manager Home: /mocks/pm-home.json (v2: a money page)
export type PmHome = {
  branch: { id: string; name: string };
  branches: { id: string; name: string }[]; // only branches the user is added to
  daysLive: number; // Getting set up shows while <= 28
  setup: { step: string; doneOn: string | null }[];
  products: {
    id: PmProductId;
    name: string;
    state: PmProductState;
    capabilities: [string, string, string];
    valueLine: string; // what it's worth to this branch
    ssoUrl?: string; // in use only
    team?: { user: string; unlocked: number; total: number }[]; // EXTENSION: iLM only
  }[];
  money: {
    earned: Money & { onlineGbp: number; inPharmacyGbp: number };
    lost: Money;
    untapped: Money;
    toRecover: Money;
  };
  recover: (ActionItem & { basis?: string })[]; // overdue orders, unsaved consultations, no-shows to rebook
  // CHANGED from the brief: ConX is priced per branch with unlimited users, so there are no seats
  conxValue: { incomeGbp: number; planCostGbp: number };
  // EXTENSION: national averages cover every pharmacy on the ConX platform. Averages only, never a named pharmacy
  leaks: { cause: LeakCause; lostGbp: number; rate: number; groupAverageRate: number; nationalAverageRate: number }[];
  opportunities: {
    kind: OpportunityKind;
    title: string;
    valueGbp: number;
    basis: string;
    action: { label: string; href: string };
  }[];
  incomeByService: { name: string; priceGbp: number; thisWeek: number; lastWeek: number }[];
  group: {
    incomePerConsultationGbp: number;
    groupAverageGbp: number;
    nationalAverageGbp: number;
    keptShare: number;
    groupKeptShare: number;
    nationalKeptShare: number;
  };
  goals: { id: string; label: string; targetGbp: number; doneGbp: number }[];
  streakWeeks: number; // weeks with nothing left to recover
  // ADDED 7 Dec 2026: who came in, and where from. Counts and £ only; no patient is named on Home
  patients: {
    newCount: number;
    returningCount: number;
    compareNewCount: number | null;
    compareReturningCount: number | null;
    compareLabel: string; // 'last week'
    groupNewShare: number; // % of patients who were new: group average
    nationalNewShare: number; // the same, across every pharmacy on ConX
    sources: { source: PatientSource; patients: number; incomeGbp: number }[];
  };
  // ADDED 7 Dec 2026: patients due a follow-up or a reach-out, by service. A minimum, never a promise
  recall: { id: string; service: string; reason: string; due: number; valueGbp: number; basis: string; href: string }[];
  // ADDED 7 Dec 2026: one goal per team member, set by the manager, with the reward the manager chose
  teamGoals: { id: string; user: string; role: string; label: string; targetGbp: number; doneGbp: number; reward: string; basis: string }[];
  // EXTENSIONS
  weeks?: ('clean' | 'paused' | 'not-clean' | 'current')[]; // last 12 weeks, oldest first; clean = nothing left to recover
  milestones?: { id: string; label: string; icon: string; earnedOn: string | null; progress?: string }[];
};

// Super Admin Home: /mocks/admin-home.json
export type AdminHome = {
  // EXTENSION on each client: branches, live branches and seats used, for the switcher and health table
  clients: { id: string; name: string; branches?: number; branchesLive?: number; seatsUsedPct?: number }[];
  needsAction: ActionItem[];
  support: {
    openIssues: number;
    oldestOpenDays: number;
    contactsThisWeek: number;
    contactsLastWeek?: number; // EXTENSION: every number shows what it's compared with
    byAge?: { label: string; count: number }[]; // EXTENSION: open issues by age, newest first
  };
  metrics: Metric[]; // active-clients, branches-live, seats-used, consultations
  newClients: {
    id: string;
    name: string;
    daysLive: number;
    setupStep: string;
    supportContacts: number;
    stalled: boolean;
  }[];
  finance: {
    failedPayments: number;
    invoicesDueThisWeek: number;
    invoicesDueGbp?: number; // EXTENSION
    // EXTENSION: "Failed payments with retry status". Client names only, never patients.
    failed?: { id: string; clientId: string; client: string; amountGbp: number; retry: 'scheduled' | 'used-up'; nextRetryOn?: string }[];
  };
  health: { clientId: string; name: string; setup: Tone; usage: Tone; payment: Tone; support: Tone }[];
  dataHealth: { recordingGaps: number; testAccounts: number };
};

// Patients (pharmacy manager, phase 2): /mocks/patients.json and /mocks/patient-16326.json
export type AccountStatus = 'active' | 'invited' | 'deactivated';
export type PatientViewId = 'all' | 'new' | 'due-back' | 'lapsed' | 'owes' | 'duplicates';
export type PayChannel = 'online' | 'in-pharmacy';

/** Where a patient's details came from. PDS is the NHS Personal Demographics Service.
 *  The brief calls this PatientSource; that name is taken by Home's "where patients came from". */
export type RecordSource = { kind: 'pds' | 'manual'; checkedAt: string | null; restricted: boolean };

export type PatientRow = {
  id: string;
  name: string;
  age: number;
  sex: string;
  mobile: string | null;
  mobileVerified: boolean;
  email: string | null;
  lastVisit: { date: string; service: string } | null;
  visits: number;
  lifetimeSpendGbp: number;
  periodSpendGbp: number;
  owesGbp: number;
  account: AccountStatus;
  isTest: boolean; // excluded from counts and lists
  // EXTENSIONS: the views, filters and search need these
  dob: string;
  postcode: string;
  nhsNumber: string | null;
  added: string;
  services: string[];
  paid: PayChannel[];
  nextDue: { service: string; date: string } | null;
  duplicate: { withId: string; name: string; reason: string; strength: number } | null;
  source?: RecordSource; // set by Add patient (9 Dec 2026 brief); the record badge and list filter are still to build
};

export type PatientsPage = {
  branch: { id: string; name: string };
  total: number;
  summary: Metric[];
  dueBackValueGbp: number; // EXTENSION: £ if everyone due back rebooks
  views: { id: PatientViewId; count: number }[];
  rows: PatientRow[];
  page: { number: number; size: number; totalPages: number };
  services: string[]; // EXTENSION: services switched on at this branch, for the filter
};

export type PatientActivity = { date: string; who: string; kind: 'view' | 'change' | 'call'; detail: string };
export type PatientConsent = { channel: 'sms' | 'email' | 'whatsapp'; purpose: 'care' | 'offers'; given: boolean; date: string | null };

export type PatientRecord = {
  id: string;
  name: string;
  dob: string;
  sex: string;
  patientSince: string;
  addedBy: string;
  branch: string;
  account: AccountStatus;
  contact: { mobile: string | null; mobileVerified: boolean; email: string | null; address: string; postcode: string };
  health: { nhsNumber: string | null; gp: { name: string; address: string; phone: string } | null };
  securityQuestionSet: boolean; // never the answer
  preferences: { channel: string; language: string }; // EXTENSION: sample fields, to confirm
  summary: { lifetimeSpendGbp: number; visits: number; lastVisit: string | null; owesGbp: number; nextDue: { service: string; date: string } | null };
  history: { date: string; type: 'appointment' | 'order'; item: string; status: string; priceGbp: number; paid: PayChannel | null; conxUrl: string }[];
  payments: { date: string; amountGbp: number; channel: PayChannel; refundableGbp: number }[];
  consent: PatientConsent[];
  messages: { date: string; channel: 'sms' | 'email'; summary: string; delivered: boolean }[];
  activity: PatientActivity[];
  duplicates: { id: string; name: string; reason: string }[];
  conxRecordUrl: string;
};

/** Every data component renders one of these. */
export type LoadState = 'loading' | 'ready' | 'empty' | 'error';

/* ---------------- Settings (pharmacy manager), from settings-design.md ---------------- */

export type SettingGroup = 'pharmacy' | 'team' | 'services' | 'prices' | 'payments' | 'messages' | 'alerts' | 'plan';
export type SettingChange = { by: string; at: string; what?: string };

export type SettingMeta = {
  id: string; // 'opening-hours'
  group: SettingGroup;
  title: string;
  keywords: string[]; // includes the old names: 'business hours', 'rota management'
  scope: 'branch' | 'account';
  canEdit: boolean;
  lastChanged: SettingChange | null;
};

/** One mock file per setting: the value, and who changed it. */
export type SettingFile<T> = { lastChanged: SettingChange | null; history: SettingChange[]; value: T };

export type PharmacyDetails = {
  tradingName: string; legalName: string; gphcNumber: string;
  address1: string; address2: string; town: string; postcode: string;
  phone: string; email: string; website: string;
  logoName: string | null;
};

export type DayId = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export type HoursDay = { day: DayId; open: boolean; start: string; end: string; breaks: { start: string; end: string }[] };
export type OpeningHours = {
  week: HoursDay[];
  bankHolidays: { date: string; name: string; open: boolean; start?: string; end?: string }[];
  closures: { date: string; reason: string }[];
  /** Booked appointments, so a change of hours can say which ones it leaves outside. */
  booked: { date: string; time: string; service: string }[];
};

export type SettingsUser = {
  id: string; name: string; email: string; mobile: string;
  role: string; status: 'active' | 'invited' | 'deactivated';
  lastSignedIn: string | null; healthyaSupport: boolean;
  ilm: { done: number; total: number } | null;
};

export type RotaSetup = {
  mode: 'clinician' | 'pharmacy' | 'rooms';
  rooms: { id: string; name: string; services: string; capacity: number }[];
  shift: { start: string; end: string; breakStart: string; breakEnd: string };
};

export type ServiceSetting = {
  id: string; name: string; category: string; funding: 'nhs' | 'private';
  ageMin: number; ageMax: number; sex: 'any' | 'female' | 'male';
  priceGbp: number | null; groupAverageGbp: number | null;
  on: boolean;
  readiness: { pgdSigned: boolean; teamTrained: boolean; priceSet: boolean };
  journey: ('signup-pds' | 'questionnaire' | 'book')[];
  similarBranchesWeekly: number | null;
  description: string;
  upcomingBookings: number;
};

export type ShopProduct = { id: string; name: string; category: string; priceGbp: number; published: boolean; doses: string };
export type PrivatePom = { id: string; name: string; category: string; available: boolean };
export type ShopProducts = { shop: ShopProduct[]; poms: PrivatePom[] };

export type ConsultationPrices = {
  rows: { id: string; service: string; priceGbp: number; groupAverageGbp: number; nationalAverageGbp: number; nhsFeeGbp: number | null }[];
  deposit: { on: boolean; amountGbp: number };
};

export type MarkupBand = { fromGbp: number; toGbp: number | null; markupPct: number };
export type MedicinePricing = { bands: MarkupBand[]; minimumGbp: number };

export type DocumentFees = { rows: { id: string; label: string; feeGbp: number; groupAverageGbp: number; nationalAverageGbp: number }[] };

export type RefundBand = { moreThanHours: number; refundPct: number };
export type RefundRules = {
  /** Longest notice first. Empty means no rules are set. */
  bands: RefundBand[];
  /** Refund when the notice is shorter than the last band. */
  otherwisePct: number;
  dna: { depositPct: number; fullPct: number };
};

export type PaymentMethods = {
  online: { provider: string; status: 'connected' | 'not-connected'; payoutEnding: string; payoutSchedule: string };
  inPharmacy: { on: boolean; methods: string[] };
};

export type DiscountCode = {
  id: string; code: string; kind: 'percent' | 'fixed'; amount: number;
  services: string[]; // empty means every service
  start: string; end: string; used: number; limit: number | null; ended: boolean;
};

export type NotificationSettings = {
  rows: { id: string; moment: string; email: boolean; sms: boolean; preview: string }[];
  smsPricePence: number;
};

export type MessageTemplate = { id: string; name: string; channel: 'email' | 'sms'; services: string[]; subject: string; body: string; edited: string };
export type MessageTemplates = { own: MessageTemplate[]; shared: MessageTemplate[] };

export type TeamAlerts = {
  alerts: { id: string; label: string; help: string }[];
  people: { id: string; name: string; role: string; on: string[] }[];
};

export type PlanAndProducts = {
  plan: string; nextInvoice: string; accountOwner: string;
  products: { id: string; name: string; state: 'in-use' | 'not-in-use' | 'requested'; line: string }[];
};
