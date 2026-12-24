import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { TextInput } from '@astryxdesign/core/TextInput';
import type { ContactTask } from '../../../types/contract';
import { FieldStatus } from '@astryxdesign/core/FieldStatus';
import { Modal } from '../../../components/astryx/Modal';
import { SavedViews } from '../../../components/patients/Tabs';
import { SearchInput } from '../../../components/astryx/SearchInput';
import { errorStatus } from '../../../components/astryx/status';
import { Icon } from '../../../components/ui/Icon';
import { EmptyView, Skeleton } from '../../../components/ui/States';
import { formatCount } from '../../../lib/format';
import { recallToast } from '../../../lib/inviteSheet';
import { askByEmail, fixContact, inToday, logRecall, useRecallChanges } from '../../../lib/recall';
import { RecallPage, fmtTime, useRecall } from './shared';

const MISSING: Record<ContactTask['missing'][number], string> = { mobile: 'Mobile', email: 'Email', offers: 'Agreed to offers', 'nhs-match': 'NHS details don’t match' };
/** The exact words the patient agrees to. The version is saved with their answer (sample wording). */
const CONSENT = { version: 'v3, Nov 2026', text: 'I agree to Riverside Pharmacy contacting me by text and email about services and offers. I can stop at any time by replying STOP.' };
const surname = (n: string) => `${n.split(' ')[0]} ${n.split(' ').slice(-1)[0]}`;

/** Patients we can't reach, in today first, each with one thing to do. */
export function ContactsPage() {
  const r = useRecall();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [asking, setAsking] = useState<ContactTask | null>(null);
  const { emailed } = useRecallChanges();
  const loading = r.state === 'loading';
  const d = r.data;
  const show = params.get('show') ?? 'today';
  const order = { today: 0, week: 1, last: 2 };
  const rows = (d?.contactTasks ?? [])
    .filter((t) => (show === 'today' ? t.visit.kind === 'today' : show === 'week' ? t.visit.kind !== 'last' : true))
    .filter((t) => t.name.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => order[a.visit.kind] - order[b.visit.kind] || (a.visit.kind === 'last' ? b.visit.at.localeCompare(a.visit.at) : a.visit.at.localeCompare(b.visit.at)));
  const total = show === 'today' ? inToday(d) : show === 'week' ? (d?.contacts.thisWeek ?? 0) : (d?.contacts.missing ?? 0) + (d?.contacts.checking ?? 0);
  const visit = (t: ContactTask) =>
    t.visit.kind === 'today' ? `Today ${fmtTime(t.visit.at)}` : t.visit.kind === 'week' ? `${new Date(t.visit.at).toLocaleDateString('en-GB', { weekday: 'short' })} ${fmtTime(t.visit.at)}` : `Last visit ${Math.round((r.now.getTime() - new Date(t.visit.at).getTime()) / 864e5)} days ago`;

  const action = (t: ContactTask) => {
    if (t.missing.includes('nhs-match')) return <Button label="Check details" aria-label={`Check ${t.name}’s details`} variant="secondary" size="sm" onClick={() => navigate(`/pm/patients/${t.patientId}`)} />;
    if (t.visit.kind === 'last' && t.hasEmail && t.missing.includes('mobile'))
      return emailed.includes(t.id) ? (
        <span className="cx-rv__asked"><Icon name="check" size={13} /> Email sent today</span>
      ) : (
        <Button label="Send email asking for mobile" aria-label={`Send ${t.name} an email asking for their mobile`} variant="secondary" size="sm" onClick={() => { askByEmail(t.id); logRecall({ at: r.now.toISOString(), campaignId: null, text: `Emailed ${t.name} to ask for a mobile number` }); recallToast(`Email sent to ${surname(t.name)}.`); }} />
      );
    return <Button label={t.visit.kind === 'last' ? 'Add details' : 'Ask at counter'} aria-label={`${t.visit.kind === 'last' ? 'Add details for' : 'Ask at counter:'} ${t.name}`} variant="secondary" size="sm" onClick={() => setAsking(t)} />;
  };

  return (
    <RecallPage r={r} title="Contacts to fix">
      <section className="cx-pt__card" aria-labelledby="rv-reach">
        <h2 id="rv-reach" className="cx-rv__h">Can we reach your patients?</h2>
        {loading ? (
          <Skeleton width="70%" height={20} />
        ) : (
          <ul className="cx-rv__reach cx-num">
            <li className="is-ready"><Icon name="check" size={14} /><strong>{formatCount(d!.contacts.ready)}</strong> ready</li>
            <li className="is-missing"><Icon name="triangle-warning" size={14} /><strong>{formatCount(d!.contacts.missing)}</strong> missing something</li>
            <li className="is-check"><Icon name="search" size={14} /><strong>{formatCount(d!.contacts.checking)}</strong> need checking</li>
          </ul>
        )}
      </section>
      <section className="cx-pt__card cx-pt__list" aria-label="Patients to fix">
        <SavedViews
          label="Show"
          controls="rv-contacts"
          current={show}
          onChange={(id) => setParams({ show: id }, { replace: true })}
          items={[
            { id: 'today', label: 'In today', count: loading ? undefined : inToday(d) },
            { id: 'week', label: 'This week', count: d?.contacts.thisWeek },
            { id: 'all', label: 'All', count: d ? d.contacts.missing + d.contacts.checking : undefined },
          ]}
        />
        <div id="rv-contacts" role="tabpanel" aria-label="Patients to fix" className="cx-pt__panel">
          <div className="cx-rv__find">
            <SearchInput label="Find a patient" placeholder="Find a patient" value={q} onChange={setQ} />
          </div>
        {!loading && rows.length === 0 ? (
          <EmptyView icon={q ? 'search' : 'check'} title={q ? `No one called “${q}” here` : 'Everyone can be reached'} body={q ? 'Try another name.' : 'Patients show here when a mobile, email or consent is missing.'} compact />
        ) : (
          <>
            <div className="cx-ptable__wrap" aria-busy={loading}>
              <Table aria-label="Patients to fix" hasHover verticalAlign="middle">
                <TableHeader>
                  <TableRow isHeaderRow>
                    <TableHeaderCell scope="col">Patient</TableHeaderCell>
                    <TableHeaderCell scope="col">Missing</TableHeaderCell>
                    <TableHeaderCell scope="col">Visit</TableHeaderCell>
                    <TableHeaderCell scope="col">Next step</TableHeaderCell>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading
                    ? [0, 1, 2, 3, 4, 5].map((i) => (
                        <TableRow key={i}>{[120, 100, 90, 110].map((w, j) => <TableCell key={j}><Skeleton width={w} height={14} /></TableCell>)}</TableRow>
                      ))
                    : rows.map((t) => (
                        <TableRow key={t.id}>
                          <TableCell>{t.patientId ? <Link to={`/pm/patients/${t.patientId}`} className="cx-ptable__name">{t.name}</Link> : <strong>{t.name}</strong>}</TableCell>
                          <TableCell>{t.missing.map((m, i) => (i ? MISSING[m].toLowerCase() : MISSING[m])).join(', ')}</TableCell>
                          <TableCell className="cx-num">{visit(t)}</TableCell>
                          <TableCell>{action(t)}</TableCell>
                        </TableRow>
                      ))}
                </TableBody>
              </Table>
            </div>
            {rows.length < total && !q && <p className="cx-rv__muted cx-num">Showing {rows.length} of {formatCount(total)}, soonest or most recent visit first.</p>}
          </>
        )}
        </div>
      </section>
      {asking && <AskForm t={asking} now={r.now} onClose={() => setAsking(null)} />}
    </RecallPage>
  );
}

function AskForm({ t, now, onClose }: { t: ContactTask; now: Date; onClose: () => void }) {
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [offers, setOffers] = useState(false);
  const [whatsapp, setWhatsapp] = useState(false);
  const [tried, setTried] = useState(false);
  const m = mobile.replace(/\s/g, '');
  const mobileErr = m && !/^(07\d{9}|\+447\d{9})$/.test(m) ? 'Use a UK mobile, like 07700 900123.' : undefined;
  const emailErr = email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim()) ? 'Use an email like name@example.com.' : undefined;
  const needsContact = t.missing.includes('mobile') || t.missing.includes('email');
  const hasContact = !!(m || email.trim());
  const nothing = needsContact ? !hasContact : !offers;
  const save = () => {
    setTried(true);
    if (mobileErr || emailErr || nothing) return;
    fixContact(t.id);
    logRecall({ at: now.toISOString(), campaignId: null, text: `Aisha Patel saved ${[m && 'a mobile', email.trim() && 'an email', whatsapp && '“WhatsApp is fine”', offers && `“agrees to offers” (wording ${CONSENT.version}, in person)`].filter(Boolean).join(', ')} for ${t.name}` });
    recallToast(`${surname(t.name)} can now get ${m || (!needsContact && t.missing.length === 1) ? 'texts' : email.trim() ? 'emails' : 'texts'}.`);
    onClose();
  };
  return (
    <Modal
      isOpen
      onClose={onClose}
      title={t.name}
      subtitle={`Missing: ${t.missing.map((x) => MISSING[x].toLowerCase()).join(', ')}`}
      width={480}
      footer={
        <>
          <Button label="Cancel" variant="secondary" onClick={onClose} />
          <Button label="Save" variant="primary" onClick={save} />
        </>
      }
    >
      <div className="cx-rv cx-rv__ask">
        <TextInput label="Mobile" value={mobile} inputMode="tel" onChange={setMobile} status={errorStatus(mobileErr ?? (tried && needsContact && !hasContact ? 'Add a mobile or an email.' : undefined))} />
        <TextInput label="Email" value={email} inputMode="email" onChange={setEmail} status={errorStatus(emailErr)} />
        {(m || !t.missing.includes('mobile')) && <CheckboxInput label="WhatsApp is fine" description="Ask: “Can we message you on WhatsApp instead of by text?”" value={whatsapp} onChange={(on) => setWhatsapp(on)} />}
        <CheckboxInput label="Agrees to offers" description={`Read this out: “${CONSENT.text}”`} value={offers} onChange={(on) => setOffers(on)} />
        {tried && !needsContact && !offers && <FieldStatus type="error" message="Tick this if they agree, or close without saving." />}
        <p className="cx-rv__muted">Saved to their record with your name, the time and wording {CONSENT.version}, in person.</p>
      </div>
    </Modal>
  );
}
