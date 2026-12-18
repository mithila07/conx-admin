import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { Drawer, DrawerHeader } from '@astryxdesign/core/Drawer';
import { RadioList, RadioListItem } from '@astryxdesign/core/RadioList';
import { Switch } from '@astryxdesign/core/Switch';
import { TextArea } from '@astryxdesign/core/TextArea';
import type { PatientsPage as PatientsData, RecallCampaign } from '../../../types/contract';
import { MoneyInput } from '../../../components/astryx/MoneyInput';
import { Icon } from '../../../components/ui/Icon';
import { Skeleton } from '../../../components/ui/States';
import { formatCount, formatMoney } from '../../../lib/format';
import { useMock } from '../../../lib/useMock';
import {
  addCampaign,
  audienceFor,
  careAllowed,
  checks,
  coverage,
  defaultTemplates,
  estimate,
  isRepeat,
  priceOf,
  spentThisMonth,
  type Draft,
} from '../../../lib/recall';
import { useRecall } from './shared';
import { MessagePreview } from './MessagePreview';

const PEOPLE: Record<string, string> = { rebook: 'No-shows to rebook', 'due-back': 'Due back', lapsed: 'Not seen for a year' };
const pts = (n: number) => `${formatCount(n)} ${n === 1 ? 'patient' : 'patients'}`;

/**
 * Invite: one sheet, everything filled in (pharmacy counter pass 5.2). Opened from Who's due, Home,
 * a saved list or a sent invite's follow-up with ?invite=<serviceId> | list:<id> | sent:<id>.
 * Email goes first and text second (cheapest first), reminders are on, and people who opted out,
 * died or said "Not for me" are left out without asking. Nothing sends until the manager confirms.
 */
export function InviteSheet() {
  const r = useRecall();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const key = params.get('invite');
  const open = !!key;
  const patients = useMock<PatientsData>('patients', r.branchId);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [preview, setPreview] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [tested, setTested] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  const from = key?.startsWith('sent:') ? r.data?.campaigns.find((c) => c.id === key.slice(5)) : undefined;
  const listId = key?.startsWith('list:') ? key.slice(5) : null;
  // people:<count>:<where from>, from Patients or Appointments
  const people = key?.startsWith('people:') ? { n: Number(key.split(':')[1]) || 0, from: key.split(':')[2] ?? '' } : null;
  const serviceId = key && !from && !listId && !people ? key : (from?.serviceId ?? null);

  useEffect(() => {
    if (!key || !r.data || !r.settings) return;
    const svc = r.services?.find((s) => s.id === serviceId);
    const purpose = from?.purpose ?? (people?.from === 'lapsed' ? 'offer' : careAllowed(svc) ? 'care' : 'offer');
    const name = svc?.name.toLowerCase().replace(/ \((nhs|private)\)/, '') ?? 'appointment';
    const t = new Date(r.now);
    t.setDate(t.getDate() + 1);
    setDraft({
      name: from ? `${from.name}: didn’t book` : people ? (PEOPLE[people.from] ?? 'Invite') : svc ? `${svc.name.replace(/ \((NHS|private)\)/, '')} invite` : (r.data.audiences.find((a) => a.id === listId)?.name ?? 'Invite'),
      serviceId: from ? null : serviceId,
      audienceId: listId,
      patientCount: from ? Math.max(0, from.sent - from.booked) : people ? people.n : null,
      source: from ? `${from.name}, didn’t book` : people ? (PEOPLE[people.from] ?? null) : null,
      purpose,
      channels: ['email', 'sms'],
      templates: defaultTemplates(purpose, name, isRepeat(r.rows.find((o) => o.serviceId === serviceId)?.rule)),
      when: 'once',
      daysBeforeDue: 7,
      sendAt: 'now',
      date: t.toISOString().slice(0, 10),
      time: '10:00',
      pace: true,
      paceDays: 3,
      reminderIfNotBooked: true,
      reminderDays: 5,
      reminderBeforeAppointment: true,
      firstN: null,
      sendDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      sendTime: '10:00',
      budgetGbp: 40,
      whenSpent: 'email-then-pause',
    });
    setConfirm(false);
    setPreview(false);
    setTested(false);
    // Re-open only when the target changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, r.data === null, r.settings === null]);

  const close = () => {
    const p = new URLSearchParams(params);
    p.delete('invite');
    setParams(p, { replace: true });
    setDraft(null);
  };

  const opp = r.rows.find((o) => o.serviceId === draft?.serviceId);
  const aud = r.data?.audiences.find((a) => a.id === draft?.audienceId);
  const svc = r.services?.find((s) => s.id === (draft?.serviceId ?? serviceId));
  const audience = draft ? audienceFor(draft, opp, aud) : null;
  const f = r.data ? coverage(r.data.reach) : null;
  const price = svc ? priceOf(svc) : (from?.priceGbp ?? 30);
  const est = draft && f && r.settings && audience ? estimate(draft, audience.contactable, f, r.settings, r.data?.campaigns ?? [], price) : null;
  const texts = est?.split.find((x) => x.channel === 'sms')?.patients ?? 0;
  const spent = spentThisMonth(r.data?.campaigns ?? [], r.now);
  const failing = draft && r.settings && est
    ? checks(draft, { reach: est.messages, service: svc, cost: est.costGbp, spentThisMonth: spent, settings: r.settings, hasAudience: true }).filter((c) => !c.pass)
    : [];
  const offerLeftOut = opp && draft?.purpose === 'offer' ? Math.max(0, opp.contactable - Math.min(opp.contactable, opp.agreedToOffers)) : 0;

  const who = useMemo(() => {
    const p = patients.data?.rows.find((x) => !x.isTest && x.age >= 65) ?? patients.data?.rows[0];
    if (!p) return { firstName: 'Margaret', fullName: 'Margaret Allen', label: 'Margaret A., 71' };
    const [first, ...rest] = p.name.split(' ');
    return { firstName: first, fullName: p.name, label: `${first} ${rest[rest.length - 1]?.[0] ?? ''}., ${p.age}` };
  }, [patients.data]);

  const set = (p: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...p } : d));
  const setSms = (body: string) => setDraft((d) => (d ? { ...d, templates: { ...d.templates, sms: { body } } } : d));

  /** Puts a fill-in at the cursor, so nobody types braces. */
  const insert = (field: string) => {
    const ta = box.current?.querySelector('textarea');
    const body = draft?.templates.sms.body ?? '';
    const at = ta?.selectionStart ?? body.length;
    setSms(`${body.slice(0, at)}{${field}}${body.slice(at)}`);
    requestAnimationFrame(() => ta?.focus());
  };

  const send = () => {
    if (!draft || !est || !r.data) return;
    const status: RecallCampaign['status'] = draft.when === 'always-on' ? 'always-on' : 'sending';
    const c: RecallCampaign = {
      id: `c-${Date.now()}`,
      name: draft.name,
      serviceId: draft.serviceId,
      audienceId: draft.audienceId,
      purpose: draft.purpose,
      status,
      channels: draft.channels,
      when: draft.when === 'always-on' ? { kind: 'always-on', daysBeforeDue: draft.daysBeforeDue } : { kind: 'once', at: r.now.toISOString() },
      reminderIfNotBookedDays: draft.reminderDays,
      reminderBeforeAppointment: true,
      createdAt: r.now.toISOString(),
      createdBy: 'Aisha Patel',
      priceGbp: price,
      budgetMonthlyGbp: draft.budgetGbp,
      sent: 0, delivered: 0, opened: 0, tapped: 0, booked: 0, attended: 0, spentGbp: 0,
      answers: { walkIn: 0, notForMe: 0 },
      followUp: { notOpened: 0, notBooked: 0, notAttended: 0 },
      within48hPct: null,
      byChannel: draft.channels.map((ch) => ({ channel: ch, sent: 0, delivered: 0, booked: 0, spentGbp: 0 })),
      weeks: [],
      patients: [],
    };
    addCampaign(c);
    navigate('/pm/recall/sent', {
      state: { toast: status === 'always-on' ? `${c.name} now sends automatically as people become due.` : `Sending to ${pts(est.messages)}${draft.pace ? ` over ${draft.paceDays} days` : ''}.` },
    });
  };

  const values = { firstName: who.firstName, pharmacy: r.branch, service: svc?.name.replace(/ \((NHS|private)\)/, '').toLowerCase() ?? 'appointment', price: formatMoney(price), nextFree: 'Fri 4 Dec' };
  const ready = !!draft && !!est && !!audience;

  return (
    <Drawer isOpen={open} onOpenChange={(v) => !v && close()} side="end" width={560} label={draft ? `Invite: ${draft.name}` : 'Invite'}>
      <DrawerHeader title={draft ? `Invite: ${draft.name.replace(/ invite$/, '')}` : 'Invite'} onOpenChange={(v) => !v && close()} hasDivider />
      {!ready ? (
        <div className="cx-inv">
          <Skeleton height={60} />
          <Skeleton height={140} />
          <Skeleton height={80} />
        </div>
      ) : (
        <div className="cx-inv">
          {/* Who */}
          <section className="cx-inv__row" aria-labelledby="inv-who">
            <h3 id="inv-who" className="cx-inv__label">Who</h3>
            <div className="cx-inv__body">
              <p className="cx-inv__big">
                <strong className="cx-num">{pts(audience.contactable)}</strong>
                {draft.serviceId && (
                  <>
                    {' · '}
                    <Link to={`/pm/patients?view=due-back`} className="cx-link">
                      See who
                    </Link>
                  </>
                )}
              </p>
              {opp && careAllowed(svc) && (
                <RadioList label="Is this a health reminder or a special offer?" value={draft.purpose} onChange={(v) => set({ purpose: v as Draft['purpose'] })}>
                  <RadioListItem value="care" label="Health reminder" />
                  <RadioListItem value="offer" label="Special offer" />
                </RadioList>
              )}
              {offerLeftOut > 0 && (
                <p className="cx-inv__note">
                  {formatCount(Math.min(opp!.contactable, opp!.agreedToOffers))} agreed to offers. {formatCount(offerLeftOut)} are left out.
                </p>
              )}
            </div>
          </section>

          {/* Message */}
          <section className="cx-inv__row" aria-labelledby="inv-msg">
            <h3 id="inv-msg" className="cx-inv__label">Message</h3>
            <div className="cx-inv__body" ref={box}>
              <TextArea label="Text message" isLabelHidden value={draft.templates.sms.body} onChange={setSms} rows={4} />
              <p className="cx-inv__insert">
                Insert:
                <Button label="Patient’s name" variant="secondary" size="sm" onClick={() => insert('first name')} />
                <Button label="Booking link" variant="secondary" size="sm" onClick={() => insert('booking link')} />
              </p>
              <p className="cx-inv__links">
                <button type="button" className="cx-link" aria-expanded={preview} onClick={() => setPreview((v) => !v)}>
                  Preview on a phone <Icon name={preview ? 'angle-small-up' : 'angle-small-down'} size={14} />
                </button>
                <button type="button" className="cx-link" onClick={() => setTested(true)}>
                  {tested ? 'Test sent to your phone' : 'Send me a test'}
                </button>
              </p>
              {preview && (
                <MessagePreview
                  channel="sms"
                  templates={draft.templates}
                  values={values}
                  who={who}
                  senderName={r.settings?.senderName ?? 'Riverside'}
                  purpose={draft.purpose}
                  nhs={svc?.funding === 'nhs'}
                  device="mobile"
                  onDevice={() => {}}
                />
              )}
            </div>
          </section>

          {/* When */}
          <section className="cx-inv__row" aria-labelledby="inv-when">
            <h3 id="inv-when" className="cx-inv__label">When</h3>
            <div className="cx-inv__body">
              <RadioList label="When to send" isLabelHidden value={draft.when} onChange={(v) => set({ when: v as Draft['when'] })}>
                <RadioListItem value="once" label="Send now" />
                {draft.serviceId && <RadioListItem value="always-on" label="Send automatically as people become due" />}
              </RadioList>
              {draft.when === 'once' && (
                <Switch label="Spread over 3 days so you’re not swamped" value={draft.pace} onChange={(pace) => set({ pace })} />
              )}
            </div>
          </section>

          {/* Cost */}
          <section className="cx-inv__row" aria-labelledby="inv-cost">
            <h3 id="inv-cost" className="cx-inv__label">Cost</h3>
            <div className="cx-inv__body">
              <p className="cx-inv__big">
                About <strong className="cx-num">{formatMoney(est.costGbp)}</strong> ({formatCount(texts)} {texts === 1 ? 'text' : 'texts'} at {r.settings?.pricePence.sms ?? 4}p). Email is free.
              </p>
              <div className="cx-inv__cap">
                <MoneyInput label="Spend up to, a month on texts" value={draft.budgetGbp} onChange={(v) => set({ budgetGbp: v ?? 0 })} />
              </div>
            </div>
          </section>

          {failing.length > 0 && (
            <p className="cx-inv__block" role="status">
              <Icon name="triangle-warning" size={14} /> {failing[0].fix ?? failing[0].label}
            </p>
          )}

          <footer className="cx-inv__foot">
            {confirm ? (
              <>
                <p className="cx-inv__confirm">
                  Send to <strong>{pts(est.messages)}</strong> for about <strong>{formatMoney(est.costGbp)}</strong>?
                </p>
                <Button label="Back" variant="secondary" onClick={() => setConfirm(false)} />
                <Button label="Yes, send" variant="primary" onClick={send} />
              </>
            ) : (
              <>
                <Button label="Cancel" variant="secondary" onClick={close} />
                <Button
                  label={draft.when === 'always-on' ? 'Start sending' : `Text ${pts(est.messages)}`}
                  variant="primary"
                  isDisabled={failing.length > 0 || est.messages === 0}
                  onClick={() => setConfirm(true)}
                />
              </>
            )}
          </footer>
        </div>
      )}
    </Drawer>
  );
}
