import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useBlocker, useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { DateInput } from '@astryxdesign/core/DateInput';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { RadioList, RadioListItem } from '@astryxdesign/core/RadioList';
import { Selector } from '@astryxdesign/core/Selector';
import { Switch } from '@astryxdesign/core/Switch';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import type { PatientsPage as PatientsData, RecallCampaign, RecallChannel } from '../../../types/contract';
import { Modal } from '../../../components/astryx/Modal';
import { MoneyInput } from '../../../components/astryx/MoneyInput';
import { SearchInput } from '../../../components/astryx/SearchInput';
import { errorStatus } from '../../../components/astryx/status';
import { Toast, type ToastData } from '../../../components/patients/bits';
import { Icon } from '../../../components/ui/Icon';
import { StatusMark } from '../../../components/ui/StatusMark';
import { SettingsLink } from '../../../components/ui/SettingsLink';
import { ErrorView, SampleDataNote, Skeleton } from '../../../components/ui/States';
import { formatCount, formatGbp, formatMoney, plural } from '../../../lib/format';
import { TIMES, num } from '../../../lib/settings';
import { useMock } from '../../../lib/useMock';
import { recallActive } from '../../../lib/addons';
import {
  CHANNEL,
  CHANNELS,
  EMAIL_LIMITS,
  PURPOSE,
  addCampaign,
  careAllowed,
  isRepeat,
  audienceFor,
  checks,
  coverage,
  defaultTemplates,
  estimate,
  inQuietHours,
  patchCampaign,
  priceOf,
  smsSegments,
  spentThisMonth,
  type Draft,
  type EmailWords,
  type OpportunityRow,
} from '../../../lib/recall';
import { fmtDayTime, useRecall } from './shared';
import { MessagePreview } from './MessagePreview';
import '../patients.css';
import './recall.css';

const SEGMENT: Record<string, { label: string; key: keyof RecallCampaign['followUp'] }> = {
  'not-opened': { label: 'didn’t tap', key: 'notOpened' },
  'not-booked': { label: 'tapped, not booked', key: 'notBooked' },
  'not-attended': { label: 'booked, didn’t attend', key: 'notAttended' },
};

const SOURCES: Record<string, string> = {
  'due-back': 'Patients › Due back',
  lapsed: 'Patients › Lapsed',
  rebook: 'Appointments › Rebook',
  'free-slots': 'Appointments › free slots',
};

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** New campaign: four steps on one page with a running summary. Nothing is sent until step 4 (recall-design.md 4.2). */
type Choice = { id: string; label: string; help: string; icon: string; off?: string | null };

/** Two or three big choices as cards with an icon and a radio: one look for every "which kind" question in the builder. Arrow keys move between them. */
function ChoiceCards({ label, value, onChange, options }: { label: string; value: string; onChange: (id: string) => void; options: Choice[] }) {
  const open = options.filter((o) => !o.off);
  return (
    <div className="cx-rcn__modes" role="radiogroup" aria-label={label}>
      {options.map((m) => {
        const on = value === m.id;
        return (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={on}
            aria-disabled={!!m.off}
            tabIndex={on ? 0 : -1}
            className={`cx-rcn__mode ${on ? 'is-on' : ''}`}
            onClick={() => !m.off && onChange(m.id)}
            onKeyDown={(e) => {
              if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) || open.length < 2) return;
              e.preventDefault();
              const i = open.findIndex((o) => o.id === value);
              const next = open[(i + (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1) + open.length) % open.length];
              onChange(next.id);
              const group = e.currentTarget.parentElement;
              requestAnimationFrame(() => {
                group?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
              });
            }}
          >
            <span className="cx-rcn__modeicon">
              <Icon name={m.icon} size={16} />
            </span>
            <span className="cx-rcn__modetext">
              <span className="cx-rcn__modelabel">{m.label}</span>
              <span className="cx-rcn__modehelp">{m.off ?? m.help}</span>
            </span>
            <span className="cx-rcn__modedot" aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}

export function NewCampaign() {
  const r = useRecall();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const patients = useMock<PatientsData>('patients', r.branchId);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [touched, setTouched] = useState(false);
  const [preview, setPreview] = useState<RecallChannel>('sms');
  const [confirm, setConfirm] = useState(false);
  const [toast, setToast] = useState<ToastData | null>(null);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    document.title = 'New campaign · Recall · ConX admin';
  }, []);

  // Start from where the manager came from: a service, a follow-up group, a list of patients, a draft or a copy
  useEffect(() => {
    if (draft || !r.data || !r.settings) return;
    const from = r.data.campaigns.find((c) => c.id === (params.get('from') ?? params.get('draft')));
    const segment = SEGMENT[params.get('segment') ?? ''];
    const serviceId = params.get('service') ?? from?.serviceId ?? null;
    const svc = r.services?.find((s) => s.id === serviceId);
    const care = careAllowed(svc);
    const purpose = from?.purpose ?? (params.get('purpose') === 'offer' ? 'offer' : care ? 'care' : 'offer');
    const source = params.get('source');
    const count = Number(params.get('count')) || null;
    const name = svc?.name.toLowerCase() ?? 'appointment';
    let channels: RecallChannel[] = (from?.channels ?? ['sms', 'email']).filter((c) => CHANNELS.includes(c));
    if (params.get('segment') === 'not-opened') channels = [...channels.slice(1), ...(['email', 'sms'] as RecallChannel[]).filter((c) => CHANNELS.includes(c) && !channels.includes(c))].slice(0, 2);
    const t = new Date(r.now);
    t.setDate(t.getDate() + 1);
    setDraft({
      name: from && segment ? `${from.name}: ${segment.label}` : from ? (params.get('draft') ? from.name : `${from.name} (copy)`) : svc ? `${svc.name} · ${r.now.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}` : source ? `${SOURCES[source] ?? 'Chosen patients'}` : '',
      serviceId,
      audienceId: params.get('audience') ?? (from && !from.serviceId ? from.audienceId : null),
      patientCount: segment && from ? from.followUp[segment.key] : count,
      source: segment && from ? `${from.name}, ${segment.label}` : source ? (SOURCES[source] ?? source) : null,
      purpose,
      channels,
      templates: defaultTemplates(purpose, params.get('segment') === 'not-attended' || source === 'rebook' ? 'appointment' : name.replace(/ \((nhs|private)\)/, ''), isRepeat(r.rows.find((o) => o.serviceId === serviceId)?.rule)),
      when: !serviceId || segment || count || params.get('audience') || purpose === 'offer' ? 'once' : (from?.when.kind ?? 'always-on'),
      daysBeforeDue: from?.when.kind === 'always-on' ? from.when.daysBeforeDue : 7,
      sendAt: 'now',
      date: iso(t),
      time: '10:00',
      pace: true,
      paceDays: 3,
      reminderIfNotBooked: true,
      reminderDays: 5,
      reminderBeforeAppointment: true,
      firstN: null,
      sendDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      sendTime: '10:00',
      budgetGbp: from?.budgetMonthlyGbp ?? 40,
      whenSpent: 'email-then-pause',
    });
  }, [r.data, r.settings, r.services, params, r.now, draft]);

  const set = (p: Partial<Draft> | ((d: Draft) => Partial<Draft>)) => {
    setTouched(true);
    setDraft((d) => (d ? { ...d, ...(typeof p === 'function' ? p(d) : p) } : d));
  };

  // Always-on needs a service's due rule; a list of patients can only be sent once
  useEffect(() => {
    if (draft && !draft.serviceId && draft.when === 'always-on') setDraft({ ...draft, when: 'once' });
  }, [draft]);

  const blocker = useBlocker(({ currentLocation, nextLocation }) => touched && !sent && currentLocation.pathname !== nextLocation.pathname);

  const opp: OpportunityRow | undefined = r.rows.find((o) => o.serviceId === draft?.serviceId);
  const aud = r.data?.audiences.find((a) => a.id === draft?.audienceId);
  const svc = r.services?.find((s) => s.id === draft?.serviceId);
  const audience = draft ? audienceFor(draft, opp, aud) : null;
  const f = r.data ? coverage(r.data.reach) : null;
  const price = svc ? priceOf(svc) : (r.data?.campaigns.find((c) => c.id === params.get('from'))?.priceGbp ?? 30);
  const invited = audience ? (draft?.firstN ? Math.min(draft.firstN, audience.contactable) : audience.contactable) : 0;
  const est = draft && f && r.settings && audience ? estimate(draft, invited, f, r.settings, r.data?.campaigns ?? [], price) : null;
  const spent = spentThisMonth(r.data?.campaigns ?? [], r.now);
  const list = draft && r.settings && est ? checks(draft, { reach: est.messages, service: svc, cost: est.costGbp, spentThisMonth: spent, settings: r.settings, hasAudience: !!(draft.serviceId || draft.audienceId || draft.patientCount) }) : [];
  const failing = list.filter((c) => !c.pass);
  const nameError = draft && !draft.name.trim() ? 'Give the campaign a name your team will recognise.' : null;
  const ready = failing.length === 0 && !nameError;
  const free = r.data?.freeSlotsThisWeek ?? 0;
  // Patients the chosen channels actually reach (each once, in fallback order)
  const reached = est ? est.messages : 0;
  const unreached = Math.max(0, invited - reached);
  // Enough invites to fill this week's free slots, at this service's past booking rate
  const suggestN = est?.rate ? Math.min(audience?.contactable ?? 0, Math.max(10, Math.round(free / est.rate / 10) * 10)) : Math.min(audience?.contactable ?? 0, 100);
  const todayDue = opp ? Math.max(1, Math.round(opp.dueNow / 30)) : 0;
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [testTo, setTestTo] = useState('aisha.patel@riverside.example.com');

  const who = useMemo(() => {
    const rows = patients.data?.rows.filter((p) => !p.isTest) ?? [];
    const rule = opp?.rule ?? '';
    const fits = /under 65/i.test(rule) ? (x: (typeof rows)[number]) => x.age >= 18 && x.age < 65 : /65/.test(rule) ? (x: (typeof rows)[number]) => x.age >= 65 : (x: (typeof rows)[number]) => x.age >= 25;
    const p = rows.find(fits) ?? rows[0];
    if (!p) return { firstName: 'Margaret', fullName: 'Margaret Allen', label: 'Margaret A., 71' };
    const [first, ...rest] = p.name.split(' ');
    return { firstName: first, fullName: p.name, label: `${first} ${rest[rest.length - 1]?.[0] ?? ''}., ${p.age}` };
  }, [patients.data, opp]);

  const [mode, setMode] = useState<'service' | 'audience'>(params.get('audience') ? 'audience' : 'service');
  const [collapsed, setCollapsed] = useState(!!params.get('service'));
  const [showAll, setShowAll] = useState(false);
  const [query, setQuery] = useState('');
  const [nameEdited, setNameEdited] = useState(false);
  const month = r.now.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
  const byValue = [...r.rows.filter((o) => o.offered)].sort((x, y) => y.value - x.value);
  const shownServices = query ? byValue.filter((o) => o.name.toLowerCase().includes(query.toLowerCase())) : showAll ? byValue : byValue.slice(0, 5);
  const savedAudiences = (r.data?.audiences ?? []).filter((x) => !x.archived);
  const autoFor = (id: string) => (r.data?.campaigns ?? []).some((c) => c.serviceId === id && c.status === 'always-on');
  // The purpose is set by the service: NHS is a health reminder, private with no course of treatment is an offer. Only a private course allows both.
  const bothAllowed = svc ? careAllowed(svc) && svc.funding !== 'nhs' : !draft?.serviceId;
  const reachedN = Number.isFinite(reached) ? reached : 0;
  const leftOut = audience ? audience.excluded.reduce((t, x) => t + (Number.isFinite(x.n) ? x.n : 0), 0) : 0;
  // Invite only as many as this week's free slots can take, ticked by default when there are more patients than slots
  const pacedFor = useRef<string | null>(null);
  useEffect(() => {
    const key = draft ? `${draft.serviceId}|${draft.audienceId}` : null;
    if (!draft || !audience || key === pacedFor.current) return;
    pacedFor.current = key;
    if (draft.when === 'once') setDraft((d) => (d ? { ...d, firstN: audience.contactable > free && free > 0 ? suggestN : null } : d));
  }, [draft, audience, free, suggestN]);

  // The purpose follows the service once it has loaded: NHS is always a health reminder, a private service with no course is always an offer
  useEffect(() => {
    if (!draft || !svc || bothAllowed) return;
    const fixed = svc.funding === 'nhs' ? 'care' : 'offer';
    if (draft.purpose !== fixed) setDraft((d) => (d ? { ...d, purpose: fixed, templates: defaultTemplates(fixed, svc.name.toLowerCase().replace(/ \((nhs|private)\)/, ''), isRepeat(opp?.rule)) } : d));
  }, [draft, svc, bothAllowed, opp]);

  const pickService = (serviceId: string) => {
    const s = r.services?.find((x) => x.id === serviceId);
    const care = careAllowed(s);
    set({ serviceId, audienceId: null, purpose: care ? 'care' : 'offer', when: care ? 'always-on' : 'once', ...(nameEdited ? {} : { name: `${s?.name ?? 'Campaign'} · ${month}` }), templates: defaultTemplates(care ? 'care' : 'offer', (s?.name ?? 'service').toLowerCase().replace(/ \((nhs|private)\)/, ''), isRepeat(r.rows.find((o) => o.serviceId === serviceId)?.rule)) });
  };
  const pickAudience = (audienceId: string) => {
    const x = savedAudiences.find((y) => y.id === audienceId);
    set({ audienceId, serviceId: null, when: 'once', ...(nameEdited ? {} : { name: `${x?.name ?? 'Audience'} · ${month}` }) });
  };
  const setPurpose = (p: Draft['purpose']) => set({ purpose: p, templates: defaultTemplates(p, (svc?.name ?? 'appointment').toLowerCase().replace(/ \((nhs|private)\)/, ''), isRepeat(opp?.rule)) });

  if (!recallActive()) {
    return (
      <div className="cx-pt cx-rc">
        <Banner status="info" title="Recall isn’t switched on for this branch" description="You can see who is due on Who’s due, and request Recall there." endContent={<Link to="/pm/recall" className="cx-link">Who’s due</Link>} />
      </div>
    );
  }
  if (r.state === 'error')
    return (
      <div className="cx-pt cx-rc">
        <div className="cx-pt__card">
          <ErrorView what="New campaign" onRetry={r.retry} />
        </div>
      </div>
    );

  const move = (c: RecallChannel, by: -1 | 1) =>
    set((d) => {
      const i = d.channels.indexOf(c);
      const j = i + by;
      if (j < 0 || j >= d.channels.length) return {};
      const next = [...d.channels];
      [next[i], next[j]] = [next[j], next[i]];
      return { channels: next };
    });
  const toggle = (c: RecallChannel, on: boolean) => set((d) => ({ channels: on ? [...d.channels, c] : d.channels.filter((x) => x !== c) }));
  const tpl = (c: RecallChannel, patch: { body?: string }) => set((d) => ({ templates: { ...d.templates, [c]: { ...d.templates[c], ...patch } } }));
  const mail = (patch: Partial<EmailWords>) => set((d) => ({ templates: { ...d.templates, email: { ...d.templates.email, ...patch } } }));
  const svcWord = (svc?.name ?? 'appointment').toLowerCase().replace(/ \((nhs|private)\)/, '');

  const send = () => {
    if (!draft || !est) return;
    const id = `c-${Date.now()}`;
    const status: RecallCampaign['status'] = draft.when === 'always-on' ? 'always-on' : draft.sendAt === 'now' ? 'sending' : 'scheduled';
    const at = draft.sendAt === 'now' ? r.now.toISOString() : `${draft.date}T${draft.time}:00`;
    const existing = params.get('draft');
    const campaign: RecallCampaign = {
      id: existing ?? id,
      name: draft.name.trim(),
      serviceId: draft.serviceId,
      audienceId: draft.audienceId,
      purpose: draft.purpose,
      status,
      channels: draft.channels,
      when: draft.when === 'always-on' ? { kind: 'always-on', daysBeforeDue: draft.daysBeforeDue } : { kind: 'once', at },
      reminderIfNotBookedDays: draft.reminderIfNotBooked ? draft.reminderDays : null,
      reminderBeforeAppointment: draft.reminderBeforeAppointment,
      createdAt: r.now.toISOString(),
      createdBy: 'Aisha Patel',
      priceGbp: price,
      budgetMonthlyGbp: draft.channels.some((c) => c !== 'email') ? draft.budgetGbp : null,
      sent: 0, delivered: 0, opened: 0, tapped: 0, booked: 0, attended: 0, spentGbp: 0,
      answers: { walkIn: 0, notForMe: 0 },
      followUp: { notOpened: 0, notBooked: 0, notAttended: 0 },
      within48hPct: null,
      byChannel: draft.channels.map((c) => ({ channel: c, sent: 0, delivered: 0, booked: 0, spentGbp: 0 })),
      weeks: [],
      patients: [],
    };
    setSent(true);
    if (existing) patchCampaign(existing, campaign);
    else addCampaign(campaign);
    setConfirm(false);
    navigate(`/pm/recall/campaigns/${campaign.id}`, {
      state: {
        toast:
          status === 'always-on'
            ? `${campaign.name} is on. ${pts(reached)} due now are invited first, then each patient ${draft.daysBeforeDue} days before they’re due.`
            : status === 'sending'
              ? `Sending to ${pts(reached)}${draft.pace ? ` over ${draft.paceDays} days` : ''}. Results appear as invites go out.`
              : `Scheduled for ${fmtDayTime(at)}. You can change it until then.`,
      },
    });
  };

  const saveDraft = () => {
    if (!draft) return;
    const id = params.get('draft') ?? `c-${Date.now()}`;
    const base = r.data?.campaigns.find((c) => c.id === id);
    const d: RecallCampaign = {
      ...(base ?? (r.data!.campaigns.find((c) => c.status === 'draft') as RecallCampaign)),
      id,
      name: draft.name.trim() || 'Untitled campaign',
      serviceId: draft.serviceId,
      audienceId: draft.audienceId,
      purpose: draft.purpose,
      channels: draft.channels,
      status: 'draft',
      createdAt: r.now.toISOString(),
      createdBy: 'Aisha Patel',
      priceGbp: price,
    };
    setSent(true);
    if (base) patchCampaign(id, d);
    else addCampaign(d);
    navigate('/pm/recall/campaigns?view=drafts', { state: { toast: 'Draft saved. Nothing has been sent.' } });
  };

  const loading = !draft || r.state === 'loading';
  const pts = (n: number) => `${formatCount(n)} ${n === 1 ? 'patient' : 'patients'}`;
  const sendLabel = !draft ? 'Send' : draft.when === 'always-on' ? 'Send automatically' : draft.sendAt === 'now' ? `Send to ${pts(reached)}` : `Schedule for ${fmtDayTime(`${draft.date}T${draft.time}:00`)}`;

  return (
    <div className="cx-pt cx-rc cx-rcn">
      <Link to="/pm/recall/campaigns" className="cx-rc__back">
        <Icon name="angle-small-left" size={14} /> Campaigns
      </Link>
      <header className="cx-rcn__head">
        <h1 className="cx-rcn__title">{params.get('draft') ? 'Finish your draft' : 'New campaign'}</h1>
        <p className="cx-rcn__lede">Invite patients to book. Nothing is sent until you press {draft?.when === 'always-on' ? 'Send automatically' : 'Send'} at the end.</p>
      </header>

      {loading ? (
        <div className="cx-pt__card">
          <Skeleton width="40%" height={18} />
          <Skeleton width="80%" height={12} />
          <Skeleton width="70%" height={12} />
        </div>
      ) : (
        <div className="cx-rcn__layout">
          <div className="cx-rcn__steps">
            {/* ---------- 1. Who (brief 5.2a) ---------- */}
            <section className="cx-pt__card cx-rcn__step" aria-labelledby="rcn-1">
              <h2 id="rcn-1" className="cx-rcn__steptitle">
                <span className="cx-rcn__n">1</span> Who are you inviting?
              </h2>
              {draft.patientCount !== null ? (
                <p className="cx-rcn__picked">
                  <Icon name="users-alt" size={16} />
                  <span>
                    <strong className="cx-num">{formatCount(draft.patientCount)}</strong> patients from {draft.source}.
                  </span>
                </p>
              ) : collapsed && svc ? (
                <p className="cx-rcn__picked">
                  <Icon name="users-alt" size={16} />
                  <span>
                    Inviting <strong className="cx-num">{pts(reachedN)}</strong> due {svc.name.replace(/^./, (c) => c.toLowerCase())}.
                  </span>
                  <Button label="Change" variant="secondary" size="sm" onClick={() => setCollapsed(false)} />
                </p>
              ) : (
                <>
                  <ChoiceCards
                    label="Who are you inviting?"
                    value={mode}
                    onChange={(v) => setMode(v as 'service' | 'audience')}
                    options={[
                      { id: 'service', label: 'Patients due a service', help: 'Most campaigns start here', icon: 'calendar-clock' },
                      { id: 'audience', label: 'A saved audience', help: 'For anything else', icon: 'users-alt' },
                    ]}
                  />

                  {mode === 'service' ? (
                    <div className="cx-rcn__pick">
                      {byValue.length > 8 && <SearchInput label="Find a service" placeholder="Find a service" value={query} onChange={setQuery} />}
                      <RadioList label="Service they’re due" isLabelHidden value={draft.serviceId ?? ''} onChange={pickService}>
                        {shownServices.map((o) => (
                          <RadioListItem
                            key={o.serviceId}
                            value={o.serviceId}
                            label={<span className="cx-rcn__row-t">{o.name}</span>}
                            description={<span className="cx-rcn__row-d">{o.rule}</span>}
                            endContent={
                              <span className="cx-rcn__row-n">
                                {autoFor(o.serviceId) && <span className="cx-rcn__tag is-auto">Sending automatically</span>}
                                <span className="cx-num"><strong>{formatCount(o.dueNow)}</strong> due</span>
                                <span className="cx-num cx-rcn__row-gbp">worth {formatGbp(o.value)}</span>
                              </span>
                            }
                          />
                        ))}
                      </RadioList>
                      {!query && byValue.length > 5 && (
                        <Button label={showAll ? 'Show fewer' : `Show ${byValue.length - 5} more`} variant="ghost" size="sm" onClick={() => setShowAll(!showAll)} />
                      )}
                      {query && shownServices.length === 0 && <p className="cx-rcn__none">No service matches “{query}”.</p>}
                    </div>
                  ) : (
                    <div className="cx-rcn__pick">
                      {savedAudiences.length > 0 ? (
                        <RadioList label="Saved audience" isLabelHidden value={draft.audienceId ?? ''} onChange={pickAudience}>
                          {savedAudiences.map((x) => (
                            <RadioListItem
                              key={x.id}
                              value={x.id}
                              label={<span className="cx-rcn__row-t">{x.name}</span>}
                              description={<span className="cx-rcn__row-d">{x.rules.map((y) => y.text).join(' · ')}</span>}
                              endContent={<span className="cx-rcn__row-n cx-num"><strong>{formatCount(x.count)}</strong> patients</span>}
                            />
                          ))}
                        </RadioList>
                      ) : (
                        <p className="cx-rcn__none">No saved audiences yet.</p>
                      )}
                      <Link to="/pm/recall/audiences" className="cx-link cx-rcn__newlist">
                        <Icon name="plus" size={14} /> Make a new audience
                      </Link>
                    </div>
                  )}
                </>
              )}

              {audience && (draft.patientCount !== null || (collapsed && draft.serviceId) || (mode === 'service' ? draft.serviceId : draft.audienceId)) && (
                <div className="cx-rcn__result" aria-live="polite">
                  <p className="cx-rcn__result-n">
                    <span className="cx-num">{formatCount(reachedN)}</span> {reachedN === 1 ? 'patient' : 'patients'} will get this campaign
                  </p>
                  {bothAllowed ? (
                    <RadioList label="Is this a health reminder or a special offer?" value={draft.purpose} orientation="horizontal" onChange={(v) => setPurpose(v as Draft['purpose'])}>
                      <RadioListItem value="care" label="Health reminder" />
                      <RadioListItem value="offer" label="Special offer" />
                    </RadioList>
                  ) : (
                    <p className="cx-rcn__purpose">
                      <span className={`cx-rcn__tag ${draft.purpose === 'care' ? 'is-care' : 'is-offer'}`}>{PURPOSE[draft.purpose].label}</span>
                      <span>{draft.purpose === 'care' ? 'Goes to everyone due who hasn’t opted out.' : 'Goes only to patients who agreed to offers.'}</span>
                    </p>
                  )}
                  {leftOut > 0 && (
                    <details className="cx-rcn__excluded">
                      <summary>
                        <span className="cx-num">{formatCount(leftOut)}</span> left out{draft.purpose === 'offer' ? ' because they haven’t said yes to offers' : ''} · See who
                      </summary>
                      <ul>
                        {audience.excluded.map((x) => (
                          <li key={x.label}>
                            <span>{x.label}</span>
                            <span className="cx-num">{formatCount(x.n)}</span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                  {audience.contactable > suggestN && draft.when === 'once' && (
                    <Switch
                      label={`Invite ${formatCount(draft.firstN ?? suggestN)} now, the rest next week`}
                      description={`You have ${formatCount(free)} free slots this week.`}
                      value={draft.firstN !== null}
                      onChange={(on) => set({ firstN: on ? suggestN : null })}
                    />
                  )}
                </div>
              )}
              <TextInput
                label="Campaign name"
                description="So your team can recognise it. Patients don’t see it."
                value={draft.name}
                status={errorStatus(touched ? (nameError ?? undefined) : undefined)}
                onChange={(name) => {
                  setNameEdited(true);
                  set({ name });
                }}
              />
            </section>

            {/* ---------- 2. Message ---------- */}
            <section className="cx-pt__card cx-rcn__step" aria-labelledby="rcn-2">
              <h2 id="rcn-2" className="cx-rcn__steptitle">
                <span className="cx-rcn__n">2</span> Message
              </h2>
              <p className="cx-set__help">Each patient gets one invite, on the first channel they can receive, in this order.</p>
              <ol className="cx-rcn__channels">
                {draft.channels.map((c, i) => {
                  const split = est?.split.find((x) => x.channel === c);
                  return (
                    <li key={c} className="cx-rcn__channel">
                      <span className="cx-rcn__order cx-num">{i + 1}</span>
                      <span className="cx-rc__chname">
                        <Icon name={CHANNEL[c].icon} size={14} /> {CHANNEL[c].label}
                      </span>
                      <span className="cx-set__muted cx-num">{split ? `${pts(split.patients)}` : ''}</span>
                      <span className="cx-rcn__orderbtns">
                        <Button label={`Move ${CHANNEL[c].label} up`} isIconOnly variant="ghost" size="sm" icon={<Icon name="angle-small-up" size={14} />} isDisabled={i === 0} onClick={() => move(c, -1)} />
                        <Button label={`Move ${CHANNEL[c].label} down`} isIconOnly variant="ghost" size="sm" icon={<Icon name="angle-small-down" size={14} />} isDisabled={i === draft.channels.length - 1} onClick={() => move(c, 1)} />
                        <Button label={`Remove ${CHANNEL[c].label}`} isIconOnly variant="ghost" size="sm" icon={<Icon name="cross-small" size={14} />} onClick={() => toggle(c, false)} />
                      </span>
                    </li>
                  );
                })}
              </ol>
              {unreached > 0 && draft.channels.length > 0 && (
                <p className="cx-rcn__seg">
                  {plural(unreached, 'patient')} can only be reached on a channel you haven’t chosen.
                </p>
              )}
              {draft.channels.length < CHANNELS.length && (
                <div className="cx-rcn__addch">
                  {CHANNELS
                    .filter((c) => !draft.channels.includes(c))
                    .map((c) => (
                      <Button key={c} label={`Add ${CHANNEL[c].label}`} variant="secondary" size="sm" icon={<Icon name="plus" size={12} />} onClick={() => toggle(c, true)} />
                    ))}
                </div>
              )}

              {draft.channels.length > 0 && (
                <div className={`cx-rcn__compose ${(draft.channels.includes(preview) ? preview : draft.channels[0]) === 'email' ? 'is-email' : ''}`}>
                  <div className="cx-rcn__editor">
                    <div className="cx-rcn__chtabs" role="tablist" aria-label="Message for">
                      {draft.channels.map((c) => (
                        <button key={c} type="button" role="tab" aria-selected={preview === c || (!draft.channels.includes(preview) && c === draft.channels[0])} className={`cx-rcn__chtab ${preview === c || (!draft.channels.includes(preview) && c === draft.channels[0]) ? 'is-on' : ''}`} onClick={() => setPreview(c)}>
                          <Icon name={CHANNEL[c].icon} size={13} /> {CHANNEL[c].label}
                        </button>
                      ))}
                    </div>
                    {(() => {
                      const c = draft.channels.includes(preview) ? preview : draft.channels[0];
                      const seg = smsSegments(draft.templates[c].body);
                      return (
                        <>
                          {c === 'email' ? (
                            <>
                              <p className="cx-rcn__seg">Healthya’s branded email for this service. You change the words; your logo, address, opening hours and the footer are filled in for you.</p>
                              {(['subject', 'preview', 'heading'] as const).map((k) => (
                                <TextInput
                                  key={k}
                                  label={{ subject: 'Subject', preview: 'Preview text', heading: 'Heading' }[k]}
                                  description={`${draft.templates.email[k].length} of ${EMAIL_LIMITS[k]} characters.${k === 'preview' ? ' Shown in the inbox after the subject.' : ''}`}
                                  value={draft.templates.email[k]}
                                  status={errorStatus(!draft.templates.email[k].trim() ? 'Fill this in.' : undefined)}
                                  onChange={(v: string) => mail({ [k]: v.slice(0, EMAIL_LIMITS[k]) })}
                                />
                              ))}
                              <TextArea label="Message" rows={6} maxLength={EMAIL_LIMITS.body} value={draft.templates.email.body} onChange={(body: string) => mail({ body })} description={`${draft.templates.email.body.length} of ${EMAIL_LIMITS.body} characters. Insert: {first name}, {pharmacy}, {next free date}, {price}.`} />
                              <TextInput label="Button" description="Always opens this service’s booking page." value={draft.templates.email.button} status={errorStatus(!draft.templates.email.button.trim() ? 'Fill this in.' : undefined)} onChange={(v: string) => mail({ button: v.slice(0, EMAIL_LIMITS.button) })} />
                              <div className="cx-rcn__testmail">
                                <TextInput label="Send test email to" value={testTo} onChange={setTestTo} />
                                <Button label="Send test email" variant="secondary" size="sm" isDisabled={!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(testTo)} onClick={() => setToast({ text: `Test email sent to ${testTo}. It arrives within a minute, marked “Test”.` })} />
                                <Button label="Reset to Healthya wording" variant="ghost" size="sm" onClick={() => mail(defaultTemplates(draft.purpose, svcWord, isRepeat(opp?.rule)).email)} />
                              </div>
                            </>
                          ) : (
                            <TextArea label={`${CHANNEL[c].label} message`} rows={4} value={draft.templates[c].body} onChange={(body: string) => tpl(c, { body })} description="Insert: {first name}, {pharmacy}, {service}, {booking link}. Reply STOP is added for you." />
                          )}
                          {c === 'sms' && (
                            <p className={`cx-rcn__seg cx-num ${seg.segments > 1 ? 'is-warn' : ''}`}>
                              {seg.chars} characters · {plural(seg.segments, 'message')} each, {formatMoney((seg.segments * (r.settings?.pricePence.sms ?? 4)) / 100)} a patient
                              {seg.segments > 1 && ' · Shorten it to 160 characters to halve the cost'}
                            </p>
                          )}
                          {c === 'whatsapp' && <p className="cx-rcn__seg">WhatsApp messages use a template Meta approves first, usually within 1 working day.</p>}
                        </>
                      );
                    })()}
                    {(draft.channels.includes(preview) ? preview : draft.channels[0]) !== 'email' && <Button label="Send me a test" variant="secondary" size="sm" icon={<Icon name="paper-plane" size={13} />} onClick={() => setToast({ text: 'Test text sent to your mobile ending 412.' })} />}
                  </div>
                  <MessagePreview
                    channel={draft.channels.includes(preview) ? preview : draft.channels[0]}
                    templates={draft.templates}
                    values={{ firstName: who.firstName, pharmacy: 'Riverside Pharmacy', service: svcWord, price: formatMoney(price) }}
                    who={who}
                    senderName={r.settings?.senderName ?? 'Riverside'}
                    purpose={draft.purpose}
                    nhs={svc?.funding === 'nhs'}
                    device={device}
                    onDevice={setDevice}
                  />
                </div>
              )}
            </section>

            {/* ---------- 3. When ---------- */}
            <section className="cx-pt__card cx-rcn__step" aria-labelledby="rcn-3">
              <h2 id="rcn-3" className="cx-rcn__steptitle">
                <span className="cx-rcn__n">3</span> When
              </h2>
              {/* Two choices as cards: the decision is the whole step, so it gets the most room */}
              <ChoiceCards
                label="When to send"
                value={draft.when}
                onChange={(when) => set({ when: when as Draft['when'] })}
                options={[
                  { id: 'always-on', label: 'Send automatically', help: 'Patients due now are invited first, then each patient as they become due. Set it once.', icon: 'arrows-repeat', off: !draft.serviceId ? 'Needs a service with a due rule. Choose one in step 1.' : null },
                  { id: 'once', label: 'Once', help: 'One send to these patients, now or at a time you choose.', icon: 'paper-plane' },
                ]}
              />

              <div className="cx-rcn__group">
                <h3 className="cx-rcn__grouptitle">Schedule</h3>
                {draft.when === 'always-on' ? (
                  <>
                    <div className="cx-rcn__sentence">
                      <span>Invite each patient</span>
                      <NumberInput label="Days before they’re due" isLabelHidden width={72} min={1} max={30} value={draft.daysBeforeDue} onChange={(v) => set({ daysBeforeDue: num(v) || 1 })} />
                      <span>days before they’re due, on</span>
                      <span className="cx-rcn__days" role="group" aria-label="Send on">
                        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => {
                          const on = draft.sendDays.includes(d);
                          return (
                            <button
                              key={d}
                              type="button"
                              aria-pressed={on}
                              aria-label={d}
                              className={on ? 'is-on' : ''}
                              onClick={() => set({ sendDays: on ? draft.sendDays.filter((x) => x !== d) : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].filter((x) => x === d || draft.sendDays.includes(x)) })}
                            >
                              {d.slice(0, 2)}
                            </button>
                          );
                        })}
                      </span>
                      <span>at</span>
                      <Selector label="Send time" isLabelHidden width={104} value={draft.sendTime} onChange={(sendTime: string) => set({ sendTime })} options={TIMES.filter((t) => r.settings && !inQuietHours(t, r.settings.quiet)).map((t) => ({ value: t, label: t }))} />
                    </div>
                    {draft.sendDays.length === 0 && <p className="cx-rcn__fielderr">Choose at least one day.</p>}
                    {opp && (
                      <p className="cx-rcn__today" role="note">
                        <Icon name="calendar" size={14} /> The {formatCount(invited)} due now go first. After that, about {pts(todayDue)} a day become due.
                      </p>
                    )}
                    {opp?.alwaysOnCampaignId && (
                      <p className="cx-rcn__already" role="note">
                        <Icon name="info" size={14} /> {opp.name} is already sending automatically, so patients won’t get two invites.{' '}
                        <Link to={`/pm/recall/campaigns/${opp.alwaysOnCampaignId}`} className="cx-link">
                          See its results
                        </Link>
                      </p>
                    )}
                  </>
                ) : (
                  <div className="cx-rcn__sendat">
                    <RadioList label="Send" isLabelHidden value={draft.sendAt} onChange={(v) => set({ sendAt: v as Draft['sendAt'] })}>
                      <RadioListItem value="now" label="As soon as I press Send" />
                      <RadioListItem value="later" label="At a date and time" />
                    </RadioList>
                    {draft.sendAt === 'later' && (
                      <div className="cx-rcn__sentence">
                        <DateInput label="Date" isLabelHidden value={draft.date as never} min={iso(r.now) as never} onChange={(v) => set({ date: String(v ?? draft.date) })} />
                        <span>at</span>
                        <Selector label="Time" isLabelHidden width={104} value={draft.time} onChange={(time) => set({ time })} options={TIMES.map((t) => ({ value: t, label: t }))} />
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="cx-rcn__group">
                <h3 className="cx-rcn__grouptitle">Pace and reminders</h3>
                <ul className="cx-rcn__rows">
                  <li className="cx-rcn__row">
                    <Switch
                      label="Spread invites out, so bookings fit your diary"
                      description={`${formatCount(free)} free slots left this week, as in Appointments.`}
                      value={draft.pace}
                      onChange={(pace) => set({ pace })}
                    />
                    {draft.pace && (
                      <span className="cx-rcn__rowctl">
                        over <NumberInput label="Days to spread over" isLabelHidden width={64} min={1} max={14} value={draft.paceDays} onChange={(v) => set({ paceDays: num(v) || 1 })} /> days
                      </span>
                    )}
                  </li>
                  <li className="cx-rcn__row">
                    <Switch label="Remind patients who haven’t booked" description="One reminder, on the same channel. Usually books a third more patients." value={draft.reminderIfNotBooked} onChange={(reminderIfNotBooked) => set({ reminderIfNotBooked })} />
                    {draft.reminderIfNotBooked && (
                      <span className="cx-rcn__rowctl">
                        after <NumberInput label="Days before the reminder" isLabelHidden width={64} min={1} max={14} value={draft.reminderDays} onChange={(v) => set({ reminderDays: num(v) || 1 })} /> days
                      </span>
                    )}
                  </li>
                  <li className="cx-rcn__row">
                    <Switch label="Remind patients 24 hours before their appointment" description="Fewer missed appointments. Uses your service’s reminder wording." value={draft.reminderBeforeAppointment} onChange={(reminderBeforeAppointment) => set({ reminderBeforeAppointment })} />
                  </li>
                </ul>
              </div>

              {draft.channels.some((c) => c !== 'email') && (
                <div className="cx-rcn__group">
                <h3 className="cx-rcn__grouptitle">Spend up to, a month on texts</h3>
                <div className="cx-rcn__budget">
                  <MoneyInput
                    label="Budget"
                    description={`${formatCount(est?.split.find((x) => x.channel === 'sms')?.patients ?? 0)} SMS about ${formatMoney(est?.costGbp ?? 0)} this month at ${r.settings?.pricePence.sms ?? 4}p each; ${formatCount(est?.split.find((x) => x.channel === 'email')?.patients ?? 0)} emails free.`}
                    value={draft.budgetGbp}
                    error={!draft.budgetGbp ? 'Set how much to spend: texts cost money.' : undefined}
                    onChange={(n) => set({ budgetGbp: n })}
                  />
                  <RadioList label="When the spend limit is reached" value={draft.whenSpent} onChange={(v) => set({ whenSpent: v as Draft['whenSpent'] })}>
                    <RadioListItem value="email-then-pause" label="Send by email where we can, pause the rest" description="Email is free. Paid messages start again on the 1st." />
                    <RadioListItem value="pause" label="Pause the campaign" description="Nothing more is sent until the 1st, or until you raise the spend limit." />
                  </RadioList>
                </div>
                </div>
              )}
              {est?.expectedBookings && est.expectedBookings > free && (
                <p className="cx-rcn__warn">
                  <Icon name="triangle-warning" size={14} /> About {formatCount(est.expectedBookings)} bookings expected and {formatCount(free)} free slots left this week, as in Appointments. Spread the invites further, or{' '}
                  <Link to="/pm/appointments?view=rota" className="cx-link">
                    add shifts
                  </Link>
                  .
                </p>
              )}
            </section>

            {/* ---------- 4. Check and send ---------- */}
            <section className="cx-pt__card cx-rcn__step" aria-labelledby="rcn-4">
              <h2 id="rcn-4" className="cx-rcn__steptitle">
                <span className="cx-rcn__n">4</span> Check and send
              </h2>
              <ul className="cx-rcn__checks">
                {list.map((c) => (
                  <li key={c.id} className={`cx-rcn__check ${c.pass ? 'is-pass' : 'is-fail'}`}>
                    <StatusMark tone={c.pass ? 'pass' : 'fail'} label={c.pass ? 'Passed' : 'Needs fixing'} />
                    <span>
                      <span className="cx-rcn__checklabel">{c.label}</span>
                      {!c.pass && c.fix && (
                        <span className="cx-rcn__fix">
                          {c.fix}{' '}
                          {c.href && (
                            <Link to={c.href} className="cx-link">
                              Fix it
                            </Link>
                          )}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
                {nameError && (
                  <li className="cx-rcn__check is-fail">
                    <StatusMark tone="fail" label="Needs fixing" />
                    <span>
                      <span className="cx-rcn__checklabel">Campaign name</span>
                      <span className="cx-rcn__fix">{nameError}</span>
                    </span>
                  </li>
                )}
              </ul>
              <p className="cx-set__help">Every message carries an opt-out: “Reply STOP” by text, an unsubscribe link by email.</p>
            </section>
          </div>

          {/* ---------- Summary ---------- */}
          <aside className="cx-rcn__summary" aria-label="Campaign summary">
            <div className="cx-rcn__summarycard">
              <h2 className="cx-rcn__sumtitle">Summary</h2>
              <dl className="cx-rcn__facts">
                <div>
                  <dt>Who</dt>
                  <dd>
                    <span className="cx-num">{formatCount(reached)}</span> patients · {svc?.name ?? aud?.name ?? draft.source ?? 'Not chosen yet'}
                  </dd>
                </div>
                <div>
                  <dt>Purpose</dt>
                  <dd>{PURPOSE[draft.purpose].label}</dd>
                </div>
                <div>
                  <dt>Channels</dt>
                  <dd>{draft.channels.length ? draft.channels.map((c) => CHANNEL[c].label).join(', then ') : 'None chosen'}</dd>
                </div>
                <div>
                  <dt>When</dt>
                  <dd>{draft.when === 'always-on' ? `Send automatically, ${draft.daysBeforeDue} days before due` : draft.sendAt === 'now' ? `Now${draft.pace ? `, over ${draft.paceDays} days` : ''}` : fmtDayTime(`${draft.date}T${draft.time}:00`)}</dd>
                </div>
              </dl>
              <div className="cx-rcn__money">
                <div>
                  <span className="cx-rcn__mlabel">Expected</span>
                  <span className="cx-num cx-rcn__mvalue">{est?.expectedGbp !== null && est?.expectedGbp !== undefined ? formatMoney(est.expectedGbp) : '–'}</span>
                  <span className="cx-rcn__msub">{est?.expectedBookings !== null && est?.expectedBookings !== undefined ? `about ${formatCount(est.expectedBookings)} bookings, from ${svc ? 'this service’s' : 'your'} past invites (${Math.round((est.rate ?? 0) * 100)}%)` : 'Not enough history to estimate'}</span>
                </div>
                <div>
                  <span className="cx-rcn__mlabel">Costs about</span>
                  <span className="cx-num cx-rcn__mvalue is-cost">{formatMoney(est?.costGbp ?? 0)}</span>
                  <span className="cx-rcn__msub">{draft.budgetGbp && draft.channels.some((c) => c !== 'email') ? `of a ${formatMoney(draft.budgetGbp)} monthly spend limit; email free. ` : 'Email is free. '}{draft.when === 'always-on' ? 'For patients due now, then as more become due' : `${formatCount(est?.messages ?? 0)} invites${draft.reminderIfNotBooked ? ', and a reminder to those who don’t book' : ''}`}</span>
                </div>
              </div>
              {failing.length > 0 || nameError ? (
                <p className="cx-rcn__blocked" role="status">
                  <Icon name="triangle-warning" size={14} /> Fix {plural(failing.length + (nameError ? 1 : 0), 'thing')} in step 4 to send
                </p>
              ) : (
                <p className="cx-rcn__ok" role="status">
                  <Icon name="check" size={14} /> Every check passed
                </p>
              )}
              <Button label={sendLabel} variant="primary" isDisabled={!ready} onClick={() => setConfirm(true)} className="cx-rcn__send" />
              <Button label="Save as draft" variant="ghost" onClick={saveDraft} />
              <SettingsLink to="recall" reason="Sender name, don’t text between, spend limit">
                Recall settings
              </SettingsLink>
            </div>
          </aside>
        </div>
      )}

      <footer className="cx-pt__footer">
        <SampleDataNote>
          <span>Sample data for design review. Estimates use this branch’s past invites. Nothing is sent from this review build.</span>
        </SampleDataNote>
      </footer>

      <Modal
        isOpen={confirm}
        onClose={() => setConfirm(false)}
        title={draft?.when === 'always-on' ? 'Send automatically?' : draft?.sendAt === 'now' ? `Send to ${pts(reached)}?` : 'Schedule this campaign?'}
        width={480}
        footer={
          <>
            <Button label="Not yet" variant="secondary" onClick={() => setConfirm(false)} />
            <Button label={sendLabel} variant="primary" onClick={send} />
          </>
        }
      >
        {draft && (
          <p className="cx-rc__modaltext">
            {draft.when === 'always-on'
              ? `${pts(reached)} due now are invited first, then each patient ${draft.daysBeforeDue} days before they’re due, until you pause it.`
              : `${pts(reached)} get one invite by ${draft.channels.map((c) => CHANNEL[c].label).join(' or ')}${draft.pace && draft.sendAt === 'now' ? `, spread over ${draft.paceDays} days` : ''}.`}{' '}
            It costs about {formatMoney(est?.costGbp ?? 0)}. Invites can’t be taken back once sent, but you can pause the rest at any time.
          </p>
        )}
      </Modal>

      <Modal
        isOpen={blocker.state === 'blocked'}
        onClose={() => blocker.reset?.()}
        title="Leave without sending?"
        width={440}
        footer={
          <>
            <Button label="Keep editing" variant="secondary" onClick={() => blocker.reset?.()} />
            <Button label="Save as draft" variant="secondary" onClick={() => { blocker.reset?.(); saveDraft(); }} />
            <Button label="Discard" variant="destructive" onClick={() => blocker.proceed?.()} />
          </>
        }
      >
        <p className="cx-rc__modaltext">This campaign hasn’t been sent or saved. Save it as a draft to finish later.</p>
      </Modal>
      <Toast toast={toast} onDone={() => setToast(null)} />
    </div>
  );
}
