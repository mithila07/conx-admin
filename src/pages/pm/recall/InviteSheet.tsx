import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Collapsible } from '@astryxdesign/core/Collapsible';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { DateInput } from '@astryxdesign/core/DateInput';
import { Drawer, DrawerHeader } from '@astryxdesign/core/Drawer';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { RadioList, RadioListItem } from '@astryxdesign/core/RadioList';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Selector } from '@astryxdesign/core/Selector';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import type { RecallCampaign, RecallChannel, RecallPurpose } from '../../../types/contract';
import { errorStatus } from '../../../components/astryx/status';
import { Toast } from '../../../components/patients/bits';
import { ChoiceCards } from '../../../components/ui/ChoiceCards';
import { Icon } from '../../../components/ui/Icon';
import { ErrorView, LoadingRegion, Skeleton } from '../../../components/ui/States';
import { recallActive } from '../../../lib/addons';
import { formatCount, formatMoney, plural } from '../../../lib/format';
import { closeInvite, recallToast, useInviteSheet } from '../../../lib/inviteSheet';
import { APPROVAL_OVER, AUTO_AT, AUTO_MIN_SLOTS, CHANNEL, EMAIL_LIMITS, badFields, canSendInvites, channelWords, costOf, SICK_NOTES_WORDS, defaultTemplates, inOrder, inQuietHours, isSensitive, liveFor, logRecall, patchCampaign, plainService, readinessWord, readyFor, saveCampaign, sentWords, smsSegments, spentThisMonth, splitByChannel, thisWeek, whatsappOn, whatsappWordings, type EmailWords, type Templates } from '../../../lib/recall';
import { countList, sentence, serviceOf } from '../../../lib/recallLists';
import { TIMES } from '../../../lib/settings';
import { MessagePreview } from './MessagePreview';
import { PurposeTag, firstName, fmtDay, fmtDayTime, useRecallFor, type Recall } from './shared';

const ME = 'Aisha Patel';
const SOURCES: Record<string, string> = { 'due-back': 'patients due back', lapsed: 'patients not seen for a while', rebook: 'patients who missed an appointment' };
const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Mounted once in the pharmacy manager layout: the sheet, over any page, and its toast. */
export function InviteSheet({ branchId }: { branchId: string }) {
  const { query, toast } = useInviteSheet();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const close = (t?: string) => {
    closeInvite(t);
    if (pathname.endsWith('/invites/new')) navigate('/pm/recall/invites');
  };
  return (
    <>
      {query !== null && recallActive() && <SheetBody key={query} branchId={branchId} query={query} onClose={close} />}
      <Toast toast={toast ? { text: toast } : null} onDone={() => recallToast(null)} />
    </>
  );
}

function SheetBody({ branchId, query, onClose }: { branchId: string; query: string; onClose: (toast?: string) => void }) {
  const r = useRecallFor(branchId);
  const params = useMemo(() => new URLSearchParams(query), [query]);
  const review = r.data?.campaigns.find((c) => c.id === params.get('review'));
  const ready = r.data && r.settings && r.services;
  const title = params.get('review') ? 'Check this campaign' : 'Invite patients';
  const [asking, setAsking] = useState(false);
  const [touched, setTouched] = useState(false);
  const tryClose = () => (touched && !asking ? setAsking(true) : onClose());
  return (
    <Drawer isOpen onOpenChange={(o) => !o && tryClose()} side="end" width={760} label={title} padding={0}>
      <div className="cx-rv cx-inv">
        <DrawerHeader title={title} onOpenChange={(o) => !o && tryClose()} hasDivider />
        {r.state === 'error' ? (
          <div className="cx-inv__body">
            <ErrorView what="Recall" onRetry={r.retry} />
          </div>
        ) : !ready ? (
          <div className="cx-inv__body">
            <LoadingRegion label="the campaign">
              <Skeleton width="40%" height={20} />
              <Skeleton height={120} />
              <Skeleton height={120} />
            </LoadingRegion>
          </div>
        ) : review ? (
          <ReviewForm r={r} c={review} onClose={onClose} />
        ) : (
          <InviteForm r={r} params={params} onClose={onClose} onTouch={() => setTouched(true)} asking={asking} onKeep={() => setAsking(false)} />
        )}
      </div>
    </Drawer>
  );
}

/** The words a saved invite uses: its own, or the standard ones for its service. */
function wordsFor(r: Recall, c: Pick<RecallCampaign, 'serviceId' | 'purpose' | 'words'>): Templates {
  const o = r.rows.find((x) => x.serviceId === c.serviceId);
  const t = defaultTemplates(c.purpose, plainService(o?.name ?? 'appointment'), o?.kind, { isPrivate: isSensitive(c.serviceId) });
  return c.words ? { sms: { body: c.words.sms }, whatsapp: { body: c.words.whatsapp ?? t.whatsapp.body }, email: c.words.email } : t;
}

/** One channel, or a choice of them when it isn't already picked above. */
function Preview({ r, channels, templates, serviceId, purpose, times }: { r: Recall; channels: RecallChannel[]; templates: Templates; serviceId: string | null; purpose: RecallPurpose; times?: string }) {
  const [picked, setChannel] = useState<RecallChannel>(channels[0]);
  const channel = channels.includes(picked) ? picked : channels[0];
  const o = r.rows.find((x) => x.serviceId === serviceId);
  return (
    <div className="cx-inv__preview">
      {channels.length > 1 && (
        <SegmentedControl label="Preview" value={channel} onChange={(v) => setChannel(v as RecallChannel)}>
          {channels.map((c) => <SegmentedControlItem key={c} value={c} label={CHANNEL[c].label} />)}
        </SegmentedControl>
      )}
      <MessagePreview
        channel={channel}
        templates={templates}
        values={{ firstName: 'Margaret', pharmacy: 'Riverside Pharmacy', service: plainService(o?.name ?? 'appointment'), price: o ? formatMoney(o.price) : undefined, nextTimes: times }}
        who={{ label: 'Margaret A., 71', fullName: 'Margaret Allen' }}
        senderName={r.settings?.senderName ?? 'Riverside'}
        purpose={purpose}
        nhs={o?.funding === 'nhs'}
      />
    </div>
  );
}

function InviteForm({ r, params, onClose, onTouch, asking, onKeep }: { r: Recall; params: URLSearchParams; onClose: (toast?: string) => void; onTouch: () => void; asking: boolean; onKeep: () => void }) {
  const data = r.data!;
  const settings = r.settings!;
  const navigate = useNavigate();
  const draftOf = data.campaigns.find((c) => c.id === params.get('draft'));
  const from = data.campaigns.find((c) => c.id === params.get('from'));
  const source = params.get('source');
  const sickNotes = source === 'sick-notes';
  const sourceCount = Number(params.get('count')) || 0;
  const timesParam = params.get('times');
  const [days, windowName] = (timesParam ?? '').split(':');
  const timesText = days ? `${days.split(',').map((d) => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })).join(' and ')}${windowName ? ` in the ${windowName}` : ''}` : undefined;

  const offered = r.rows.filter((o) => o.offered);
  const lists = data.lists.filter((l) => !l.archived);
  const [who, setWho] = useState<'service' | 'list'>(params.get('list') || draftOf?.listId ? 'list' : 'service');
  const [serviceId, setServiceId] = useState<string | null>(params.get('service') ?? draftOf?.serviceId ?? from?.serviceId ?? null);
  const [listId, setListId] = useState<string | null>(params.get('list') ?? draftOf?.listId ?? null);
  const preset = !!(params.get('service') || params.get('list') || from || draftOf || (source && (sourceCount || sickNotes)));
  const [collapsed, setCollapsed] = useState(preset);
  const [showAll, setShowAll] = useState(false);
  const [pace, setPace] = useState(true);
  const [when, setWhen] = useState<'now' | 'auto' | 'date'>('now');
  const tomorrow = new Date(r.now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const [date, setDate] = useState(isoDay(tomorrow));
  const [time, setTime] = useState(AUTO_AT);
  const [followUp, setFollowUp] = useState(true);
  const [preview, setPreview] = useState(false);
  const [tab, setTab] = useState<RecallChannel>('email');
  const [tested, setTested] = useState<RecallChannel[]>([]);

  /* ---------- Who ---------- */
  const row = who === 'service' ? r.rows.find((o) => o.serviceId === serviceId) : undefined;
  const list = who === 'list' ? lists.find((l) => l.id === listId) : undefined;
  // Sick notes go to everyone who said yes to offers: never a list picked by health
  const count = list ? countList(list.questions, list.purpose, data) : sickNotes ? countList([], 'offer', data) : null;
  const bookFor = list ? r.rows.find((o) => o.serviceId === serviceOf(list.questions) && o.offered) : row;
  const msgService = bookFor?.serviceId ?? (from ? from.serviceId : null);
  const purpose: RecallPurpose = from?.purpose ?? list?.purpose ?? row?.purpose ?? (source === 'lapsed' || sickNotes ? 'offer' : 'care');
  const unbooked = from ? from.sent - from.booked : 0;
  const total = from ? Math.max(0, unbooked - from.answers.notForMe - from.answers.walkIn) : sickNotes ? count!.reachable : source ? Math.round(sourceCount * 0.92) : list ? count!.reachable : (row?.canInvite ?? 0);
  const leftOut = from
    ? [{ label: 'Said not for me', n: from.answers.notForMe }, { label: 'Will walk in', n: from.answers.walkIn }].filter((x) => x.n > 0)
    : source && !sickNotes
      ? [{ label: 'No mobile or email', n: sourceCount - total }].filter((x) => x.n > 0)
      : count
        ? [{ label: purpose === 'offer' ? 'Haven’t said yes to offers, or no mobile or email' : 'Opted out, or no mobile or email', n: count.none }].filter((x) => x.n > 0)
        : (row?.leftOut ?? []);
  const out = leftOut.reduce((n, x) => n + x.n, 0);
  // Sick notes are asked for online, so they take no appointments
  const free = sickNotes ? total : timesParam && sourceCount ? sourceCount : (bookFor?.freeSlots.fortnight ?? (from?.serviceId ? (r.rows.find((o) => o.serviceId === from.serviceId)?.freeSlots.fortnight ?? 0) : data.freeSlots.fortnight));
  const chosen = !!(from || source || list || row);
  const canPace = total > free;
  const n = canPace && pace ? free : total;
  const other: RecallChannel | undefined = from ? (from.channels.includes('email') ? 'sms' : 'email') : undefined;
  const split = splitByChannel(n, data.reach, other);
  const channels: RecallChannel[] = other ? [other] : whatsappOn(settings) ? ['email', 'whatsapp', 'sms'] : ['email', 'sms'];
  const on = channels.includes(tab) ? tab : channels[0];
  const canAuto = !!row && !timesParam && !from && !source;
  const w = canAuto ? when : when === 'auto' ? 'now' : when;

  /* ---------- Message ---------- */
  const locked = isSensitive(msgService);
  const word = plainService(bookFor?.name ?? r.rows.find((o) => o.serviceId === msgService)?.name ?? 'appointment');
  const kind = bookFor?.kind;
  const standard = useMemo(() => {
    if (draftOf?.words) return { ...defaultTemplates(purpose, word), sms: { body: draftOf.words.sms }, email: draftOf.words.email };
    const raw = sickNotes ? SICK_NOTES_WORDS : defaultTemplates(purpose, word, kind, { isPrivate: locked, again: !!from && !locked });
    // Only the patient's name, free times and booking link stay as blanks: the rest reads as the patient will see it
    const fill = (s: string) => s.replace(/\{service\}/g, word).replace(/\{pharmacy\}/g, 'Riverside Pharmacy').replace(/\{price\}/g, formatMoney(bookFor?.price ?? 0));
    const email = Object.fromEntries(Object.entries(raw.email).map(([k, s]) => [k, fill(s)])) as EmailWords;
    const t = { ...raw, sms: { body: fill(raw.sms.body) }, email };
    return timesParam && !locked ? { ...t, sms: { body: t.sms.body.replace('Book a time that suits you:', 'Next free: {next free times}. Book:') } } : t;
  }, [purpose, word, kind, locked, from, timesParam, draftOf, bookFor?.price, sickNotes]);
  const wordings = (sickNotes ? [{ id: 'standard', label: 'Sick notes awareness', body: SICK_NOTES_WORDS.whatsapp.body }] : whatsappWordings(purpose, word, kind, { isPrivate: locked, again: !!from })).map((x) => ({ ...x, body: x.body.replace(/\{pharmacy\}/g, 'Riverside Pharmacy') }));
  const [waId, setWaId] = useState(timesParam ? 'times' : 'standard');
  const wording = wordings.find((x) => x.id === waId) ?? wordings[0];
  const [edited, setEdited] = useState<{ sms?: string; email?: Partial<EmailWords> }>({});
  const templates: Templates = locked ? { ...standard, whatsapp: { body: wording.body } } : { whatsapp: { body: wording.body }, sms: { body: edited.sms ?? standard.sms.body }, email: { ...standard.email, ...edited.email } };
  const sms = templates.sms.body;
  const bad = badFields(sms);
  const smsError = !sms.trim() ? 'Write a message.' : bad.length ? `{${bad[0]}} isn’t something we can fill in. Use the Insert buttons.` : !sms.includes('{booking link}') ? 'Add the booking link, or patients can’t book.' : undefined;
  const emailBad = (Object.keys(EMAIL_LIMITS) as (keyof EmailWords)[]).find((k) => !templates.email[k].trim() || templates.email[k].length > EMAIL_LIMITS[k] || badFields(templates.email[k]).length > 0);
  const { segments } = smsSegments(sms);

  /* ---------- Cost and checks ---------- */
  const costs = costOf(split, settings.pricePence, segments);
  const cost = costs.total;
  const textPence = settings.pricePence.sms * segments;
  const spent = spentThisMonth(data.campaigns, r.now);
  const budget = settings.spendCapGbp;
  const over = budget !== null && spent + cost > budget;
  const quiet = split.sms + split.whatsapp > 0 && (w === 'date' ? inQuietHours(time, settings.quiet) : w === 'now' && inQuietHours(`${String(r.now.getHours()).padStart(2, '0')}:${String(r.now.getMinutes()).padStart(2, '0')}`, settings.quiet));
  const past = w === 'date' && new Date(`${date}T${time}:00`) <= r.now;
  const why = !canSendInvites() ? 'You don’t have “Send invites” permission' : n > APPROVAL_OVER ? `More than ${APPROVAL_OVER} patients` : over ? 'Over this month’s budget' : null;
  const already = row && w === 'auto' ? data.campaigns.find((c) => c.serviceId === row.serviceId && c.status === 'always-on') : undefined;
  const problem = !chosen ? 'Choose who to invite.' : total === 0 ? 'No one can be invited right now.' : free === 0 ? 'There are no available appointments in the next 14 days. Add hours first.' : ((channels.includes('sms') ? smsError && `Text: ${smsError}` : null) ?? (channels.includes('email') && emailBad ? 'Check the email wording.' : past ? 'Choose a time that hasn’t passed.' : already ? 'This service is already sending automatically.' : null));

  const insert = (f: string) => {
    onTouch();
    setEdited((e) => (on === 'email' ? { ...e, email: { ...e.email, body: `${(e.email?.body ?? standard.email.body).trimEnd()} {${f}}` } } : { ...e, sms: `${(e.sms ?? standard.sms.body).trimEnd()} {${f}}` }));
  };
  const name = sickNotes ? 'Sick notes awareness' : from ? `${from.name}, follow-up` : list ? list.name : source ? `Rebook and due back, ${fmtDay(r.now.toISOString())}` : (row?.name ?? 'Campaign');

  const save = (status: RecallCampaign['status'], approval?: RecallCampaign['approval']) => {
    const id = draftOf?.id ?? `i-${Date.now()}`;
    const at = w === 'date' ? `${date}T${time}:00` : r.now.toISOString();
    const sent = status === 'sending' ? n : 0;
    const part = (c: RecallChannel) => ({ channel: c, sent: sent ? split[c] : 0, delivered: 0, tapped: 0, booked: 0, spentGbp: sent ? costs[c] : 0 });
    saveCampaign({
      id, name, serviceId: from?.serviceId ?? row?.serviceId ?? null, listId: list?.id ?? null, slotsFor: sickNotes ? null : Math.min(n, free), purpose, status, approval, channels,
      words: { sms, whatsapp: templates.whatsapp.body, email: templates.email },
      when: w === 'auto' ? { kind: 'always-on', daysBeforeDue: 7 } : { kind: 'once', at },
      reminderIfNotBookedDays: !from && followUp ? 3 : null, reminderBeforeAppointment: true, followedUp: !!from,
      createdAt: r.now.toISOString(), createdBy: ME, priceGbp: bookFor?.price ?? from?.priceGbp ?? 30, budgetMonthlyGbp: budget,
      sent, delivered: 0, opened: 0, tapped: 0, booked: 0, attended: 0, spentGbp: sent ? cost : 0,
      answers: { walkIn: 0, notForMe: 0 }, followUp: { notOpened: 0, notBooked: 0, notAttended: 0 }, within48hPct: null,
      byChannel: channels.map(part), weeks: sent ? [{ week: thisWeek(r.now).from, sent, booked: 0, attended: 0, spentGbp: cost }] : [], patients: [],
    });
    if (from && status !== 'draft') patchCampaign(from.id, { followedUp: true });
    if (sent) logRecall({ at: r.now.toISOString(), campaignId: id, text: `Sent ${plural(sent, 'invite')} (${firstName(ME)}): ${sentWords(split)}` });
    return id;
  };
  const send = () => {
    if (problem) return;
    if (why) {
      save('needs-approval', { by: ME, at: r.now.toISOString(), patients: n, reason: why });
      onClose('Asked for approval. Nothing is sent until it’s approved.');
    } else if (w === 'auto') {
      save('always-on');
      onClose(`On. Patients are invited each day at ${AUTO_AT} as they become ${row?.kind ?? 'due'}.`);
    } else if (w === 'date') {
      save('scheduled');
      onClose(`Set for ${fmtDayTime(`${date}T${time}:00`)}.`);
    } else {
      save('sending');
      onClose('Sending. You’ll see bookings on This week.');
    }
  };
  const draft = () => {
    save('draft');
    onClose('Draft saved. Nothing has been sent.');
  };

  const shown = showAll ? offered : offered.slice(0, 5);
  const intro = sickNotes
    ? 'Everyone who said yes to offers'
    : from
    ? `${plural(unbooked, 'patient')} who didn’t book from ${from.name}`
    : source
      ? `${plural(sourceCount, 'patient')}: ${SOURCES[source] ?? 'the ones you picked'}`
      : row
        ? `Patients ${readyFor(row.kind, row.name.replace(/^./, (c) => c.toLowerCase()))}`
        : list
          ? `Your list: ${list.name}`
          : '';

  return (
    <>
      <div className="cx-inv__body" onChange={onTouch}>
        <section aria-labelledby="sh-1">
          <h3 id="sh-1" className="cx-inv__h">Who</h3>
          {collapsed && chosen ? (
            <div className="cx-inv__picked">
              <p>
                <strong>{intro}</strong>
                {row && <span>{row.kind === 'eligible' ? 'Eligible' : 'Due'} because: {row.rule.replace(/^./, (c) => c.toLowerCase())}</span>}
                {timesText && <span>For your available appointments on {timesText}</span>}
              </p>
              {!from && !source && <Button label="Change" variant="secondary" size="sm" onClick={() => setCollapsed(false)} />}
            </div>
          ) : (
            <>
              <ChoiceCards
                label="Who are you inviting?"
                value={who}
                onChange={(v) => setWho(v as 'service' | 'list')}
                options={[
                  { id: 'service', label: 'Patients for a service', help: 'Most campaigns start here', icon: 'calendar-clock' },
                  { id: 'list', label: 'A list you saved', help: 'For anything else', icon: 'users-alt' },
                ]}
              />
              {who === 'service' ? (
                <>
                  <RadioList label="Service to invite them for" isLabelHidden value={serviceId ?? ''} onChange={(v) => { setServiceId(v); setEdited({}); onTouch(); }}>
                    {shown.map((o) => {
                      const live = liveFor(data.campaigns, o.serviceId);
                      return (
                        <RadioListItem
                          key={o.serviceId}
                          value={o.serviceId}
                          label={o.name}
                          description={`${readinessWord(o.kind, o.dueNow)}: ${o.rule.replace(/^./, (c) => c.toLowerCase())}`}
                          endContent={<span className="cx-inv__n cx-num">{live?.status === 'always-on' ? 'Sending automatically · ' : ''}<strong>{formatCount(o.canInvite)}</strong> can be invited · {o.freeSlots.fortnight} available appointments</span>}
                        />
                      );
                    })}
                  </RadioList>
                  {offered.length > 5 && <Button label={showAll ? 'Show fewer' : `Show ${offered.length - 5} more`} variant="ghost" size="sm" onClick={() => setShowAll(!showAll)} />}
                </>
              ) : (
                <>
                  {lists.length ? (
                    <RadioList label="Saved list" isLabelHidden value={listId ?? ''} onChange={(v) => { setListId(v); setEdited({}); onTouch(); }}>
                      {lists.map((l) => (
                        <RadioListItem key={l.id} value={l.id} label={l.name} description={`Patients who ${l.questions.map((q) => sentence(q, r.services)).join(', ')}`} endContent={<span className="cx-inv__n cx-num"><strong>{formatCount(countList(l.questions, l.purpose, data).count)}</strong> patients</span>} />
                      ))}
                    </RadioList>
                  ) : (
                    <p className="cx-rv__muted">Your saved lists will show here.</p>
                  )}
                  <Button label="Make a new list" variant="ghost" size="sm" icon={<Icon name="plus" size={13} />} onClick={() => { onClose(); navigate('/pm/recall/lists/new'); }} />
                </>
              )}
            </>
          )}

          {chosen && (
            <div className="cx-inv__result" aria-live="polite">
              <p className="cx-inv__can">
                <strong className="cx-num">{formatCount(total)}</strong> {total === 1 ? 'patient' : 'patients'} can be invited <PurposeTag purpose={purpose} />
              </p>
              {out > 0 && (
                <Collapsible defaultIsOpen={false} chevronPosition="start" trigger={<span className="cx-num">{formatCount(out)} left out: see why</span>}>
                  <MetadataList aria-label="Left out" label={{ position: 'start', width: 260 }}>
                    {leftOut.map((x) => (
                      <MetadataListItem key={x.label} label={x.label}><span className="cx-num">{formatCount(x.n)}</span></MetadataListItem>
                    ))}
                  </MetadataList>
                </Collapsible>
              )}
              {canPace && free > 0 && <CheckboxInput label={`Invite ${free} now (your available appointments), the rest as more open`} value={pace} onChange={(on) => { setPace(on); onTouch(); }} />}
              {free === 0 && (
                <p>
                  No available appointments in the next 14 days. <Button label="Add hours first" variant="secondary" size="sm" onClick={() => { onClose(); navigate('/pm/appointments?view=rota'); }} />
                </p>
              )}
            </div>
          )}
        </section>

        <section aria-labelledby="sh-2">
          <div className="cx-inv__hrow">
            <h3 id="sh-2" className="cx-inv__h">Message</h3>
            <Button label={preview ? 'Hide preview' : 'Preview on a phone'} variant="ghost" size="sm" icon={<Icon name="mobile-notch" size={14} />} onClick={() => setPreview(!preview)} />
          </div>
          <p className="cx-rv__muted">
            {other ? `Sent ${channelWords([other])}, because their first invite didn’t use it.` : `Each patient gets one message, the cheapest way that reaches them: ${channelWords(channels)}.`}
          </p>
          {channels.length > 1 && (
            <SegmentedControl label="Message for" value={on} onChange={(v) => setTab(v as RecallChannel)}>
              {channels.map((c) => <SegmentedControlItem key={c} value={c} label={chosen ? `${CHANNEL[c].label} (${split[c]})` : CHANNEL[c].label} />)}
            </SegmentedControl>
          )}
          {on === 'email' && (
            <div className="cx-inv__email">
              {([['subject', 'Subject'], ['heading', 'Heading'], ['body', 'Email text'], ['button', 'Button']] as [keyof EmailWords, string][]).map(([k, label]) => {
                const v = templates.email[k];
                const status = errorStatus(!v.trim() ? 'Fill this in.' : v.length > EMAIL_LIMITS[k] ? `${v.length} of ${EMAIL_LIMITS[k]} characters. Make it shorter.` : badFields(v).length ? `{${badFields(v)[0]}} isn’t something we can fill in.` : undefined);
                const set = (t: string) => { setEdited((e) => ({ ...e, email: { ...e.email, [k]: t } })); onTouch(); };
                return k === 'body' ? <TextArea key={k} label={label} rows={6} value={v} isDisabled={locked} status={status} onChange={set} /> : <TextInput key={k} label={label} value={v} isDisabled={locked} status={status} onChange={set} />;
              })}
            </div>
          )}
          {on === 'whatsapp' && (
            <>
              <RadioList label="Wording" description="WhatsApp only sends wording it has approved, so pick one." value={wording.id} onChange={(v) => { setWaId(v); onTouch(); }}>
                {wordings.map((x) => <RadioListItem key={x.id} value={x.id} label={x.label} description={x.body} />)}
              </RadioList>
              <p className="cx-rv__muted">Goes to patients who said WhatsApp is fine, with a “Choose a time” button.</p>
            </>
          )}
          {on === 'sms' && <TextArea label="Text message" rows={4} value={sms} isDisabled={locked} status={locked ? undefined : errorStatus(smsError)} onChange={(v) => { setEdited((e) => ({ ...e, sms: v })); onTouch(); }} />}
          {on === 'sms' && segments > 1 && <p className="cx-rv__muted">This is long, so each text counts as {segments} ({textPence}p a patient).</p>}
          {locked && <p className="cx-inv__lock"><Icon name="lock" size={14} /> Wording is kept private for this service.</p>}
          <div className="cx-inv__insert">
            {!locked && on !== 'whatsapp' && (
              <>
                <span>Insert:</span>
                <Button label="Patient’s name" variant="secondary" size="sm" onClick={() => insert('first name')} />
                {!sickNotes && <Button label="Next free times" variant="secondary" size="sm" onClick={() => insert('next free times')} />}
                {on === 'sms' && <Button label="Booking link" variant="secondary" size="sm" onClick={() => insert('booking link')} />}
              </>
            )}
            <Button label={tested.includes(on) ? 'Test sent to you' : 'Send me a test'} variant="ghost" size="sm" isDisabled={tested.includes(on) || (on === 'sms' && !!smsError) || (on === 'email' && !!emailBad)} icon={tested.includes(on) ? <Icon name="check" size={13} /> : undefined} onClick={() => setTested((t) => [...t, on])} />
          </div>
          {preview && <Preview key={on} r={r} channels={[on]} templates={templates} serviceId={msgService} purpose={purpose} times={timesText} />}
        </section>

        <section aria-labelledby="sh-3">
          <h3 id="sh-3" className="cx-inv__h">When</h3>
          <RadioList label="When to send" isLabelHidden value={w} onChange={(v) => { setWhen(v as typeof when); onTouch(); }}>
            <RadioListItem value="now" label="Send now" description={sickNotes ? 'Patients ask for a note online' : 'Spread so bookings fit your available appointments'} />
            {canAuto ? <RadioListItem value="auto" label={`Send automatically as people become ${row.kind}`} description={`Each day at ${AUTO_AT}. Waits while the service has fewer than ${AUTO_MIN_SLOTS} available appointments`} /> : null}
            <RadioListItem value="date" label="On a date" />
          </RadioList>
          {w === 'date' && (
            <div className="cx-inv__date">
              <DateInput label="Date" value={date as never} onChange={(v) => { if (v) setDate(String(v)); onTouch(); }} />
              <Selector label="Time" value={time} onChange={setTime} options={TIMES.map((t) => ({ value: t, label: t }))} />
            </div>
          )}
          {quiet && <p className="cx-rv__muted">Some messages will wait until {settings.quiet.to}.</p>}
          {from ? (
            <p className="cx-rv__muted">This is their second and last message for this campaign. After it, they get no other invite for {settings.coolOffDays} days.</p>
          ) : (
            <CheckboxInput label="If they don’t book in 3 days, one more try" description={`By text if we emailed, by email if we didn’t. Then it stops, with no other invite for ${settings.coolOffDays} days.`} value={followUp} onChange={(on) => { setFollowUp(on); onTouch(); }} />
          )}
        </section>

        <section className="cx-inv__cost" aria-label="Cost">
          <p>
            <strong className="cx-num">About {formatMoney(cost)} now</strong> <span className="cx-num">({[split.email > 0 && `${plural(split.email, 'email')} free`, split.whatsapp > 0 && `${split.whatsapp} by WhatsApp at ${settings.pricePence.whatsapp}p`, split.sms > 0 && `${plural(split.sms, 'text')} at ${textPence}p`].filter(Boolean).join(', ') || 'nothing to send yet'})</span>
          </p>
          <p className="cx-rv__muted cx-num">This month: {formatMoney(spent)}{budget !== null ? ` of your ${formatMoney(budget)} campaign budget` : ' spent on campaigns'}.</p>
        </section>
      </div>

      <div className="cx-inv__foot">
        {asking ? (
          <>
            <p role="alert">Close without sending?</p>
            <Button label="Keep editing" variant="ghost" onClick={onKeep} />
            {chosen && <Button label="Save draft" variant="secondary" onClick={draft} />}
            <Button label="Close" variant="primary" onClick={() => onClose()} />
          </>
        ) : (
          <>
            <p>{problem ?? (why ? `${why}, so it needs the manager’s OK.` : '')}</p>
            <Button label="Save draft" variant="secondary" onClick={draft} isDisabled={!chosen} />
            <Button label={why ? 'Ask for approval' : w === 'auto' ? 'Send automatically' : w === 'date' ? `Set for ${fmtDay(`${date}T12:00:00`)}` : `Send to ${plural(n, 'patient')}`} variant="primary" onClick={send} isDisabled={!!problem} />
          </>
        )}
      </div>
    </>
  );
}

/** F7: the manager checks someone else's invite, read only, then approves it or sends it back with a note. */
function ReviewForm({ r, c, onClose }: { r: Recall; c: RecallCampaign; onClose: (toast?: string) => void }) {
  const [back, setBack] = useState(false);
  const [note, setNote] = useState('');
  const [tried, setTried] = useState(false);
  const data = r.data!;
  const list = data.lists.find((l) => l.id === c.listId);
  const row = r.rows.find((o) => o.serviceId === c.serviceId);
  const patients = c.approval?.patients ?? 0;
  const split = splitByChannel(patients, data.reach.filter((x) => c.channels.includes(x.channel)), c.channels.length === 1 ? c.channels[0] : undefined);
  const words = wordsFor(r, c);
  const costs = costOf(split, r.settings!.pricePence, smsSegments(words.sms.body).segments);
  const cost = costs.total;
  const spent = spentThisMonth(data.campaigns, r.now);
  const free = c.serviceId ? (row?.freeSlots.fortnight ?? 0) : data.freeSlots.fortnight;
  const automatic = c.when.kind === 'always-on';
  const later = c.when.kind === 'once' && new Date(c.when.at) > r.now ? c.when.at : null;
  useEffect(() => {
    if (c.status !== 'needs-approval') onClose();
  }, [c.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const approve = () => {
    const part = (ch: RecallChannel) => ({ channel: ch, sent: split[ch], delivered: 0, tapped: 0, booked: 0, spentGbp: costs[ch] });
    const going = !automatic && !later;
    patchCampaign(c.id, {
      status: automatic ? 'always-on' : later ? 'scheduled' : 'sending',
      slotsFor: Math.min(patients, free),
      ...(going ? { sent: patients, spentGbp: cost, byChannel: c.channels.map(part), weeks: [{ week: thisWeek(r.now).from, sent: patients, booked: 0, attended: 0, spentGbp: cost }] } : {}),
    });
    logRecall({ at: r.now.toISOString(), campaignId: c.id, text: `Approved by ${firstName(ME)}${going ? `. Sent ${patients} invites: ${sentWords(split)}` : ''}` });
    onClose('Approved. You’ll see bookings on This week.');
  };
  const sendBack = () => {
    setTried(true);
    if (!note.trim()) return;
    patchCampaign(c.id, { status: 'draft', approval: { ...c.approval!, note: note.trim() } });
    logRecall({ at: r.now.toISOString(), campaignId: c.id, text: `Sent back to ${firstName(c.createdBy)} with a note` });
    onClose(`Sent back to ${firstName(c.createdBy)}. Nothing was sent.`);
  };
  return (
    <>
      <div className="cx-inv__body">
        <Banner status="info" title={`${c.createdBy} is asking you to approve this`} description={`${c.approval?.reason ?? 'Needs your OK'}. Asked ${fmtDayTime(c.approval?.at ?? c.createdAt)}.`} />
        <MetadataList aria-label="About this campaign" label={{ position: 'start', width: 176 }}>
          <MetadataListItem label="Who"><span className="cx-num">{plural(patients, 'patient')}: {list ? list.name : row ? readyFor(row.kind, row.name) : c.name} <PurposeTag purpose={c.purpose} /></span></MetadataListItem>
          <MetadataListItem label="Available appointments, next 14 days"><span className="cx-num">{free}{patients > free && ` for ${patients} patients, so some may not find a time`}</span></MetadataListItem>
          <MetadataListItem label="When">{automatic ? `Automatically, as people become ${row?.kind ?? 'due'}` : later ? fmtDayTime(later) : 'As soon as you approve'}</MetadataListItem>
          <MetadataListItem label="Cost"><span className="cx-num">About {formatMoney(cost)}: {sentWords(split)}. Email is free. This month: {formatMoney(spent)}{r.settings!.spendCapGbp !== null ? ` of your ${formatMoney(r.settings!.spendCapGbp)} budget` : ''}.</span></MetadataListItem>
        </MetadataList>
        <Preview r={r} channels={inOrder(c.channels)} templates={words} serviceId={c.serviceId} purpose={c.purpose} />
        {back && <TextArea label={`Note to ${firstName(c.createdBy)}`} rows={3} value={note} onChange={setNote} status={errorStatus(tried && !note.trim() ? 'Say what to change.' : undefined)} />}
      </div>
      <div className="cx-inv__foot">
        <p />
        <Button label={back ? 'Send back' : 'Send back with a note'} variant="secondary" onClick={() => (back ? sendBack() : setBack(true))} />
        <Button label="Approve and send" variant="primary" onClick={approve} />
      </div>
    </>
  );
}
