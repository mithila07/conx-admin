import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { RadioList, RadioListItem } from '@astryxdesign/core/RadioList';
import type { Appointment, NotificationSettings, RefundRules, ServiceSetting } from '../../../types/contract';
import { Modal } from '../../../components/astryx/Modal';
import { MoneyInput } from '../../../components/astryx/MoneyInput';
import { FundingBadge } from '../../../components/data/FundingBadge';
import { StatusBadge } from '../../../components/data/StatusBadge';
import { Icon } from '../../../components/ui/Icon';
import { SettingsLink } from '../../../components/ui/SettingsLink';
import { formatMoney } from '../../../lib/format';
import { fmtDateTime } from '../../../lib/patients';
import { moneyError } from '../../../lib/orders';
import { pmUser } from '../../../lib/sample';
import {
  KIND,
  STATUS,
  THROUGH,
  activityOf,
  changeAppointment,
  conxAppointmentUrl,
  conxBookingUrl,
  endOf,
  fmtWhen,
  hm,
  isoLocal,
  minutesOf,
  freeClinicians,
  keptIfDna,
  loggedFor,
  messagesOf,
  paymentText,
  recordMessage,
  refundIfCancelled,
  sentFor,
  serviceSetting,
  type Block,
  type Shift,
} from '../../../lib/appointments';

export type AppointmentAction = 'assign' | 'cancel' | 'dna' | 'take-payment' | 'refund' | 'resend';

export type DetailCtx = {
  now: Date;
  services: ServiceSetting[];
  team: { id: string; name: string }[];
  rules: RefundRules | null;
  notes: NotificationSettings | null;
  shifts: Shift[];
  away: Block[];
  rows: Appointment[];
  toast: (text: string) => void;
};

const QUESTIONNAIRE = { submitted: 'Submitted', 'not-yet': 'Not yet', 'not-needed': 'Not needed for this service' } as const;
const isOpen = (a: Appointment) => a.status === 'booked' || a.status === 'awaiting-payment' || a.status === 'waiting';

/** What Refund can still give back: online payments only. */
export const refundableAppt = (a: Appointment) => (a.payment.method === 'online' ? Math.max(0, Math.round((a.payment.paidGbp - a.payment.refundedGbp) * 100) / 100) : 0);

/** The refund rules for this appointment: the service's own when it has them, otherwise the branch's. */
function rulesFor(a: Appointment, ctx: DetailCtx): { rules: RefundRules | null; own: boolean } {
  const svc = ctx.services.find((s) => s.id === a.service.id);
  const own = svc && svc.price.refunds !== 'branch' ? svc.price.refunds : null;
  if (own) return { rules: { bands: own.bands, otherwisePct: own.otherwisePct, dna: ctx.rules?.dna ?? { depositPct: 0, fullPct: 0 } }, own: true };
  return { rules: ctx.rules, own: false };
}

function RulesLink({ a, own, reason = 'Why this amount' }: { a: Appointment; own: boolean; reason?: string }) {
  return own ? (
    <SettingsLink to={serviceSetting(a.service.id, 'price')} reason={`${reason}: ${a.service.name} has its own rules`}>
      Price and payment for {a.service.name}
    </SettingsLink>
  ) : (
    <SettingsLink to="refund-rules" reason={reason}>
      Refund rules
    </SettingsLink>
  );
}

/** Which actions this appointment offers now (section 5). */
export function actionsFor(a: Appointment, now: Date) {
  const started = new Date(a.start) <= now;
  return {
    assign: !a.clinician && isOpen(a) && endOf(a) >= now,
    reschedule: (a.status === 'booked' || a.status === 'awaiting-payment') && !started,
    cancel: isOpen(a),
    dna: (a.status === 'booked' || a.status === 'waiting') && started,
    takePayment: a.payment.balanceGbp > 0 && a.payment.method !== 'nhs' && a.status !== 'cancelled' && a.status !== 'did-not-attend',
    refund: refundableAppt(a) > 0 && (a.payment.refundDueGbp > 0 || a.status === 'cancelled' || a.status === 'did-not-attend'),
    rebook: a.status === 'did-not-attend' || a.status === 'cancelled',
    resend: (a.status === 'booked' || a.status === 'awaiting-payment') && !started,
  };
}

/** The appointment in short, for the card over a booking on the calendar. The full record is one link away. */
export function AppointmentSummary({ a, href }: { a: Appointment; href: { pathname: string; search: string } }) {
  const pay = paymentText(a);
  return (
    <div className="cx-ad__card">
      <p className="cx-od__title">
        <strong>{a.patient.name}</strong>
        <StatusBadge tone={STATUS[a.status].tone} label={STATUS[a.status].label} />
      </p>
      <dl className="cx-od__facts cx-num">
        <dt>Service</dt>
        <dd>{a.service.name}</dd>
        <dt>Type</dt>
        <dd>{KIND[a.type].label}</dd>
        <dt>Clinician</dt>
        <dd>{a.clinician?.name ?? <span className="cx-od__due">Not assigned</span>}</dd>
        <dt>Time</dt>
        <dd>
          {fmtWhen(a.start).split(', ')[0]}, {a.start.slice(11, 16)} to {hm(minutesOf(a.start.slice(11, 16)) + a.lengthMins)}
        </dd>
        <dt>Payment</dt>
        <dd className={pay.tone !== 'plain' ? 'cx-od__due' : ''}>{pay.text}</dd>
      </dl>
      <Link to={href} className="cx-link">
        Open <Icon name="arrow-right" size={12} />
      </Link>
    </div>
  );
}

/**
 * One appointment, at its own address (/pm/appointments/:id). Each action opens as a step inside
 * the same modal and says first what it will do; Back returns to the appointment.
 */
export function AppointmentDetail({ appt: a, action, onAction, onClose, ctx }: { appt: Appointment; action: AppointmentAction | null; onAction: (x: AppointmentAction | null) => void; onClose: () => void; ctx: DetailCtx }) {
  const title = (
    <span className="cx-od__title">
      <Link to={`/pm/patients/${a.patient.id}`} className="cx-link">
        {a.patient.name}
      </Link>
      <StatusBadge tone={STATUS[a.status].tone} label={STATUS[a.status].label} />
      <FundingBadge funding={a.service.funding} />
      {a.tags.includes('follow-up') && <StatusBadge tone="neutral" label="Follow-up" />}
      {a.tags.includes('in-review') && <StatusBadge tone="neutral" label="In review" />}
    </span>
  );
  const subtitle = `${a.service.name} · Booking ${a.ref}`;
  if (action) return <Step a={a} action={action} ctx={ctx} title={title} subtitle={subtitle} onBack={() => onAction(null)} onDone={onClose} />;

  const can = actionsFor(a, ctx.now);
  const pay = paymentText(a);
  const p = a.payment;
  const nhs = p.method === 'nhs';
  const endAt = hm(minutesOf(a.start.slice(11, 16)) + a.lengthMins);
  const timeline = timelineOf(a, ctx.now);
  const reminderDue = new Date(a.start).getTime() - 86400000 > ctx.now.getTime() && (a.status === 'booked' || a.status === 'awaiting-payment');

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      width={760}
      footer={
        <div className="cx-ad__footer">
          <span className="cx-ad__more">
            <a className="cx-link cx-od__ext" href={conxAppointmentUrl(a)} target="_blank" rel="noreferrer">
              Open in ConX <Icon name="arrow-up-right-from-square" size={11} />
            </a>
            {can.reschedule && (
              <a className="cx-link cx-od__ext" href={conxAppointmentUrl(a) + '/reschedule'} target="_blank" rel="noreferrer">
                Reschedule <Icon name="arrow-up-right-from-square" size={11} />
              </a>
            )}
            {can.rebook && (
              <a className="cx-link cx-od__ext" href={conxBookingUrl({ patientId: a.patient.id, serviceId: a.service.id })} target="_blank" rel="noreferrer">
                Rebook <Icon name="arrow-up-right-from-square" size={11} />
              </a>
            )}
          </span>
          {can.cancel && <Button label="Cancel appointment" variant="secondary" onClick={() => onAction('cancel')} />}
          {can.dna && <Button label="No-show" variant="secondary" onClick={() => onAction('dna')} />}
          {can.refund && <Button label="Refund" variant="secondary" onClick={() => onAction('refund')} />}
          {can.resend && <Button label="Resend" variant="secondary" onClick={() => onAction('resend')} />}
          {can.assign ? (
            <Button label="Assign clinician" variant="primary" onClick={() => onAction('assign')} />
          ) : can.takePayment ? (
            <Button label="Take payment" variant="primary" onClick={() => onAction('take-payment')} />
          ) : (
            <Button label="Close" variant="primary" onClick={onClose} />
          )}
        </div>
      }
    >
      <div className="cx-ad">
        {/* The four things asked first: when, how, who, paid; then how it was booked */}
        <div className="cx-ad__summary">
        <dl className="cx-ad__facts cx-num">
          <div>
            <dt>When</dt>
            <dd>
              <strong>{fmtWhen(a.start).split(', ')[0]}</strong>
              <span>
                {a.start.slice(11, 16)} to {endAt}
              </span>
            </dd>
          </div>
          <div>
            <dt>Type</dt>
            <dd>
              <strong className="cx-ad__kind">
                <Icon name={KIND[a.type].icon} size={13} /> {KIND[a.type].label}
              </strong>
              <span>{a.lengthMins} minutes</span>
            </dd>
          </div>
          <div>
            <dt>{a.room ? 'Clinician and room' : 'Clinician'}</dt>
            <dd>
              {a.clinician ? <strong>{a.clinician.name}</strong> : <strong className="cx-od__due">Not assigned</strong>}
              {(a.room || !a.clinician) && <span>{a.room?.name ?? 'Assign before the appointment'}</span>}
            </dd>
          </div>
          <div>
            <dt>Payment</dt>
            <dd>
              <strong className={pay.tone !== 'plain' ? 'cx-od__due' : ''}>{nhs ? 'NHS funded' : pay.text}</strong>
              <span>{p.refundDueGbp > 0 ? 'Not refunded yet' : p.balanceGbp > 0 && !nhs ? `${formatMoney(p.balanceGbp)} to pay in pharmacy` : 'Nothing to collect'}</span>
            </dd>
          </div>
        </dl>

        <p className="cx-ad__booked cx-num">
          Booked {fmtDateTime(a.bookedAt)} by {a.bookedBy}, {THROUGH[a.bookedThrough].toLowerCase()}
          {a.recallCampaign && (
            <>
              {' '}
              from{' '}
              <Link to={`/pm/recall/invites/${a.recallCampaign.id}`} className="cx-link">
                {a.recallCampaign.name}
              </Link>
            </>
          )}
          <span aria-hidden> · </span>
          Questionnaire <strong>{QUESTIONNAIRE[a.questionnaire].toLowerCase()}</strong>
          {reminderDue && (
            <>
              <span aria-hidden> · </span>
              Reminder due {fmtWhen(isoLocal(new Date(new Date(a.start).getTime() - 86400000)))}
            </>
          )}
        </p>
        </div>

        <div className="cx-ad__cols">
          <section aria-labelledby="ad-time">
            <h3 id="ad-time" className="cx-od__h">
              Timeline
            </h3>
            <ol className="cx-ad__timeline cx-num">
              {timeline.map((x, i) => (
                <li key={i} className={x.kind === 'message' ? 'is-message' : ''}>
                  <span className="cx-ad__what">
                    {x.what}
                    {x.failed && <StatusBadge tone="critical" label="Not delivered" />}
                  </span>
                  <span className="cx-ad__when">
                    {fmtDateTime(x.at)} · {x.who}
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="ad-pay">
            <h3 id="ad-pay" className="cx-od__h">
              Payment
            </h3>
            <div className="cx-ad__pay">
            <dl className="cx-ad__sums cx-num">
              <dt>{nhs ? 'NHS fee' : 'Price'}</dt>
              <dd>{formatMoney(p.priceGbp)}</dd>
              {!nhs && p.depositPaidGbp > 0 && (
                <>
                  <dt>Deposit paid online</dt>
                  <dd>{formatMoney(p.depositPaidGbp)}</dd>
                </>
              )}
              {!nhs && (
                <>
                  <dt>Paid{p.paidGbp > 0 ? (p.method === 'online' ? ' online' : ' in pharmacy') : ''}</dt>
                  <dd>{formatMoney(p.paidGbp)}</dd>
                </>
              )}
              {p.refundedGbp > 0 && (
                <>
                  <dt>Refunded</dt>
                  <dd>{formatMoney(p.refundedGbp)}</dd>
                </>
              )}
              {p.refundDueGbp > 0 && (
                <>
                  <dt>Refund owed</dt>
                  <dd className="cx-od__due">{formatMoney(p.refundDueGbp)}</dd>
                </>
              )}
              <dt className="is-total">{nhs ? 'Patient pays' : 'Balance due'}</dt>
              <dd className={`is-total ${p.balanceGbp > 0 ? 'cx-od__due' : ''}`}>{formatMoney(nhs ? 0 : p.balanceGbp)}</dd>
            </dl>
            <SettingsLink to={serviceSetting(a.service.id)} reason="Price, length, journey and messages">
              {a.service.name} settings
            </SettingsLink>
            </div>
          </section>
        </div>
      </div>
    </Modal>
  );
}

/** Status changes and messages in one list, newest first. */
function timelineOf(a: Appointment, now: Date) {
  const acts = [...activityOf(a, now), ...loggedFor(a.id)].map((x) => ({ at: x.at, what: x.change, who: x.who, kind: 'activity' as const, failed: false }));
  // One row per message, with its channels together
  const byMoment = new Map<string, { at: string; kind: string; ch: string[]; failed: boolean }>();
  for (const m of [...messagesOf(a, now), ...sentFor(a.id)]) {
    const key = `${m.kind}|${m.at}`;
    const e = byMoment.get(key) ?? { at: m.at, kind: m.kind, ch: [], failed: false };
    e.ch.push(m.channel === 'sms' ? 'SMS' : 'email');
    if (!m.delivered) e.failed = true;
    byMoment.set(key, e);
  }
  const SENT: Record<string, string> = { 'Booking confirmed': 'Confirmation sent', 'Reminder, 1 day before': 'Reminder sent, 1 day before', 'Booking cancelled': 'Cancellation sent', Aftercare: 'Aftercare sent' };
  const msgs = [...byMoment.values()].map((m) => ({ at: m.at, what: SENT[m.kind] ?? `${m.kind} sent`, who: m.ch.join(' and ').replace(/^email/, 'Email'), kind: 'message' as const, failed: m.failed }));
  return [...acts, ...msgs].sort((x, y) => (x.at < y.at ? 1 : -1));
}

/* ---------------- Actions, each showing first what it will do ---------------- */

function Step({ a, action, ctx, title, subtitle, onBack, onDone }: { a: Appointment; action: AppointmentAction; ctx: DetailCtx; title: React.ReactNode; subtitle: string; onBack: () => void; onDone: () => void }) {
  const { rules, own } = rulesFor(a, ctx);
  const refund = refundIfCancelled(a, rules, ctx.now);
  const max = action === 'refund' ? refundableAppt(a) : a.payment.balanceGbp;
  const [amount, setAmount] = useState<number | null>(action === 'refund' ? (a.payment.refundDueGbp > 0 ? Math.min(a.payment.refundDueGbp, max) : max) : a.payment.balanceGbp);
  const [tried, setTried] = useState(false);
  const [till, setTill] = useState('Card at the till');
  const svc = ctx.services.find((s) => s.id === a.service.id);
  const free = freeClinicians(a, ctx.team, svc?.readiness.trainedUserIds ?? [], ctx.shifts, ctx.away, ctx.rows);
  const [pick, setPick] = useState(free[0]?.id ?? '');
  const [kind, setKind] = useState<'Booking confirmed' | 'Reminder, 1 day before'>('Reminder, 1 day before');
  const [channel, setChannel] = useState<'email' | 'sms'>('email');
  const who = pmUser.name;
  const at = ctx.now;
  const err = action === 'take-payment' || action === 'refund' ? moneyError(amount, max, action === 'refund' ? 'what was paid online' : 'the balance due') : null;
  const done = (text: string) => {
    ctx.toast(text);
    onDone();
  };

  let heading = '';
  let body: React.ReactNode = null;
  let confirm: { label: string; tone?: 'destructive'; run: () => void } | null = null;

  switch (action) {
    case 'assign':
      heading = 'Assign clinician';
      body = (
        <>
          <p className="cx-od__lead cx-num">
            {fmtWhen(a.start)}, {a.lengthMins} minutes. Clinicians on the rota then, trained for {a.service.name}, and not booked or away.
          </p>
          {free.length === 0 ? (
            <Banner status="warning" title="No clinician is free and trained at that time." description="Add a shift in the Rota, or reschedule the appointment in ConX." />
          ) : (
            <RadioList label="Assign to" value={pick} onChange={(v: string) => setPick(v)}>
              {free.map((p) => (
                <RadioListItem key={p.id} value={p.id} label={p.name} />
              ))}
            </RadioList>
          )}
          <p className="cx-od__links">
            <SettingsLink to={serviceSetting(a.service.id, 'who')} reason="Who can run this service">
              Who and how
            </SettingsLink>
          </p>
        </>
      );
      confirm = free.length
        ? {
            label: 'Assign',
            run: () => {
              const p = free.find((x) => x.id === pick)!;
              changeAppointment(a.id, { clinician: p }, a, { who, change: `Assigned to ${p.name}`, at });
              done(`${a.patient.name} assigned to ${p.name}`);
            },
          }
        : null;
      break;

    case 'cancel':
      heading = 'Cancel appointment';
      body = (
        <>
          {refund.noRules ? (
            <Banner status="warning" title="No refund rules set. Patients get nothing back." />
          ) : (
            <p className="cx-od__lead cx-num">
              <strong>{refund.text}</strong>
            </p>
          )}
          <p className="cx-od__note">The patient is told by the service’s cancellation message. The slot becomes free.</p>
          <p className="cx-od__links">
            <RulesLink a={a} own={own} />
          </p>
        </>
      );
      confirm = {
        label: refund.amount > 0 ? `Cancel and refund ${formatMoney(refund.amount)}` : 'Cancel appointment',
        tone: 'destructive',
        run: () => {
          changeAppointment(
            a.id,
            (x) => ({ status: 'cancelled', cancelledAt: isoLocal(at), payment: { ...x.payment, refundedGbp: Math.round((x.payment.refundedGbp + refund.amount) * 100) / 100, balanceGbp: 0 } }),
            a,
            { who, change: refund.amount > 0 ? `Cancelled. Refunded ${formatMoney(refund.amount)} online` : 'Cancelled', at },
          );
          done(`Appointment cancelled${refund.amount > 0 ? `. ${formatMoney(refund.amount)} refunded` : ''}`);
        },
      };
      break;

    case 'dna': {
      heading = 'Mark as a no-show';
      const deposit = a.payment.depositPaidGbp;
      const back = rules && a.payment.method === 'online' ? Math.round(deposit * rules.dna.depositPct) / 100 : 0;
      body = (
        <>
          <p className="cx-od__lead cx-num">
            <strong>{keptIfDna(a, rules)}</strong>
          </p>
          <p className="cx-od__note">The appointment moves to Rebook, so the patient can be offered another time.</p>
          <p className="cx-od__links">
            <RulesLink a={a} own={own} reason="What's kept" />
          </p>
        </>
      );
      confirm = {
        label: 'Mark as a no-show',
        tone: 'destructive',
        run: () => {
          changeAppointment(a.id, (x) => ({ status: 'did-not-attend', payment: { ...x.payment, balanceGbp: 0, refundDueGbp: back } }), a, { who, change: 'Marked as a no-show', at });
          done(`${a.patient.name} marked as did not attend`);
        },
      };
      break;
    }

    case 'take-payment':
      heading = 'Take payment';
      body = (
        <>
          <p className="cx-od__lead cx-num">
            Balance due <strong>{formatMoney(a.payment.balanceGbp)}</strong> of {formatMoney(a.payment.priceGbp)}
            {a.payment.depositPaidGbp > 0 && `, after a ${formatMoney(a.payment.depositPaidGbp)} deposit paid online`}.
          </p>
          <MoneyInput label="Amount taken" description={`Up to ${formatMoney(max)}. Less records a part payment.`} value={amount} max={max} onChange={setAmount} error={tried ? (err ?? undefined) : undefined} width="14rem" />
          <RadioList label="Paid at the till by" value={till} onChange={(v: string) => setTill(v)}>
            {['Card at the till', 'Cash'].map((m) => (
              <RadioListItem key={m} value={m} label={m} />
            ))}
          </RadioList>
          <p className="cx-od__note">Recorded as paid in pharmacy.</p>
        </>
      );
      confirm = {
        label: amount !== null && !err ? `Take ${formatMoney(amount)}` : 'Take payment',
        run: () => {
          if (err) return setTried(true);
          const left = Math.round((a.payment.balanceGbp - amount!) * 100) / 100;
          changeAppointment(
            a.id,
            (x) => ({
              status: x.status === 'awaiting-payment' && left <= 0 ? 'booked' : x.status,
              payment: { ...x.payment, paidGbp: Math.round((x.payment.paidGbp + amount!) * 100) / 100, balanceGbp: left, method: x.payment.method ?? 'in-pharmacy' },
            }),
            a,
            { who, change: `Paid in pharmacy, ${formatMoney(amount!)} (${till.toLowerCase()})`, at },
          );
          done(left <= 0 ? `${a.patient.name} paid in full` : `${formatMoney(amount!)} taken. ${formatMoney(left)} still to pay`);
        },
      };
      break;

    case 'refund':
      heading = 'Refund';
      body = (
        <>
          <p className="cx-od__lead cx-num">
            Paid online {formatMoney(a.payment.paidGbp)}
            {a.payment.refundedGbp > 0 && `, ${formatMoney(a.payment.refundedGbp)} already refunded`}
            {a.payment.refundDueGbp > 0 && `. The rules owe ${formatMoney(a.payment.refundDueGbp)}`}. The refund goes back to the patient’s card.
          </p>
          <MoneyInput label="Refund amount" description={`Up to ${formatMoney(max)}. You can lower it, not raise it.`} value={amount} max={max} onChange={setAmount} error={tried ? (err ?? undefined) : undefined} width="14rem" />
          <p className="cx-od__links">
            <RulesLink a={a} own={own} />
          </p>
        </>
      );
      confirm = {
        label: amount !== null && !err ? `Refund ${formatMoney(amount)}` : 'Refund',
        run: () => {
          if (err) return setTried(true);
          changeAppointment(
            a.id,
            (x) => ({ payment: { ...x.payment, refundedGbp: Math.round((x.payment.refundedGbp + amount!) * 100) / 100, refundDueGbp: Math.max(0, Math.round((x.payment.refundDueGbp - amount!) * 100) / 100) } }),
            a,
            { who, change: `Refunded ${formatMoney(amount!)} online`, at },
          );
          done(`${formatMoney(amount!)} refunded to ${a.patient.name}`);
        },
      };
      break;

    case 'resend': {
      heading = 'Resend a message';
      const pence = ctx.notes?.smsPricePence ?? 4;
      body = (
        <>
          <RadioList label="Message" value={kind} onChange={(v: string) => setKind(v as typeof kind)}>
            <RadioListItem value="Booking confirmed" label="Booking confirmation" />
            <RadioListItem value="Reminder, 1 day before" label="Reminder" />
          </RadioList>
          <RadioList label="Send by" value={channel} onChange={(v: string) => setChannel(v as 'email' | 'sms')}>
            <RadioListItem value="email" label="Email" description="No charge" />
            <RadioListItem value="sms" label="SMS" description={`${pence}p per message`} />
          </RadioList>
          <p className="cx-od__links">
            <SettingsLink to={serviceSetting(a.service.id, 'messages')} reason="What the patient is sent">
              Patient messages for {a.service.name}
            </SettingsLink>
          </p>
        </>
      );
      confirm = {
        label: 'Send',
        run: () => {
          recordMessage(a.id, kind, channel, at, who);
          done(`${kind === 'Booking confirmed' ? 'Confirmation' : 'Reminder'} sent to ${a.patient.name}`);
        },
      };
      break;
    }
  }

  return (
    <Modal
      isOpen
      onClose={onDone}
      title={title}
      subtitle={`${subtitle} · ${heading}`}
      width={560}
      footer={
        <>
          <Button label="Back" variant="secondary" onClick={onBack} />
          {confirm && <Button label={confirm.label} variant={confirm.tone ?? 'primary'} onClick={confirm.run} />}
        </>
      }
    >
      <div className="cx-od cx-od__step">{body}</div>
    </Modal>
  );
}
