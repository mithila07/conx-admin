import { usePageTitle } from '../../../lib/title';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { FileInput } from '@astryxdesign/core/FileInput';
import { RadioList, RadioListItem } from '@astryxdesign/core/RadioList';
import { TextArea } from '@astryxdesign/core/TextArea';
import type { AccountData, IssueReport } from '../../../types/contract';
import { errorStatus } from '../../../components/astryx/status';
import { StatusBadge } from '../../../components/data/StatusBadge';
import { PageHeader } from '../../../components/shell/PageHeader';
import { ErrorView, SampleDataNote, Skeleton } from '../../../components/ui/States';
import { IMPACT, ISSUE_STATUS, addIssue, addIssueNote, browserName, lastPage, pageName, useAccountStore } from '../../../lib/account';
import { pmUser } from '../../../lib/sample';
import { fmtDateTime } from '../../../lib/patients';
import { useMock } from '../../../lib/useMock';
import { BackLink, Section } from '../account/parts';
import '../account/account.css';

/**
 * Report an issue (account-and-help-design.md, section 8). The page the user came from, the
 * browser and the time are attached and shown before sending. Reports are a record: no Delete,
 * and Add information is the only edit.
 */
export function IssuesPage() {
  usePageTitle('Report an issue');
  const [params] = useSearchParams();
  const { state, data, retry } = useMock<AccountData>('account');
  const store = useAccountStore();

  const about = params.get('about');
  const page = useMemo(() => about ?? lastPage(), [about]);
  const browser = useMemo(() => browserName(), []);

  const [what, setWhat] = useState('');
  const [expected, setExpected] = useState('');
  const [impact, setImpact] = useState<IssueReport['impact'] | ''>('');
  const [shot, setShot] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sentRef, setSentRef] = useState<string | null>(null);

  const errs = { what: what.trim() ? '' : 'Say what happened', expected: expected.trim() ? '' : 'Say what you expected to happen', impact: impact ? '' : 'Choose how much it stops you working' };
  const ok = !errs.what && !errs.expected && !errs.impact;

  const reports = useMemo(
    () => [...store.issues, ...(data?.issues ?? [])].map((r) => ({ ...r, replies: [...r.replies, ...(store.notes[r.id] ?? [])] })),
    [store, data],
  );

  const send = () => {
    setTried(true);
    if (!ok || !impact) return;
    setBusy(true);
    window.setTimeout(() => {
      const ref = `TECH-${83 + store.issues.length}`;
      addIssue({ id: `is-${Date.now()}`, ref, createdAt: new Date().toISOString(), what: what.trim(), expected: expected.trim(), page, browser, impact, status: 'received', replies: [] });
      setBusy(false);
      setSentRef(ref);
      setTried(false);
      setWhat('');
      setExpected('');
      setImpact('');
      setShot(null);
    }, 600);
  };

  return (
    <div className="cx-acc">
      <BackLink to="/pm/help" label="Help and FAQ" />
      <PageHeader title="Report an issue" subtitle="Something not working as it should. Support replies here." actions={null} />

      <div className="cx-acc__cols">
        <Section heading="What went wrong">
          {sentRef && <Banner status="success" title={`Sent as ${sentRef}`} description="Support will reply in your reports below. If you can’t work at all, call support too." isDismissable onDismiss={() => setSentRef(null)} />}
          <div className="cx-acc__fields is-one">
            <TextArea label="What happened" rows={3} value={what} onChange={(v: string) => { setWhat(v); setSentRef(null); }} status={errorStatus(tried && errs.what)} />
            <TextArea label="What you expected" rows={2} value={expected} onChange={(v: string) => setExpected(v)} status={errorStatus(tried && errs.expected)} />
            <RadioList
              label="How much does this stop you working?"
              value={impact}
              onChange={(v: string) => setImpact(v as IssueReport['impact'])}
              status={errorStatus(tried && errs.impact)}
            >
              {(Object.keys(IMPACT) as IssueReport['impact'][]).map((k) => (
                <RadioListItem key={k} value={k} label={IMPACT[k]} />
              ))}
            </RadioList>
            <FileInput
              label="Screenshot"
              isOptional
              description={shot ? `Added: ${shot}` : 'Shows support exactly what you saw'}
              mode="dropzone"
              accept="image/*"
              value={null}
              onChange={(files) => {
                const f = Array.isArray(files) ? files[0] : files;
                if (f) setShot(f.name);
              }}
            />
          </div>

          <div>
            <p className="cx-acc__strong">Sent with your report</p>
            <dl className="cx-help__context">
              <dt>Page</dt>
              <dd>
                {pageName(page)} <span className="cx-acc__muted">({page.split('?')[0]})</span>
              </dd>
              <dt>Browser</dt>
              <dd>{browser}</dd>
              <dt>Time</dt>
              <dd>When you press Send</dd>
              <dt>From</dt>
              <dd>{pmUser.name}</dd>
            </dl>
          </div>
          <div>
            <Button label="Send report" variant="primary" onClick={send} isLoading={busy} />
          </div>
        </Section>

        <Section heading="Your reports" help="Kept as a record. Add information at any time.">
          {state === 'error' ? (
            <ErrorView what="your reports" onRetry={retry} compact />
          ) : state === 'loading' ? (
            <Skeleton width="80%" height={14} />
          ) : reports.length === 0 ? (
            <p className="cx-acc__note">No reports yet.</p>
          ) : (
            <ul className="cx-acc__list">
              {reports.map((r) => (
                <li key={r.id} className="cx-acc__item">
                  <Report r={r} />
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
      <SampleDataNote />
    </div>
  );
}

function Report({ r }: { r: IssueReport }) {
  const [adding, setAdding] = useState(false);
  const [note, setNote] = useState('');
  const [open, setOpen] = useState(false);
  const status = ISSUE_STATUS[r.status];

  return (
    <div className="cx-help__report cx-acc__itemtext">
      <div className="cx-help__reporthead">
        <span className="cx-acc__strong">
          <span className="cx-num">{r.ref}</span> · {fmtDateTime(r.createdAt)}
        </span>
        <StatusBadge tone={status.tone} label={status.label} />
      </div>
      <p className="cx-acc__p">{r.what}</p>
      <span className="cx-acc__muted">
        {IMPACT[r.impact]} · <Link to={r.page} className="cx-link">{pageName(r.page)}</Link>
      </span>

      {open && (
        <span className="cx-acc__muted">
          Expected: {r.expected} · {r.browser}
        </span>
      )}

      {r.replies.length > 0 && (
        <ol className="cx-help__thread" aria-label={`Replies on ${r.ref}`}>
          {r.replies.map((x, i) => (
            <li key={i}>
              <span className="cx-acc__strong">{x.from}</span> <span className="cx-acc__muted">· {fmtDateTime(x.at)}</span>
              <p>{x.body}</p>
            </li>
          ))}
        </ol>
      )}

      {adding ? (
        <div className="cx-acc__fields is-one">
          <TextArea label={`Add information to ${r.ref}`} rows={2} value={note} onChange={(v: string) => setNote(v)} />
          <div className="cx-acc__links">
            <Button
              label="Add"
              variant="primary"
              size="sm"
              isDisabled={!note.trim()}
              onClick={() => {
                addIssueNote(r.id, note.trim(), pmUser.name);
                setNote('');
                setAdding(false);
              }}
            />
            <Button label="Cancel" variant="secondary" size="sm" onClick={() => setAdding(false)} />
          </div>
        </div>
      ) : (
        <div className="cx-acc__links">
          {r.status !== 'closed' && <Button label="Add information" variant="secondary" size="sm" onClick={() => setAdding(true)} />}
          <Button label={open ? 'Fewer details' : 'More details'} variant="ghost" size="sm" onClick={() => setOpen((o) => !o)} />
        </div>
      )}
    </div>
  );
}
