import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Selector } from '@astryxdesign/core/Selector';
import type { RefundRules } from '../../../types/contract';
import { Modal } from '../../../components/astryx/Modal';
import { MoneyInput } from '../../../components/astryx/MoneyInput';
import { StatusBadge } from '../../../components/data/StatusBadge';
import { Icon } from '../../../components/ui/Icon';
import { SettingsLink } from '../../../components/ui/SettingsLink';
import { formatMoney } from '../../../lib/format';
import { fmtDateTime } from '../../../lib/patients';
import { changeAppointment, serviceSetting } from '../../../lib/appointments';
import { changeOrder, moneyError } from '../../../lib/orders';
import { FOR_LABEL, METHOD_LABEL, PAY_STATUS, REFUND_REASONS, amountText, isRefund, sourceHref, type LedgerRow } from '../../../lib/payments';
import { pmUser } from '../../../lib/sample';
import '../appointments/appointments.css';

export type PayAction = 'refund' | 'receipt';

type Props = {
  row: LedgerRow;
  all: LedgerRow[];
  action: PayAction | null;
  rules: RefundRules | null;
  now: Date;
  onAction: (a: PayAction | null) => void;
  onClose: () => void;
  toast: (text: string) => void;
};

/** The one setting behind the price of what was paid for. */
function PriceLink({ r }: { r: LedgerRow }) {
  switch (r.for.kind) {
    case 'appointment':
      return r.serviceId ? (
        <SettingsLink to={serviceSetting(r.serviceId, 'price')} reason="Where this price comes from">
          Price and payment
        </SettingsLink>
      ) : null;
    case 'order':
      return (
        <SettingsLink to="medicine-pricing" reason="Why this price">
          Medicine pricing
        </SettingsLink>
      );
    case 'document-fee':
      return (
        <SettingsLink to="document-fees" reason="Why this fee">
          Document fees
        </SettingsLink>
      );
    case 'sick-note':
      return (
        <SettingsLink to="services/sick-notes" reason="Where this price comes from">
          Sick note settings
        </SettingsLink>
      );
  }
}

/** Payment detail (payments-design.md section 5). Its own address: /pm/payments/:id. */
export function PaymentDetail({ row: r, all, action, rules, now, onAction, onClose, toast }: Props) {
  const status = r.flagged ? { label: 'Check this amount', tone: 'critical' as const } : PAY_STATUS[r.status];
  const title = (
    <span className="cx-od__title">
      <span className="cx-num">{amountText(r)}</span>
      <StatusBadge tone={status.tone} label={status.label} />
    </span>
  );
  const subtitle = `${r.ref} · ${fmtDateTime(r.at)}`;
  if (action === 'refund' && r.refundableGbp > 0) return <Refund r={r} rules={rules} now={now} title={title} subtitle={subtitle} onBack={() => onAction(null)} onDone={onClose} toast={toast} />;
  if (action === 'receipt' && r.status !== 'unpaid' && r.status !== 'failed' && !r.flagged) return <Receipt r={r} title={title} subtitle={subtitle} onBack={() => onAction(null)} />;

  const href = sourceHref(r);
  const original = r.refundOf ? all.find((x) => x.id === r.refundOf) : null;
  const refunds = all.filter((x) => x.refundOf === r.id);
  const itemsTotal = (r.items ?? []).reduce((n, i) => n + i.gbp, 0);
  const activity = [
    { at: r.at, what: isRefund(r) ? `Refunded ${formatMoney(-r.amountGbp)}${r.method === 'online' ? ' to the card' : ''}` : r.status === 'unpaid' ? 'Owed' : r.status === 'failed' ? 'Card payment failed' : `Paid ${r.method === 'online' ? 'online' : 'in pharmacy'}`, who: r.takenBy ?? (r.method === 'online' ? 'Patient, online' : '') },
    ...refunds.map((x) => ({ at: x.at, what: `Refunded ${formatMoney(-x.amountGbp)}`, who: x.takenBy ?? '' })),
  ].sort((x, y) => (x.at < y.at ? 1 : -1));

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      width={720}
      footer={
        <div className="cx-ad__footer">
          <span className="cx-ad__more">
            {href && (
              <Link to={href} className="cx-link">
                Open {FOR_LABEL[r.for.kind].toLowerCase()}
              </Link>
            )}
          </span>
          {r.status !== 'unpaid' && r.status !== 'failed' && !r.flagged && <Button label="Receipt" variant="secondary" onClick={() => onAction('receipt')} />}
          {r.refundableGbp > 0 && <Button label="Refund" variant="secondary" onClick={() => onAction('refund')} />}
          <Button label="Close" variant="primary" onClick={onClose} />
        </div>
      }
    >
      <div className="cx-ad">
        {r.flagged && (
          <Banner
            status="error"
            title="This amount can’t be right, so it’s left out of every total."
            description="It was entered by hand before amounts were checked. Support can correct the record."
            endContent={
              <Link to={`/pm/help/issues?about=${encodeURIComponent(`Payment ${r.ref}, ${r.for.label}: the stored amount looks wrong`)}`} className="cx-link">
                Report to support
              </Link>
            }
          />
        )}
        {r.status === 'failed' && <Banner status="error" title="The card payment didn’t go through" description={`${r.failReason ?? 'The card provider gave no reason'}. Nothing was taken. The patient can try again or pay in the pharmacy.`} />}

        <dl className="cx-ad__facts cx-num">
          <div>
            <dt>For</dt>
            <dd>
              <strong>{FOR_LABEL[r.for.kind]}</strong>
              <span>{r.for.label.replace(/^Appointment · /, '')}</span>
            </dd>
          </div>
          <div>
            <dt>Patient</dt>
            <dd>
              {r.patient ? (
                <Link to={`/pm/patients/${r.patient.id}`} className="cx-link cx-ad__strong-link">
                  {r.patient.name}
                </Link>
              ) : (
                <strong>Not recorded</strong>
              )}
              {r.patient && <span>Patient ID #{r.patient.id}</span>}
            </dd>
          </div>
          <div>
            <dt>How it was paid</dt>
            <dd>
              <strong>{r.method ? METHOD_LABEL[r.method] : 'Not paid yet'}</strong>
              <span>{r.card ? `${r.card.brand} ending ${r.card.last4}` : r.takenBy ? `Taken by ${r.takenBy}` : r.status === 'unpaid' ? 'Paid online or at the till' : ''}</span>
            </dd>
          </div>
          <div>
            <dt>{isRefund(r) ? 'Refund' : 'Can be refunded'}</dt>
            <dd>
              <strong>{isRefund(r) ? formatMoney(-r.amountGbp) : r.method === 'online' && r.status !== 'failed' ? formatMoney(r.refundableGbp) : '—'}</strong>
              <span>{isRefund(r) ? (r.reason ?? '') : r.method === 'in-pharmacy' ? 'At the till' : r.for.kind === 'sick-note' ? 'Automatic if declined' : r.status === 'unpaid' ? 'Nothing taken yet' : 'Online, to the card'}</span>
            </dd>
          </div>
        </dl>

        <div className="cx-ad__cols">
          <section aria-labelledby="pd-for">
            <h3 id="pd-for" className="cx-od__h">
              What it was for
            </h3>
            {original ? (
              <p className="cx-pd__text">
                Refund of{' '}
                <Link to={`/pm/payments/${original.id}`} className="cx-link cx-num">
                  {original.ref}
                </Link>
                , {formatMoney(original.amountGbp)} paid {original.method === 'online' ? 'online' : 'in pharmacy'} on {fmtDateTime(original.at)}.
              </p>
            ) : (
              <div className="cx-ad__pay">
                <dl className="cx-ad__sums cx-num">
                  {(r.items ?? [{ label: r.for.label, gbp: Math.abs(r.amountGbp) }]).map((i, k) => (
                    <div key={k} className="cx-pd__line">
                      <dt>{i.label}</dt>
                      <dd>{r.flagged ? '—' : formatMoney(i.gbp)}</dd>
                    </div>
                  ))}
                  {r.discount && (
                    <div className="cx-pd__line">
                      <dt>Discount {r.discount.code}</dt>
                      <dd>−{formatMoney(r.discount.offGbp)}</dd>
                    </div>
                  )}
                  <div className="cx-pd__line is-total">
                    <dt>{r.status === 'unpaid' ? 'Owed' : 'Paid'}</dt>
                    <dd>{r.flagged ? 'Check this amount' : formatMoney(r.status === 'unpaid' ? r.amountGbp : r.items ? itemsTotal - (r.discount?.offGbp ?? 0) : r.amountGbp)}</dd>
                  </div>
                </dl>
                {r.discount ? (
                  <SettingsLink to="discount-codes" reason="Which codes are live">
                    Discount codes
                  </SettingsLink>
                ) : (
                  <PriceLink r={r} />
                )}
              </div>
            )}
          </section>

          <section aria-labelledby="pd-act">
            <h3 id="pd-act" className="cx-od__h">
              Activity
            </h3>
            <ol className="cx-ad__timeline">
              {activity.map((x, i) => (
                <li key={i}>
                  <span className="cx-ad__what">{x.what}</span>
                  <span className="cx-ad__when cx-num">
                    {fmtDateTime(x.at)}
                    {x.who ? ` · ${x.who}` : ''}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </Modal>
  );
}

/** Refund: online only, never more than is left, 2 decimal places, confirmed first. */
function Refund({ r, rules, now, title, subtitle, onBack, onDone, toast }: { r: LedgerRow; rules: RefundRules | null; now: Date; title: React.ReactNode; subtitle: string; onBack: () => void; onDone: () => void; toast: (t: string) => void }) {
  const a = r.src?.appointment;
  const o = r.src?.order;
  // What the rules give: a cancelled appointment owes its refund due; anything else starts at what's left
  const fromRules = a && a.payment.refundDueGbp > 0 ? Math.min(a.payment.refundDueGbp, r.refundableGbp) : r.refundableGbp;
  const [amount, setAmount] = useState<number | null>(fromRules);
  const [reason, setReason] = useState(a?.status === 'did-not-attend' ? 'Did not attend' : a?.status === 'cancelled' || o?.stage === 'cancelled' ? 'Cancelled by patient' : '');
  const [tried, setTried] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const err = moneyError(amount, r.refundableGbp, 'what is left to refund') ?? (!reason ? 'Choose a reason.' : null);
  const card = r.card ? `card ending ${r.card.last4}` : 'the card';

  const go = () => {
    const x = amount!;
    if (a) {
      changeAppointment(a.id, (cur) => ({ payment: { ...cur.payment, refundedGbp: Math.round((cur.payment.refundedGbp + x) * 100) / 100, refundDueGbp: Math.max(0, Math.round((cur.payment.refundDueGbp - x) * 100) / 100) } }), a, { who: pmUser.name, change: `Refunded ${formatMoney(x)} online: ${reason.toLowerCase()}`, at: now });
    } else if (o) {
      changeOrder(o, (cur) => {
        const total = Math.round((cur.payment.refundedGbp + x) * 100) / 100;
        return { payment: { ...cur.payment, status: total >= cur.payment.paidGbp ? 'refunded' : 'part-refunded', refundedGbp: total } };
      }, pmUser.name, `Refunded ${formatMoney(x)} online: ${reason.toLowerCase()}`, now);
    }
    toast(`${formatMoney(x)} refunded to ${r.patient?.name ?? 'the patient'}`);
    onDone();
  };

  if (confirm) {
    return (
      <Modal
        isOpen
        onClose={onDone}
        title={`Refund ${formatMoney(amount!)} to ${card}?`}
        subtitle={subtitle}
        width={480}
        footer={
          <>
            <Button label="Back" variant="secondary" onClick={() => setConfirm(false)} />
            <Button label={`Refund ${formatMoney(amount!)}`} variant="primary" onClick={go} />
          </>
        }
      >
        <p className="cx-pd__text cx-pd__step">This can’t be undone. The money goes back to the patient’s {card} within 5 to 10 working days. Reason: {reason.toLowerCase()}.</p>
      </Modal>
    );
  }

  return (
    <Modal
      isOpen
      onClose={onDone}
      title={title}
      subtitle={`${subtitle} · Refund`}
      width={560}
      footer={
        <>
          <Button label="Back" variant="secondary" onClick={onBack} />
          <Button
            label={amount !== null && !err ? `Refund ${formatMoney(amount)}` : 'Refund'}
            variant="primary"
            onClick={() => {
              setTried(true);
              if (!err) setConfirm(true);
            }}
          />
        </>
      }
    >
      <div className="cx-od cx-od__step cx-pd__step">
        <p className="cx-pd__text">
          Paid online, {formatMoney(r.amountGbp)} on {fmtDateTime(r.at)}
          {r.amountGbp - r.refundableGbp > 0.004 && `, ${formatMoney(r.amountGbp - r.refundableGbp)} already refunded`}. The refund goes back to the patient’s {card}.
        </p>
        <div className="cx-pd__field">
          <MoneyInput label="Refund amount" description={`Up to ${formatMoney(r.refundableGbp)}. You can lower it, not raise it.`} value={amount} max={r.refundableGbp} onChange={setAmount} error={tried ? (moneyError(amount, r.refundableGbp, 'what is left to refund') ?? undefined) : undefined} width="14rem" />
          <span className="cx-pd__basis">
            {a ? 'Worked out from your refund rules' : 'The full amount left'}
            {rules && a ? ' · ' : ' '}
            {a && (
              <SettingsLink to={serviceSetting(a.service.id, 'price')} className="cx-pd__inline">
                Refund rules for {a.service.name}
              </SettingsLink>
            )}
            {!a && (
              <SettingsLink to="refund-rules" className="cx-pd__inline">
                Refund rules
              </SettingsLink>
            )}
          </span>
        </div>
        <Selector label="Reason" value={reason} onChange={(v: string) => setReason(v)} placeholder="Choose a reason" options={REFUND_REASONS.map((x) => ({ value: x, label: x }))} status={tried && !reason ? { type: 'error', message: 'Choose a reason.' } : undefined} />
      </div>
    </Modal>
  );
}

function Receipt({ r, title, subtitle, onBack }: { r: LedgerRow; title: React.ReactNode; subtitle: string; onBack: () => void }) {
  return (
    <Modal
      isOpen
      onClose={onBack}
      title={title}
      subtitle={`${subtitle} · Receipt`}
      width={480}
      footer={
        <>
          <Button label="Back" variant="secondary" onClick={onBack} />
          <Button label="Print" variant="primary" icon={<Icon name="print" size={14} />} onClick={() => window.print()} />
        </>
      }
    >
      <div className="cx-pd__receipt cx-pd__gap cx-num">
        <p className="cx-pd__rhead">Riverside Pharmacy</p>
        <p className="cx-pd__text">
          {isRefund(r) ? 'Refund' : 'Receipt'} {r.ref} · {fmtDateTime(r.at)}
        </p>
        <dl className="cx-ad__sums">
          {(r.items ?? [{ label: r.for.label, gbp: Math.abs(r.amountGbp) }]).map((i, k) => (
            <div key={k} className="cx-pd__line">
              <dt>{i.label}</dt>
              <dd>{formatMoney(i.gbp)}</dd>
            </div>
          ))}
          <div className="cx-pd__line is-total">
            <dt>{isRefund(r) ? 'Refunded' : 'Paid'}</dt>
            <dd>{formatMoney(Math.abs(r.amountGbp))}</dd>
          </div>
        </dl>
        <p className="cx-pd__text">{r.method === 'online' ? `${r.card?.brand ?? 'Card'} ending ${r.card?.last4 ?? ''}` : 'Paid in pharmacy'}</p>
      </div>
    </Modal>
  );
}
