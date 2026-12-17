import { usePageTitle } from '../../../lib/title';
import { useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { FileInput } from '@astryxdesign/core/FileInput';
import { Selector } from '@astryxdesign/core/Selector';
import { TextArea } from '@astryxdesign/core/TextArea';
import type { AccountData } from '../../../types/contract';
import { errorStatus } from '../../../components/astryx/status';
import { StatusBadge } from '../../../components/data/StatusBadge';
import { PageHeader } from '../../../components/shell/PageHeader';
import { ErrorView, SampleDataNote, Skeleton } from '../../../components/ui/States';
import { HOW_OFTEN, REQUEST_STATUS, addRequest, useAccountStore } from '../../../lib/account';
import { fmtDate } from '../../../lib/patients';
import { useMock } from '../../../lib/useMock';
import { BackLink, Section } from '../account/parts';
import '../account/account.css';

/** Request a feature (account-and-help-design.md, section 7). */
export function RequestPage() {
  usePageTitle('Request a feature');
  const { state, data, retry } = useMock<AccountData>('account');
  const store = useAccountStore();
  const [what, setWhat] = useState('');
  const [why, setWhy] = useState('');
  const [often, setOften] = useState('');
  const [shot, setShot] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const errs = { what: what.trim() ? '' : 'Say what you’d like ConX to do', why: why.trim() ? '' : 'Say how it would help your branch', often: often ? '' : 'Choose how often' };
  const ok = !errs.what && !errs.why && !errs.often;
  const requests = [...store.requests, ...(data?.requests ?? [])];

  const send = () => {
    setTried(true);
    if (!ok) return;
    setBusy(true);
    window.setTimeout(() => {
      addRequest({ id: `fr-${Date.now()}`, at: new Date().toISOString(), what: what.trim(), why: why.trim(), often, status: 'received' });
      setBusy(false);
      setSent(true);
      setTried(false);
      setWhat('');
      setWhy('');
      setOften('');
      setShot(null);
    }, 600);
  };

  return (
    <div className="cx-acc">
      <BackLink to="/pm/help" label="Help and FAQ" />
      <PageHeader title="Request a feature" subtitle="Tell us what would make ConX admin work better for your branch" actions={null} />

      <div className="cx-acc__cols">
        <Section heading="Your request">
          {sent && <Banner status="success" title="Thanks. We read every request." description="It’s in Your requests, where you can see when its status changes." isDismissable onDismiss={() => setSent(false)} />}
          <div className="cx-acc__fields is-one">
            <TextArea label="What you’d like" rows={3} value={what} onChange={(v: string) => { setWhat(v); setSent(false); }} status={errorStatus(tried && errs.what)} />
            <TextArea label="Why it would help" rows={3} value={why} onChange={(v: string) => setWhy(v)} status={errorStatus(tried && errs.why)} description="For example, the time it would save or the mistake it would stop" />
            <Selector label="How often you’d use it" placeholder="Choose" value={often} onChange={(v: string) => setOften(v)} options={HOW_OFTEN.map((o) => ({ value: o, label: o }))} status={errorStatus(tried && errs.often)} />
            <FileInput
              label="Screenshot"
              isOptional
              description={shot ? `Added: ${shot}` : 'A picture of where it would go helps us understand'}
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
            <Button label="Send request" variant="primary" onClick={send} isLoading={busy} />
          </div>
        </Section>

        <Section heading="Your requests" help="Requests from everyone at your branch.">
          {state === 'error' ? (
            <ErrorView what="your requests" onRetry={retry} compact />
          ) : state === 'loading' ? (
            <Skeleton width="80%" height={14} />
          ) : requests.length === 0 ? (
            <p className="cx-acc__note">None yet. What you send appears here with its status.</p>
          ) : (
            <ul className="cx-acc__list">
              {requests.map((r) => (
                <li key={r.id} className="cx-acc__item">
                  <div className="cx-acc__itemtext">
                    <span className="cx-acc__strong">{r.what}</span>
                    <span className="cx-acc__muted">
                      {fmtDate(r.at)} · {r.often}
                    </span>
                  </div>
                  <StatusBadge tone={REQUEST_STATUS[r.status].tone} label={REQUEST_STATUS[r.status].label} />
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
