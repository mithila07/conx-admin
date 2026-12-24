import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useBlocker, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Drawer, DrawerHeader } from '@astryxdesign/core/Drawer';
import { FieldStatus } from '@astryxdesign/core/FieldStatus';
import { List, ListItem } from '@astryxdesign/core/List';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { RadioList, RadioListItem } from '@astryxdesign/core/RadioList';
import { Selector } from '@astryxdesign/core/Selector';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { TextInput } from '@astryxdesign/core/TextInput';
import type { ListQuestion, PatientsPage, RecallPurpose, ServiceSetting } from '../../../types/contract';
import { Modal } from '../../../components/astryx/Modal';
import { SearchInput } from '../../../components/astryx/SearchInput';
import { Icon } from '../../../components/ui/Icon';
import { ErrorView, SampleDataNote, Skeleton } from '../../../components/ui/States';
import { recallActive } from '../../../lib/addons';
import { formatCount } from '../../../lib/format';
import { openInvite, recallToast } from '../../../lib/inviteSheet';
import { logRecall, plainService, saveList } from '../../../lib/recall';
import { GROUPS, MAX_QUESTIONS, QUESTIONS, READY_MADE, allowedFor, autoName, countList, questionDef, questionError, serviceOf, startQuestion, whyNot, type Blank, type ListCount } from '../../../lib/recallLists';
import { num } from '../../../lib/settings';
import { useMock } from '../../../lib/useMock';
import { RecallOff } from './RecallOff';
import { ReadyMade } from './ListsPage';
import { fmtDay, fmtTime, useRecall } from './shared';

const LEFT_OUT = 'Died · Opted out · Said “not for me” · Invited too recently · Safeguarding flag';

function useWide(q: string) {
  const [on, setOn] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const f = () => setOn(m.matches);
    m.addEventListener('change', f);
    return () => {
      m.removeEventListener('change', f);
    };
  }, [q]);
  return on;
}

/** Make a patient list: what to ask, your list as sentences, and who matches (recall-v2-design.md 6). */
export function ListBuilder() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const r = useRecall();
  if (!recallActive()) return <RecallOff />;
  if (r.state === 'error')
    return (
      <div className="cx-pt cx-rv">
        <div className="cx-pt__card"><ErrorView what="this list" onRetry={r.retry} /></div>
      </div>
    );
  if (!r.data || !r.services)
    return (
      <div className="cx-pt cx-rv">
        <div className="cx-pt__card"><Skeleton width="30%" height={22} /><Skeleton height={260} style={{ marginTop: 16 }} /></div>
      </div>
    );
  return <Builder key={`${id}-${params.get('start')}`} r={r} id={id} start={params.get('start')} />;
}

function Builder({ r, id, start }: { r: ReturnType<typeof useRecall>; id?: string; start: string | null }) {
  const navigate = useNavigate();
  const data = r.data!;
  const wide = useWide('(min-width: 1200px)');
  const saved = data.lists.find((l) => l.id === id);
  const ready = READY_MADE.find((t) => t.id === start);
  const [purpose, setPurpose] = useState<RecallPurpose | null>(saved?.purpose ?? ready?.purpose ?? null);
  const [qs, setQs] = useState<ListQuestion[]>(saved?.questions ?? ready?.questions ?? []);
  const [typed, setTyped] = useState<string | null>(saved?.name ?? ready?.name ?? null);
  const [removed, setRemoved] = useState<string | null>(null);
  const [library, setLibrary] = useState(false);
  const [see, setSee] = useState(false);
  const [touched, setTouched] = useState(false);
  const leaving = useRef(false);
  const name = typed ?? autoName(qs, r.services);
  const errors = qs.map(questionError);
  const bad = errors.some(Boolean);
  const full = qs.length >= MAX_QUESTIONS;
  const usesMedicines = qs.some((q) => questionDef(q.key)?.medicines);

  /* The count follows every change, well under a second. */
  const key = JSON.stringify([purpose, qs]);
  const [count, setCount] = useState<{ key: string; n: ListCount } | null>(null);
  useEffect(() => {
    if (!purpose || !qs.length || bad) return;
    const t = setTimeout(() => {
      setCount({ key, n: countList(qs, purpose, data) });
    }, 350);
    return () => {
      clearTimeout(t);
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = count?.key === key ? count.n : null;

  const blocker = useBlocker(({ currentLocation, nextLocation }) => touched && !leaving.current && currentLocation.pathname !== nextLocation.pathname);
  const change = (next: ListQuestion[]) => {
    setQs(next);
    setTouched(true);
  };
  const pickPurpose = (p: RecallPurpose) => {
    const keep = qs.filter((q) => allowedFor(q, p));
    const gone = qs.filter((q) => !allowedFor(q, p)).map((q) => questionDef(q.key)?.name.toLowerCase());
    setRemoved(gone.length ? `We took out ${gone.join(' and ')}, because ${p === 'offer' ? 'medicines can’t be used for special offers' : 'it’s only for special offers'}.` : null);
    setPurpose(p);
    change(keep);
  };
  const add = (k: string) => {
    const d = questionDef(k);
    if (d) change([...qs, startQuestion(d)]);
    setLibrary(false);
  };
  const save = (invite: boolean) => {
    if (!purpose) return;
    const listId = saved?.id ?? `l-${Date.now()}`;
    leaving.current = true;
    saveList({ id: listId, name: name.trim() || 'Untitled list', purpose, questions: qs, usedBy: saved?.usedBy ?? [], archived: false, createdBy: saved?.createdBy ?? 'Aisha Patel', createdAt: saved?.createdAt ?? r.now.toISOString() });
    if (usesMedicines) logRecall({ at: r.now.toISOString(), campaignId: null, text: `Aisha Patel saved a list using medicines data: ${name}` });
    navigate('/pm/recall/lists');
    if (invite) openInvite({ list: listId });
    else recallToast('List saved.');
  };
  const canInvite = !!purpose && qs.length > 0 && !bad && !!n && n.reachable > 0;

  if (!id && !start)
    return (
      <div className="cx-pt cx-rv">
        <Back />
        <h1 className="cx-page-header__title">New patient list</h1>
        <section className="cx-pt__card"><h2 className="cx-rv__h">Start from a ready-made list</h2><ReadyMade onPick={(t) => navigate(`/pm/recall/lists/new?start=${t}`)} /></section>
        <div><Button label="Start blank" variant="secondary" onClick={() => navigate('/pm/recall/lists/new?start=blank')} /></div>
      </div>
    );

  const lib = <Library purpose={purpose} qs={qs} full={full} onAdd={add} />;
  const fit = r.rows.find((o) => o.serviceId === serviceOf(qs));
  return (
    <div className="cx-pt cx-rv cx-lb">
      <title>{`${id ? 'Edit list' : 'New patient list'} · Recall · ConX admin`}</title>
      <Back />
      <header className="cx-lb__head">
        <h1 className="cx-page-header__title">{id ? 'Edit patient list' : 'New patient list'}</h1>
        <div>
          <Button label={saved ? 'Save' : 'Save draft'} variant="secondary" isDisabled={!purpose || bad} onClick={() => save(false)} />
          <Button label="Save and invite" variant="primary" isDisabled={!canInvite} onClick={() => save(true)} />
        </div>
      </header>
      <div className="cx-lb__grid">
        {wide && <aside className="cx-pt__card cx-lb__lib" aria-label="Questions you can ask">{lib}</aside>}

        <section className="cx-pt__card cx-lb__list" aria-label="Your list">
          <RadioList label="Is this for a health reminder or a special offer?" value={purpose ?? ''} onChange={(v) => pickPurpose(v as RecallPurpose)}>
            <RadioListItem value="care" label="A health reminder" description="For care patients are due" />
            <RadioListItem value="offer" label="A special offer" description="Goes only to patients who said yes to offers" />
          </RadioList>
          {removed && <Banner status="warning" title={removed} />}

          {purpose && (
            <>
              <div>
                <h2 className="cx-rv__h">Patients who…</h2>
                {qs.length === 0 ? <p className="cx-rv__muted">{wide ? 'Pick a question on the left.' : 'Add your first question.'}</p> : null}
                <ul className="cx-lb__qs">
                  {qs.map((q, i) => (
                    <Sentence key={`${q.key}-${i}`} q={q} error={errors[i]} services={r.services!} onChange={(values) => change(qs.map((x, k) => (k === i ? { ...x, values } : x)))} onRemove={() => { setRemoved(null); change(qs.filter((_, k) => k !== i)); }} />
                  ))}
                </ul>
                {!wide && <Button label="Add a question" variant="secondary" icon={<Icon name="plus" size={13} />} isDisabled={full} onClick={() => setLibrary(true)} />}
                <p className="cx-rv__muted">{full ? 'Lists work best with 6 or fewer questions.' : 'Patients must match every question.'}</p>
              </div>
              <div className="cx-lb__locked">
                <h3><Icon name="lock" size={13} /> Always left out</h3>
                <p>{LEFT_OUT}</p>
              </div>
              <TextInput label="Name" description="Filled in for you. Change it if you like." value={name} onChange={(v) => { setTyped(v); setTouched(true); }} />
              <p className="cx-rv__muted">Uses: patient details (NHS), visits here (ConX), medicines (your PMR).{usesMedicines && ' Using medicines data is logged with your name.'}</p>
            </>
          )}
        </section>

        <aside className="cx-pt__card cx-lb__who" aria-label="Who matches" aria-live="polite">
          {!purpose || qs.length === 0 ? (
            <p className="cx-rv__muted">Add a question to see who matches</p>
          ) : bad ? (
            <p className="cx-rv__muted">Finish the question marked in red to see who matches.</p>
          ) : !n ? (
            <><Skeleton width={120} height={36} /><Skeleton height={14} /><Skeleton height={14} /></>
          ) : (
            <>
              <p className="cx-lb__count"><strong className="cx-num">{formatCount(n.count)}</strong> {n.count === 1 ? 'patient matches' : 'patients match'}</p>
              <MetadataList aria-label="How they can be reached" label={{ position: 'start', width: 170 }}>
                <MetadataListItem label="Can be reached"><strong className="cx-num">{formatCount(n.reachable)}</strong></MetadataListItem>
                <MetadataListItem label="By email"><span className="cx-num">{formatCount(n.email)}</span></MetadataListItem>
                {n.whatsapp > 0 && <MetadataListItem label="By WhatsApp"><span className="cx-num">{formatCount(n.whatsapp)}</span></MetadataListItem>}
                <MetadataListItem label="By text"><span className="cx-num">{formatCount(n.sms)}</span></MetadataListItem>
                <MetadataListItem label={purpose === 'offer' ? 'No contact, or no yes to offers' : 'Can’t be reached'}><span className="cx-num">{formatCount(n.none)}</span></MetadataListItem>
              </MetadataList>
              {n.none > 0 && <Link className="cx-link cx-lb__extra" to="/pm/recall/contacts?show=all">Fix contacts</Link>}
              <ul className="cx-lb__ages" aria-label="Ages">
                {n.ages.map((a) => (
                  <li key={a.label}><span>{a.label}</span><ProgressBar label={`Aged ${a.label}`} isLabelHidden value={a.n} max={Math.max(1, ...n.ages.map((x) => x.n))} /><span className="cx-num">{formatCount(a.n)}</span></li>
                ))}
              </ul>
              <p className="cx-num">
                {fit && !fit.offered ? `${fit.name} isn’t offered here yet` : <>Available appointments{fit ? ` for ${plainService(fit.name)}` : ''}, next 14 days: <strong>{fit?.freeSlots.fortnight ?? data.freeSlots.fortnight}</strong></>}
              </p>
              <p className="cx-rv__muted cx-lb__extra">Patient data from {fmtTime(data.asOf)} today</p>
              <Button label={`See the ${formatCount(n.count)}`} variant="secondary" isDisabled={n.count === 0} onClick={() => { setSee(true); if (usesMedicines) logRecall({ at: r.now.toISOString(), campaignId: null, text: `Aisha Patel opened a list using medicines data: ${name}` }); }} />
            </>
          )}
        </aside>
      </div>
      <footer className="cx-pt__footer"><SampleDataNote><span>Sample data for design review. Counts are worked out from sample shares, not real patients.</span></SampleDataNote></footer>

      {!wide && library && (
        <Drawer isOpen onOpenChange={(o) => !o && setLibrary(false)} side="end" width={420} label="Add a question" padding={0}>
          <div className="cx-rv cx-inv">
            <DrawerHeader title="Add a question" onOpenChange={(o) => !o && setLibrary(false)} hasDivider />
            <div className="cx-inv__body">{lib}</div>
          </div>
        </Drawer>
      )}
      {see && n && <SeeList branchId={r.branchId} qs={qs} n={n} onClose={() => setSee(false)} />}
      <Modal
        isOpen={blocker.state === 'blocked'}
        onClose={() => blocker.reset?.()}
        title="Leave without saving?"
        width={440}
        footer={
          <>
            <Button label="Leave" variant="secondary" onClick={() => blocker.proceed?.()} />
            <Button label="Keep editing" variant="primary" onClick={() => blocker.reset?.()} />
          </>
        }
      >
        <p>Your questions will be lost.</p>
      </Modal>
    </div>
  );
}

const Back = () => <Link to="/pm/recall/lists" className="cx-link cx-rv__back"><Icon name="angle-small-left" size={14} /> Patient lists</Link>;

function Library({ purpose, qs, full, onAdd }: { purpose: RecallPurpose | null; qs: ListQuestion[]; full: boolean; onAdd: (key: string) => void }) {
  const [q, setQ] = useState('');
  const found = QUESTIONS.filter((x) => `${x.name} ${x.group}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <>
      <SearchInput label="Search questions" placeholder="Search questions" value={q} onChange={setQ} />
      {!purpose && <p className="cx-rv__muted">Choose health reminder or special offer first.</p>}
      {found.length === 0 && <p className="cx-rv__muted">No question matches “{q}”.</p>}
      {GROUPS.filter((g) => found.some((x) => x.group === g)).map((g) => (
        <div key={g} className="cx-lb__group">
          <h3>{g}{g === 'Medicines' && <Icon name="lock" size={12} />}</h3>
          <List density="compact" aria-label={g}>
            {found.filter((x) => x.group === g).map((x) => {
              const why = purpose ? whyNot(x, purpose, qs) : null;
              const off = !purpose || full || !!why;
              return <ListItem key={x.key} label={x.name} description={why ? <span className="cx-lb__why">{why}</span> : undefined} isDisabled={off} endContent={off ? undefined : <Icon name="plus" size={12} />} onClick={() => onAdd(x.key)} />;
            })}
          </List>
          {g === 'Contact' && purpose === 'offer' && <p className="cx-rv__muted">Said yes to offers: always applied.</p>}
        </div>
      ))}
    </>
  );
}

function Sentence({ q, error, services, onChange, onRemove }: { q: ListQuestion; error: string | null; services: ServiceSetting[]; onChange: (v: ListQuestion['values']) => void; onRemove: () => void }) {
  const d = questionDef(q.key);
  const offered = useMemo(() => services.filter((s) => s.offered).map((s) => ({ value: s.id, label: s.name })), [services]);
  if (!d) return null;
  const set = (b: Blank, v: string | number) => onChange({ ...q.values, [b.id]: v });
  return (
    <li className={`cx-lb__q ${error ? 'is-bad' : ''}`}>
      <div className="cx-lb__words">
        {d.parts.map((p, i) => {
          if (typeof p === 'string') return <span key={i}>{p}</span>;
          const v = q.values[p.id];
          if (p.kind === 'number') return <NumberInput key={i} label={p.label} isLabelHidden width={p.width} value={Number.isNaN(v) ? null : (v as number)} onChange={(x) => set(p, num(x))} isIntegerOnly />;
          if (p.kind === 'text') return <TextInput key={i} label={p.label} isLabelHidden width={p.width} value={String(v)} onChange={(x) => set(p, x)} />;
          return <Selector key={i} label={p.label} isLabelHidden width={p.width} value={String(v)} onChange={(x) => set(p, x)} options={p.kind === 'service' ? offered : (p.options ?? []).map(([value, label]) => ({ value, label }))} />;
        })}
      </div>
      <Button label={`Remove ${d.name.toLowerCase()}`} isIconOnly variant="ghost" size="sm" icon={<Icon name="cross-small" size={16} />} onClick={onRemove} />
      {error && <FieldStatus type="error" message={error} />}
    </li>
  );
}

/** Names, ages, last visits and how we'd reach them. No clinical detail. */
function SeeList({ branchId, qs, n, onClose }: { branchId: string; qs: ListQuestion[]; n: ListCount; onClose: () => void }) {
  const patients = useMock<PatientsPage>('patients', branchId);
  const ages = qs.filter((q) => q.key === 'age');
  const rows = (patients.data?.rows ?? []).filter((p) => !p.isTest && ages.every((a) => p.age >= Number(a.values.from) && p.age <= Number(a.values.to))).slice(0, Math.min(20, n.count));
  return (
    <Modal isOpen onClose={onClose} title={`${formatCount(n.count)} patients`} subtitle={`Showing the first ${rows.length}`} footer={<Button label="Close" variant="secondary" onClick={onClose} />}>
      <Table aria-label="Patients who match">
        <TableHeader>
          <TableRow isHeaderRow>
            <TableHeaderCell scope="col">Patient</TableHeaderCell>
            <TableHeaderCell scope="col" className="cx-table__num">Age</TableHeaderCell>
            <TableHeaderCell scope="col">Last visit</TableHeaderCell>
            <TableHeaderCell scope="col">Reached by</TableHeaderCell>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((p) => (
            <TableRow key={p.id}>
              <TableCell><strong>{p.name}</strong></TableCell>
              <TableCell className="cx-table__num"><span className="cx-num">{p.age}</span></TableCell>
              <TableCell className="cx-num">{p.lastVisit ? fmtDay(p.lastVisit.date) : 'No visit yet'}</TableCell>
              <TableCell>{p.email ? 'Email' : p.mobile ? 'Text' : 'Can’t be reached'}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Modal>
  );
}
