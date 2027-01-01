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

export type PmProductId = 'conx' | 'ilm' | 'webx' | 'recall' | 'mypharmacy' | 'sick-notes';
export type PmProductState = 'in-use' | 'not-in-use' | 'requested';

export type LeakCause = 'no-show' | 'late-cancel' | 'unsaved' | 'unpaid' | 'refund';
export type PatientSource = 'pmr' | 'gp-referral' | 'repeat-prescription' | 'walk-in' | 'nhs-111' | 'online-booking';
export type OpportunityKind = 'idle-service' | 'trending-service' | 'price-below-average' | 'free-capacity' | 'product';

// Pharmacy manager Home: /mocks/pm-home.json (v2: a money page)
export type PmHome = {
  // EXTENSION (home-free-slots.md): appointments not booked yet, next 7 days
  freeSlots?: FreeSlots;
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
  // ADDED 21 Dec 2026: how the period's appointments became consultations, and what each step was worth.
  // Appointments due = saved + unsaved + didNotAttend + cancelledLate, so every step adds up
  consultations: {
    saved: number;
    compareDue: number | null; // appointments scheduled in the comparison period
    compareLabel: string; // 'last week'
    savedGbp: number; // saved consultations × their prices
    unsaved: number; // started, notes never saved
    unsavedGbp: number;
    didNotAttend: number;
    cancelledLate: number;
    neverStartedGbp: number; // the price of both
    prescriptions: number; // saved consultations that ended in a prescription
    bookedOnline: number; // of the appointments due; the rest were booked in the pharmacy
    averageMins: number;
    remote: number; // saved consultations held by video or phone
    /** Average length and count by how the consultation was held. */
    byMode?: { mode: 'face' | 'video' | 'phone'; averageMins: number; count: number }[];
    servicesOn: number; // services switched on
  };
  recover: (ActionItem & { basis?: string })[]; // overdue orders, unsaved consultations, no-shows to rebook
  // CHANGED from the brief: ConX is priced per branch with unlimited users, so there are no seats
  // What came in through ConX, and what ConX cost, at the prices on Settings › Plan and billing.
  // Monthly charges are this period's share (× 12 ÷ 52 a week). NHS consultations have no ConX charge.
  conxValue: { incomeGbp: number; income: ConxIncomeLine[]; costs: ConxCostLine[] };
  // EXTENSION: national averages cover every pharmacy on the ConX platform. Averages only, never a named pharmacy
  leaks: { cause: LeakCause; lostGbp: number; rate: number; groupAverageRate: number; nationalAverageRate: number }[];
  opportunities: {
    kind: OpportunityKind;
    title: string;
    valueGbp: number;
    basis: string;
    action: { label: string; href: string };
  }[];
  // CHANGED 21 Dec 2026: each service's saved consultations by week, with its conditions where it has them
  serviceWeeks: string[]; // Mondays, oldest first; the last is the current week
  incomeByService: {
    id: string;
    name: string;
    priceGbp: number;
    funding: 'nhs' | 'private';
    thisWeek: number;
    lastWeek: number;
    weeks: number[]; // one per serviceWeeks
    conditions?: { name: string; weeks: number[] }[]; // add up to weeks
  }[];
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
  recall: { id: string; service: string; reason: string; due: number; valueGbp: number; basis: string; href: string; serviceId?: string }[];
  // ADDED 7 Dec 2026: one goal per team member, set by the manager, with the reward the manager chose
  teamGoals: { id: string; user: string; role: string; label: string; targetGbp: number; doneGbp: number; reward: string; basis: string }[];
  // EXTENSIONS
  weeks?: ('clean' | 'paused' | 'not-clean' | 'current')[]; // last 12 weeks, oldest first; clean = nothing left to recover
  milestones?: {
    id: string;
    group: 'essential' | 'later'; // essential = the steps every branch needs, in order; later = money milestones
    label: string;
    icon: string; // the badge art's name
    earnedOn: string | null;
    progress?: string; // "4 of 12 weeks"
    why?: string; // one sentence, shown while this is the next step
    action?: string;
    href?: string;
  }[];
  /** ADDED 22 Dec 2026: each team member's own milestones. Counts and steps only, never money or speed. */
  staffMilestones?: StaffMilestones[];
};

/** One day of the next 7, starting today. Closed days carry the reason. */
export type FreeSlotDay = {
  date: string;
  booked: number;
  /** Free rota time for each clinician, in minutes. Appointments = minutes ÷ the shortest appointment. */
  freeMins: number[];
  closed?: string;
  noNames?: boolean;
};
/**
 * Appointments not booked yet, from now to the end of day 7, inside opening hours and not blocked
 * (break, time away, room closed). lib/freeSlots.ts turns the minutes into appointments.
 * Always looks forward from today, whatever period Home is set to.
 */
export type FreeSlots = {
  rotaSet: boolean;
  days: FreeSlotDay[];
  free48hMins: number[];
  /** Free slots in the 7 days from the same day last week, for the trend. */
  lastWeekFree: number;
  /** Income from completed consultations ÷ booked slots, last 4 weeks at this branch. */
  avgPerSlotGbp: number;
  quietest: { label: string; window: 'morning' | 'afternoon' | 'evening'; dates: string[]; freeMins: number[] } | null;
  /** From Recall's Who's due: the service with the most contactable patients due who fit that window. */
  fill: { serviceId: string; service: string; kind: ReadinessKind; due: number } | null;
};

export type ConxIncomeLine = { id: string; label: string; count: number; gbp: number };
export type ConxCostLine = { id: string; label: string; gbp: number; monthlyGbp?: number; count?: number; unitGbp?: number | null; wasUnitGbp?: number };

export type StaffMilestoneKind = 'first' | 'service' | 'count' | 'quality';
export type StaffMilestones = {
  userId: string;
  name: string;
  role: string;
  items: { id: string; kind: StaffMilestoneKind; label: string; icon: string; earnedOn: string | null; progress?: string }[];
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

/** The patient's EPS nomination, in the PMR's own words. */
export type Nomination = 'here' | 'elsewhere' | 'none';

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
  nomination: Nomination;
  /** Registered with this pharmacy in the PMR. */
  registered: boolean;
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

export type PatientHealthData = {
  registered: number;
  activeIn12Months: number;
  /** Checked against NHS records (PDS). */
  pds: { checked: number; lastCheckedAt: string };
  sex: { female: number; male: number; other: number };
  ages: { label: string; n: number }[];
  /** A patient can be in more than one. */
  gaps: { mobile: number; email: number; consent: number };
};

export type PatientsPage = {
  branch: { id: string; name: string };
  /** When the pharmacy's own system (PMR) last sent its patients to ConX. */
  pmrLastSyncedAt: string;
  total: number;
  summary: Metric[];
  /** Every patient at the branch, not only the rows on this page (campaigns-rework-plan.md 4). Counts only. */
  health: PatientHealthData;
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
  tradingName: string; legalName: string; odsCode: string; gphcNumber: string;
  address1: string; address2: string; town: string; postcode: string;
  phone: string; email: string; website: string;
  logoName: string | null;
};

export type DayId = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export type HoursDay = { day: DayId; open: boolean; times: { start: string; end: string }[] }; // times: 1 to 4 opening times, in order
export type OpeningHours = {
  week: HoursDay[];
  bankHolidays: { date: string; name: string; open: boolean; start?: string; end?: string }[];
  /** Special days: closed all day, or open with different hours (open and times). */
  closures: { date: string; reason: string; open?: boolean; times?: { start: string; end: string }[] }[];
  /** Booked appointments, so a change of hours can say which ones it leaves outside. */
  booked: { date: string; time: string; service: string }[];
};

export type SettingsUser = {
  id: string; name: string; email: string; mobile: string;
  roles: string[]; // one or more, see lib/users.ts
  status: 'active' | 'disabled'; sms: boolean; // OTPs by text as well as email
  joinedOn: string; // the day they were added
  lastSignedIn: string | null; healthyaSupport: boolean;
  ilm: { done: number; total: number } | null;
};

export type RotaSetup = {
  mode: 'clinician' | 'pharmacy' | 'rooms';
  rooms: Room[];
  /** Rooms mode: changes for one date only (closed, other hours, or closed for part of the day), keyed by date then room. */
  roomDays?: Record<string, Record<string, RoomDay>>;
  /** Clinician led and Pharmacy led: each clinician's usual week, repeating from a date until at most a year ahead. */
  usualRota?: Record<string, PersonRota>;
  /** Changes for one date only, keyed by date then person: off that day, or other hours. */
  personDays?: Record<string, Record<string, PersonDay>>;
  shift: { start: string; end: string; breakStart: string; breakEnd: string };
  /** Pharmacy led: clinicians working on each weekday, for online booking before names are on the rota. A closed day has none. */
  perDay?: Partial<Record<DayId, number | null>>;
  /** Working hours for each weekday: on or off, and one to four times (no breaks: two times leave a gap). A day without one uses its opening hours. */
  hoursByDay?: Partial<Record<DayId, WorkingDay>>;
  /** A particular week that differs, keyed by its Monday. Only the days changed are stored. */
  weeks?: Record<string, { hours: Partial<Record<DayId, WorkingDay>>; perDay: Partial<Record<DayId, number | null>> }>;
  /** Changes for particular dates. The usual shift and count stay as they are; a later change wins where two overlap. */
  changes?: RotaChange[];
};
/** A change for some dates, made in Appointments › Rota. times pre-fill new shifts only; perDay is Pharmacy led only. */
export type WorkingDay = { open: boolean; times: { start: string; end: string }[] };
/** Rooms mode (rota-brief section 8): one patient at a time, a usual week inside opening hours, and the services it can be used for. */
export type Room = {
  id: string;
  name: string;
  /** 'all', or the ids of services switched on at this branch. */
  services: 'all' | string[];
  week: Partial<Record<DayId, WorkingDay>>;
  from?: string | null;
  until?: string | null;
  /** Stop using keeps the room and its history; it takes no new bookings. */
  inUse: boolean;
};
export type PersonRota = { week: Partial<Record<DayId, WorkingDay>>; from: string; until: string };
export type PersonDay = { off?: boolean; times?: { start: string; end: string }[] };
export type RoomClosure = { start: string; end: string; reason: 'cleaning' | 'maintenance' | 'other'; note?: string };
/** One date only: closed, other hours (two or more times leave a gap, such as for cleaning), or other services. */
export type RoomDay = { closed?: boolean; times?: { start: string; end: string }[]; parts?: RoomClosure[]; services?: 'all' | string[] };

export type RotaChange = { id: string; from: string; to: string; days: DayId[]; times?: { start: string; end: string }[]; perDay?: number; note: string; by: string; at: string };

export type AppointmentKind = 'face-to-face' | 'video' | 'phone';
export type JourneyStepKind = 'signup-pds' | 'questionnaire' | 'book';
export type JourneyStep = { kind: JourneyStepKind; label: string };
export type MessageMoment = 'confirmed' | 'moved' | 'cancelled' | 'aftercare';
export type Channel = 'email' | 'sms';
export type Amount<U extends string> = { amount: number; unit: U };

/** One service at one branch: everything the old Configure dialog held, and the new sections. */
export type ServiceSetting = {
  id: string; name: string; category: string; funding: 'nhs' | 'private';
  description: string;
  offered: boolean;
  /** Price set and someone assigned are worked out from the rest of the record. */
  readiness: { pgdSigned: boolean; trainedUserIds: string[]; pgdExpiresOn: string | null };
  /** Read only: set by the PGD. */
  eligibility: { ageMin: number; ageMax: number; sex: 'any' | 'female' | 'male' };
  types: { kind: AppointmentKind; lengthMins: number }[];
  clinicianIds: string[]; roomIds: string[];
  booking: { online: boolean; minNotice: Amount<'hours' | 'days'>; maxAhead: Amount<'days' | 'weeks'>; maxPerDay: number | null; gapAfterMins: number };
  journey: {
    /** In the order patients go through them; any step can move. */
    steps: JourneyStep[];
    /** Patients can finish without booking a time; the team books them in later. */
    skipBooking?: boolean;
    questionnaireOptional: boolean;
    reviewAnswers: boolean;
    /** NHS services only; null for private ones. */
    privateIfNotNhsEligible: boolean | null;
    questionnaire: { name: string; version: string } | null;
  };
  price: {
    nhsFeeGbp: number | null; privatePriceGbp: number | null;
    groupAverageGbp: number | null; nationalAverageGbp: number | null;
    payment: 'full-online' | 'deposit-online' | 'in-pharmacy'; depositGbp: number | null;
    refunds: 'branch' | { bands: RefundBand[]; otherwisePct: number };
    discountCodesAllowed: boolean;
  };
  messages: {
    moments: { moment: MessageMoment; email: boolean; sms: boolean }[];
    reminders: (Amount<'hours' | 'days'> & { channel: Channel | 'both' })[];
    aftercare: { afterAmount: number; afterUnit: 'hours' | 'days'; templateId: string | null };
  };
  followUp: { dueBack: Amount<'weeks' | 'months'> | null; suggestBooking: boolean };
  website: { show: boolean; displayName: string; description: string; imageUrl: string | null; featured: boolean };
  alertUserIds: string[];
  similarBranchesWeekly: number | null;
  /** Booked appointments in the next 14 days. */
  upcomingBookings: number;
  lastChanged: SettingChange | null;
};

export type ShopProduct = { id: string; name: string; category: string; priceGbp: number; published: boolean; doses: string };
export type PrivatePom = { id: string; name: string; category: string; available: boolean };
export type ShopProducts = { shop: ShopProduct[]; poms: PrivatePom[] };

export type ConsultationPrices = {
  rows: { id: string; service: string; priceGbp: number; groupAverageGbp: number; nationalAverageGbp: number; nhsFeeGbp: number | null }[];
  deposit: { on: boolean; amountGbp: number };
};

export type MarkupBand = { fromGbp: number; toGbp: number | null; markupPct: number };
/** A price the branch sets for one dm+d pack, used instead of the markup. */
export type OwnMedicinePrice = { dmdId: string; name: string; pack: string; tariffGbp: number; priceGbp: number };
export type MedicinePricing = { bands: MarkupBand[]; minimumGbp: number; own?: OwnMedicinePrice[] };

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

/* ---------------- Plan and billing (plan-and-billing-design.md) ---------------- */

export type PaymentMethod =
  | { kind: 'card'; brand: string; last4: string; expires: string }
  | { kind: 'direct-debit'; bank: string; last2: string; holder: string };
/** A way to pay, read from Ryft. ConX never stores payment details; adding, changing and removing happen in Ryft. */
export type SavedMethod = PaymentMethod & { id: string; isDefault: boolean; /** Direct Debit waiting for the bank. */ pending?: boolean };
export type InvoiceStatus = 'upcoming' | 'paid' | 'failed' | 'refunded';
export type BillingInvoice = {
  id: string; number: string; date: string; from: string; to: string;
  status: InvoiceStatus;
  /** Before VAT. */
  lines: { what: string; gbp: number }[];
  vatGbp: number;
};
export type UsageLine = {
  id: string; what: string; count: number;
  /** null: included in the plan. */
  unitGbp: number | null;
  lastMonthGbp: number | null;
  href: string; linkLabel: string;
  split?: { label: string; count: number; href?: string }[];
};
export type PlanAndBilling = {
  accountOwner: string;
  plan: { name: string; since: string; monthlyGbp: number; pharmacies: string[] };
  /** One plain price list; priceGbp null means included. wasGbp shows a discount. */
  prices: { id: string; what: string; priceGbp: number | null; unit: 'month' | 'each'; wasGbp?: number; note: string; help?: string }[];
  vatPct: number;
  /** Day of the month payments are taken. */
  billingDay: number;
  period: { from: string; to: string; asOf: string };
  nextPaymentOn: string;
  usage: UsageLine[];
  methods: SavedMethod[];
  failed: { amountGbp: number; on: string; retryOn: string } | null;
  details: { businessName: string; address: string; emails: string[]; vatNumber: string; poRef: string };
  invoices: BillingInvoice[];
  priceChanges: { on: string; what: string; fromGbp: number; toGbp: number }[];
  products: { id: string; name: string; line: string; state: 'in-use' | 'available'; priceGbp: number | null; from?: boolean }[];
};

/* ---------------- Appointments (appointments-design.md) ---------------- */

/** Twelve statuses on the live build become these seven. */
export type AppointmentStatus = 'awaiting-payment' | 'booked' | 'waiting' | 'in-consultation' | 'completed' | 'cancelled' | 'did-not-attend';
export type BookedThrough = 'website' | 'in-pharmacy' | 'phone' | 'ad-hoc' | 'recall';

export type Appointment = {
  id: string;
  ref: string;
  start: string;
  lengthMins: number;
  type: AppointmentKind;
  patient: { id: string; name: string };
  service: { id: string; name: string; funding: 'nhs' | 'private' };
  clinician: { id: string; name: string } | null;
  room: { id: string; name: string } | null;
  status: AppointmentStatus;
  tags: ('follow-up' | 'in-review')[];
  bookedAt: string;
  bookedThrough: BookedThrough;
  /** The Recall campaign the patient booked from, when bookedThrough is 'recall'. */
  recallCampaign?: { id: string; name: string } | null;
  bookedBy: string;
  questionnaire: 'submitted' | 'not-yet' | 'not-needed';
  cancelledAt: string | null;
  /** Did not attend, and booked again since. */
  rebooked: boolean;
  /** method 'nhs': the NHS pays the fee; the patient pays nothing. */
  payment: {
    priceGbp: number;
    depositPaidGbp: number;
    paidGbp: number;
    balanceGbp: number;
    method: 'online' | 'in-pharmacy' | 'nhs' | null;
    refundedGbp: number;
    refundDueGbp: number;
  };
};

export type UnavailabilityReason = 'break' | 'lunch' | 'training' | 'meeting' | 'idle' | 'dms' | 'other';

/**
 * Opening hours, rota mode, team and services come from Settings (one source each).
 * Messages and activity are worked out from the fields above in lib/appointments.ts.
 */
export type AppointmentsPage = {
  branch: { id: string; name: string };
  /** The review's "now". */
  now: string;
  shifts: { personId: string; date: string; start: string; end: string }[];
  unavailability: { id: string; personId: string; start: string; end: string; reason: UnavailabilityReason; note: string | null }[];
  appointments: Appointment[];
};

/* ---------------- Orders (orders-design.md) ---------------- */

export type OrderStage = 'to-dispense' | 'ready' | 'collected' | 'cancelled';

export type OrderItem = {
  shortName: string;
  fullName: string;
  qty: number;
  unitPriceGbp: number;
  lineTotalGbp: number;
  source: 'prescription' | 'shop' | 'document-fee';
};

export type Order = {
  id: string;
  number: string;
  createdAt: string;
  patient: { id: string; name: string; mobile: string | null };
  prescriber: { name: string; role: string; consultationAt: string; conxUrl: string } | null;
  items: OrderItem[];
  totalGbp: number;
  payment: {
    status: 'unpaid' | 'paid' | 'refunded' | 'part-refunded';
    method: 'online' | 'in-pharmacy' | null;
    paidAt: string | null;
    paidGbp: number;
    refundedGbp: number;
    balanceGbp: number;
  };
  stage: OrderStage;
  messages: { kind: 'ready'; channel: Channel; sentAt: string }[];
  activity: { at: string; who: string; change: string }[];
};

/** Summary, stage counts and overdue days are worked out from the orders, so they always agree. */
export type OrdersPage = {
  branch: { id: string; name: string };
  now: string;
  overdueAfterDays: number;
  orders: Order[];
};

/* ---------------- Sick notes (sick-notes-design.md) ---------------- */

export type SickNoteStatus = 'with-doctor' | 'waiting-for-patient' | 'issued' | 'declined';
export type NoteType = 'work' | 'travel' | 'gym' | 'fit-to-return';

/** The pharmacy sees status and payment only: never the patient's answers or the note. */
export type SickNoteRequest = {
  id: string;
  ref: string;
  patient: { id: string; name: string; mobile: string | null; email: string };
  type: NoteType;
  requested: { from: string; to: string };
  /** Differs from requested when the doctor changed the dates. */
  issued: { from: string; to: string } | null;
  requestedAt: string;
  status: SickNoteStatus;
  timeline: { step: 'requested' | 'with-doctor' | 'asked-patient' | 'patient-replied' | 'issued' | 'declined'; at: string }[];
  /** The category only, never the clinical detail. */
  declineReason: string | null;
  payment: { paidGbp: number; paidAt: string; refundedGbp: number; refundedAt: string | null; paymentId: string };
  /** The pharmacy's share, once issued. */
  incomeGbp: number | null;
};

export type SickNotesData = {
  branch: { id: string; name: string };
  now: string;
  reviewTargetHours: number;
  requests: SickNoteRequest[];
};

export type SickNoteSettings = {
  offered: boolean;
  types: { id: NoteType; label: string; help: string; on: boolean; priceGbp: number; groupAverageGbp: number; nationalAverageGbp: number }[];
  sharePct: number;
  website: { show: boolean; featured: boolean };
  alerts: { issued: string[]; declined: string[] };
};

/* ---------------- Communications (communications-design.md) ---------------- */

export type MessageKind = 'confirmation' | 'moved' | 'cancelled' | 'reminder' | 'aftercare' | 'order-ready' | 'sick-note' | 'staff';

export type MessageRow = {
  id: string;
  sentAt: string;
  patient: { id: string; name: string } | null;
  channel: 'email' | 'sms' | 'push';
  kind: MessageKind;
  summary: string;
  about: { kind: 'appointment' | 'order' | 'sick-note'; id: string; label: string } | null;
  status: 'delivered' | 'sent' | 'failed';
  failReason: string | null;
  /** Staff messages. */
  sentBy: string | null;
  /** SMS only. */
  costGbp: number | null;
  /** EXTENSION: the service behind an appointment message, for its settings link. */
  serviceId?: string;
};

export type CallNote = { id: string; at: string; patient: { id: string; name: string }; by: string; kind: 'call-in' | 'call-out' | 'note'; summary: string; followUp: string | null };
export type Enquiry = { id: string; at: string; name: string | null; email: string | null; phone: string | null; subject: string; body: string; status: 'new' | 'replied' | 'closed'; patientId: string | null };

/** Automatic messages are worked out from appointments, orders and sick notes; these are the rest. */
export type CommunicationsData = {
  branch: { id: string; name: string };
  now: string;
  staff: (MessageRow & { kind: 'staff' })[];
  calls: CallNote[];
  enquiries: Enquiry[];
};

/* ---------------- Payments (payments-design.md) ---------------- */

export type PaymentFor = 'appointment' | 'order' | 'sick-note' | 'document-fee';
export type PaymentStatus = 'paid' | 'part-refunded' | 'refunded' | 'unpaid' | 'failed';

export type PaymentRow = {
  id: string;
  ref: string;
  at: string;
  patient: { id: string; name: string } | null;
  for: { kind: PaymentFor; id: string; label: string };
  /** Null for an unpaid row: nothing has been taken yet. */
  method: 'online' | 'in-pharmacy' | null;
  card: { brand: string; last4: string } | null;
  /** Negative for refunds. */
  amountGbp: number;
  status: PaymentStatus;
  /** Payment id, for refund rows. */
  refundOf: string | null;
  refundableGbp: number;
  discount: { code: string; offGbp: number } | null;
  takenBy: string | null;
  /** EXTENSIONS: why a card payment failed, an amount too large to be real, a refund's reason. */
  failReason?: string | null;
  flagged?: boolean;
  reason?: string | null;
  /** EXTENSION: items and prices, for the detail. */
  items?: { label: string; gbp: number }[];
  serviceId?: string;
};

/** Failed card attempts and records with impossible amounts. Everything else comes from the source records. */
export type PaymentsExtra = { extra: (Omit<PaymentRow, 'refundOf' | 'refundableGbp' | 'discount' | 'takenBy'> & { failReason: string | null; flagged: boolean })[] };

/* ---------------- Reports (reports-design.md) ---------------- */

export type ReportId = 'money' | 'clinical-quality' | 'health-assessments' | 'feedback' | 'group';

export type ReportWeek = {
  week: string;
  onlineGbp: number;
  inPharmacyGbp: number;
  groupIncomeGbp: number;
  nationalIncomeGbp: number;
  appointments: number;
  dna: number;
  groupDnaRate: number;
  nationalDnaRate: number;
  attended: number;
  saved: number;
  outcome: number;
  waitMedianDays: number;
  waitP90Days: number;
  groupWaitMedianDays: number;
  nationalWaitMedianDays: number;
  lost: Record<LeakCause, number>;
  assessments: number;
  people: number;
  returning: number;
};

export type ReportsData = {
  branch: { id: string; name: string };
  now: string;
  weeks: ReportWeek[];
  services: { name: string; share: number; change: number | null }[];
  sickNotesByMonth: { month: string; requests: number; issued: number; refunded: number; shareGbp: number }[];
  capacity: { day: string; bookableHours: number; bookedHours: number }[];
  lengths: { clinician: string; medianMins: number }[];
  branchMedianMins: number;
  turnaround: { kind: string; medianHours: number; groupHours: number }[];
  assessmentMix: Record<'gender' | 'age' | 'bmi' | 'cardio' | 'metabolic', { name: string; share: number }[]>;
  group: {
    metrics: { id: string; label: string; unit: 'gbp' | 'percent' | 'days' | 'count'; value: number; group: number; national: number; higherIsBetter: boolean }[];
    branches: { name: string; score: number; current: boolean }[];
  };
};

/* ---------------- Account and help (account-and-help-design.md) ---------------- */

export type Profile = {
  name: string;
  email: string;
  mobile: string;
  twoStep: boolean;
  twoStepMethod: string;
  lockAfterMins: number;
  devices: { id: string; name: string; lastActive: string; current: boolean }[];
};

/** No seats: ConX is priced per branch (CLAUDE.md wins over the brief). */
export type Billing = {
  isOwner: boolean;
  ownerName: string;
  plan: { name: string; priceGbp: number; period: 'month' | 'year'; renewsOn: string } | null;
  usage: { item: string; quantity: number; unitGbp: number | null; costGbp: number; href: string }[];
  invoices: { id: string; number: string; date: string; amountGbp: number; status: 'paid' | 'due' | 'failed' }[];
  paymentMethod: { kind: 'card' | 'direct-debit'; last4: string } | null;
  paymentFailed: { since: string; pauseOn: string } | null;
};

export type IssueReport = {
  id: string;
  ref: string;
  createdAt: string;
  what: string;
  expected: string;
  page: string;
  browser: string;
  impact: 'blocking' | 'slows' | 'minor';
  status: 'received' | 'investigating' | 'fixed' | 'closed';
  replies: { at: string; from: string; body: string }[];
};

export type FeatureRequest = { id: string; at: string; what: string; why: string; often: string; status: 'received' | 'planned' | 'done' | 'not-planned' };

export type AccountData = { profile: Profile; billing: Billing; issues: IssueReport[]; requests: FeatureRequest[] };

/* ---------------- Campaigns (campaigns-rework-plan.md). The code still calls it recall ---------------- */

/** Care reminder: patients due NHS or clinical care. Offer: private services, only to patients who agreed to offers. */
/** 'record' asks a patient to complete their own record: no service, no offer. */
export type RecallPurpose = 'care' | 'offer' | 'record';
export type RecallChannel = 'sms' | 'whatsapp' | 'email';
export type RecallCampaignStatus = 'needs-approval' | 'always-on' | 'scheduled' | 'sending' | 'paused' | 'finished' | 'draft';

/** Eligible: meets the criteria for a one-off or seasonal service. Due: the time since their last one has passed. Never mix the words. */
export type ReadinessKind = 'eligible' | 'due';

/** Patients a service could bring back. Price and £ come from the service's own price in Settings. */
export type RecallOpportunity = {
  serviceId: string;
  kind: ReadinessKind;
  /** Why they're eligible or due, in plain words. */
  rule: string;
  dueNow: number;
  /** Due, with consent and a contact detail on at least one channel, less the exclusions. */
  contactable: number;
  excluded: { optedOut: number; deceased: number; alreadyBooked: number; contactedRecently: number; notForMe: number; noContact: number };
  /** Free slots for this service: this week, and the next 14 days. */
  freeSlots: { week: number; fortnight: number };
  /** The always-on campaign running for this service, if any. */
  alwaysOnCampaignId: string | null;
  /** Patients due who agreed to offers (an Offer reaches only these). */
  agreedToOffers: number;
};

export type RecallWeek = { week: string; sent: number; booked: number; attended: number; spentGbp: number };

export type RecallPatientRow = {
  patientId: string;
  name: string;
  channel: RecallChannel;
  status: 'sent' | 'opened' | 'tapped' | 'booked' | 'attended' | 'did-not-attend' | 'walk-in' | 'not-for-me';
  bookedFor: string | null;
  /** How the booking was matched: the tracked link, or by NHS number when they phoned or walked in. */
  matched: 'link' | 'phone' | 'in-pharmacy' | null;
  gbp: number;
};

export type RecallCampaign = {
  id: string;
  /** Monthly budget for paid messages (recall-design.md 8a). Null when it uses email only. */
  budgetMonthlyGbp?: number | null;
  name: string;
  serviceId: string | null;
  /** A saved patient list, when it isn't for one service's due patients. */
  listId: string | null;
  /** The free slots it was sent for: "booked 9 of the 12". */
  slotsFor: number | null;
  pausedBy?: 'budget' | 'you';
  /** Set while it waits for the manager's OK, and kept (with the note) if it is sent back. */
  approval?: { by: string; at: string; patients: number; reason: string; note?: string };
  /** Its one follow-up has gone. */
  followedUp?: boolean;
  /** How the audience was chosen, as the New campaign address was filled in. */
  audienceQuery?: string;
  /** Patients it was for, after everyone left out. */
  audienceSize?: number;
  /** Patients unticked by hand. */
  excludedIds?: string[];
  /** Patients who get nothing more from this campaign. */
  stoppedIds?: string[];
  /** The wording it started from, by id in lib/campaignTemplates.ts. */
  templateId?: string;
  /** Sent as appointments are available, not all at once. */
  paced?: boolean;
  /** Which way to try first. Cheapest first when not set. */
  order?: RecallChannel[];
  /** The words sent, when changed from the standard ones. */
  words?: { sms: string; whatsapp?: string; email: { subject: string; preview: string; heading: string; body: string; button: string } };
  purpose: RecallPurpose;
  status: RecallCampaignStatus;
  channels: RecallChannel[];
  when: { kind: 'always-on'; daysBeforeDue: number } | { kind: 'once'; at: string };
  reminderIfNotBookedDays: number | null;
  reminderBeforeAppointment: boolean;
  createdAt: string;
  createdBy: string;
  /** The price each booking was made at. */
  priceGbp: number;
  sent: number;
  delivered: number;
  opened: number;
  tapped: number;
  booked: number;
  attended: number;
  spentGbp: number;
  answers: { walkIn: number; notForMe: number };
  followUp: { notOpened: number; notBooked: number; notAttended: number };
  /** Share of bookings made within 48 hours of the invite. */
  within48hPct: number | null;
  /** Opened is for email only: texts and WhatsApp aren't counted as opened. */
  byChannel: { channel: RecallChannel; sent: number; delivered: number; opened?: number; tapped: number; booked: number; spentGbp: number }[];
  weeks: RecallWeek[];
  patients: RecallPatientRow[];
};

/** One question in a patient list, by its key in lib/recallLists.ts, with what was filled in. */
export type ListQuestion = { key: string; values: Record<string, string | number> };

/** A saved patient list. Every question must be true; the count is worked out from the questions. */
export type RecallList = {
  id: string;
  name: string;
  purpose: RecallPurpose;
  questions: ListQuestion[];
  usedBy: string[];
  archived: boolean;
  createdBy: string;
  createdAt: string;
};

/** A patient Recall can't reach, and what is missing. */
export type ContactTask = {
  id: string;
  patientId: string | null;
  name: string;
  missing: ('mobile' | 'email' | 'offers' | 'nhs-match')[];
  visit: { kind: 'today' | 'week' | 'last'; at: string };
  hasEmail: boolean;
};

/** One send in the next 7 days. */
/** One send still to go out; email, whatsapp and sms add up to patients. */
export type RecallPlanRow = { at: string; campaignId: string; patients: number; email: number; whatsapp: number; sms: number; costGbp: number; automatic: boolean };

export type RecallData = {
  branch: { id: string; name: string };
  now: string;
  /** When the patient data was last refreshed. Every count is as of this time. */
  asOf: string;
  opportunities: RecallOpportunity[];
  reach: { channel: RecallChannel; reachable: number }[];
  /** Where registered patients' NHS prescriptions go (EPS nomination). Adds up to every registered patient. */
  nomination: { here: number; elsewhere: number; none: number; hereLastMonth: number };
  /** Records with only a mobile, an email or both, so NHS records (PDS) can't be checked. Not counted as registered. */
  contactOnly: { mobile: number; email: number; both: number };
  /** Free slots across every service. The next 7 days is Home's figure. */
  freeSlots: { week: number; fortnight: number };
  campaigns: RecallCampaign[];
  lists: RecallList[];
  contacts: { ready: number; missing: number; checking: number; thisWeek: number };
  contactTasks: ContactTask[];
  plan: RecallPlanRow[];
  /** What Recall did, newest first. */
  history: { at: string; campaignId: string | null; text: string }[];
};

export type RecallSettings = {
  senderName: string;
  /** Healthya sets the number up; the manager turns it on or off. */
  whatsapp: { status: 'approved' | 'pending' | 'not-set-up'; number: string | null; on: boolean };
  /** One invite and one follow-up, then no other invite for this many days. */
  coolOffDays: number;
  quiet: { from: string; to: string };
  spendCapGbp: number | null;
  countWithinDays: number;
  /** Invite patients to quiet times without asking first. Off unless the manager turns it on. */
  fillQuiet: boolean;
  /** Sample cost per message, pence. Email is free. */
  pricePence: { sms: number; whatsapp: number };
};
