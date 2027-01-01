import type { ReadinessKind, RecallCampaign, RecallPurpose, ServiceSetting } from '../types/contract';
import { DETAILS_WORDS, NOMINATE_WORDS, type Ask } from './asks';
import { formatMoney } from './format';
import { SICK_NOTES_WORDS, defaultTemplates, isSensitive, plainService, serviceFacts, whatsappWordings, type OpportunityRow, type Templates } from './recall';

/**
 * Campaign wording (campaigns-rework-plan.md 3.2). WhatsApp wording is approved by WhatsApp before it
 * can be used; email and text can be edited in each campaign. Booking confirmations and reminders
 * are in Settings › Patient messages.
 */
export type CampaignTemplate = {
  id: string;
  name: string;
  help: string;
  /** Which campaigns can pick it. */
  fits: 'any' | 'follow-up' | 'private' | Ask;
};

export const CAMPAIGN_TEMPLATES: CampaignTemplate[] = [
  { id: 'standard', name: 'Ask to book', help: 'Says what the service is, with a link to book', fits: 'any' },
  { id: 'times', name: 'With your next available times', help: 'Lists the next appointments a patient could take', fits: 'any' },
  { id: 'again', name: 'Still time to book', help: 'The one follow-up, for patients who didn’t book', fits: 'follow-up' },
  { id: 'private', name: 'Private wording', help: 'Never names the service. Used for sensitive services, and can’t be changed', fits: 'private' },
  { id: 'sick-notes', name: 'Sick notes awareness', help: 'For everyone who said yes to offers', fits: 'sick-notes' },
  { id: 'nominate', name: 'NHS prescription nomination', help: 'Asks patients with no nomination where their NHS prescriptions should go', fits: 'nominate' },
  { id: 'details', name: 'Complete patient details', help: 'Asks for a name, date of birth and address, so the record can be checked with the NHS', fits: 'details' },
];

const fill = (s: string, word: string, price?: string) => s.replace(/\{\{service\}\}/g, word).replace(/\{\{pharmacy\}\}/g, 'Riverside Pharmacy').replace(/\{\{price\}\}/g, price ?? '£30.00');

/** The words of a template for one service. Only the patient's name, times and booking link stay as blanks. */
export function templateWords(id: string, c: { purpose: RecallPurpose; word: string; kind?: ReadinessKind; price?: string }): Templates {
  const opts = { isPrivate: id === 'private', again: id === 'again' };
  const raw = id === 'sick-notes' ? SICK_NOTES_WORDS : id === 'nominate' ? NOMINATE_WORDS : id === 'details' ? DETAILS_WORDS : defaultTemplates(c.purpose, c.word, c.kind, opts);
  const wa = id === 'times' ? (whatsappWordings(c.purpose, c.word, c.kind)[1] ?? raw.whatsapp) : raw.whatsapp;
  const sms = id === 'times' ? raw.sms.body.replace('Book a time that suits you:', 'Next available: {{next available times}}. Book:') : raw.sms.body;
  const e = raw.email;
  const f = (s: string) => fill(s, c.word, c.price);
  return { sms: { body: f(sms) }, whatsapp: { body: f(wa.body) }, email: { subject: f(e.subject), preview: f(e.preview), heading: f(e.heading), body: f(e.body), button: f(e.button) } };
}

/** The template a campaign used: its own, or worked out for campaigns made before templates were saved. */
export const templateOf = (c: RecallCampaign) => c.templateId ?? (isSensitive(c.serviceId) ? 'private' : c.followedUp && c.name.endsWith('follow-up') ? 'again' : 'standard');

/** What a campaign says: its own edited words, or its template for its service. */
export function wordsOf(r: { rows: OpportunityRow[]; services?: ServiceSetting[] }, c: RecallCampaign): Templates {
  const o = serviceFacts(r, c.serviceId);
  const t = templateWords(templateOf(c), { purpose: c.purpose, word: plainService(o?.name ?? 'appointment'), kind: o?.kind, price: o ? formatMoney(o.price) : undefined });
  return c.words ? { sms: { body: c.words.sms }, whatsapp: { body: c.words.whatsapp ?? t.whatsapp.body }, email: c.words.email } : t;
}
