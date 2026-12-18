import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { RadioList, RadioListItem } from '@astryxdesign/core/RadioList';
import { Selector } from '@astryxdesign/core/Selector';
import { TextInput } from '@astryxdesign/core/TextInput';
import type { DiscountCode, NotificationSettings, Order, PaymentMethods } from '../../../types/contract';
import { Modal } from '../../../components/astryx/Modal';
import { MoneyInput } from '../../../components/astryx/MoneyInput';
import { StatusBadge } from '../../../components/data/StatusBadge';
import { Icon } from '../../../components/ui/Icon';
import { SettingsLink } from '../../../components/ui/SettingsLink';
import { formatMoney } from '../../../lib/format';
import { fmtDateTime, fmtMobile } from '../../../lib/patients';
import { SOURCE, STAGE, changeOrder, moneyError, nextStep, overdueDays, owes, paymentText, STEP_LABEL } from '../../../lib/orders';
import { pmUser } from '../../../lib/sample';

export type OrderAction = 'take-payment' | 'dispense' | 'mark-collected' | 'cancel' | 'refund' | 'resend' | 'receipt';

type Ctx = {
  now: Date;
  overdueAfter: number;
  codes: DiscountCode[];
  notes: NotificationSettings | null;
  methods: PaymentMethods | null;
  toast: (text: string) => void;
};

const REASONS = ['Patient no longer needs it', 'Duplicate order', 'Out of stock', 'Prescriber changed the prescription', 'Not paid for too long', 'Other'];

/** Who is told when an order is ready, from Settings › Notifications. */
function readyChannels(notes: NotificationSettings | null) {
  const row = notes?.rows.find((r) => r.id === 'order');
  const ch = [row?.email && 'Email', row?.sms && 'SMS'].filter(Boolean) as string[];
  return { ch, text: ch.length ? `${ch.join(' and ')}: “Your order is ready for collection”` : 'Nothing: the “Order ready for collection” message is off' };
}

/** What Refund can still give back: online payments only. */
export const refundable = (o: Order) => (o.payment.method === 'online' ? Math.max(0, o.payment.paidGbp - o.payment.refundedGbp) : 0);

/**
 * One order, at its own address (/pm/orders/:id). Each action opens as a step inside the same
 * modal, showing first what it will do; Back returns to the order.
 */
export function OrderDetail({ order: o, action, onAction, onClose, ctx }: { order: Order; action: OrderAction | null; onAction: (a: OrderAction | null) => void; onClose: () => void; ctx: Ctx }) {
  const step = nextStep(o);
  const overdue = overdueDays(o, ctx.now, ctx.overdueAfter);
  const title = (
    <span className="cx-od__title">
      Order {o.number}
      <StatusBadge tone={STAGE[o.stage].tone} label={STAGE[o.stage].label} />
      {overdue !== null && <StatusBadge tone="critical" label={`Overdue · ${overdue} days`} />}
    </span>
  );

  if (action) return <ActionStep order={o} action={action} ctx={ctx} onBack={() => onAction(null)} onDone={onClose} title={title} />;

  const canRefund = refundable(o) > 0;

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={title}
      subtitle={`Placed ${fmtDateTime(o.createdAt)}`}
      width={720}
      footer={
        <>
          {o.stage !== 'cancelled' && o.stage !== 'collected' && <Button label="Cancel order" variant="secondary" onClick={() => onAction('cancel')} />}
          {canRefund && <Button label="Refund" variant="secondary" onClick={() => onAction('refund')} />}
          {step && <Button label={STEP_LABEL[step]} variant="primary" onClick={() => onAction(step)} />}
          {!step && <Button label="Close" variant="primary" onClick={onClose} />}
        </>
      }
    >
      <div className="cx-od">
        <section className="cx-od__section cx-od__pair" aria-label="Patient and prescriber">
          <div>
            <h3 className="cx-od__h">Patient</h3>
            <p className="cx-od__strong">
              <Link to={`/pm/patients/${o.patient.id}`} className="cx-link">
                {o.patient.name}
              </Link>
            </p>
            <p className="cx-od__sub cx-num">
              Patient ID #{o.patient.id} · {o.patient.mobile ? fmtMobile(o.patient.mobile) : 'No mobile'}
            </p>
          </div>
          <div>
            <h3 className="cx-od__h">Prescriber</h3>
            {o.prescriber ? (
              <>
                <p className="cx-od__strong">
                  {o.prescriber.name} <span className="cx-od__sub">· {o.prescriber.role}</span>
                </p>
                <p className="cx-od__sub cx-num">Consultation {fmtDateTime(o.prescriber.consultationAt)}</p>
                <a href={o.prescriber.conxUrl} target="_blank" rel="noreferrer" className="cx-link cx-od__ext">
                  Open consultation in ConX <Icon name="arrow-up-right-from-square" size={11} />
                </a>
              </>
            ) : (
              <p className="cx-od__sub">None. Bought from the online shop.</p>
            )}
          </div>
        </section>

        <section className="cx-od__section" aria-labelledby="od-items">
          <h3 id="od-items" className="cx-od__h">
            Items
          </h3>
          <table className="cx-od__items">
            <thead>
              <tr>
                <th scope="col">Item</th>
                <th scope="col" className="is-num">
                  Qty
                </th>
                <th scope="col" className="is-num">
                  Unit price
                </th>
                <th scope="col" className="is-num">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {o.items.map((i, n) => (
                <tr key={n}>
                  <td>
                    <span className="cx-od__strong">{i.shortName}</span>
                    <span className="cx-od__full">{i.fullName}</span>
                    <span className="cx-od__src">{SOURCE[i.source]}</span>
                  </td>
                  <td className="is-num cx-num">{i.qty}</td>
                  <td className="is-num cx-num">{formatMoney(i.unitPriceGbp)}</td>
                  <td className="is-num cx-num">{formatMoney(i.lineTotalGbp)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" colSpan={3}>
                  Order total
                </th>
                <td className="is-num cx-num">{formatMoney(o.totalGbp)}</td>
              </tr>
            </tfoot>
          </table>
          <p className="cx-od__links">
            {o.items.some((i) => i.source === 'prescription') && <SettingsLink to="medicine-pricing" reason="Prices come from your medicine pricing">Medicine pricing</SettingsLink>}
          </p>
        </section>

        <section className="cx-od__section" aria-labelledby="od-pay">
          <h3 id="od-pay" className="cx-od__h">
            Payment
          </h3>
          <dl className="cx-od__facts cx-num">
            <dt>Status</dt>
            <dd>{paymentText(o)}</dd>
            <dt>Method</dt>
            <dd>{o.payment.method === 'online' ? 'Online, by card' : o.payment.method === 'in-pharmacy' ? 'In pharmacy' : 'Not paid yet'}</dd>
            {o.payment.paidAt && (
              <>
                <dt>Paid on</dt>
                <dd>{fmtDateTime(o.payment.paidAt)}</dd>
              </>
            )}
            <dt>Paid</dt>
            <dd>{formatMoney(o.payment.paidGbp)}</dd>
            {o.payment.refundedGbp > 0 && (
              <>
                <dt>Refunded</dt>
                <dd>{formatMoney(o.payment.refundedGbp)}</dd>
              </>
            )}
            <dt>Balance due</dt>
            <dd className={owes(o) ? 'cx-od__due' : ''}>{formatMoney(o.stage === 'cancelled' ? 0 : o.payment.balanceGbp)}</dd>
          </dl>
          <p className="cx-od__links">
            <SettingsLink to="refund-rules" reason="Refunds follow your rules, online payments only">Refund rules</SettingsLink>
          </p>
        </section>

        <section className="cx-od__section" aria-labelledby="od-msg">
          <h3 id="od-msg" className="cx-od__h">
            Messages
          </h3>
          {o.messages.length === 0 ? (
            <p className="cx-od__sub">{o.stage === 'to-dispense' ? 'None yet. The patient is told when the order is ready.' : 'No messages sent for this order.'}</p>
          ) : (
            <ul className="cx-od__list cx-num">
              {o.messages.map((m, i) => (
                <li key={i}>
                  <span>“Ready for collection” by {m.channel === 'sms' ? 'SMS' : 'email'}</span>
                  <span className="cx-od__sub">{fmtDateTime(m.sentAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="cx-od__section" aria-labelledby="od-act">
          <h3 id="od-act" className="cx-od__h">
            Activity
          </h3>
          <ul className="cx-od__list cx-num">
            {[...o.activity].reverse().map((a, i) => (
              <li key={i}>
                <span>{a.change}</span>
                <span className="cx-od__sub">
                  {a.who} · {fmtDateTime(a.at)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Modal>
  );
}

/* ---------------- Actions, each showing first what it will do ---------------- */

function ActionStep({ order: o, action, ctx, onBack, onDone, title }: { order: Order; action: OrderAction; ctx: Ctx; onBack: () => void; onDone: () => void; title: React.ReactNode }) {
  const [amount, setAmount] = useState<number | null>(action === 'refund' ? refundable(o) : o.payment.balanceGbp);
  const [tried, setTried] = useState(false);
  const [till, setTill] = useState(ctx.methods?.inPharmacy.methods[0] ?? 'Card at the till');
  const [code, setCode] = useState('');
  const [applied, setApplied] = useState<DiscountCode | null>(null);
  const [codeErr, setCodeErr] = useState<string | null>(null);
  const [ticked, setTicked] = useState<boolean[]>(o.items.map(() => false));
  const [reason, setReason] = useState(REASONS[0]);
  const who = pmUser.name;
  const ready = readyChannels(ctx.notes);
  const live = ctx.codes.filter((c) => !c.ended && c.start <= ctx.now.toISOString().slice(0, 10) && c.end >= ctx.now.toISOString().slice(0, 10) && (c.limit === null || c.used < c.limit));

  const discount = applied ? Math.min(o.payment.balanceGbp, applied.kind === 'percent' ? Math.round(o.payment.balanceGbp * applied.amount) / 100 : applied.amount) : 0;
  const balance = Math.round((o.payment.balanceGbp - discount) * 100) / 100;
  const max = action === 'refund' ? refundable(o) : balance;
  const err = action === 'take-payment' || action === 'refund' ? moneyError(amount, max, action === 'refund' ? 'what was paid online' : 'the balance due') : null;

  const done = (text: string) => {
    ctx.toast(text);
    onDone();
  };

  let body: React.ReactNode = null;
  let confirm: { label: string; tone?: 'destructive'; run: () => void } | null = null;
  let heading = '';

  switch (action) {
    case 'take-payment':
      heading = 'Take payment';
      body = (
        <>
          <p className="cx-od__lead cx-num">
            Balance due <strong>{formatMoney(balance)}</strong> of {formatMoney(o.totalGbp)}.
          </p>
          {live.length > 0 && (
            <div className="cx-od__code">
              <TextInput label="Discount code" description="Optional. Takes the discount off the balance." value={code} onChange={(v: string) => { setCode(v.toUpperCase()); setCodeErr(null); }} width="14rem" status={codeErr ? { type: 'error', message: codeErr } : undefined} />
              <Button
                label={applied ? 'Remove' : 'Apply'}
                variant="secondary"
                onClick={() => {
                  if (applied) {
                    setApplied(null);
                    setCode('');
                    setAmount(o.payment.balanceGbp);
                    return;
                  }
                  const c = live.find((x) => x.code === code.trim());
                  if (!c) return setCodeErr('That code isn’t live. Check the spelling, or see Discount codes.');
                  setApplied(c);
                  const d = Math.min(o.payment.balanceGbp, c.kind === 'percent' ? Math.round(o.payment.balanceGbp * c.amount) / 100 : c.amount);
                  setAmount(Math.round((o.payment.balanceGbp - d) * 100) / 100);
                }}
              />
            </div>
          )}
          {applied && (
            <p className="cx-od__ok cx-num">
              <Icon name="check" size={12} /> {applied.code} takes {formatMoney(discount)} off. The patient pays {formatMoney(balance)}.
            </p>
          )}
          <MoneyInput label="Amount taken" description={`Up to ${formatMoney(balance)}. Less records a part payment.`} value={amount} max={balance} onChange={setAmount} error={tried ? (err ?? undefined) : undefined} width="14rem" />
          <RadioList label="Paid at the till by" value={till} onChange={(v: string) => setTill(v)}>
            {(ctx.methods?.inPharmacy.methods ?? ['Card at the till', 'Cash']).map((m) => (
              <RadioListItem key={m} value={m} label={m} />
            ))}
          </RadioList>
          <p className="cx-od__note">Recorded as paid in pharmacy. Online payments are taken when the patient orders.</p>
        </>
      );
      confirm = {
        label: amount !== null && !err ? `Take ${formatMoney(amount)}` : 'Take payment',
        run: () => {
          if (err) return setTried(true);
          const paid = Math.round((o.payment.paidGbp + amount!) * 100) / 100;
          const left = Math.round((balance - amount!) * 100) / 100;
          changeOrder(
            o,
            () => ({ payment: { ...o.payment, status: left <= 0 ? 'paid' : 'unpaid', method: 'in-pharmacy', paidAt: ctx.now.toISOString(), paidGbp: paid, balanceGbp: left }, totalGbp: Math.round((o.totalGbp - discount) * 100) / 100 }),
            who,
            `Paid in pharmacy, ${formatMoney(amount!)} (${till.toLowerCase()})${applied ? `, ${applied.code} applied` : ''}`,
            ctx.now,
          );
          done(left <= 0 ? `${o.number} paid in full` : `${formatMoney(amount!)} taken. ${formatMoney(left)} still to pay`);
        },
      };
      break;
    case 'dispense': {
      heading = 'Dispense';
      const all = ticked.every(Boolean);
      body = (
        <>
          <p className="cx-od__lead">Tick each item as it’s dispensed.</p>
          <div className="cx-od__ticks">
            {o.items.map((i, n) => (
              <CheckboxInput key={n} label={`${i.qty} × ${i.shortName}`} description={i.fullName} value={ticked[n]} onChange={(v: boolean) => setTicked((t) => t.map((x, j) => (j === n ? v : x)))} />
            ))}
          </div>
          {tried && !all && <p className="cx-od__err">Tick every item first. If one can’t be dispensed, cancel the order instead.</p>}
          <p className="cx-od__note">
            Then the order is Ready, and the patient gets: <strong>{ready.text}</strong>.
          </p>
        </>
      );
      confirm = {
        label: 'Mark ready',
        run: () => {
          if (!all) return setTried(true);
          const sent = ctx.now.toISOString();
          changeOrder(o, () => ({ stage: 'ready', messages: [...o.messages, ...ready.ch.map((c) => ({ kind: 'ready' as const, channel: (c === 'SMS' ? 'sms' : 'email') as 'sms' | 'email', sentAt: sent }))] }), who, 'Dispensed. Ready for collection', ctx.now);
          done(`${o.number} is ready for collection${ready.ch.length ? `. ${o.patient.name} has been told` : ''}`);
        },
      };
      break;
    }
    case 'mark-collected':
      heading = 'Mark collected';
      body = <p className="cx-od__lead">{o.patient.name} has collected order {o.number}. It moves to Collected.</p>;
      confirm = {
        label: 'Mark collected',
        run: () => {
          changeOrder(o, () => ({ stage: 'collected' }), who, 'Collected', ctx.now);
          done(`${o.number} collected`);
        },
      };
      break;
    case 'cancel': {
      heading = 'Cancel order';
      const back = refundable(o);
      body = (
        <>
          <Selector label="Reason" value={reason} onChange={(v: string) => setReason(v)} options={REASONS.map((r) => ({ value: r, label: r }))} width="20rem" />
          <p className="cx-od__lead cx-num">
            {back > 0
              ? `It was paid online, so cancelling refunds ${formatMoney(back)} to the patient's card.`
              : o.payment.method === 'in-pharmacy' && o.payment.paidGbp > 0
                ? `It was paid in pharmacy (${formatMoney(o.payment.paidGbp)}). Refund it at the till: refunds here are for online payments only.`
                : 'Nothing was paid, so there is nothing to refund.'}
          </p>
          <p className="cx-od__links">
            <SettingsLink to="refund-rules" reason="Why this refund">Refund rules</SettingsLink>
          </p>
        </>
      );
      confirm = {
        label: 'Cancel order',
        tone: 'destructive',
        run: () => {
          changeOrder(
            o,
            () => ({ stage: 'cancelled', payment: { ...o.payment, status: back > 0 ? 'refunded' : o.payment.status, refundedGbp: o.payment.refundedGbp + back, balanceGbp: 0 } }),
            who,
            `Cancelled: ${reason.toLowerCase()}${back > 0 ? `. Refunded ${formatMoney(back)} online` : ''}`,
            ctx.now,
          );
          done(`${o.number} cancelled${back > 0 ? `. ${formatMoney(back)} refunded` : ''}`);
        },
      };
      break;
    }
    case 'refund':
      heading = 'Refund';
      body = (
        <>
          <p className="cx-od__lead cx-num">
            Paid online {formatMoney(o.payment.paidGbp)}
            {o.payment.refundedGbp > 0 && `, ${formatMoney(o.payment.refundedGbp)} already refunded`}. The refund goes back to the patient’s card.
          </p>
          <MoneyInput label="Refund amount" description={`Up to ${formatMoney(refundable(o))}. You can lower it, not raise it.`} value={amount} max={refundable(o)} onChange={setAmount} error={tried ? (err ?? undefined) : undefined} width="14rem" />
          <p className="cx-od__links">
            <SettingsLink to="refund-rules" reason="Refunds follow your rules, online payments only">Refund rules</SettingsLink>
          </p>
        </>
      );
      confirm = {
        label: amount !== null && !err ? `Refund ${formatMoney(amount)}` : 'Refund',
        run: () => {
          if (err) return setTried(true);
          const total = Math.round((o.payment.refundedGbp + amount!) * 100) / 100;
          changeOrder(o, () => ({ payment: { ...o.payment, status: total >= o.payment.paidGbp ? 'refunded' : 'part-refunded', refundedGbp: total } }), who, `Refunded ${formatMoney(amount!)} online`, ctx.now);
          done(`${formatMoney(amount!)} refunded to ${o.patient.name}`);
        },
      };
      break;
    case 'resend':
      heading = 'Resend “ready” message';
      body = (
        <>
          <p className="cx-od__lead">
            {o.patient.name} gets: <strong>{ready.text}</strong>.
          </p>
          <p className="cx-od__links">
            <SettingsLink to="notifications" reason="What the patient is told">Notifications</SettingsLink>
          </p>
        </>
      );
      confirm = ready.ch.length
        ? {
            label: 'Resend',
            run: () => {
              const sent = ctx.now.toISOString();
              changeOrder(o, () => ({ messages: [...o.messages, ...ready.ch.map((c) => ({ kind: 'ready' as const, channel: (c === 'SMS' ? 'sms' : 'email') as 'sms' | 'email', sentAt: sent }))] }), who, '“Ready” message sent again', ctx.now);
              done(`Sent again to ${o.patient.name}`);
            },
          }
        : null;
      break;
    case 'receipt':
      heading = 'Receipt';
      body = (
        <div className="cx-od__receipt cx-num">
          <p className="cx-od__strong">Riverside Pharmacy</p>
          <p className="cx-od__sub">
            Order {o.number} · {fmtDateTime(o.createdAt)} · {o.patient.name}
          </p>
          <ul>
            {o.items.map((i, n) => (
              <li key={n}>
                <span>
                  {i.qty} × {i.shortName}
                </span>
                <span>{formatMoney(i.lineTotalGbp)}</span>
              </li>
            ))}
          </ul>
          <p className="cx-od__receipt-total">
            <span>Total</span>
            <span>{formatMoney(o.totalGbp)}</span>
          </p>
          <p className="cx-od__sub">{paymentText(o)}</p>
        </div>
      );
      confirm = { label: 'Print', run: () => window.print() };
      break;
  }

  return (
    <Modal
      isOpen
      onClose={onDone}
      title={title}
      subtitle={heading}
      width={560}
      footer={
        <>
          <Button label="Back" variant="secondary" onClick={onBack} />
          {confirm && <Button label={confirm.label} variant={confirm.tone ?? 'primary'} onClick={confirm.run} />}
        </>
      }
    >
      <div className="cx-od cx-od__step">
        {action === 'take-payment' && o.payment.method === 'online' && o.payment.paidGbp > 0 && <Banner status="info" title="Part of this was paid online" />}
        {body}
      </div>
    </Modal>
  );
}
