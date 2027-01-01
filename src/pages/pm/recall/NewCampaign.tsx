import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useBlocker, useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { DateInput } from '@astryxdesign/core/DateInput';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { RadioList, RadioListItem } from '@astryxdesign/core/RadioList';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Selector } from '@astryxdesign/core/Selector';
import { Step, Stepper } from '@astryxdesign/core/Stepper';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import type { PatientsPage, RecallCampaign, RecallChannel, RecallPurpose } from '../../../types/contract';
import { Modal } from '../../../components/astryx/Modal';
import { FieldStatus } from '@astryxdesign/core/FieldStatus';
import { errorStatus } from '../../../components/astryx/status';
import { Icon } from '../../../components/ui/Icon';
import { MergeFields, useInsertField } from '../../../components/ui/MergeFields';
import { StatusMark } from '../../../components/ui/StatusMark';
import { EmptyView, ErrorView, SampleDataNote, Skeleton } from '../../../components/ui/States';
import { recallActive } from '../../../lib/addons';
import { ASKS, isAsk, type Ask } from '../../../lib/asks';
import { campaignToast } from '../../../lib/campaignNav';
import { audienceFrom, audienceQuery, canReach, countByChannel, customAudience, eligibilityAudience, outReason, type Audience } from '../../../lib/campaignPatients';
import { CAMPAIGN_TEMPLATES, templateWords } from '../../../lib/campaignTemplates';
import { formatCount, formatMoney, plural } from '../../../lib/format';
import { APPROVAL_OVER, AUTO_AT, AUTO_MIN_SLOTS, CHANNEL, CHANNEL_ORDER, EMAIL_LIMITS, PURPOSE, badFields, canSendInvites, careAllowed, channelWords, costOf, inOrder, inQuietHours, isSensitive, logRecall, patchCampaign, plainService, saveCampaign, serviceFacts, sentWords, smsSegments, spentThisMonth, thisWeek, useRecallChanges, whatsappOn, type EmailWords, type Templates } from '../../../lib/recall';
import { TIMES } from '../../../lib/settings';
import { useMedia } from '../../../lib/useMedia';
import { useMock } from '../../../lib/useMock';
import { MessagePreview } from './MessagePreview';
import { ExcludedPanel, PatientTable } from './PatientTable';
import { RecallOff } from './RecallOff';
import { PurposeTag, firstName, fmtDay, fmtDayTime, purposeWords, useRecall, type Recall } from './shared';

const ME = 'Aisha Patel';
const STEPS = [
  { id: 'audience', label: 'Audience' },
  { id: 'message', label: 'Message' },
  { id: 'timing', label: 'Timing' },
  { id: 'review', label: 'Review and send' },
];
const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const PREFILL = ['service', 'list', 'from', 'source', 'ids', 'times', 'count', 'draft'];

/** New campaign: four steps on a page, any of them one click away (campaigns-rework-plan.md 3.4). */
export function NewCampaign() {
  const r = useRecall();
  const [params] = useSearchParams();
  const records = useMock<PatientsPage>('patients', r.branchId);
  if (!recallActive()) return <RecallOff />;
  if (r.state === 'error')
    return <div className="cx-pt cx-rv"><div className="cx-pt__card"><ErrorView what="New campaign" onRetry={r.retry} /></div></div>;
  if (!r.data || !r.services || !r.settings || records.state === 'loading')
    return (
      <div className="cx-pt cx-rv" aria-busy="true">
        <Skeleton width={220} height={28} />
        <div className="cx-pt__card"><Skeleton width="30%" height={22} /><Skeleton height={320} style={{ marginTop: 16 }} /></div>
      </div>
    );
  const key = PREFILL.map((k) => params.get(k) ?? '').join('|');
  return <Form key={key} r={r} records={records.data?.rows ?? []} />;
}

function Form({ r, records }: { r: Recall; records: PatientsPage['rows'] }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { edits } = useRecallChanges();
  const wide = useMedia('(min-width: 1400px)');
  const data = r.data!;
  const settings = r.settings!;
  const draft = data.campaigns.find((c) => c.id === params.get('draft'));
  const at = Math.max(0, STEPS.findIndex((s) => s.id === params.get('step')));
  const top = useRef<HTMLHeadingElement>(null);
  const go = (i: number) => {
    const next = new URLSearchParams(params);
    next.set('step', STEPS[i].id);
    setParams(next);
  };
  const first = useRef(true);
  useEffect(() => {
    // Moving between steps starts at the top of the new one, for the eye and for screen readers
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo({ top: 0 });
    top.current?.focus({ preventScroll: true });
  }, [at]);

  /* ---------- 1. Audience ---------- */
  const start = useMemo(() => {
    const q = new URLSearchParams();
    for (const k of PREFILL) if (params.get(k)) q.set(k, params.get(k)!);
    return draft ? audienceQuery(draft) : q.toString();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [query, setQuery] = useState(start);
  const src = useMemo(() => new URLSearchParams(query), [query]);
  const audience = useMemo(() => audienceFrom(r, src, edits, records), [r.data, r.rows, r.services, r.settings, src, edits, records]); // eslint-disable-line react-hooks/exhaustive-deps
  const [excluded, setExcluded] = useState<ReadonlySet<string>>(new Set(draft?.excludedIds ?? []));
  const from = data.campaigns.find((c) => c.id === src.get('from'));
  const source = src.get('source');
  const ask = isAsk(source) ? source : null;
  const times = src.get('times');
  const [days, windowName] = (times ?? '').split(':');
  const timesText = days ? `${days.split(',').map((d) => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })).join(' and ')}${windowName ? ` in the ${windowName}` : ''}` : undefined;
  const [touched, setTouched] = useState(false);

  /* ---------- 2. Message ---------- */
  // What patients book: the audience's own service, unless another was chosen. It goes with the link into ConX
  const [chosen, setChosen] = useState<string | null>(draft?.serviceId ?? null);
  const serviceId = ask ? null : (chosen ?? audience?.serviceId ?? null);
  const service = useMemo(() => serviceFacts(r, serviceId), [r.rows, r.services, serviceId]); // eslint-disable-line react-hooks/exhaustive-deps
  const locked = isSensitive(serviceId);
  const medicines = !!audience?.list?.questions.some((q) => ['repeat', 'started', 'uncollected'].includes(q.key));
  const careOk = !ask && careAllowed(service?.service);
  const [picked, setPicked] = useState<RecallPurpose | null>(draft?.purpose ?? null);
  const purpose: RecallPurpose = ask ? ASKS[ask].purpose : medicines ? 'care' : !careOk ? 'offer' : (picked ?? audience?.purpose ?? 'care');
  const fits = CAMPAIGN_TEMPLATES.filter((t) => (locked ? t.fits === 'private' : ask ? t.fits === ask : from ? t.fits === 'follow-up' : t.fits === 'any'));
  const [tplId, setTplId] = useState(draft?.templateId ?? (times ? 'times' : 'standard'));
  const tpl = fits.find((t) => t.id === tplId) ?? fits[0];
  const word = plainService(service?.name ?? 'appointment');
  // “You’re due” is only true when the audience is this service’s own
  const kind = audience?.serviceId === serviceId ? service?.kind : undefined;
  const base = useMemo(() => templateWords(tpl.id, { purpose, word, kind, price: service ? formatMoney(service.price) : undefined }), [tpl.id, purpose, word, kind, service]);
  const [edited, setEdited] = useState<{ sms?: string; email?: Partial<EmailWords> }>(draft?.words ? { sms: draft.words.sms, email: draft.words.email } : {});
  const words: Templates = locked ? base : { whatsapp: base.whatsapp, sms: { body: edited.sms ?? base.sms.body }, email: { ...base.email, ...edited.email } };
  const [tab, setTab] = useState<RecallChannel>('email');
  const [tested, setTested] = useState<RecallChannel[]>([]);

  /* ---------- Channels (chosen with the message) and timing ---------- */
  const possible: RecallChannel[] = from ? [from.channels.includes('email') ? 'sms' : 'email'] : whatsappOn(settings) ? ['email', 'whatsapp', 'sms'] : ['email', 'sms'];
  const [ordered, setOrdered] = useState<RecallChannel[]>(draft?.order ?? inOrder(draft?.channels ?? ['email', 'whatsapp', 'sms']));
  const channels = from ? possible : ordered.filter((c) => possible.includes(c));
  const [when, setWhen] = useState<'now' | 'auto' | 'date'>(draft?.when.kind === 'always-on' ? 'auto' : 'now');
  const tomorrow = new Date(r.now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const [date, setDate] = useState(isoDay(tomorrow));
  const [time, setTime] = useState(AUTO_AT);
  const [pace, setPace] = useState(draft?.paced ?? true);
  const [followUp, setFollowUp] = useState(draft ? draft.reminderIfNotBookedDays !== null : true);

  /* ---------- Who gets it ---------- */
  const { able, auto, going, manual } = useMemo(() => {
    const lines = audience?.lines ?? [];
    const auto = lines.flatMap((line) => {
      const reason = outReason(line, purpose, channels);
      return reason ? [{ line, reason }] : [];
    });
    const out = new Set(auto.map((a) => a.line.id));
    const able = lines.filter((l) => !out.has(l.id));
    return { able, auto, going: able.filter((l) => !excluded.has(l.id)), manual: able.filter((l) => excluded.has(l.id)) };
  }, [audience, purpose, channels.join(), excluded]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = going.length;
  const free = ask ? total : times ? Number(src.get('count')) || 0 : (service?.freeSlots?.fortnight ?? data.freeSlots.fortnight);
  const canAuto = !!audience && audience.kind !== 'picked' && !times;
  const w = when === 'auto' && !canAuto ? 'now' : when;
  const canPace = w !== 'auto' && total > free && free > 0;
  const paced = canPace && pace;
  const n = paced ? free : total;
  const firstGo = going.slice(0, n);
  const split = countByChannel(firstGo, channels);
  const { segments } = smsSegments(words.sms.body);
  const costs = costOf(split, settings.pricePence, segments);
  const allCost = costOf(countByChannel(going, channels), settings.pricePence, segments).total;
  const spent = spentThisMonth(data.campaigns, r.now);
  const budget = settings.spendCapGbp;
  const over = budget !== null && spent + allCost > budget;
  const textPence = settings.pricePence.sms * segments;

  /* ---------- What's still wrong ---------- */
  const sms = words.sms.body;
  const bad = badFields(sms);
  const smsError = !sms.trim() ? 'Write a message.' : bad.length ? `${bad[0]} isn’t something we can fill in. Use the details under the message.` : !sms.includes('{{booking link}}') ? ask ? 'Add the link, or patients can’t reply.' : 'Add the booking link, or patients can’t book.' : undefined;
  const emailBad = (Object.keys(EMAIL_LIMITS) as (keyof EmailWords)[]).some((k) => !words.email[k].trim() || words.email[k].length > EMAIL_LIMITS[k] || badFields(words.email[k]).length > 0);
  const past = w === 'date' && new Date(`${date}T${time}:00`) <= r.now;
  const already = w === 'auto' && audience ? data.campaigns.find((c) => c.id !== draft?.id && c.status === 'always-on' && (audience.list ? c.listId === audience.id : c.serviceId === audience.serviceId)) : undefined;
  const wayCost = (c: RecallChannel) => (c === 'email' ? 'Free' : c === 'sms' ? `${textPence}p each` : `${settings.pricePence.whatsapp}p each`);
  /** Everyone who may get this campaign, whichever way it is sent. */
  const allowed = (audience?.lines ?? []).filter((l) => !outReason(l, purpose) && !excluded.has(l.id));
  const missed = allowed.length - total;
  const setWay = (c: RecallChannel, on: boolean) => {
    // Goes back in ahead of anything dearer, so ticking a way again never raises the cost
    const before = channels.findIndex((x) => CHANNEL_ORDER.indexOf(x) > CHANNEL_ORDER.indexOf(c));
    change(setOrdered)(!on ? channels.filter((x) => x !== c) : before < 0 ? [...channels, c] : [...channels.slice(0, before), c, ...channels.slice(before)]);
    if (on) setTab(c);
  };
  const problems: (string | null)[] = [
    !ask && !serviceId ? 'Choose the service patients will book.' : !audience ? 'Choose who it’s for.' : medicines && !careAllowed(service?.service) ? 'This audience uses medicines data, so it can’t be used to offer a private service. Choose another service or audience.' : total === 0 && channels.length > 0 ? 'No one is selected.' : null,
    channels.length === 0 ? 'Choose at least one way to send it.' : (channels.includes('sms') && smsError) || (channels.includes('email') && emailBad) ? 'Check the wording.' : null,
    past ? 'Choose a time that hasn’t passed.' : already ? 'This audience already has an automatic campaign.' : free === 0 && !ask ? 'There are no available appointments in the next 14 days. Add hours first.' : null,
  ];
  const problem = problems.find(Boolean) ?? null;
  const why = !canSendInvites() ? 'You don’t have permission to send campaigns' : total > APPROVAL_OVER ? `More than ${APPROVAL_OVER} patients` : over ? 'Over this month’s budget' : null;
  const quiet = split.sms + split.whatsapp > 0 && (w === 'date' ? inQuietHours(time, settings.quiet) : w === 'now' && inQuietHours(`${String(r.now.getHours()).padStart(2, '0')}:${String(r.now.getMinutes()).padStart(2, '0')}`, settings.quiet));

  /* ---------- Save and send ---------- */
  const leaving = useRef(false);
  const blocker = useBlocker(({ currentLocation, nextLocation }) => touched && !leaving.current && currentLocation.pathname !== nextLocation.pathname);
  const name = draft?.name ?? (ask ? ASKS[ask].name : from ? `${from.name}, follow-up` : audience?.kind === 'picked' ? `${audience.name}, ${fmtDay(r.now.toISOString())}` : audience && service && audience.serviceId !== serviceId ? `${service.name}: ${audience.name}` : (audience?.name ?? 'Campaign'));
  const save = (status: RecallCampaign['status'], approval?: RecallCampaign['approval']) => {
    const id = draft?.id ?? `i-${Date.now()}`;
    const sent = status === 'sending' ? n : 0;
    leaving.current = true;
    saveCampaign({
      id, name, serviceId, listId: audience?.list?.id ?? null, slotsFor: ask ? null : Math.min(total, free), purpose, status, approval, channels: inOrder(channels), order: channels,
      audienceQuery: query, audienceSize: total, excludedIds: [...excluded], templateId: tpl.id, paced,
      words: { sms, whatsapp: words.whatsapp.body, email: words.email },
      when: w === 'auto' ? { kind: 'always-on', daysBeforeDue: 7 } : { kind: 'once', at: w === 'date' ? `${date}T${time}:00` : r.now.toISOString() },
      reminderIfNotBookedDays: !from && followUp ? 3 : null, reminderBeforeAppointment: true, followedUp: !!from,
      createdAt: draft?.createdAt ?? r.now.toISOString(), createdBy: draft?.createdBy ?? ME, priceGbp: ask ? 0 : service?.price ?? from?.priceGbp ?? 30, budgetMonthlyGbp: budget,
      sent, delivered: 0, opened: 0, tapped: 0, booked: 0, attended: 0, spentGbp: sent ? costs.total : 0,
      answers: { walkIn: 0, notForMe: 0 }, followUp: { notOpened: 0, notBooked: 0, notAttended: 0 }, within48hPct: null,
      byChannel: channels.map((c) => ({ channel: c, sent: sent ? split[c] : 0, delivered: 0, tapped: 0, booked: 0, spentGbp: sent ? costs[c] : 0, ...(c === 'email' ? { opened: 0 } : {}) })),
      weeks: sent ? [{ week: thisWeek(r.now).from, sent, booked: 0, attended: 0, spentGbp: costs.total }] : [], patients: [],
    });
    if (from && status !== 'draft') patchCampaign(from.id, { followedUp: true });
    if (sent) logRecall({ at: r.now.toISOString(), campaignId: id, text: `Sent to ${plural(sent, 'patient')} (${firstName(ME)}): ${sentWords(split)}` });
    return id;
  };
  const finish = (id: string, toast: string, tab = '') => {
    campaignToast(toast);
    navigate(`/pm/campaigns/all/${id}${tab}`);
  };
  const send = () => {
    if (problem) return;
    if (why) finish(save('needs-approval', { by: ME, at: r.now.toISOString(), patients: total, reason: why }), 'Asked for approval. Nothing is sent until it’s approved.');
    else if (w === 'auto') finish(save('always-on'), `On. Patients hear from you each day at ${AUTO_AT} as they become eligible.`);
    else if (w === 'date') finish(save('scheduled'), `Set for ${fmtDayTime(`${date}T${time}:00`)}.`);
    else finish(save('sending'), paced ? `Sending to ${formatCount(n)} now. The other ${formatCount(total - n)} go as more appointments open up.` : `Sending to ${plural(n, 'patient')}.`, '?tab=audience');
  };
  const saveDraft = () => finish(save('draft'), 'Draft saved. Nothing has been sent.');
  const change = <T,>(f: (v: T) => void) => (v: T) => {
    setTouched(true);
    f(v);
  };
  const sendLabel = why ? 'Ask for approval' : w === 'auto' ? 'Send automatically' : w === 'date' ? `Set for ${fmtDay(`${date}T12:00:00`)}` : `Send to ${plural(total, 'patient')}`;

  const withTimes = (q: string) => (times ? `${q ? `${q}&` : ''}times=${encodeURIComponent(times)}` : q);
  const pickAudience = (a: Audience) => {
    setQuery(withTimes(a.kind === 'custom' ? `list=${a.id}` : `service=${a.id}`));
    setExcluded(new Set());
    setEdited({});
    setPicked(null);
    setTouched(true);
    // A service already chosen stays. Only an audience with its own service changes one that came from the audience before
    if (!a.serviceId) setChosen(serviceId);
  };
  /** A service brings its own eligible patients, unless a custom or hand-picked audience is already chosen. */
  const pickService = (id: string) => {
    setChosen(id);
    setEdited({});
    setPicked(null);
    setTouched(true);
    if (!audience || audience.kind === 'eligibility') {
      setQuery(withTimes(r.rows.some((o) => o.serviceId === id) ? `service=${id}` : ''));
      setExcluded(new Set());
    }
  };

  return (
    <div className="cx-pt cx-rv cx-nc">
      <title>New campaign · ConX admin</title>
      <Link to="/pm/campaigns/all" className="cx-link cx-rv__back"><Icon name="angle-small-left" size={14} /> All campaigns</Link>
      <h1 className="cx-page-header__title">{draft ? draft.name : 'New campaign'}</h1>
      <div className="cx-nc__grid">
        <nav className="cx-nc__steps" aria-label="Steps">
          <Stepper activeStep={at} onStepClick={go} orientation={wide ? 'vertical' : 'horizontal'} label="New campaign">
            {STEPS.map((s, i) => (
              <Step key={s.id} step={i} label={s.label} indicator="number" status={i < 3 && problems[i] && i < at ? 'warning' : undefined} description={wide ? [audience ? `${formatCount(total)} selected` : 'Choose who', channels.length ? channels.map((c) => CHANNEL[c].label).join(', ') : 'Choose how to send it', w === 'now' ? 'Send now' : w === 'auto' ? `Every day at ${AUTO_AT}` : fmtDayTime(`${date}T${time}:00`), why ? 'Needs approval' : 'Ready when you are'][i] : undefined} />
            ))}
          </Stepper>
        </nav>

        <div className="cx-nc__main">
          <section className="cx-pt__card cx-nc__step" aria-labelledby="nc-h">
            <h2 id="nc-h" ref={top} tabIndex={-1} className="cx-nc__h">{STEPS[at].label}</h2>

            {at === 0 && (
              <>
                {!ask && <ServicePicker r={r} value={serviceId} fixed={!!from && !!from.serviceId} onPick={pickService} />}
                <AudiencePicker r={r} audience={audience} onPick={pickAudience} />
                {ask && ASKS[ask].note && <p className="cx-nc__note"><Icon name="info" size={14} /> {ASKS[ask].note}</p>}
                {timesText && <p className="cx-nc__note"><Icon name="calendar-clock" size={14} /> For your available appointments on {timesText}: {plural(free, 'appointment')}.</p>}
                {audience && (
                  audience.lines.length === 0 ? (
                    <EmptyView icon="users" title="No one in this audience" body="Choose another audience, or build one." compact />
                  ) : (
                    <>
                      <PatientTable key={query} label={audience.name} lines={able} pick={{ excluded, onChange: (ids, exclude) => { setTouched(true); setExcluded((was) => { const next = new Set(was); ids.forEach((id) => (exclude ? next.add(id) : next.delete(id))); return next; }); } }} empty={{ title: 'No one here can get this campaign', body: 'See why under Excluded.' }} />
                      <ExcludedPanel manual={manual} auto={auto} onAddBack={(ids) => setExcluded((was) => new Set([...was].filter((id) => !ids.includes(id))))} />
                    </>
                  )
                )}
              </>
            )}

            {at === 1 && (
              <>
              <fieldset className="cx-nc__set">
                <legend>Send by</legend>
                <p className="cx-rv__muted">{from ? 'The follow-up goes the other way from their first message.' : 'Choose one or more. Each patient gets one message, not one of each.'}</p>
                <div className="cx-nc__ways">
                  {(['email', 'whatsapp', 'sms'] as const).filter((c) => !from || possible.includes(c)).map((c) => {
                    const can = possible.includes(c);
                    return <CheckboxInput key={c} label={CHANNEL[c].label} labelIcon={<Icon name={CHANNEL[c].icon} size={14} />} value={channels.includes(c)} isDisabled={!can} isReadOnly={!!from} description={can ? `${wayCost(c)} · can reach ${formatCount(allowed.filter((l) => l.reach.includes(c)).length)}` : 'Not set up yet'} onChange={(v) => setWay(c, v)} />;
                  })}
                </div>
                {channels.length === 0 ? <FieldStatus type="error" message="Choose at least one way to send it." /> : missed > 0 && <p className="cx-rv__muted cx-num">{plural(missed, 'patient')} can’t be reached this way, so they’re left out.</p>}
              </fieldset>
              <div className="cx-nc__msg">
                <div className="cx-nc__fields">
                  {ask ? (
                    <div className="cx-nc__kind"><PurposeTag purpose={purpose} ask={ask} /><p className="cx-rv__muted">{purposeWords(purpose, ask).help}</p></div>
                  ) : (
                  <RadioList label="What is it for?" value={purpose} onChange={change((v: string) => { setPicked(v as RecallPurpose); setEdited({}); })}>
                    <RadioListItem value="care" label={PURPOSE.care.label} isDisabled={!careOk} description={careOk ? 'For NHS and clinical care. Goes to everyone who hasn’t opted out.' : 'This is a private service with no due-back time, so it can only be a special offer.'} />
                    <RadioListItem value="offer" label={PURPOSE.offer.label} isDisabled={medicines} description={medicines ? 'This audience uses medicines data, so it can only be a health reminder.' : 'Goes only to patients who said yes to offers.'} />
                  </RadioList>
                  )}
                  <RadioList label="Template" value={tpl.id} onChange={change((v: string) => { setTplId(v); setEdited({}); })}>
                    {fits.map((t) => <RadioListItem key={t.id} value={t.id} label={t.name} description={t.help} />)}
                  </RadioList>
                  {channels.length > 0 && <Words words={words} locked={locked} ask={ask} channels={channels} split={split} tab={channels.includes(tab) ? tab : channels[0]} setTab={setTab} segments={segments} pence={textPence} smsError={smsError} tested={tested} onTest={(c) => setTested((t) => [...t, c])} onChange={(e) => { setTested([]); change(setEdited)(e); }} edited={edited} />}
                </div>
                {channels.length > 0 && (
                  <div className="cx-nc__preview">
                    <Preview r={r} channel={channels.includes(tab) ? tab : channels[0]} words={words} serviceId={serviceId} purpose={purpose} times={timesText} ask={ask} />
                  </div>
                )}
              </div>
              </>
            )}

            {at === 2 && (
              <div className="cx-nc__fields">
                {!from && channels.length > 1 && (
                <fieldset className="cx-nc__set">
                  <legend>Which to try first</legend>
                  <p className="cx-rv__muted">Each patient gets one message, by the first way in this list that reaches them. You chose these under Message.</p>
                  <ol className="cx-nc__order">
                    {channels.map((c, i) => {
                      const move = (by: number) => change(setOrdered)(channels.map((x, k) => (k === i ? channels[i + by] : k === i + by ? c : x)));
                      return (
                        <li key={c}>
                          <span className="cx-nc__place cx-num" aria-hidden="true">{i + 1}</span>
                          <span className="cx-nc__way"><strong className="cx-rv__ch"><Icon name={CHANNEL[c].icon} size={14} />{CHANNEL[c].label}</strong><span className="cx-rv__muted cx-num">{wayCost(c)} · {formatCount(countByChannel(going, channels)[c])} go this way</span></span>
                          <span className="cx-nc__moves">
                            <Button label={`Try ${CHANNEL[c].label} earlier`} isIconOnly variant="ghost" size="sm" isDisabled={i === 0} icon={<Icon name="arrow-small-up" size={16} />} onClick={() => move(-1)} />
                            <Button label={`Try ${CHANNEL[c].label} later`} isIconOnly variant="ghost" size="sm" isDisabled={i === channels.length - 1} icon={<Icon name="arrow-small-down" size={16} />} onClick={() => move(1)} />
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                </fieldset>
                )}

                <RadioList label="When to send" value={w} onChange={change((v: string) => setWhen(v as typeof when))}>
                  <RadioListItem value="now" label="Send now" description={ask ? ASKS[ask].now : 'Goes as soon as you send it'} />
                  {canAuto ? <RadioListItem value="auto" label="Send automatically as people become eligible" description={`Each day at ${AUTO_AT}, to the audience as it stands. Waits while there are fewer than ${AUTO_MIN_SLOTS} available appointments`} /> : null}
                  <RadioListItem value="date" label="On a date" />
                </RadioList>
                {w === 'date' && (
                  <div className="cx-inv__date">
                    <DateInput label="Date" value={date as never} onChange={(v) => { if (v) change(setDate)(String(v)); }} />
                    <Selector label="Time" value={time} onChange={change(setTime)} options={TIMES.map((t) => ({ value: t, label: t }))} />
                  </div>
                )}
                {quiet && <p className="cx-rv__muted">Some messages will wait until {settings.quiet.to}.</p>}
                {canPace && <CheckboxInput label="Spread over your available appointments" description={`${formatCount(free)} go first, one for each available appointment. The other ${formatCount(total - free)} go as more open up.`} value={pace} onChange={change(setPace)} />}
                {from ? (
                  <p className="cx-rv__muted">This is their second and last message for this campaign. After it, they get no other campaign for a while.</p>
                ) : (
                  <CheckboxInput label={`If they don’t ${ask ? 'reply' : 'book'} in 3 days, one more try`} description={`${channels.length > 1 ? 'A different way from the first, where we can.' : 'The same way as the first, because you chose only one.'} Then it stops, with no other campaign for a while.`} value={followUp} onChange={change(setFollowUp)} />
                )}
                <div className="cx-nc__budget">
                  <StatusMark tone={over ? 'warn' : 'pass'} label={over ? 'Over budget' : 'Within budget'} />
                  <p className="cx-num">
                    {budget === null ? `No monthly budget set. ${formatMoney(spent)} spent this month.` : over ? `This would take the month to ${formatMoney(spent + allCost)}, over your ${formatMoney(budget)} budget, so it needs approval.` : `Within your monthly budget: ${formatMoney(spent)} spent, and this adds up to ${formatMoney(allCost)}, of ${formatMoney(budget)}.`}
                  </p>
                </div>
                {free === 0 && !ask && <Banner status="warning" title="No available appointments in the next 14 days" description="Add hours first, so patients can book." endContent={<Button label="Add hours" variant="secondary" size="sm" href="/pm/appointments?view=rota" />} />}
              </div>
            )}

            {at === 3 && (
              <div className="cx-nc__fields">
                <ul className="cx-nc__checks">
                  <Check ok={!problems[0]} title={audience ? `${plural(total, 'patient')} in ${audience.name}` : 'No audience chosen'} text={audience ? `${manual.length ? `${formatCount(manual.length)} excluded by you, ` : ''}${formatCount(auto.length)} excluded automatically: opted out, died, no contact details, or contacted recently.` : 'Choose who it goes to.'} onEdit={() => go(0)} what="audience" />
                  <Check ok={!problems[1]} title={`${tpl.name} (${purposeWords(purpose, ask).label.toLowerCase()})`} text={problems[1] ?? `${channels.includes('whatsapp') ? 'WhatsApp has approved this wording. ' : ''}${ask ? ASKS[ask].linkWorks : `The booking link opens ${service?.name ?? 'the service'} in ConX and only offers available appointments.`}`} onEdit={() => go(1)} what="message" />
                  <Check ok={!problems[2]} title={`${channels.length ? channelWords(channels, channels).replace(/^./, (c) => c.toUpperCase()) : 'No channel'}, ${w === 'now' ? 'now' : w === 'auto' ? `every day at ${AUTO_AT}` : fmtDayTime(`${date}T${time}:00`)}`} text={problems[2] ?? (paced ? `${formatCount(n)} go first, one for each available appointment, then the other ${formatCount(total - n)} as more open up.` : ask ? 'No appointment is needed.' : `${plural(free, 'available appointment')}${times ? ' at these times' : ' in the next 14 days'}.`)} onEdit={() => go(2)} what="timing" />
                  <Check ok title={`One message each, ${from ? 'their last for this campaign' : followUp ? `and one more try if they don’t ${ask ? 'reply' : 'book'}` : 'with no follow-up'}`} text={`After that, no one gets another campaign for a while.`} />
                  <Check ok={!over} warn title={`Up to ${formatMoney(allCost)}`} text={budget === null ? 'No monthly budget is set.' : over ? `Over your ${formatMoney(budget)} monthly budget, so it needs approval.` : `Within your ${formatMoney(budget)} monthly budget.`} />
                </ul>
                {problem ? <Banner status="warning" title={problem} /> : why ? <Banner status="info" title={`${why}, so it needs approval`} description="It waits on Campaigns overview until a manager approves it. Nothing is sent until then." /> : null}
              </div>
            )}
          </section>

          <div className="cx-nc__foot">
            <Button label="Save as draft" variant="ghost" onClick={saveDraft} isDisabled={!audience} />
            <span />
            {at > 0 && <Button label="Back" variant="secondary" onClick={() => go(at - 1)} />}
            {at < 3 ? (
              <>
                {at < 2 && <Button label="Skip to review" variant="secondary" onClick={() => go(3)} isDisabled={!audience || !!problems[0]} />}
                <Button label={`Next: ${STEPS[at + 1].label.toLowerCase()}`} variant="primary" onClick={() => go(at + 1)} isDisabled={at === 0 && !!problems[0]} />
              </>
            ) : (
              <Button label={sendLabel} variant="primary" icon={<Icon name="paper-plane" size={14} />} onClick={send} isDisabled={!!problem} />
            )}
          </div>
        </div>

        <aside className="cx-pt__card cx-nc__sum" aria-label="Summary">
          <p className="cx-nc__total" aria-live="polite">
            <span>Estimated recipients</span>
            <strong className="cx-num">{formatCount(total)}</strong>
            {paced && <span className="cx-num">{formatCount(n)} first, then as appointments open up</span>}
          </p>
          <MetadataList aria-label="Campaign summary" label={{ position: 'start', width: 92 }}>
            {!ask && <MetadataListItem label="Books">{service?.name ?? 'Not chosen'}</MetadataListItem>}
            <MetadataListItem label="Audience">{audience ? audience.name : 'Not chosen'}</MetadataListItem>
            {audience && <MetadataListItem label="Type"><PurposeTag purpose={purpose} ask={ask} /></MetadataListItem>}
            {channels.map((c) => <MetadataListItem key={c} label={CHANNEL[c].label}><span className="cx-num">{formatCount(countByChannel(going, channels)[c])}</span></MetadataListItem>)}
            <MetadataListItem label="Cost"><span className="cx-num">Up to {formatMoney(allCost)}</span></MetadataListItem>
            {!ask && <MetadataListItem label="Available"><span className="cx-num">{plural(free, 'appointment')}{times ? '' : ', next 14 days'}</span></MetadataListItem>}
          </MetadataList>
          <p className="cx-rv__muted">Opted-out and deceased patients are excluded automatically.</p>
        </aside>
      </div>
      <footer className="cx-pt__footer"><SampleDataNote><span>Sample data for design review. All names and figures are made up.</span></SampleDataNote></footer>

      <Modal
        isOpen={blocker.state === 'blocked'}
        onClose={() => blocker.reset?.()}
        title="Leave without sending?"
        width={440}
        footer={
          <>
            <Button label="Leave" variant="secondary" onClick={() => blocker.proceed?.()} />
            {audience && <Button label="Save as draft" variant="secondary" onClick={() => { save('draft'); campaignToast('Draft saved. Nothing has been sent.'); blocker.proceed?.(); }} />}
            <Button label="Keep editing" variant="primary" onClick={() => blocker.reset?.()} />
          </>
        }
      >
        <p>Save it as a draft to finish later. Nothing has been sent.</p>
      </Modal>
    </div>
  );
}

/** The service patients will book. It travels with the booking link, so nobody has to ask what they came for. */
function ServicePicker({ r, value, fixed, onPick }: { r: Recall; value: string | null; fixed: boolean; onPick: (id: string) => void }) {
  const on = (r.services ?? []).filter((s) => s.offered || s.id === value).sort((a, b) => a.name.localeCompare(b.name));
  const group = (funding: 'nhs' | 'private') => on.filter((s) => s.funding === funding).map((s) => ({ value: s.id, label: s.name }));
  return (
    <div className="cx-nc__pick cx-nc__pick--one">
      <Selector
        label="Which service will they book?"
        placeholder="Search for a service"
        hasSearch
        isDisabled={fixed}
        value={value ?? ''}
        onChange={onPick}
        options={[
          { type: 'section', title: 'NHS services', options: group('nhs') },
          { type: 'section', title: 'Private services', options: group('private') },
        ]}
      />
      <p className="cx-rv__muted cx-nc__why">{fixed ? 'A follow-up is always for the same service as the first message.' : 'The booking link opens this service in ConX. The appointment and the consultation are then set to it, so the clinician can see what the patient came for.'}</p>
    </div>
  );
}

/** Every audience in one searchable list, or build a new one. */
function AudiencePicker({ r, audience, onPick }: { r: Recall; audience: Audience | null; onPick: (a: Audience) => void }) {
  const { edits } = useRecallChanges();
  const all = useMemo(
    () => [...r.rows.filter((o) => o.offered).map((o) => eligibilityAudience(r, o)), ...r.data!.lists.filter((l) => !l.archived && l.questions.length).map((l) => customAudience(r, l, edits[l.id]))],
    [r.rows, r.data, edits], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const text = (a: Audience) => `${a.name} · ${formatCount(a.lines.length)} eligible, ${formatCount(canReach(a).length)} can be reached`;
  const picked = audience?.kind === 'picked';
  return (
    <div className="cx-nc__pick">
      {picked ? (
        <p className="cx-nc__who"><strong>{audience.name}</strong><span className="cx-rv__muted">{audience.criteria}</span></p>
      ) : (
        <Selector
          label="Who is it for?"
          placeholder="Choose an audience"
          hasSearch
          value={audience?.id ?? ''}
          onChange={(id: string) => { const a = all.find((x) => x.id === id); if (a) onPick(a); }}
          options={[
            { type: 'section', title: 'Eligibility, from your services', options: all.filter((a) => a.kind === 'eligibility').map((a) => ({ value: a.id, label: text(a) })) },
            { type: 'section', title: 'Custom, built by you', options: all.filter((a) => a.kind === 'custom').map((a) => ({ value: a.id, label: text(a) })) },
          ]}
        />
      )}
      {!picked && <Button label="Build a new one" variant="secondary" icon={<Icon name="plus" size={13} />} href="/pm/campaigns/audiences/new" />}
      {audience && !picked && <p className="cx-rv__muted cx-nc__why">Eligible because: {audience.criteria.replace(/^./, (c) => c.toLowerCase())}. Updates itself until you send.</p>}
    </div>
  );
}

type WordsProps = {
  words: Templates; locked: boolean; ask: Ask | null; channels: RecallChannel[]; split: Record<RecallChannel, number>; tab: RecallChannel; setTab: (c: RecallChannel) => void; segments: number; pence: number; smsError?: string;
  tested: RecallChannel[]; onTest: (c: RecallChannel) => void; edited: { sms?: string; email?: Partial<EmailWords> }; onChange: (e: { sms?: string; email?: Partial<EmailWords> }) => void;
};

/** The wording for each channel. Email and text can be edited; WhatsApp wording is approved by WhatsApp. */
function Words({ words, locked, ask, channels, tab, setTab, segments, pence, smsError, tested, onTest, edited, onChange }: WordsProps) {
  const { track, insert } = useInsertField();
  const boxes = tab === 'email' ? ['subject', 'heading', 'body'] : ['sms'];
  const add = (f: string) => {
    const { key, value } = insert(f, tab === 'email' ? 'body' : 'sms', (k) => (!boxes.includes(k) ? undefined : k === 'sms' ? words.sms.body : words.email[k as keyof EmailWords]));
    onChange(key === 'sms' ? { ...edited, sms: value } : { ...edited, email: { ...edited.email, [key]: value } });
  };
  const sentTest = tested.includes(tab);
  const wrong = (tab === 'sms' && !!smsError) || (tab === 'email' && (Object.keys(EMAIL_LIMITS) as (keyof EmailWords)[]).some((k) => !words.email[k].trim() || words.email[k].length > EMAIL_LIMITS[k]));
  return (
    <section className="cx-nc__words" aria-labelledby="nc-words">
      <div className="cx-nc__wordshead">
        <h3 id="nc-words" className="cx-inv__h">Wording</h3>
        <Button label={sentTest ? 'Test sent to you' : 'Send a test to me'} variant="secondary" size="sm" isDisabled={sentTest || wrong} icon={<Icon name={sentTest ? 'check' : 'paper-plane'} size={13} />} onClick={() => onTest(tab)} />
      </div>
      {channels.length > 1 && (
        <SegmentedControl label="Wording for" value={tab} onChange={(v) => setTab(v as RecallChannel)}>
          {channels.map((c) => <SegmentedControlItem key={c} value={c} label={CHANNEL[c].label} icon={<Icon name={CHANNEL[c].icon} size={14} />} />)}
        </SegmentedControl>
      )}
      {tab === 'email' && (
        <div className="cx-inv__email">
          {([['subject', 'Subject'], ['heading', 'Heading'], ['body', 'Email text'], ['button', 'Button']] as [keyof EmailWords, string][]).map(([k, label]) => {
            const v = words.email[k];
            const status = errorStatus(!v.trim() ? 'Fill this in.' : v.length > EMAIL_LIMITS[k] ? `${v.length} of ${EMAIL_LIMITS[k]} characters. Make it shorter.` : badFields(v).length ? `${badFields(v)[0]} isn’t something we can fill in. Use the details under the message.` : undefined);
            const set = (t: string) => onChange({ ...edited, email: { ...edited.email, [k]: t } });
            return k === 'body' ? <TextArea key={k} label={label} rows={7} value={v} isDisabled={locked} status={status} onBlur={track(k)} onChange={set} /> : <TextInput key={k} label={label} value={v} isDisabled={locked} status={status} onBlur={track(k)} onChange={set} />;
          })}
        </div>
      )}
      {tab === 'whatsapp' && <p className="cx-rv__muted">WhatsApp only sends wording it has approved, so this can’t be edited. Choose another template to change it. It goes to patients who said WhatsApp is fine.</p>}
      {tab === 'sms' && <TextArea label="Text message" rows={5} value={words.sms.body} isDisabled={locked} status={locked ? undefined : errorStatus(smsError)} onBlur={track('sms')} onChange={(v) => onChange({ ...edited, sms: v })} />}
      {tab === 'sms' && segments > 1 && <p className="cx-rv__muted">This is long, so each text counts as {segments} ({pence}p a patient).</p>}
      {locked && <p className="cx-inv__lock"><Icon name="lock" size={14} /> Wording is kept private for this service.</p>}
      {!locked && tab !== 'whatsapp' && (
        <MergeFields fields={['patient first name', ...(ask ? [] : ['next available times']), ...(tab === 'sms' ? ['booking link'] : [])]} onAdd={add} example="Each patient sees their own: {{patient first name}} becomes Margaret." />
      )}
    </section>
  );
}

/** What the patient sees on one channel. */
export function Preview({ r, channel, words, serviceId, purpose, times, ask }: { r: Recall; channel: RecallChannel; words: Templates; serviceId: string | null; purpose: RecallPurpose; times?: string; ask?: Ask | null }) {
  const o = serviceFacts(r, serviceId);
  return (
    <MessagePreview
      key={channel}
      channel={channel}
      templates={words}
      values={{ firstName: 'Margaret', pharmacy: 'Riverside Pharmacy', service: plainService(o?.name ?? 'appointment'), price: o ? formatMoney(o.price) : undefined, nextTimes: times, nextFree: times }}
      who={{ label: 'Margaret A., 71', fullName: 'Margaret Allen' }}
      senderName={r.settings?.senderName ?? 'Riverside'}
      purpose={purpose}
      nhs={o?.funding === 'nhs'}
      ask={ask}
    />
  );
}

function Check({ ok, warn, title, text, onEdit, what }: { ok: boolean; warn?: boolean; title: ReactNode; text: ReactNode; onEdit?: () => void; what?: string }) {
  return (
    <li>
      <StatusMark tone={ok ? 'pass' : warn ? 'warn' : 'fail'} label={ok ? 'Ready' : 'Needs a look'} />
      <p><strong className="cx-num">{title}</strong><span className="cx-rv__muted cx-num">{text}</span></p>
      {onEdit && <Button label="Change" aria-label={`Change ${what}`} variant="ghost" size="sm" onClick={onEdit} />}
    </li>
  );
}
