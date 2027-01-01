import type { RecallCampaign, RecallPurpose } from '../types/contract';
import type { Templates } from './recall';

/**
 * Campaigns that ask a patient for something other than a booking (1 Jan 2027). Each has its own
 * audience (campaignPatients.ts), wording and result, and never talks about appointment times.
 */
export type Ask = 'sick-notes' | 'nominate' | 'details';

type AskInfo = {
  name: string;
  /** Fixed by the ask, never chosen by the person sending. */
  purpose: RecallPurpose;
  /** Its own tag and who it goes to, when the purpose's words don't fit. */
  kind?: { label: string; help: string };
  /** What the patient does, for "Send now". */
  now: string;
  linkWorks: string;
  /** What counts as a result. */
  done: string;
  /** What the link opens, and the choices on it. */
  opens: string;
  answers: string[];
  button: string;
  /** What the person sending should know first. */
  note?: string;
};

export const ASKS: Record<Ask, AskInfo> = {
  'sick-notes': { name: 'Sick notes awareness', purpose: 'offer', now: 'Patients ask for a note online', linkWorks: 'The link to ask online works.', done: 'Asked for a note', opens: 'opens your sick notes page', answers: ['Ask for a sick note', 'Not for me'], button: 'Ask for a sick note' },
  nominate: {
    name: 'NHS prescription nomination', purpose: 'offer', kind: { label: 'Nomination request', help: 'Asks where a patient’s NHS prescriptions should go. Goes only to patients who agreed to offers.' }, now: 'Patients choose online', linkWorks: 'The link works, and the patient confirms the choice themselves.', done: 'Nominated you', opens: 'asks the patient to choose, and changes nothing until they do', answers: ['Choose this pharmacy', 'Not for me'], button: 'Choose a pharmacy',
    note: 'Only patients with no nomination are asked. It’s their choice, so never offer a gift or reward for it. Patients who chose another pharmacy are left alone.',
  },
  details: {
    name: 'Complete patient details', purpose: 'record', now: 'Patients fill in a short form', linkWorks: 'The link to the secure form works.', done: 'Completed', opens: 'opens a secure form with these questions', answers: ['Full name', 'Date of birth', 'Address'], button: 'Add my details',
    note: 'When a patient replies, their details are checked with NHS records (PDS). If they match, the record is completed. If they don’t, it goes to Contacts to fix.',
  },
};

export const isAsk = (s: string | null | undefined): s is Ask => !!s && s in ASKS;
/** The ask behind a campaign, or null when it is for a booking. */
export function askOf(c: Pick<RecallCampaign, 'audienceQuery'>): Ask | null {
  const s = new URLSearchParams(c.audienceQuery ?? '').get('source');
  return isAsk(s) ? s : null;
}

/** Sample wording until the clinical lead and the DPO sign it off. */
export const NOMINATE_WORDS: Templates = {
  sms: { body: "Hi {{patient first name}}, would you like your NHS prescriptions sent to {{pharmacy}}? It's your choice: {{booking link}} Reply STOP to stop offers." },
  whatsapp: { body: 'Hi {{patient first name}}, would you like your NHS prescriptions sent to {{pharmacy}}? It’s your choice, and you can change it at any time. Reply STOP to stop offers.' },
  email: {
    subject: 'Choose where your NHS prescriptions go',
    preview: 'It’s your choice, and you can change it at any time.',
    heading: 'Where should your NHS prescriptions go?',
    body: 'Hi {{patient first name}},\n\nYou haven’t chosen a pharmacy for your NHS prescriptions yet. If you choose {{pharmacy}}, your GP can send them straight to us, with no paper to collect.\n\nYou can choose any pharmacy, and change your mind at any time. Nothing changes unless you confirm it.',
    button: 'Choose a pharmacy',
  },
};
export const DETAILS_WORDS: Templates = {
  sms: { body: 'Hi {{patient first name}}, {{pharmacy}} needs a few details to complete your record: {{booking link}} Or tell us in the pharmacy. Reply STOP to stop messages.' },
  whatsapp: { body: 'Hi {{patient first name}}, {{pharmacy}} needs a few details to complete your record. Tap below, or tell us in the pharmacy. Reply STOP to stop messages.' },
  email: {
    subject: 'Please complete your details at {{pharmacy}}',
    preview: 'It takes about 2 minutes.',
    heading: 'Help us complete your record',
    body: 'Hi {{patient first name}},\n\nWe have a phone number or email for you, but not the rest of your details. With your full name, date of birth and address, we can match you to your NHS record.\n\nIt takes about 2 minutes. If you’d rather not do it online, tell us next time you’re in. We’ll never ask for a password or bank details.',
    button: 'Add my details',
  },
};
