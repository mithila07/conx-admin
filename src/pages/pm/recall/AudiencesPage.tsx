import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { Selector } from '@astryxdesign/core/Selector';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { TextInput } from '@astryxdesign/core/TextInput';
import type { RecallAudience } from '../../../types/contract';
import { Modal } from '../../../components/astryx/Modal';
import { errorStatus } from '../../../components/astryx/status';
import { SavedViews } from '../../../components/patients/Tabs';
import { Toast, type ToastData } from '../../../components/patients/bits';
import { PageHeader } from '../../../components/shell/PageHeader';
import { Icon } from '../../../components/ui/Icon';
import { EmptyView, ErrorView, SampleDataNote, Skeleton } from '../../../components/ui/States';
import { formatCount } from '../../../lib/format';
import { addAudience, archiveAudience, asOfText } from '../../../lib/recall';
import { RecallTabs, useRecall } from './shared';
import '../patients.css';
import './recall.css';

type Category = RecallAudience['rules'][number]['category'];

/** Approved categories only. Clinical criteria are the DPO-approved list, and using them is logged. */
const RULES: Record<Category, { label: string; options: string[] }> = {
  demographics: { label: 'Age, sex or area', options: ['Aged 65 or over', 'Aged 18 to 64', 'Female', 'Male', 'Postcode area NB1', 'Postcode area NB2'] },
  visits: { label: 'Visits and services used', options: ['Last visit more than 12 months ago', 'Last visit more than 6 months ago', 'First visit in the last 30 days', 'Used Flu vaccination (NHS) this season', 'Never used Pneumonia vaccination (private)', 'Used Weight management', 'Never used Ear wax removal', 'Birthday this month'] },
  bookings: { label: 'Bookings', options: ['Missed an appointment in the last 30 days', 'Not booked again since', 'Cancelled in the last 30 days', 'No booking in the next 30 days'] },
  contact: { label: 'Contact and consent', options: ['Agreed to offers', 'Has a mobile', 'Has an email', 'Agreed to WhatsApp'] },
  clinical: { label: 'Clinical (approved list)', options: ['High blood pressure reading in the last 12 months', 'Eligible for NHS flu vaccination', 'On a repeat contraception supply'] },
};

const TEMPLATES: { name: string; rules: RecallAudience['rules'] }[] = [
  { name: 'Lapsed patients', rules: [{ category: 'visits', text: 'Last visit more than 12 months ago' }, { category: 'contact', text: 'Agreed to offers' }] },
  { name: 'Birthdays this month', rules: [{ category: 'visits', text: 'Birthday this month' }, { category: 'contact', text: 'Agreed to offers' }] },
  { name: 'New patients, first 30 days', rules: [{ category: 'visits', text: 'First visit in the last 30 days' }] },
  { name: 'Did not attend, last 30 days', rules: [{ category: 'bookings', text: 'Missed an appointment in the last 30 days' }, { category: 'bookings', text: 'Not booked again since' }] },
  { name: 'Used one service, not another', rules: [{ category: 'visits', text: 'Used Weight management' }, { category: 'visits', text: 'Never used Ear wax removal' }] },
];

/** One count from one query (sample: worked out from the rules, the same every time). */
function countFor(rules: RecallAudience['rules'], saved: RecallAudience[] = []) {
  if (rules.length === 0) return 0;
  // The same rules always give the same count, so a template matches the saved list built from it
  const key = (rs: RecallAudience['rules']) => rs.map((x) => x.text).sort().join('|');
  const same = saved.find((a) => key(a.rules) === key(rules));
  if (same) return same.count;
  const base = 4120;
  const factor = rules.reduce((n, r) => n * (0.18 + ((r.text.length * 37) % 50) / 100), 1);
  return Math.max(3, Math.round(base * factor));
}

/** Saved patient lists for campaigns that aren't one service (recall-design.md 4.5). */
export function AudiencesPage() {
  const r = useRecall();
  const navigate = useNavigate();
  const [view, setView] = useState<'active' | 'archived'>('active');
  const [edit, setEdit] = useState<{ name: string; rules: RecallAudience['rules'] } | null>(null);
  const [tried, setTried] = useState(false);
  const [remove, setRemove] = useState<RecallAudience | null>(null);
  const [toast, setToast] = useState<ToastData | null>(null);
  const loading = r.state === 'loading';
  const all = r.data?.audiences ?? [];
  const rows = all.filter((a) => (view === 'archived' ? a.archived : !a.archived));
  const camp = (id: string) => r.data?.campaigns.find((c) => c.id === id);
  const live = useMemo(() => (edit ? countFor(edit.rules, r.data?.audiences) : 0), [edit, r.data]);

  useEffect(() => {
    document.title = 'Audiences · Recall · ConX admin';
  }, []);

  const save = () => {
    setTried(true);
    if (!edit || !edit.name.trim() || edit.rules.length === 0) return;
    const a: RecallAudience = { id: `a-${Date.now()}`, name: edit.name.trim(), rules: edit.rules, count: live, asOf: r.data?.asOf ?? r.now.toISOString(), usedBy: [], archived: false };
    addAudience(a);
    setEdit(null);
    setTried(false);
    setToast({ text: `${a.name} saved: ${formatCount(a.count)} patients.`, actions: [{ label: 'Invite them', href: `/pm/recall/campaigns/new?audience=${a.id}` }] });
  };

  return (
    <div className="cx-pt cx-rc">
      <PageHeader
        title="Recall"
        subtitle={`${r.branch} · ${r.data ? asOfText(r.data.asOf) : 'Audiences'}`}
        actions={<Button label="New audience" variant="primary" icon={<Icon name="plus" size={14} />} onClick={() => setEdit({ name: '', rules: [] })} />}
      />
      <RecallTabs />

      <section className="cx-pt__card" aria-labelledby="cx-rc-templates">
        <h2 id="cx-rc-templates" className="cx-rc__cardtitle">
          Start from a template
        </h2>
        <p className="cx-rc__cardhelp">For lists that aren’t one service. For patients due a service, start from Opportunities instead: it’s quicker and the price is filled in.</p>
        <ul className="cx-rc__templates">
          {TEMPLATES.map((t) => (
            <li key={t.name}>
              <button type="button" className="cx-rc__template" onClick={() => setEdit({ name: t.name, rules: t.rules })}>
                <span className="cx-set__strong">{t.name}</span>
                <span className="cx-set__muted">{t.rules.map((x) => x.text).join(' · ')}</span>
                <span className="cx-num cx-rc__tcount">{formatCount(countFor(t.rules, all))} patients</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {r.state === 'error' ? (
        <div className="cx-pt__card">
          <ErrorView what="Audiences" onRetry={r.retry} />
        </div>
      ) : (
        <section className="cx-pt__card cx-pt__list" aria-label="Saved audiences">
          <SavedViews label="Audiences" controls="cx-aud-panel" current={view} onChange={(v) => setView(v as typeof view)} items={[{ id: 'active', label: 'Saved', count: loading ? undefined : all.filter((a) => !a.archived).length }, { id: 'archived', label: 'Archived', count: loading ? undefined : all.filter((a) => a.archived).length }]} />
          <div id="cx-aud-panel" role="tabpanel" className="cx-pt__panel">
            <p className="cx-pt__viewnote">Each count is worked out once, from your patient data as of {r.data ? new Date(r.data.asOf).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '…'} today. Opted-out and deceased patients are always left out.</p>
            {!loading && rows.length === 0 ? (
              <EmptyView icon="users-alt" title={view === 'archived' ? 'Nothing archived' : 'No saved audiences'} body="Start from a template above." compact />
            ) : (
              <div className="cx-ptable__wrap" aria-busy={loading}>
                <Table aria-label="Saved audiences" hasHover verticalAlign="top">
                  <TableHeader>
                    <TableRow isHeaderRow>
                      <TableHeaderCell scope="col">Audience</TableHeaderCell>
                      <TableHeaderCell scope="col" className="cx-table__num">Patients</TableHeaderCell>
                      <TableHeaderCell scope="col">Used by</TableHeaderCell>
                      <TableHeaderCell scope="col">
                        <span className="cx-visually-hidden">Actions</span>
                      </TableHeaderCell>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading
                      ? Array.from({ length: 4 }, (_, i) => (
                          <TableRow key={i}>
                            {[220, 50, 120, 80].map((w, j) => (
                              <TableCell key={j}>
                                <Skeleton width={w} height={12} />
                              </TableCell>
                            ))}
                          </TableRow>
                        ))
                      : rows.map((a) => (
                          <TableRow key={a.id}>
                            <TableCell>
                              <span className="cx-ptable__cell">
                                <span className="cx-set__strong">{a.name}</span>
                                <span className="cx-rc__rules">
                                  {a.rules.map((x) => (
                                    <span key={x.text} className={`cx-rc__rule ${x.category === 'clinical' ? 'is-clinical' : ''}`}>
                                      {x.text}
                                    </span>
                                  ))}
                                </span>
                              </span>
                            </TableCell>
                            <TableCell className="cx-table__num">
                              <span className="cx-num cx-set__strong">{formatCount(a.count)}</span>
                            </TableCell>
                            <TableCell>
                              {a.usedBy.length ? (
                                a.usedBy.map((id) => (
                                  <Link key={id} to={`/pm/recall/campaigns/${id}`} className="cx-link">
                                    {camp(id)?.name ?? id}
                                  </Link>
                                ))
                              ) : (
                                <span className="cx-set__muted">No campaigns</span>
                              )}
                            </TableCell>
                            <TableCell>
                              <span className="cx-rc__rowact">
                                {!a.archived && <Button label="Invite" aria-label={`Invite ${a.name}`} variant="secondary" size="sm" onClick={() => navigate(`/pm/recall/campaigns/new?audience=${a.id}`)} />}
                                <MoreMenu
                                  label={`More for ${a.name}`}
                                  variant="ghost"
                                  items={
                                    a.archived
                                      ? [{ label: 'Restore', icon: <Icon name="refresh" size={14} />, onClick: () => { archiveAudience(a.id, false); setToast({ text: `${a.name} restored.` }); } }]
                                      : [{ label: 'Archive', icon: <Icon name="box-open" size={14} />, onClick: () => setRemove(a) }]
                                  }
                                />
                              </span>
                            </TableCell>
                          </TableRow>
                        ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </section>
      )}

      <footer className="cx-pt__footer">
        <SampleDataNote>
          <span>Sample data for design review. All names and figures are made up.</span>
        </SampleDataNote>
      </footer>

      <Modal
        isOpen={edit !== null}
        onClose={() => { setEdit(null); setTried(false); }}
        title="New audience"
        width={600}
        footer={
          <>
            <Button label="Cancel" variant="secondary" onClick={() => { setEdit(null); setTried(false); }} />
            <Button label={`Save ${formatCount(live)} patients`} variant="primary" onClick={save} />
          </>
        }
      >
        {edit && (
          <div className="cx-rc__builder">
            <TextInput label="Name" value={edit.name} status={errorStatus(tried && !edit.name.trim() ? 'Give the audience a name.' : undefined)} onChange={(name) => setEdit({ ...edit, name })} />
            <div className="cx-rc__rulelist">
              <span className="cx-rc__rulehead">Patients who match all of these</span>
              {edit.rules.map((x, i) => (
                <div key={i} className="cx-rc__rulerow">
                  <Selector label="Type" isLabelHidden value={x.category} onChange={(category) => setEdit({ ...edit, rules: edit.rules.map((y, j) => (j === i ? { category: category as Category, text: RULES[category as Category].options[0] } : y)) })} options={(Object.keys(RULES) as Category[]).map((k) => ({ value: k, label: RULES[k].label }))} />
                  <Selector label="Rule" isLabelHidden value={x.text} onChange={(text) => setEdit({ ...edit, rules: edit.rules.map((y, j) => (j === i ? { ...y, text } : y)) })} options={RULES[x.category].options.map((o) => ({ value: o, label: o }))} />
                  <Button label="Remove this rule" isIconOnly variant="ghost" icon={<Icon name="trash" size={14} />} onClick={() => setEdit({ ...edit, rules: edit.rules.filter((_, j) => j !== i) })} />
                </div>
              ))}
              {tried && edit.rules.length === 0 && (
                <p className="cx-rule__error" role="alert">
                  Add at least one rule.
                </p>
              )}
              <div>
                <Button label="Add a rule" variant="secondary" size="sm" icon={<Icon name="plus" size={12} />} onClick={() => setEdit({ ...edit, rules: [...edit.rules, { category: 'visits', text: RULES.visits.options[0] }] })} />
              </div>
            </div>
            {edit.rules.some((x) => x.category === 'clinical') && (
              <p className="cx-rc__logged">
                <Icon name="lock" size={13} /> Clinical rules come from the list your data protection officer approved. Using them is logged.
              </p>
            )}
            <p className="cx-rc__livecount" aria-live="polite">
              <span className="cx-num">{formatCount(live)}</span> patients match, as of {r.data ? new Date(r.data.asOf).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '…'} today.
            </p>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={remove !== null}
        onClose={() => setRemove(null)}
        title={`Archive ${remove?.name ?? ''}?`}
        width={460}
        footer={
          <>
            <Button label="Keep it" variant="secondary" onClick={() => setRemove(null)} />
            <Button
              label="Archive"
              variant="primary"
              onClick={() => {
                if (remove) archiveAudience(remove.id, true);
                setToast({ text: `${remove?.name} archived. Restore it from Archived.` });
                setRemove(null);
              }}
            />
          </>
        }
      >
        <p className="cx-rc__modaltext">
          {remove && remove.usedBy.some((id) => ['always-on', 'sending', 'scheduled'].includes(camp(id)?.status ?? ''))
            ? `${remove.usedBy.map((id) => camp(id)?.name).join(', ')} is still using it. Archiving hides it from new campaigns; the running campaign carries on with the patients it already has.`
            : 'It’s hidden from new campaigns. Past results keep it, and you can restore it at any time.'}
        </p>
      </Modal>
      <Toast toast={toast} onDone={() => setToast(null)} />
    </div>
  );
}
