import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import type { SickNoteRequest } from '../../../types/contract';
import { Modal } from '../../../components/astryx/Modal';
import { StatusBadge } from '../../../components/data/StatusBadge';
import { Icon } from '../../../components/ui/Icon';
import { SettingsLink } from '../../../components/ui/SettingsLink';
import { formatMoney } from '../../../lib/format';
import { fmtDateTime, fmtMobile } from '../../../lib/patients';
import { NOTE_STATUS, NOTE_TYPE, STEP, changedDates, coverText, resendNote, useNoteResends, waitingHours, waitingText } from '../../../lib/sicknotes';
import '../appointments/appointments.css';
import '../payments/payments.css';

type Props = { r: SickNoteRequest; now: Date; target: number; onClose: () => void; toast: (t: string) => void };

/**
 * One request (sick-notes-design.md section 5). Status and payment only: no answers, no note,
 * and no approve, decline or edit, which belong to the Healthya clinician.
 */
export function SickNoteDetail({ r, now, target, onClose, toast }: Props) {
  const resends = useNoteResends()[r.id] ?? [];
  const [confirm, setConfirm] = useState(false);
  const [contact, setContact] = useState(false);
  const st = NOTE_STATUS[r.status];
  const h = waitingHours(r, now);
  const title = (
    <span className="cx-od__title">
      <Link to={`/pm/patients/${r.patient.id}`} className="cx-link">
        {r.patient.name}
      </Link>
      <StatusBadge tone={st.tone} label={st.label} />
    </span>
  );
  const subtitle = `${NOTE_TYPE[r.type]} · Request ${r.ref}`;

  if (confirm) {
    return (
      <Modal
        isOpen
        onClose={() => setConfirm(false)}
        title="Send the note email again?"
        subtitle={subtitle}
        width={480}
        footer={
          <>
            <Button label="Back" variant="secondary" onClick={() => setConfirm(false)} />
            <Button
              label="Send again"
              variant="primary"
              onClick={() => {
                resendNote(r.id, now);
                setConfirm(false);
                toast(`Note email sent again to ${r.patient.email}`);
              }}
            />
          </>
        }
      >
        <p className="cx-pd__text cx-pd__step">The same email, with the same note attached, goes to {r.patient.email}. The note can’t be changed.</p>
      </Modal>
    );
  }

  const timeline = [...r.timeline.map((t) => ({ at: t.at, what: STEP[t.step] })), ...resends.map((at) => ({ at, what: 'Note email sent again by Aisha Patel' }))].sort((x, y) => (x.at < y.at ? 1 : -1));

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
            <Link to={`/pm/help/issues?about=${encodeURIComponent(`Sick note request ${r.ref}`)}`} className="cx-link">
              Report a problem
            </Link>
          </span>
          <Button label={contact ? 'Hide contact details' : 'Contact details'} variant="secondary" onClick={() => setContact((c) => !c)} />
          {r.status === 'issued' && <Button label="Resend note email" variant="secondary" onClick={() => setConfirm(true)} />}
          <Button label="Close" variant="primary" onClick={onClose} />
        </div>
      }
    >
      <div className="cx-ad">
        <div className="cx-ad__summary">
          <dl className="cx-ad__facts cx-num">
            <div>
              <dt>Dates covered</dt>
              <dd>
                <strong>{coverText(r.issued ?? r.requested)}</strong>
                <span>{changedDates(r) ? `Asked for ${coverText(r.requested)}` : r.issued ? 'As asked for' : 'Asked for'}</span>
              </dd>
            </div>
            <div>
              <dt>Requested</dt>
              <dd>
                <strong>{fmtDateTime(r.requestedAt)}</strong>
                <span>{h !== null ? (h > target ? `Waiting ${waitingText(h)}: taking longer than usual` : `Waiting ${waitingText(h)}`) : 'On your website'}</span>
              </dd>
            </div>
            <div>
              <dt>Payment</dt>
              <dd>
                <strong>{r.payment.refundedGbp > 0 ? `${formatMoney(r.payment.refundedGbp)} refunded` : `${formatMoney(r.payment.paidGbp)} paid`}</strong>
                <span>{r.payment.refundedAt ? `Automatically, ${fmtDateTime(r.payment.refundedAt)}` : `Online, ${fmtDateTime(r.payment.paidAt)}`}</span>
              </dd>
            </div>
            <div>
              <dt>Your income</dt>
              <dd>
                <strong>{r.incomeGbp !== null ? formatMoney(r.incomeGbp) : '—'}</strong>
                <span>{r.status === 'issued' ? 'After Healthya’s fee' : r.status === 'declined' ? 'Not earned or lost' : 'Once the note is issued'}</span>
              </dd>
            </div>
          </dl>
          {contact && (
            <p className="cx-ad__booked cx-num">
              To help a patient who calls: mobile <strong>{r.patient.mobile ? fmtMobile(r.patient.mobile) : 'not given'}</strong> · email <strong>{r.patient.email}</strong>
            </p>
          )}
        </div>

        <div className="cx-ad__cols">
          <section aria-labelledby="sn-time">
            <h3 id="sn-time" className="cx-od__h">
              Timeline
            </h3>
            <ol className="cx-ad__timeline">
              {timeline.map((t, i) => (
                <li key={i}>
                  <span className="cx-ad__what">{t.what}</span>
                  <span className="cx-ad__when cx-num">{fmtDateTime(t.at)}</span>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="sn-pay">
            <h3 id="sn-pay" className="cx-od__h">
              Payment
            </h3>
            <div className="cx-ad__pay">
              <dl className="cx-ad__sums cx-num">
                <div className="cx-pd__line">
                  <dt>Paid online</dt>
                  <dd>{formatMoney(r.payment.paidGbp)}</dd>
                </div>
                {r.payment.refundedGbp > 0 && (
                  <div className="cx-pd__line">
                    <dt>Refunded</dt>
                    <dd>−{formatMoney(r.payment.refundedGbp)}</dd>
                  </div>
                )}
                <div className="cx-pd__line is-total">
                  <dt>Kept</dt>
                  <dd>{formatMoney(r.payment.paidGbp - r.payment.refundedGbp)}</dd>
                </div>
              </dl>
              <Link to={`/pm/payments/${r.payment.paymentId}`} className="cx-link">
                Open payment <Icon name="arrow-right" size={11} />
              </Link>
              <SettingsLink to="services/sick-notes#sn-price" reason="Where this price comes from">
                Sick note price
              </SettingsLink>
            </div>
          </section>
        </div>

        {r.declineReason && (
          <p className="cx-sn__reason">
            <strong>Why it was declined:</strong> {r.declineReason}. Declined requests are refunded automatically; there’s no setting to change.
          </p>
        )}
        <p className="cx-sn__privacy">
          <Icon name="lock" size={12} /> The patient’s answers and the note are seen only by the reviewing doctor and the patient.
        </p>
      </div>
    </Modal>
  );
}
