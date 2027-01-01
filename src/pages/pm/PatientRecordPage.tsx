import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Modal } from '../../components/astryx/Modal';
import type { PatientRecord, PatientsPage as PatientsData } from '../../types/contract';
import { Icon } from '../../components/ui/Icon';
import { recallActive } from '../../lib/addons';
import { kindOf } from '../../lib/recall';
import { Basis } from '../../components/ui/Money';
import { EmptyView, ErrorView, SampleDataNote, Skeleton } from '../../components/ui/States';
import { MergeDialog } from '../../components/patients/MergeDialog';
import { SideSheet } from '../../components/patients/SideSheet';
import { Tabs } from '../../components/patients/Tabs';
import { ConsentGrid, DuplicateBanner, PatientHeader, SummaryTile, Toast, type ToastData } from '../../components/patients/bits';
import {
  CONX_URL,
  actions,
  ageFrom,
  applyStore,
  fmtDate,
  fmtDateTime,
  fmtMobile,
  fmtMoney,
  fmtNhs,
  fmtPostcode,
  logActivity,
  logViewOnce,
  recordFor,
  usePatientStore,
} from '../../lib/patients';
import { pmUser, sampleBranches } from '../../lib/sample';
import { useMock } from '../../lib/useMock';
import type { PmContext } from './PmLayout';
import './patients.css';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'visits', label: 'Visits and orders' },
  { id: 'payments', label: 'Payments' },
  { id: 'messages', label: 'Messages and consent' },
  { id: 'activity', label: 'Activity' },
];
const PAID = { online: 'Online', 'in-pharmacy': 'In pharmacy' } as const;


export function PatientRecordPage() {
  const { id = '' } = useParams();
  const { branchId } = useOutletContext<PmContext>();
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const list = useMock<PatientsData>('patients', branchId);
  const full = useMock<PatientRecord>('patient-16326', branchId);
  const store = usePatientStore();

  // ?do=edit opens Edit details, from "Fix contact details" on a failed message
  const [sheet, setSheet] = useState<'edit' | 'call' | null>(params.get('do') === 'edit' ? 'edit' : null);
  const [merging, setMerging] = useState(false);
  const [toast, setToast] = useState<ToastData | null>(null);
  const [deactivating, setDeactivating] = useState(false);

  const branch = sampleBranches.find((b) => b.id === branchId)?.name ?? 'This branch';
  const rows = useMemo(() => (list.data ? applyStore(list.data.rows, store) : []), [list.data, store]);
  const row = rows.find((r) => r.id === id);
  const loading = list.state === 'loading' || full.state === 'loading';
  const tab = TABS.find((t) => t.id === params.get('tab'))?.id ?? 'overview';
  const mergedInto = store.merged[id];

  const found = !!row;
  const name = row?.name;
  useEffect(() => {
    if (found) logViewOnce(id, pmUser.name);
  }, [found, id]);
  useEffect(() => {
    document.title = name ? `${name} · Patients · ConX admin` : 'Patients · ConX admin';
  }, [name]);

  const crumb = (name?: string) => (
    <nav className="cx-crumb" aria-label="Breadcrumb">
      <Link to="/pm/patients" className="cx-link">
        Patients
      </Link>
      <Icon name="angle-small-right" size={14} />
      <span aria-current="page">{name ?? 'Patient'}</span>
    </nav>
  );

  // A merged record opens the one it was merged into, and says so
  if (mergedInto && !merging) return <Navigate to={`/pm/patients/${mergedInto}`} replace state={{ mergedFrom: id }} />;

  if (list.state === 'error' || full.state === 'error') {
    return (
      <div className="cx-pt">
        {crumb()}
        <div className="cx-pt__card">
          <ErrorView what="This patient" onRetry={list.state === 'error' ? list.retry : full.retry} />
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="cx-pt" role="status" aria-busy="true">
        <span className="cx-visually-hidden">Loading patient</span>
        {crumb()}
        <div className="cx-phead">
          <div className="cx-phead__text">
            <Skeleton width={220} height={26} />
            <Skeleton width={300} height={12} />
          </div>
        </div>
        <div className="cx-pt__tiles is-five">
          {['Lifetime spend', 'Visits', 'Last visit', 'Owes us', 'Next due'].map((l) => (
            <SummaryTile key={l} label={l} value="" loading />
          ))}
        </div>
        <div className="cx-pt__card">
          <Skeleton height={14} width="40%" />
          <Skeleton height={120} />
        </div>
      </div>
    );
  }

  if (!row || list.state === 'empty') {
    return (
      <div className="cx-pt">
        {crumb()}
        <div className="cx-pt__card">
          <EmptyView
            icon="user"
            title="This patient isn't at this branch"
            body="They may be registered at another branch, or the link may be out of date."
            action={<Button label="Back to patients" variant="secondary" href="/pm/patients" />}
          />
        </div>
      </div>
    );
  }

  const base = recordFor(row, full.data, branch);
  const edits = store.edits[id] ?? {};
  const rec: PatientRecord = { ...base, contact: { ...base.contact, address: edits.address ?? base.contact.address } };
  const activity = [...(store.activity[id] ?? []), ...rec.activity];
  const dup = rec.duplicates[0];
  const dupRow = dup ? rows.find((r) => r.id === dup.id) : undefined;
  const mergedFrom = (location.state as { mergedFrom?: string } | null)?.mergedFrom;
  const setTab = (t: string) => {
    const next = new URLSearchParams(params);
    if (t === 'overview') next.delete('tab');
    else next.set('tab', t);
    next.delete('show');
    setParams(next, { replace: true });
  };

  return (
    <div className="cx-pt">
      {crumb(rec.name)}

      <PatientHeader
        name={rec.name}
        id={rec.id}
        age={ageFrom(rec.dob)}
        sex={rec.sex[0]}
        since={rec.patientSince}
        account={rec.account}
        mobileVerified={rec.contact.mobileVerified}
        hasMobile={!!rec.contact.mobile}
        nomination={row?.nomination}
        actions={
          <>
            <Button label="Open clinical record in ConX" variant="secondary" href={rec.conxRecordUrl} target="_blank" rel="noreferrer" icon={<Icon name="arrow-up-right-from-square" size={14} />} />
            <Button label="Book in ConX" variant="secondary" href={`${CONX_URL}/book?patient=${rec.id}`} target="_blank" rel="noreferrer" icon={<Icon name="arrow-up-right-from-square" size={14} />} />
            <MoreMenu
              label="More actions"
              variant="secondary"
              items={[
                { label: 'Edit details', onClick: () => setSheet('edit') },
                { label: 'Send message', href: `/pm/communications?patient=${rec.id}` },
                { label: 'Log a call', onClick: () => setSheet('call') },
                { label: dupRow ? `Merge with #${dupRow.id}…` : 'Merge with… (no match found)', isDisabled: !dupRow, onClick: () => setMerging(true) },
                { label: 'Deactivate account', variant: 'destructive', isDisabled: rec.account === 'deactivated', onClick: () => setDeactivating(true) },
              ]}
            />
          </>
        }
      />

      {mergedFrom && (
        <p className="cx-pt__note" role="status">
          <Icon name="info" size={14} /> #{mergedFrom} was merged into this record. Its visits, orders and payments are here.
        </p>
      )}

      {dup && dupRow && (
        <DuplicateBanner
          id={dup.id}
          name={dup.name}
          reason={dup.reason}
          onReview={() => setMerging(true)}
          onDismiss={() => {
            actions.notDuplicate(rec.id, dup.id, pmUser.name);
            setToast({ text: `Marked as not a duplicate of #${dup.id}` });
          }}
        />
      )}

      <div className="cx-pt__tiles is-five">
        <SummaryTile label="Lifetime spend" value={fmtMoney(rec.summary.lifetimeSpendGbp)} basis="Every paid visit and order at this branch, at the prices you set." sub="All time" />
        <SummaryTile label="Visits" value={rec.summary.visits} sub="All time" />
        <SummaryTile
          label="Last visit"
          value={rec.summary.lastVisit ? fmtDate(rec.summary.lastVisit) : 'Never'}
          sub={row.lastVisit?.service ?? 'No visits yet'}
        />
        <SummaryTile
          label="Owes us"
          tone={rec.summary.owesGbp > 0 ? 'critical' : 'neutral'}
          value={rec.summary.owesGbp > 0 ? fmtMoney(rec.summary.owesGbp) : 'Nothing'}
          basis="Orders and consultations not paid yet at this branch."
          sub={
            rec.summary.owesGbp > 0 ? (
              <button type="button" className="cx-link" onClick={() => setTab('visits')}>
                See what is unpaid <Icon name="arrow-right" size={11} />
              </button>
            ) : (
              'All paid'
            )
          }
        />
        <SummaryTile
          label={rec.summary.nextDue && kindOf(rec.summary.nextDue.service) === 'eligible' ? 'Next eligible' : 'Next due'}
          value={rec.summary.nextDue ? fmtDate(rec.summary.nextDue.date) : 'Nothing due'}
          sub={
            rec.summary.nextDue ? (
              <>
                <span>{rec.summary.nextDue.service}</span>
                {recallActive() && (
                  <Link className="cx-link" to={`/pm/campaigns/new?source=due-back&ids=${rec.id}`}>
                    New campaign <Icon name="arrow-right" size={11} />
                  </Link>
                )}
              </>
            ) : (
              'No repeat service is due'
            )
          }
        />
      </div>

      <section className="cx-pt__card cx-pt__list">
        <Tabs label="Patient record" items={TABS} current={tab} onChange={setTab} controls="cx-rec-panel" />
        <div id="cx-rec-panel" role="tabpanel" aria-label={TABS.find((t) => t.id === tab)?.label} className="cx-pt__panel" tabIndex={0}>
          {tab === 'overview' && <Overview rec={rec} onEdit={() => setSheet('edit')} onResend={() => setToast({ text: 'Verification code sent' })} />}
          {tab === 'visits' && <Visits rec={rec} />}
          {tab === 'payments' && <Payments rec={rec} />}
          {tab === 'messages' && <Messages rec={rec} />}
          {tab === 'activity' && <Activity items={activity} />}
        </div>
      </section>

      <footer className="cx-pt__footer">
        <SampleDataNote>
          <span>Sample data for design review. All names and figures are made up. Clinical notes, outcomes and documents stay in ConX.</span>
        </SampleDataNote>
      </footer>

      <EditSheet
        key={`edit-${sheet === 'edit'}`}
        open={sheet === 'edit'}
        rec={rec}
        onClose={() => setSheet(null)}
        onSave={(v) => {
          actions.edit(rec.id, v, pmUser.name, 'Changed contact details');
          setSheet(null);
          setToast({ text: 'Details saved' });
        }}
      />
      <CallSheet
        key={`call-${sheet === 'call'}`}
        open={sheet === 'call'}
        name={rec.name}
        onClose={() => setSheet(null)}
        onSave={(note) => {
          logActivity(rec.id, pmUser.name, 'call', note);
          setSheet(null);
          setTab('activity');
          setToast({ text: 'Call logged' });
        }}
      />
      {dupRow && (
        <MergeDialog
          open={merging}
          a={row}
          b={dupRow}
          onMerge={(choice, removedId) => {
            actions.merge(choice.keepId, removedId, choice.values as Record<string, string>, pmUser.name);
            setToast({ text: `Merged #${removedId} into #${choice.keepId}` });
          }}
          onClose={() => {
            setMerging(false);
            const kept = store.merged[id] ?? (store.merged[dupRow.id] ? id : null);
            if (kept && kept !== id) navigate(`/pm/patients/${kept}`, { replace: true, state: { mergedFrom: id } });
          }}
        />
      )}
      <Modal
        isOpen={deactivating}
        onClose={() => setDeactivating(false)}
        width={440}
        title="Deactivate this account?"
        footer={
          <>
            <Button label="Cancel" variant="secondary" onClick={() => setDeactivating(false)} />
            <Button
              label="Deactivate account"
              variant="destructive"
              onClick={() => {
                actions.deactivate(rec.id, pmUser.name);
                setDeactivating(false);
                setToast({ text: 'Account deactivated' });
              }}
            />
          </>
        }
      >
        <p>
          {rec.name} won't be able to sign in or book online. Their record, history and payments stay as they are, and you can still book them in ConX.
        </p>
      </Modal>
      <Toast toast={toast} onDone={() => setToast(null)} />
    </div>
  );
}

/* ---------------- Overview ---------------- */

function Group({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="cx-facts">
      <header className="cx-facts__head">
        <h2 className="cx-facts__title">{title}</h2>
        {action}
      </header>
      <dl className="cx-facts__list">{children}</dl>
    </section>
  );
}
function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="cx-fact">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
const none = (text: string) => <span className="cx-fact__none">{text}</span>;

function Overview({ rec, onEdit, onResend }: { rec: PatientRecord; onEdit: () => void; onResend: () => void }) {
  const c = rec.contact;
  return (
    <div className="cx-facts__grid">
      <Group
        title="Contact"
        action={
          <button type="button" className="cx-link" onClick={onEdit}>
            Edit details
          </button>
        }
      >
        <Fact label="Mobile">
          {c.mobile ? (
            <>
              <span className="cx-num">{fmtMobile(c.mobile)}</span>{' '}
              {c.mobileVerified ? (
                <span className="cx-fact__ok">
                  <Icon name="check" size={11} /> Verified
                </span>
              ) : (
                <>
                  <span className="cx-fact__none">Not verified</span>{' '}
                  <button type="button" className="cx-link" onClick={onResend}>
                    Resend code
                  </button>
                </>
              )}
            </>
          ) : (
            none('Not recorded')
          )}
        </Fact>
        <Fact label="Email">{c.email ?? none('Not recorded')}</Fact>
        <Fact label="Address">
          {c.address ? `${c.address} ` : ''}
          <span className="cx-num">{fmtPostcode(c.postcode)}</span>
        </Fact>
      </Group>

      <Group title="Health service">
        <Fact label="NHS number">{rec.health.nhsNumber ? <span className="cx-num">{fmtNhs(rec.health.nhsNumber)}</span> : none('Not recorded')}</Fact>
        <Fact label="GP surgery">
          {rec.health.gp ? (
            <>
              {rec.health.gp.name}
              <span className="cx-fact__sub">{rec.health.gp.address}</span>
              <span className="cx-fact__sub cx-num">{rec.health.gp.phone}</span>
            </>
          ) : (
            none('Not recorded')
          )}
        </Fact>
      </Group>

      <Group title="Account">
        <Fact label="Branch">{rec.branch}</Fact>
        <Fact label="Date added">{fmtDate(rec.patientSince)}</Fact>
        <Fact label="Added by">{rec.addedBy}</Fact>
        <Fact label="Date of birth">
          {fmtDate(rec.dob)} <span className="cx-fact__none">({ageFrom(rec.dob)})</span>
        </Fact>
      </Group>

      <Group title="Security and preferences">
        <Fact label="Security question">{rec.securityQuestionSet ? 'Set' : none('Not set')}</Fact>
        <Fact label="Preferred contact">{rec.preferences.channel}</Fact>
        <Fact label="Language">{rec.preferences.language}</Fact>
      </Group>
    </div>
  );
}

/* ---------------- Visits and orders ---------------- */

function Visits({ rec }: { rec: PatientRecord }) {
  if (rec.history.length === 0) {
    return <EmptyView icon="calendar" title="No visits or orders yet" body="Appointments and orders appear here once the patient books or buys." compact />;
  }
  return (
    <div className="cx-ptable__wrap">
      <Table verticalAlign="top">
        <TableHeader>
          <TableRow isHeaderRow>
            <TableHeaderCell scope="col">Date</TableHeaderCell>
            <TableHeaderCell scope="col">Type</TableHeaderCell>
            <TableHeaderCell scope="col">Service or product</TableHeaderCell>
            <TableHeaderCell scope="col">Status</TableHeaderCell>
            <TableHeaderCell scope="col" className="cx-table__num">
              Price
            </TableHeaderCell>
            <TableHeaderCell scope="col">Paid</TableHeaderCell>
            <TableHeaderCell scope="col">
              <span className="cx-visually-hidden">Open in ConX</span>
            </TableHeaderCell>
          </TableRow>
          </TableHeader>
        <TableBody>
          {rec.history.map((h, i) => {
            const bad = /await|not attend|unpaid/i.test(h.status);
            return (
              <TableRow key={i}>
                <TableCell><span className="cx-ptable__cell cx-num">{fmtDate(h.date)}</span></TableCell>
                <TableCell><span className="cx-ptable__cell">{h.type === 'appointment' ? 'Appointment' : 'Order'}</span></TableCell>
                <TableCell><span className="cx-ptable__cell">{h.item}</span></TableCell>
                <TableCell><span className="cx-ptable__cell">
                  <span className={`cx-state ${bad ? 'is-warn' : ''}`}>
                    <Icon name={bad ? 'triangle-warning' : 'check'} size={11} /> {h.status}
                  </span>
                </span></TableCell>
                <TableCell className="cx-table__num"><span className="cx-ptable__cell is-num cx-num">
                  <Basis basis={h.type === 'appointment' ? 'The price you set for this service on the day.' : 'The order total, from your product prices.'} className="cx-num">
                    {fmtMoney(h.priceGbp)}
                  </Basis>
                </span></TableCell>
                <TableCell><span className="cx-ptable__cell">{h.paid ? PAID[h.paid] : <span className="cx-ptable__none">—</span>}</span></TableCell>
                <TableCell><span className="cx-ptable__cell cx-ptable__menu">
                  <a href={h.conxUrl} target="_blank" rel="noreferrer" className="cx-link">
                    Open in ConX <Icon name="arrow-up-right" size={11} />
                  </a>
                </span></TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

/* ---------------- Payments ---------------- */

function Payments({ rec }: { rec: PatientRecord }) {
  const [channel, setChannel] = useState<'all' | 'online' | 'in-pharmacy'>('all');
  const shown = rec.payments.filter((p) => channel === 'all' || p.channel === channel);
  const sum = (c: 'online' | 'in-pharmacy') => rec.payments.filter((p) => p.channel === c).reduce((n, p) => n + p.amountGbp, 0);
  if (rec.payments.length === 0) {
    return <EmptyView icon="credit-card" title="No payments yet" body="Payments taken online or in the pharmacy appear here." compact />;
  }
  return (
    <>
      <div className="cx-pt__toolbar">
        <SegmentedControl label="Show payments" value={channel} onChange={(v) => setChannel(v as typeof channel)} size="sm">
          {(
            [
              ['all', 'All'],
              ['online', `Online · ${fmtMoney(sum('online'))}`],
              ['in-pharmacy', `In pharmacy · ${fmtMoney(sum('in-pharmacy'))}`],
            ] as const
          ).map(([id, label]) => (
            <SegmentedControlItem key={id} value={id} label={label} />
          ))}
        </SegmentedControl>
        <p className="cx-pt__viewnote">Refunds are for online payments only. In-pharmacy payments are refunded at the till.</p>
      </div>
      <div className="cx-ptable__wrap">
        <Table verticalAlign="top">
          <TableHeader>
          <TableRow isHeaderRow>
              <TableHeaderCell scope="col">Date</TableHeaderCell>
              <TableHeaderCell scope="col">Paid</TableHeaderCell>
              <TableHeaderCell scope="col" className="cx-table__num">
                Amount
              </TableHeaderCell>
              <TableHeaderCell scope="col">
                <span className="cx-visually-hidden">Refund</span>
              </TableHeaderCell>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((p, i) => (
              <TableRow key={i}>
                <TableCell><span className="cx-ptable__cell cx-num">{fmtDate(p.date)}</span></TableCell>
                <TableCell><span className="cx-ptable__cell">{PAID[p.channel]}</span></TableCell>
                <TableCell className="cx-table__num"><span className="cx-ptable__cell is-num cx-num">{fmtMoney(p.amountGbp)}</span></TableCell>
                <TableCell><span className="cx-ptable__cell cx-ptable__menu">
                  {p.channel === 'online' && p.refundableGbp > 0 && (
                    <Button
                      label="Refund"
                      variant="secondary"
                      size="sm"
                      href={`/pm/payments?refund=${rec.id}-${p.date}`}
                      aria-label={`Refund the ${fmtMoney(p.amountGbp)} payment of ${fmtDate(p.date)}`}
                    />
                  )}
                </span></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}

/* ---------------- Messages and consent ---------------- */

function Messages({ rec }: { rec: PatientRecord }) {
  return (
    <div className="cx-msgs">
      <section>
        <h2 className="cx-facts__title">Consent to be contacted</h2>
        <p className="cx-pt__viewnote">What the patient agreed to, and when. Offers need their own consent.</p>
        <ConsentGrid consent={rec.consent} />
      </section>
      <section>
        <h2 className="cx-facts__title">Email and SMS log</h2>
        {rec.messages.length === 0 ? (
          <EmptyView icon="envelope" title="No messages yet" body="Emails and texts sent to this patient appear here." compact />
        ) : (
          <div className="cx-ptable__wrap">
            <Table verticalAlign="top">
              <TableHeader>
          <TableRow isHeaderRow>
                  <TableHeaderCell scope="col">Date</TableHeaderCell>
                  <TableHeaderCell scope="col">Channel</TableHeaderCell>
                  <TableHeaderCell scope="col">Message</TableHeaderCell>
                  <TableHeaderCell scope="col">Result</TableHeaderCell>
                </TableRow>
          </TableHeader>
              <TableBody>
                {rec.messages.map((m, i) => (
                  <TableRow key={i}>
                    <TableCell><span className="cx-ptable__cell cx-num">{fmtDate(m.date)}</span></TableCell>
                    <TableCell><span className="cx-ptable__cell">{m.channel === 'sms' ? 'SMS' : 'Email'}</span></TableCell>
                    <TableCell><span className="cx-ptable__cell">{m.summary}</span></TableCell>
                    <TableCell><span className="cx-ptable__cell">
                      <span className={`cx-state ${m.delivered ? '' : 'is-warn'}`}>
                        <Icon name={m.delivered ? 'check' : 'triangle-warning'} size={11} /> {m.delivered ? 'Delivered' : 'Failed'}
                      </span>
                    </span></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </div>
  );
}

/* ---------------- Activity ---------------- */

const KIND = { view: { label: 'Viewed', icon: 'eye' }, change: { label: 'Changed', icon: 'pencil' }, call: { label: 'Call', icon: 'phone-call' } } as const;

function Activity({ items }: { items: PatientRecord['activity'] }) {
  const [kind, setKind] = useState<'all' | 'change' | 'view' | 'call'>('all');
  const shown = items.filter((a) => kind === 'all' || a.kind === kind);
  return (
    <>
      <div className="cx-pt__toolbar">
        <SegmentedControl label="Show activity" value={kind} onChange={(v) => setKind(v as typeof kind)} size="sm">
          {(
            [
              ['all', 'All'],
              ['change', 'Changes'],
              ['view', 'Views'],
              ['call', 'Calls'],
            ] as const
          ).map(([id, label]) => (
            <SegmentedControlItem key={id} value={id} label={label} />
          ))}
        </SegmentedControl>
        <p className="cx-pt__viewnote">Recorded automatically. Calls are added by hand from More actions.</p>
      </div>
      {shown.length === 0 ? (
        <EmptyView icon="time-past" title="Nothing here yet" body="Views, changes and logged calls appear here as they happen." compact />
      ) : (
        <ol className="cx-activity">
          {shown.map((a, i) => (
            <li key={i} className={`cx-activity__item is-${a.kind}`}>
              <span className="cx-activity__icon" aria-hidden="true">
                <Icon name={KIND[a.kind].icon} size={13} />
              </span>
              <span className="cx-activity__main">
                <span>
                  <strong>{a.who}</strong> <span className="cx-activity__kind">{KIND[a.kind].label}</span>
                </span>
                <span className="cx-activity__detail">{a.detail}</span>
              </span>
              <time className="cx-activity__time cx-num" dateTime={a.date}>
                {fmtDateTime(a.date)}
              </time>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

/* ---------------- Side sheets ---------------- */

function EditSheet({ open, rec, onClose, onSave }: { open: boolean; rec: PatientRecord; onClose: () => void; onSave: (v: { mobile: string | null; email: string | null; address: string; postcode: string }) => void }) {
  const [f, setF] = useState({ mobile: rec.contact.mobile ? fmtMobile(rec.contact.mobile) : '', email: rec.contact.email ?? '', address: rec.contact.address, postcode: fmtPostcode(rec.contact.postcode) });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const mobile = f.mobile.replace(/\s/g, '');
  const badMobile = !!mobile && !/^(\+44|0)7\d{9}$/.test(mobile);
  const badEmail = !!f.email && !/^\S+@\S+\.\S+$/.test(f.email);

  const save = () => {
    if (badMobile || badEmail) {
      setError('Check the highlighted fields, then save again.');
      return;
    }
    setError(null);
    setSaving(true);
    setTimeout(() => {
      setSaving(false);
      onSave({ mobile: mobile || null, email: f.email.trim() || null, address: f.address.trim(), postcode: fmtPostcode(f.postcode) });
    }, 600);
  };

  return (
    <SideSheet
      open={open}
      title="Edit details"
      subtitle={`${rec.name} · #${rec.id}`}
      onClose={onClose}
      saving={saving}
      error={error}
      footer={
        <>
          <Button label="Cancel" variant="secondary" onClick={onClose} isDisabled={saving} />
          <Button label="Save" variant="primary" onClick={save} isLoading={saving} />
        </>
      }
    >
      <div className="cx-form">
        <TextInput
          label="Mobile"
          value={f.mobile}
          onChange={set('mobile')}
          status={badMobile ? { type: 'error', message: 'Enter a UK mobile, like 07965 034947' } : undefined}
          description="Changing the number means the patient has to verify it again."
        />
        <TextInput
          label="Email"
          value={f.email}
          onChange={set('email')}
          status={badEmail ? { type: 'error', message: 'Enter an email address like name@example.com' } : undefined}
        />
        <TextInput label="Address" value={f.address} onChange={set('address')} />
        <TextInput label="Postcode" value={f.postcode} onChange={set('postcode')} />
        <p className="cx-form__note">Name, date of birth, NHS number and GP are changed in ConX, where the clinical record is kept.</p>
      </div>
    </SideSheet>
  );
}

function CallSheet({ open, name, onClose, onSave }: { open: boolean; name: string; onClose: () => void; onSave: (note: string) => void }) {
  const [note, setNote] = useState('');
  const [tried, setTried] = useState(false);
  return (
    <SideSheet
      open={open}
      title="Log a call"
      subtitle={`With ${name}. Only when there's something worth keeping.`}
      onClose={onClose}
      footer={
        <>
          <Button label="Cancel" variant="secondary" onClick={onClose} />
          <Button
            label="Save call"
            variant="primary"
            onClick={() => {
              setTried(true);
              if (note.trim()) onSave(note.trim());
            }}
          />
        </>
      }
    >
      <div className="cx-form">
        <TextArea
          label="What was said"
          rows={5}
          value={note}
          onChange={setNote}
          status={tried && !note.trim() ? { type: 'error', message: 'Write a short note, or cancel' } : undefined}
        />
        <p className="cx-form__note">No clinical detail here. Clinical notes belong in the ConX record.</p>
      </div>
    </SideSheet>
  );
}
