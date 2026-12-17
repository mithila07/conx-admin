import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { DateInput } from '@astryxdesign/core/DateInput';
import { RadioList, RadioListItem } from '@astryxdesign/core/RadioList';
import { Selector } from '@astryxdesign/core/Selector';
import { TextArea } from '@astryxdesign/core/TextArea';
import type { CallNote, Enquiry, MessageRow, PatientRow } from '../../../types/contract';
import { Modal } from '../../../components/astryx/Modal';
import { errorStatus } from '../../../components/astryx/status';
import { StatusBadge } from '../../../components/data/StatusBadge';
import { Icon } from '../../../components/ui/Icon';
import { SettingsLink } from '../../../components/ui/SettingsLink';
import { formatMoney } from '../../../lib/format';
import { fmtDateTime, logActivity } from '../../../lib/patients';
import { isoLocal, recordMessage, serviceSetting } from '../../../lib/appointments';
import { CALL_KIND, CHANNEL_LABEL, ENQUIRY_STATUS, KIND_LABEL, MSG_STATUS, fixFor, logCall, markResent, setEnquiry } from '../../../lib/communications';
import { pmUser } from '../../../lib/sample';
import '../appointments/appointments.css';
import '../payments/payments.css';

/** The one setting behind a message: why they got it, or didn't. */
function WhyLink({ m }: { m: MessageRow }) {
  if (m.kind === 'staff') return null;
  if (m.kind === 'sick-note')
    return (
      <SettingsLink to="services/sick-notes" reason="Sent by Healthya on your behalf">
        Sick note settings
      </SettingsLink>
    );
  if (m.kind === 'order-ready')
    return (
      <SettingsLink to="notifications" reason="Which channels are used">
        Notifications
      </SettingsLink>
    );
  return m.serviceId ? (
    <SettingsLink to={serviceSetting(m.serviceId, 'messages')} reason="Why they got this, or didn’t">
      Patient messages for this service
    </SettingsLink>
  ) : (
    <SettingsLink to="notifications">Notifications</SettingsLink>
  );
}

const first = (name?: string) => name?.split(' ')[0] ?? 'there';

/** The full message, its delivery history and, for staff messages, who sent it. */
export function MessageDetail({ m, resentAt, now, onClose, toast }: { m: MessageRow; resentAt: string | null; now: Date; onClose: () => void; toast: (t: string) => void }) {
  const [confirm, setConfirm] = useState(false);
  const st = MSG_STATUS[m.status];
  const fix = m.status === 'failed' ? fixFor(m) : null;
  const delivered = new Date(new Date(m.sentAt).getTime() + 60000).toISOString();

  const resend = () => {
    if (m.about?.kind === 'appointment') recordMessage(m.about.id, KIND_LABEL[m.kind], m.channel === 'push' ? 'email' : m.channel, now, pmUser.name);
    markResent(m.id, isoLocal(now));
    toast(`${KIND_LABEL[m.kind]} sent again to ${m.patient?.name ?? 'the patient'} by ${CHANNEL_LABEL[m.channel]}`);
    onClose();
  };

  if (confirm) {
    return (
      <Modal
        isOpen
        onClose={() => setConfirm(false)}
        title={`Send this ${CHANNEL_LABEL[m.channel]} again?`}
        width={480}
        footer={
          <>
            <Button label="Back" variant="secondary" onClick={() => setConfirm(false)} />
            <Button label="Send again" variant="primary" onClick={resend} />
          </>
        }
      >
        <p className="cx-pd__text cx-pd__step">
          The same message goes to {m.patient?.name ?? 'the patient'} by {CHANNEL_LABEL[m.channel]}.{m.costGbp ? ` It costs ${formatMoney(m.costGbp)}.` : ''} It failed because: {m.failReason?.toLowerCase()}, so check their details first if that might happen again.
        </p>
      </Modal>
    );
  }

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={
        <span className="cx-od__title">
          {KIND_LABEL[m.kind]}
          <StatusBadge tone={st.tone} label={st.label} />
        </span>
      }
      subtitle={`${CHANNEL_LABEL[m.channel]} · ${m.patient?.name ?? 'No patient'} · ${fmtDateTime(m.sentAt)}`}
      width={640}
      footer={
        <div className="cx-ad__footer">
          <span className="cx-ad__more">
            {m.about && (
              <Link to={m.about.kind === 'appointment' ? `/pm/appointments/${m.about.id}` : m.about.kind === 'order' ? `/pm/orders/${m.about.id}` : `/pm/sick-notes/${m.about.id}`} className="cx-link">
                Open {m.about.kind === 'sick-note' ? 'sick note' : m.about.kind}
              </Link>
            )}
          </span>
          {fix === 'contact' && m.patient && <Link to={`/pm/patients/${m.patient.id}?do=edit`} className="cx-link">Fix contact details</Link>}
          {fix === 'resend' && <Button label="Resend" variant="secondary" onClick={() => setConfirm(true)} />}
          <Button label="Close" variant="primary" onClick={onClose} />
        </div>
      }
    >
      <div className="cx-ad">
        {m.status === 'failed' && <Banner status="error" title={`Not delivered: ${m.failReason}`} description={fix === 'contact' ? 'Check the patient’s contact details, then send it again from the appointment or order.' : 'Send it again, or call the patient.'} />}
        <div className="cx-cm__message">
          {m.channel === 'email' && m.kind !== 'staff' && <p className="cx-cm__subject">{KIND_LABEL[m.kind]}: Riverside Pharmacy</p>}
          <p>Hi {first(m.patient?.name)},</p>
          <p>{m.summary}</p>
          {m.kind !== 'staff' && m.kind !== 'sick-note' && <p>Questions? Call Riverside Pharmacy on 0161 555 0142.</p>}
        </div>
        <div className="cx-ad__cols">
          <section aria-labelledby="md-h">
            <h3 id="md-h" className="cx-od__h">
              Delivery
            </h3>
            <ol className="cx-ad__timeline">
              {resentAt && (
                <li>
                  <span className="cx-ad__what">Sent again</span>
                  <span className="cx-ad__when cx-num">{fmtDateTime(resentAt)}</span>
                </li>
              )}
              {m.status === 'failed' ? (
                <li>
                  <span className="cx-ad__what">Failed: {m.failReason}</span>
                  <span className="cx-ad__when cx-num">{fmtDateTime(delivered)}</span>
                </li>
              ) : (
                <li>
                  <span className="cx-ad__what">Delivered</span>
                  <span className="cx-ad__when cx-num">{fmtDateTime(delivered)}</span>
                </li>
              )}
              <li className="is-message">
                <span className="cx-ad__what">Sent{m.sentBy ? ` by ${m.sentBy}` : ' automatically'}</span>
                <span className="cx-ad__when cx-num">{fmtDateTime(m.sentAt)}</span>
              </li>
            </ol>
          </section>
          <section aria-labelledby="md-why">
            <h3 id="md-why" className="cx-od__h">
              Details
            </h3>
            <div className="cx-ad__pay">
              <dl className="cx-ad__sums">
                <dt>Channel</dt>
                <dd>{CHANNEL_LABEL[m.channel]}</dd>
                <dt>Cost</dt>
                <dd className="cx-num">{m.costGbp ? formatMoney(m.costGbp) : 'Free'}</dd>
              </dl>
              <WhyLink m={m} />
            </div>
          </section>
        </div>
      </div>
    </Modal>
  );
}

/** A website enquiry: the message, Reply by email and Mark as closed. */
export function EnquiryDetail({ e, onClose, toast }: { e: Enquiry; onClose: () => void; toast: (t: string) => void }) {
  const st = ENQUIRY_STATUS[e.status];
  const mail = e.email ? `mailto:${e.email}?subject=${encodeURIComponent(`Re: ${e.subject}`)}` : null;
  return (
    <Modal
      isOpen
      onClose={onClose}
      title={
        <span className="cx-od__title">
          {e.subject}
          <StatusBadge tone={st.tone} label={st.label} />
        </span>
      }
      subtitle={`${e.name ?? 'No name given'} · ${fmtDateTime(e.at)} · From your website`}
      width={600}
      footer={
        <div className="cx-ad__footer">
          <span className="cx-ad__more">
            {e.patientId && (
              <Link to={`/pm/patients/${e.patientId}`} className="cx-link">
                Open patient record
              </Link>
            )}
          </span>
          {e.status !== 'closed' && (
            <Button
              label="Mark as closed"
              variant="secondary"
              onClick={() => {
                setEnquiry(e.id, 'closed');
                toast('Enquiry closed');
                onClose();
              }}
            />
          )}
          {mail ? (
            <Button
              label="Reply by email"
              variant="primary"
              icon={<Icon name="envelope" size={14} />}
              onClick={() => {
                window.location.href = mail;
                setEnquiry(e.id, 'replied');
                toast('Marked as replied. Your email app opened with the reply.');
              }}
            />
          ) : (
            <Button label="Close" variant="primary" onClick={onClose} />
          )}
        </div>
      }
    >
      <div className="cx-ad">
        <div className="cx-cm__message">
          {e.body.split('\n').map((l, i) => (
            <p key={i}>{l}</p>
          ))}
        </div>
        <p className="cx-ad__booked cx-num">
          {e.email && (
            <>
              Email <strong>{e.email}</strong>
            </>
          )}
          {e.email && e.phone && ' · '}
          {e.phone && (
            <>
              Phone <strong>{e.phone}</strong>
            </>
          )}
          {!e.email && !e.phone && 'No contact details given.'}
          {e.patientId && ' · Matches a patient record'}
        </p>
      </div>
    </Modal>
  );
}

/** Log a call: the only way to create a call entry. */
export function LogCall({ open, patients, now, onClose, toast }: { open: boolean; patients: PatientRow[]; now: Date; onClose: () => void; toast: (t: string) => void }) {
  const [pid, setPid] = useState('');
  const [kind, setKind] = useState<CallNote['kind']>('call-in');
  const [summary, setSummary] = useState('');
  const [follow, setFollow] = useState<string | undefined>(undefined);
  const [tried, setTried] = useState(false);
  const errs = { pid: !pid ? 'Choose the patient.' : null, summary: summary.trim().length < 3 ? 'Say what the call was about.' : null };
  const reset = () => {
    setPid('');
    setKind('call-in');
    setSummary('');
    setFollow(undefined);
    setTried(false);
  };
  const close = () => {
    reset();
    onClose();
  };
  const save = () => {
    setTried(true);
    if (errs.pid || errs.summary) return;
    const p = patients.find((x) => x.id === pid)!;
    const text = summary.trim();
    logCall({ id: `new-${Date.now()}`, at: isoLocal(now), patient: { id: p.id, name: p.name }, by: pmUser.name, kind, summary: text, followUp: follow ?? null });
    logActivity(p.id, pmUser.name, 'call', text);
    toast(`${CALL_KIND[kind]} logged for ${p.name}`);
    close();
  };
  return (
    <Modal
      isOpen={open}
      onClose={close}
      title="Log a call"
      subtitle="Recorded against the patient, with your name and the time"
      width={560}
      footer={
        <>
          <Button label="Cancel" variant="secondary" onClick={close} />
          <Button label="Log it" variant="primary" onClick={save} />
        </>
      }
    >
      <div className="cx-od cx-od__step cx-pd__step">
        <Selector label="Patient" hasSearch searchPlaceholder="Search by name" placeholder="Choose a patient" value={pid} onChange={(v: string) => setPid(v)} options={patients.map((p) => ({ value: p.id, label: `${p.name} · #${p.id}` }))} status={errorStatus(tried && errs.pid)} />
        <RadioList label="Type" value={kind} onChange={(v: string) => setKind(v as CallNote['kind'])}>
          {(Object.keys(CALL_KIND) as CallNote['kind'][]).map((k) => (
            <RadioListItem key={k} value={k} label={CALL_KIND[k]} />
          ))}
        </RadioList>
        <TextArea label="Summary" rows={4} value={summary} onChange={(v: string) => setSummary(v)} status={errorStatus(tried && errs.summary)} description="Facts only. Clinical notes belong in the consultation record in ConX." />
        <DateInput label="Follow up on" isOptional value={follow as never} onChange={(v) => setFollow(v)} min={isoLocal(now).slice(0, 10) as never} />
      </div>
    </Modal>
  );
}
