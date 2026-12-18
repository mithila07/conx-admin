import { useEffect, useMemo, useState } from 'react';
import { Link, useBlocker, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { Selector } from '@astryxdesign/core/Selector';
import { TextInput } from '@astryxdesign/core/TextInput';
import type { RecallAudience } from '../../../types/contract';
import { errorStatus } from '../../../components/astryx/status';
import { Toast, type ToastData } from '../../../components/patients/bits';
import { PageHeader } from '../../../components/shell/PageHeader';
import { Icon } from '../../../components/ui/Icon';
import { EmptyView, ErrorView, SampleDataNote, Skeleton } from '../../../components/ui/States';
import { formatCount } from '../../../lib/format';
import { addAudience, archiveAudience } from '../../../lib/recall';
import { InviteSheet } from './InviteSheet';
import { RecallTabs, useRecall } from './shared';
import '../patients.css';
import './recall.css';

type Rule = RecallAudience['rules'][number];

/**
 * Ready questions, already sentences (pharmacy counter pass 6). Every rule is "and": for "or",
 * make a second list. Questions about services use health data, so using them is logged.
 */
const QUESTIONS: { id: string; label: string; values: string[] | null; health?: boolean; rule: (v: string) => Rule }[] = [
  { id: 'aged', label: 'are aged…', values: ['65 or over', '18 to 64', 'under 18'], rule: (v) => ({ category: 'demographics', text: `Aged ${v}` }) },
  { id: 'had', label: 'have had…', values: [], health: true, rule: (v) => ({ category: 'visits', text: `Used ${v}` }) },
  { id: 'not-had', label: 'have not had…', values: [], health: true, rule: (v) => ({ category: 'visits', text: `Never used ${v}` }) },
  { id: 'last', label: 'last came in…', values: ['more than 12 months ago', 'more than 6 months ago', 'in the last 30 days'], rule: (v) => ({ category: 'visits', text: `Last visit ${v}` }) },
  { id: 'missed', label: 'missed an appointment…', values: ['in the last 30 days', 'in the last 90 days'], rule: (v) => ({ category: 'bookings', text: `Missed an appointment ${v}` }) },
  { id: 'postcode', label: 'live in postcode area…', values: ['NB1', 'NB2', 'NB3'], rule: (v) => ({ category: 'demographics', text: `Postcode area ${v}` }) },
  { id: 'offers', label: 'agreed to offers', values: null, rule: () => ({ category: 'contact', text: 'Agreed to offers' }) },
  { id: 'mobile', label: 'have a mobile number', values: null, rule: () => ({ category: 'contact', text: 'Has a mobile' }) },
];

const STARTERS: { name: string; rows: Row[] }[] = [
  { name: 'Not seen for a year', rows: [{ q: 'last', v: 'more than 12 months ago' }, { q: 'offers', v: '' }] },
  { name: 'No-shows this month', rows: [{ q: 'missed', v: 'in the last 30 days' }] },
  { name: 'Flu jab, 65 and over', rows: [{ q: 'aged', v: '65 or over' }, { q: 'not-had', v: 'Flu vaccination (NHS)' }] },
];

type Row = { q: string; v: string };

/** One count from one query (sample: worked out from the rules, the same every time). */
function countFor(rules: Rule[]) {
  if (rules.length === 0) return 0;
  const factor = rules.reduce((n, r) => n * (0.18 + ((r.text.length * 37) % 50) / 100), 1);
  return Math.max(3, Math.round(4120 * factor));
}

/** My lists: patient lists the team made. Most branches will rarely need one. */
export function ListsPage() {
  const r = useRecall();
  const [toast, setToast] = useState<ToastData | null>(null);
  const lists = (r.data?.audiences ?? []).filter((a) => !a.archived);
  useEffect(() => {
    document.title = 'My lists · Recall · ConX admin';
  }, []);

  return (
    <div className="cx-pt cx-rc">
      <PageHeader title="Recall" actions={<Button label="New patient list" variant="secondary" icon={<Icon name="plus" size={14} />} href="/pm/recall/lists/new" />} />
      <RecallTabs />
      {r.state === 'error' ? (
        <div className="cx-pt__card">
          <ErrorView what="Your lists" onRetry={r.retry} />
        </div>
      ) : (
        <>
          <section className="cx-pt__card cx-due" aria-label="My lists">
            {r.state === 'loading' ? (
              [0, 1, 2].map((k) => <Skeleton key={k} height={56} />)
            ) : lists.length === 0 ? (
              <EmptyView icon="users" title="No lists yet" body="Make one when you need patients who aren’t due one service." />
            ) : (
              <ul className="cx-due__list">
                {lists.map((a) => (
                  <li key={a.id} className="cx-due__row">
                    <span className="cx-due__what">
                      {a.name}
                      {a.draft && <span className="cx-sent__when"> · draft</span>}
                    </span>
                    <span className="cx-due__gbp cx-num">{formatCount(a.count)} patients</span>
                    <span className="cx-due__act">
                      {!a.draft && <Button label="Invite this list" variant="secondary" size="sm" href={`?invite=list:${a.id}`} />}
                      <MoreMenu
                        label={`More for ${a.name}`}
                        variant="ghost"
                        items={[
                          { label: 'Change', href: `/pm/recall/lists/new?edit=${a.id}` },
                          {
                            label: 'Remove',
                            onClick: () => {
                              archiveAudience(a.id, true);
                              setToast({ text: `${a.name} removed.` });
                            },
                          },
                        ]}
                      />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="cx-pt__card cx-starters" aria-labelledby="cx-starters">
            <h2 id="cx-starters" className="cx-card__title">
              Start from a ready list
            </h2>
            <p className="cx-starters__row">
              {STARTERS.map((s, i) => (
                <Button key={s.name} label={s.name} variant="secondary" size="sm" href={`/pm/recall/lists/new?from=${i}`} />
              ))}
            </p>
          </section>
        </>
      )}
      <SampleDataNote>Sample data for design review.</SampleDataNote>
      <InviteSheet />
      <Toast toast={toast} onDone={() => setToast(null)} />
    </div>
  );
}

/** New patient list: a full page, ready questions on the left, a live count on the right. */
export function ListBuilder() {
  const r = useRecall();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const services = (r.services ?? []).filter((s) => s.offered).map((s) => s.name);
  const editing = r.data?.audiences.find((a) => a.id === params.get('edit'));
  const starter = STARTERS[Number(params.get('from'))];
  const [name, setName] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [tried, setTried] = useState(false);
  const [touched, setTouched] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    document.title = 'New patient list · Recall · ConX admin';
    if (starter) {
      setName(starter.name);
      setRows(starter.rows);
    } else if (editing) {
      setName(editing.name);
    } else {
      setRows([{ q: 'aged', v: '65 or over' }]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing?.id]);

  const valuesFor = (q: string) => {
    const Q = QUESTIONS.find((x) => x.id === q)!;
    return Q.values === null ? null : Q.values.length ? Q.values : services;
  };
  const rules = rows.map((x) => QUESTIONS.find((q) => q.id === x.q)!.rule(x.v));
  const count = useMemo(() => (editing && !touched ? editing.count : countFor(rules)), [rules, editing, touched]); // eslint-disable-line react-hooks/exhaustive-deps
  const health = rows.some((x) => QUESTIONS.find((q) => q.id === x.q)?.health);
  const change = (fn: (rs: Row[]) => Row[]) => {
    setTouched(true);
    setRows(fn);
  };

  const blocker = useBlocker(({ currentLocation, nextLocation }) => touched && !done && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => {
    if (blocker.state === 'blocked' && window.confirm('Leave without saving this list?')) blocker.proceed();
    else if (blocker.state === 'blocked') blocker.reset();
  }, [blocker]);

  const save = (draft: boolean) => {
    setTried(true);
    if (!name.trim() || rows.length === 0) return;
    const a: RecallAudience = { id: `a-${Date.now()}`, name: name.trim(), rules, count, asOf: r.data?.asOf ?? r.now.toISOString(), usedBy: [], archived: false, draft };
    if (editing) archiveAudience(editing.id, true);
    addAudience(a);
    setDone(true);
    navigate(draft ? '/pm/recall/lists' : `/pm/recall/lists?invite=list:${a.id}`);
  };

  return (
    <div className="cx-pt cx-rc">
      <p className="cx-rc__back">
        <Link to="/pm/recall/lists" className="cx-link">
          <Icon name="angle-small-left" size={14} /> My lists
        </Link>
      </p>
      <PageHeader title={editing ? `Change ${editing.name}` : 'New patient list'} actions={null} />
      <div className="cx-lb">
        <section className="cx-pt__card cx-lb__form" aria-label="Who is on the list">
          <TextInput label="Name" value={name} onChange={setName} status={errorStatus(tried && !name.trim() ? 'Give the list a name.' : undefined)} />
          <fieldset className="cx-lb__rules">
            <legend className="cx-lb__legend">Patients who…</legend>
            {rows.map((x, i) => {
              const vals = valuesFor(x.q);
              return (
                <div key={i} className="cx-lb__row">
                  <Selector
                    label={`Question ${i + 1}`}
                    isLabelHidden
                    value={x.q}
                    onChange={(q) => change((rs) => rs.map((y, j) => (j === i ? { q, v: valuesFor(q)?.[0] ?? '' } : y)))}
                    options={QUESTIONS.map((q) => ({ value: q.id, label: q.label }))}
                  />
                  {vals ? (
                    <Selector label={`Answer ${i + 1}`} isLabelHidden value={x.v} onChange={(v) => change((rs) => rs.map((y, j) => (j === i ? { ...y, v } : y)))} options={vals.map((v) => ({ value: v, label: v }))} />
                  ) : (
                    <span />
                  )}
                  <Button label={`Remove question ${i + 1}`} isIconOnly variant="ghost" icon={<Icon name="cross-small" size={16} />} onClick={() => change((rs) => rs.filter((_, j) => j !== i))} />
                </div>
              );
            })}
            <span>
              <Button label="Add another" variant="secondary" size="sm" icon={<Icon name="plus" size={14} />} onClick={() => change((rs) => [...rs, { q: 'last', v: 'more than 12 months ago' }])} />
            </span>
            {tried && rows.length === 0 && (
              <p className="cx-lb__error" role="alert">
                Add at least one question.
              </p>
            )}
          </fieldset>
        </section>

        <aside className="cx-pt__card cx-lb__side" aria-label="Who matches">
          <p className="cx-lb__count" aria-live="polite">
            {rows.length === 0 ? (
              <span className="cx-lb__hint">Add a question to see who matches</span>
            ) : (
              <>
                <strong className="cx-num">{formatCount(count)}</strong>
                <span>match now</span>
              </>
            )}
          </p>
          <p className="cx-lb__note">Opted-out patients are always left out.</p>
          {health && <p className="cx-lb__note">Uses health data: access is logged.</p>}
          <Button label="Save list" variant="primary" onClick={() => save(false)} />
          <Button label="Save as draft" variant="secondary" onClick={() => save(true)} />
        </aside>
      </div>
    </div>
  );
}
