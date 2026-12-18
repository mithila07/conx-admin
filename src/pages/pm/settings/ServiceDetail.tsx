import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useReducedMotion } from 'motion/react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { CheckboxList, CheckboxListItem } from '@astryxdesign/core/CheckboxList';
import { FileInput } from '@astryxdesign/core/FileInput';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { RadioList, RadioListItem } from '@astryxdesign/core/RadioList';
import { Selector } from '@astryxdesign/core/Selector';
import { Switch } from '@astryxdesign/core/Switch';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { MoneyInput } from '../../../components/astryx/MoneyInput';
import { errorStatus } from '../../../components/astryx/status';
import { JourneySteps } from '../../../components/settings/JourneySteps';
import { SentenceRule } from '../../../components/settings/SentenceRule';
import { Icon } from '../../../components/ui/Icon';
import { EmptyView } from '../../../components/ui/States';
import { sampleBranches } from '../../../lib/sample';
import {
  KINDS,
  MOMENTS,
  STEP_NAMES,
  changedNames,
  ROLE_NAMES,
  alertable,
  amount,
  branchMessageDefaults,
  deliverers,
  hasPrivatePrice,
  pgdExpired,
  readiness,
  serviceErrors,
  upcomingFor,
  whoCanBook,
} from '../../../lib/services';
import { useMock } from '../../../lib/useMock';
import { recallActive } from '../../../lib/addons';
import { UpcomingBookings } from './UpcomingBookings';
import { day, money, num, useSetting } from '../../../lib/settings';
import type { AppointmentsPage as AppointmentsData, MessageTemplates, NotificationSettings, RefundRules, RotaSetup, ServiceSetting, SettingsUser } from '../../../types/contract';
import { Averages, Block, Dialog, Frame, type PageProps } from './frame';
import { FreeDialog, StopText } from './ServiceList';

type Props = PageProps & { serviceId: string };

const blankOrNum = (v: number | string | null | undefined) => (v === null || v === undefined || v === '' ? null : Number(v));
const SAMPLE = { 'patient first name': 'Sam', 'booking date': 'Tue 15 Dec', 'booking link': 'conx.example/b/7KQ2' };
const STANDARD_AFTERCARE = 'Hi {{patient first name}}, thank you for coming to {{pharmacy name}}. If you feel worse or have new symptoms, call us or NHS 111. Book again: {{booking link}}';

const LEGACY_ANCHOR: Record<string, string> = {
  'svc-ready': 'ready',
  'svc-who': 'who-and-how',
  'svc-booking': 'booking-rules',
  'svc-journey': 'journey',
  'svc-price': 'price',
  'svc-messages': 'messages',
  'svc-followup': 'follow-up',
  'svc-website': 'website',
  'svc-alerts': 'alerts',
};

/** Jump links above the sections. The one in view is marked, so the page answers "where am I". */
function JumpLinks({ items }: { items: { id: string; label: string }[] }) {
  const [current, setCurrent] = useState(items[0]?.id);
  const reduced = useReducedMotion();
  // A link to a section (…/services/weight#price) lands on it once the page has drawn.
  // Older links used #svc-price, #svc-who and so on; they still land in the right place.
  useEffect(() => {
    const id = LEGACY_ANCHOR[window.location.hash.slice(1)] ?? window.location.hash.slice(1);
    if (!id) return;
    // The sections draw once every setting they read has loaded, so wait for this one (up to 3 s)
    let frame = 0;
    const until = performance.now() + 3000;
    const land = () => {
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ block: 'start' });
      } else if (performance.now() < until) {
        frame = requestAnimationFrame(land);
      }
    };
    land();
    return () => {
      cancelAnimationFrame(frame);
    };
    // Only on arrival
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    // The current section is the last one whose top has passed the line under the jump links;
    // at the very bottom it is the last section, which can't scroll that far
    let frame = 0;
    const pick = () => {
      frame = 0;
      const line = 180;
      let id = items[0]?.id;
      for (const i of items) {
        const el = document.getElementById(i.id);
        if (el && el.getBoundingClientRect().top <= line) id = i.id;
      }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) id = items[items.length - 1]?.id;
      setCurrent(id);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(pick);
    };
    pick();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [items]);
  const go = (id: string) => {
    const el = document.getElementById(id);
    el?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    el?.querySelector<HTMLElement>('h3')?.focus({ preventScroll: true });
    setCurrent(id);
    history.replaceState(null, '', `#${id}`);
  };
  // A row of links when they fit on one line; otherwise one "Jump to section" list (a container query picks)
  return (
    <nav className="cx-jump" aria-label="Sections of this service">
      <ul className="cx-jump__links">
        {items.map((i) => (
          <li key={i.id}>
            <a
              href={`#${i.id}`}
              className={`cx-jump__link ${current === i.id ? 'is-on' : ''}`}
              aria-current={current === i.id ? 'location' : undefined}
              onClick={(e) => {
                e.preventDefault();
                go(i.id);
              }}
            >
              {i.label}
            </a>
          </li>
        ))}
      </ul>
      <div className="cx-jump__select">
        <span className="cx-jump__label" aria-hidden="true">
          Jump to section
        </span>
        <Selector label="Jump to section" isLabelHidden width={240} value={current ?? ''} onChange={(id: string) => go(id)} options={items.map((i) => ({ value: i.id, label: i.label }))} />
      </div>
    </nav>
  );
}

/** A section with an address, so jump links and the URL hash can reach it. */
function Section({ id, n, heading, help, children }: { id: string; n: number; heading: string; help?: ReactNode; children: ReactNode }) {
  return (
    <div id={id} className="cx-svc__section">
      <Block heading={`${n}. ${heading}`} help={help}>
        {children}
      </Block>
    </div>
  );
}

function fill(body: string, branch: string) {
  return body.replace(/\{\{([^}]+)\}\}/g, (_, k: string) => (k === 'pharmacy name' ? branch : (SAMPLE as Record<string, string>)[k] ?? k));
}

export function ServiceDetail({ def, branchId, branch, serviceId }: Props) {
  const s = useSetting<ServiceSetting[]>(def.id, branchId);
  const usersS = useSetting<SettingsUser[]>('users-and-roles', branchId);
  const rota = useSetting<RotaSetup>('rota-setup', branchId);
  const notes = useSetting<NotificationSettings>('notifications', branchId);
  const tpl = useSetting<MessageTemplates>('message-templates', branchId);
  const refundsS = useSetting<RefundRules>('refund-rules', branchId);
  const appts = useMock<AppointmentsData>('appointments', branchId);
  const upcoming = upcomingFor(appts.data?.appointments, serviceId, appts.data?.now ?? '2026-12-03T11:20:00');

  const [off, setOff] = useState(false);
  const [free, setFree] = useState<ServiceSetting | null>(null);
  const [preview, setPreview] = useState(false);
  const [copyTo, setCopyTo] = useState<string[] | null>(null);
  const [copyFrom, setCopyFrom] = useState<{ from: string; parts: string[] } | null>(null);
  const [history, setHistory] = useState(false);
  const [questions, setQuestions] = useState(false);
  const [aftercare, setAftercare] = useState(false);

  const x = s.value?.find((y) => y.id === serviceId) ?? null;
  const rooms = rota.value?.mode === 'rooms';
  const users = usersS.value ?? [];
  const errs = x ? serviceErrors(x) : {};
  const up = (fn: (y: ServiceSetting) => ServiceSetting) => s.set((xs) => xs.map((y) => (y.id === serviceId ? fn(y) : y)));
  const mine = (h: { what?: string }) => !!x && !!h.what?.includes(x.name);
  const lastChanged = x ? (s.history.find(mine) ?? x.lastChanged) : null;

  useEffect(() => {
    document.title = `${x ? `${x.name} · ` : ''}Services · Settings · ConX admin`;
  }, [x]);

  return (
    <Frame
      def={def}
      s={s}
      title={x?.name ?? 'Service'}
      summary={x ? `${x.description} Everything here applies to ${branch} only.` : undefined}
      titleExtra={
        x && (
          <span className="cx-svc__titlemeta">
            <Badge variant="neutral" label={x.funding === 'nhs' ? 'NHS' : 'Private'} />
            <span className="cx-set__muted">{x.category}</span>
          </span>
        )
      }
      back={{ to: '/pm/settings/services', label: 'All services' }}
      lastChanged={lastChanged}
      historyFilter={mine}
      historyOpen={history}
      onHistoryClose={() => setHistory(false)}
      errors={Object.keys(errs).length}
      saveWhat={() => changedNames(s.saved, s.value)}
      actions={
        x && (
          <div className="cx-svc__head">
            <Switch
              label="Offered at this branch"
              value={x.offered}
              isDisabled={!def.canEdit || (!x.offered && readiness(x, rooms).some((c) => !c.done))}
              disabledMessage={!x.offered ? `Can’t be booked yet. ${readiness(x, rooms).filter((c) => !c.done).map((c) => c.fix).join(' ')}` : undefined}
              onChange={(on) => {
                if (!on && upcoming.length > 0) setOff(true);
                else if (on && x.price.privatePriceGbp === 0 && hasPrivatePrice(x)) setFree(x);
                else up((y) => ({ ...y, offered: on }));
              }}
            />
            <Button label="Preview patient journey" variant="secondary" icon={<Icon name="eye" size={14} />} onClick={() => setPreview(true)} />
            <MoreMenu
              label={`More actions for ${x.name}`}
              variant="secondary"
              items={[
                { label: 'Copy settings to another branch', onClick: () => setCopyTo([]) },
                { label: 'Copy settings from another service', onClick: () => setCopyFrom({ from: '', parts: ['booking', 'journey', 'messages'] }) },
                { label: 'Change history', onClick: () => setHistory(true) },
              ]}
            />
          </div>
        )
      }
    >
      {(list, { readOnly, toast }) => {
        if (!x) {
          return (
            <div className="cx-set__card">
              <EmptyView icon="search" title="No service at this address" body="It may have been removed from your account." action={<Link to="/pm/settings/services" className="cx-link">All services</Link>} />
            </div>
          );
        }
        const checks = readiness(x, rooms);
        const notDone = checks.filter((c) => !c.done);
        const priced = hasPrivatePrice(x);
        const p = x.price;
        const msgOn = (m: string, ch: 'email' | 'sms') => x.messages.moments.find((r) => r.moment === m)?.[ch] ?? false;
        const smsCount = x.messages.moments.filter((r) => r.sms).length + x.messages.reminders.filter((r) => r.channel === 'sms').length;
        const templates = [...(tpl.value?.own ?? []), ...(tpl.value?.shared ?? [])].filter((t) => t.channel === 'email');
        const chosenTemplate = templates.find((t) => t.id === x.messages.aftercare.templateId);
        const people = deliverers(users);
        const sections = [
          ...(notDone.length ? [{ id: 'ready', label: 'Ready to offer' }] : []),
          { id: 'who-and-how', label: 'Who and how' },
          { id: 'booking-rules', label: 'Booking rules' },
          { id: 'journey', label: 'Patient journey' },
          { id: 'price', label: 'Price and payment' },
          { id: 'messages', label: 'Patient messages' },
          { id: 'follow-up', label: 'Follow-up' },
          { id: 'website', label: 'On your website' },
          { id: 'alerts', label: 'Team alerts' },
        ];
        let n = 0;
        const next = () => ++n;
        const refundRule = p.refunds === 'branch' ? null : p.refunds;
        const setRefunds = (r: { bands: { moreThanHours: number; refundPct: number }[]; otherwisePct: number }) => up((y) => ({ ...y, price: { ...y.price, refunds: r } }));
        const examplePrice = p.privatePriceGbp ?? 0;
        // A cancellation that falls in the last band, so the example shows a part refund
        const lastBand = refundRule?.bands[refundRule.bands.length - 1];
        const exampleHours = lastBand ? lastBand.moreThanHours + 6 : 6;
        const examplePct = refundRule ? (refundRule.bands.find((b) => exampleHours > b.moreThanHours)?.refundPct ?? refundRule.otherwisePct) : null;

        return (
          <div className="cx-svc__page">
            <JumpLinks items={sections} />

            {pgdExpired(x) && (
              <Banner
                status="error"
                title={`The PGD for this service expired on ${day(x.readiness.pgdExpiresOn!)}. New bookings are paused.`}
                description="Patients already booked keep their appointments. A clinician must sign the new PGD in iLM before new bookings open again."
              />
            )}
            {priced && p.privatePriceGbp === 0 && <Banner status="warning" title="Patients won't pay for this service" description="Its private price is £0.00. If it isn't meant to be free, set a price under Price and payment." />}

            {notDone.length > 0 && (
              <Section id="ready" n={next()} heading="Ready to offer" help="This list goes once everything is done. Until then the service can't be offered.">
                <ul className="cx-svc__checks">
                  {checks.map((c) => (
                    <li key={c.id} className={c.done ? 'is-done' : ''}>
                      <Icon name={c.done ? 'check-circle' : 'circle'} size={16} />
                      <span>
                        <span className="cx-visually-hidden">{c.done ? 'Done: ' : 'To do: '}</span>
                        <strong>{c.label}</strong>
                        {!c.done && <span className="cx-set__sub">{c.fix}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            <Section id="who-and-how" n={next()} heading="Who and how" help="How patients see a clinician, and who can deliver it.">
              <fieldset className="cx-svc__fieldset" data-invalid={errs.types ? true : undefined}>
                <legend className="cx-set__strong">Appointment types</legend>
                <p className="cx-set__help">Tick at least one. The length sets the slot in the calendar.</p>
                <div className="cx-svc__types-edit">
                  {KINDS.map((k) => {
                    const t = x.types.find((y) => y.kind === k.kind);
                    return (
                      <div key={k.kind} className="cx-svc__typerow">
                        <CheckboxInput
                          label={k.label}
                          value={!!t}
                          isDisabled={readOnly}
                          onChange={(on) =>
                            up((y) => ({
                              ...y,
                              types: on ? KINDS.filter((q) => q.kind === k.kind || y.types.some((z) => z.kind === q.kind)).map((q) => y.types.find((z) => z.kind === q.kind) ?? { kind: q.kind, lengthMins: q.defaultMins }) : y.types.filter((z) => z.kind !== k.kind),
                            }))
                          }
                        />
                        {t && (
                          <NumberInput
                            label={`${k.label}: length`}
                            isLabelHidden
                            units="minutes"
                            width={150}
                            min={5}
                            max={240}
                            isDisabled={readOnly}
                            value={Number.isNaN(t.lengthMins) ? null : t.lengthMins}
                            status={errorStatus(errs[`length-${k.kind}`])}
                            onChange={(v) => up((y) => ({ ...y, types: y.types.map((z) => (z.kind === k.kind ? { ...z, lengthMins: num(v) } : z)) }))}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
                {errs.types && (
                  <p className="cx-rule__error" role="alert">
                    <Icon name="triangle-warning" size={12} /> {errs.types}
                  </p>
                )}
              </fieldset>

              {rooms ? (
                <CheckboxList
                  label="Rooms"
                  description="Rooms this service can be booked into."
                  value={x.roomIds}
                  isDisabled={readOnly}
                  onChange={(roomIds) => up((y) => ({ ...y, roomIds }))}
                >
                  {(rota.value?.rooms ?? []).map((r) => (
                    <CheckboxListItem key={r.id} value={r.id} label={r.name} description={`${r.capacity} ${r.capacity === 1 ? 'patient' : 'patients'} at once`} />
                  ))}
                </CheckboxList>
              ) : null}

              <CheckboxList
                label="Clinicians who deliver it"
                description={people.length ? 'Only team members who have finished the training for this service in iLM can be chosen.' : undefined}
                value={x.clinicianIds}
                isDisabled={readOnly}
                onChange={(clinicianIds) => up((y) => ({ ...y, clinicianIds }))}
              >
                {people.map((u) => {
                  const trained = x.readiness.trainedUserIds.includes(u.id);
                  return (
                    <CheckboxListItem
                      key={u.id}
                      value={u.id}
                      label={u.name}
                      isDisabled={!trained}
                      description={`${ROLE_NAMES[u.role] ?? u.role}${u.status === 'invited' ? ', invited' : ''}${trained ? '' : ". Hasn't finished the iLM training for this service"}`}
                    />
                  );
                })}
              </CheckboxList>

              <div className="cx-svc__readonly">
                <p className="cx-set__strong">Who can have it</p>
                <p>
                  {whoCanBook(x)}. <span className="cx-set__muted">Set by the PGD. Ask your clinical lead to change it.</span>
                </p>
              </div>
            </Section>

            <Section id="booking-rules" n={next()} heading="Booking rules" help="When and how often patients can book it.">
              <Switch
                label="Patients can book online"
                description={x.booking.online ? 'On your website and booking page.' : 'Patients book by calling or coming in. Your team can still book it in ConX.'}
                value={x.booking.online}
                isDisabled={readOnly}
                onChange={(online) => up((y) => ({ ...y, booking: { ...y.booking, online } }))}
              />
              <div className="cx-set__grid">
                <div className="cx-svc__pair">
                  <NumberInput label="Shortest notice" min={0} isDisabled={readOnly} value={Number.isNaN(x.booking.minNotice.amount) ? null : x.booking.minNotice.amount} status={errorStatus(errs.minNotice)} onChange={(v) => up((y) => ({ ...y, booking: { ...y.booking, minNotice: { ...y.booking.minNotice, amount: num(v) } } }))} />
                  <Selector label="Shortest notice unit" isLabelHidden isDisabled={readOnly} value={x.booking.minNotice.unit} onChange={(unit: string) => up((y) => ({ ...y, booking: { ...y.booking, minNotice: { ...y.booking.minNotice, unit: unit as 'hours' | 'days' } } }))} options={[{ value: 'hours', label: 'hours' }, { value: 'days', label: 'days' }]} />
                </div>
                <div className="cx-svc__pair">
                  <NumberInput label="Furthest ahead" min={1} isDisabled={readOnly} value={Number.isNaN(x.booking.maxAhead.amount) ? null : x.booking.maxAhead.amount} status={errorStatus(errs.maxAhead)} onChange={(v) => up((y) => ({ ...y, booking: { ...y.booking, maxAhead: { ...y.booking.maxAhead, amount: num(v) } } }))} />
                  <Selector label="Furthest ahead unit" isLabelHidden isDisabled={readOnly} value={x.booking.maxAhead.unit} onChange={(unit: string) => up((y) => ({ ...y, booking: { ...y.booking, maxAhead: { ...y.booking.maxAhead, unit: unit as 'days' | 'weeks' } } }))} options={[{ value: 'days', label: 'days' }, { value: 'weeks', label: 'weeks' }]} />
                </div>
                <NumberInput label="Most bookings a day" description="Leave blank for no limit." min={1} isDisabled={readOnly} value={x.booking.maxPerDay} status={errorStatus(errs.maxPerDay)} onChange={(v) => up((y) => ({ ...y, booking: { ...y.booking, maxPerDay: blankOrNum(v) } }))} />
                <NumberInput label="Gap after each appointment" units="minutes" min={0} isDisabled={readOnly} value={Number.isNaN(x.booking.gapAfterMins) ? null : x.booking.gapAfterMins} status={errorStatus(errs.gapAfter)} onChange={(v) => up((y) => ({ ...y, booking: { ...y.booking, gapAfterMins: num(v) } }))} />
              </div>
              <p className="cx-set__example cx-num">
                Patients can book from {amount(x.booking.minNotice.amount, x.booking.minNotice.unit)} to {amount(x.booking.maxAhead.amount, x.booking.maxAhead.unit)} ahead
                {x.booking.maxPerDay ? `, up to ${x.booking.maxPerDay} a day` : ', with no daily limit'}
                {x.booking.gapAfterMins > 0 ? `, with ${amount(x.booking.gapAfterMins, 'minutes')} free after each one` : ''}.
              </p>
            </Section>

            <Section id="journey" n={next()} heading="Patient journey" help="The steps a patient goes through to book, and what each is called on screen.">
              <JourneySteps
                steps={x.journey.steps}
                disabled={readOnly}
                errors={Object.fromEntries(x.journey.steps.filter((st) => errs[`label-${st.kind}`]).map((st) => [st.kind, errs[`label-${st.kind}`]]))}
                onChange={(steps) => up((y) => ({ ...y, journey: { ...y.journey, steps } }))}
              />
              <div className="cx-svc__switches">
                <Switch
                  label="Patients can skip the questionnaire"
                  description="They go straight on to booking, and the clinician asks the questions in the consultation."
                  value={x.journey.questionnaireOptional}
                  isDisabled={readOnly}
                  onChange={(questionnaireOptional) => up((y) => ({ ...y, journey: { ...y.journey, questionnaireOptional } }))}
                />
                <Switch
                  label="Patients check their answers before submitting"
                  description="A page listing their answers, with a way to change any of them."
                  value={x.journey.reviewAnswers}
                  isDisabled={readOnly}
                  onChange={(reviewAnswers) => up((y) => ({ ...y, journey: { ...y.journey, reviewAnswers } }))}
                />
                {x.funding === 'nhs' && (
                  <Switch
                    label="If a patient isn't eligible for NHS, offer a private appointment"
                    description={x.journey.privateIfNotNhsEligible ? `At ${p.privatePriceGbp === null ? 'a price you set' : money(p.privatePriceGbp)}. Set the price under Price and payment.` : 'Patients who aren\'t eligible are told to see their GP.'}
                    value={!!x.journey.privateIfNotNhsEligible}
                    isDisabled={readOnly}
                    onChange={(on) => up((y) => ({ ...y, journey: { ...y.journey, privateIfNotNhsEligible: on } }))}
                  />
                )}
              </div>
              {x.journey.questionnaire && (
                <div className="cx-svc__readonly">
                  <p className="cx-set__strong">Questionnaire</p>
                  <p>
                    <span className="cx-num">
                      {x.journey.questionnaire.name}, version {x.journey.questionnaire.version}.
                    </span>{' '}
                    <span className="cx-set__muted">Set by Healthya's clinical team.</span>{' '}
                    <button type="button" className="cx-link" onClick={() => setQuestions(true)}>
                      View questionnaire
                    </button>
                  </p>
                </div>
              )}
            </Section>

            <Section id="price" n={next()} heading="Price and payment" help="What patients pay, when, and what they get back if they cancel.">
              {x.funding === 'nhs' && (
                <div className="cx-svc__readonly">
                  <p className="cx-set__strong">NHS fee</p>
                  <p className="cx-num">
                    {p.nhsFeeGbp === null ? 'Not known yet' : money(p.nhsFeeGbp)} for each consultation, paid to the pharmacy by the NHS. <span className="cx-set__muted">Set by the NHS, so it can't be changed here.</span>
                  </p>
                </div>
              )}
              {priced ? (
                <>
                  <div className="cx-set__feerow">
                    <MoneyInput
                      label={x.funding === 'nhs' ? 'Private price, for patients not eligible for NHS' : 'Private price'}
                      value={p.privatePriceGbp}
                      isDisabled={readOnly}
                      error={errs.price}
                      onChange={(v) => up((y) => ({ ...y, price: { ...y.price, privatePriceGbp: v } }))}
                    />
                    {p.groupAverageGbp !== null && p.nationalAverageGbp !== null && <Averages group={money(p.groupAverageGbp)} national={money(p.nationalAverageGbp)} />}
                  </div>
                  <RadioList label="Payment at booking" value={p.payment} isDisabled={readOnly} onChange={(v: string) => up((y) => ({ ...y, price: { ...y.price, payment: v as ServiceSetting['price']['payment'], depositGbp: v === 'deposit-online' ? (y.price.depositGbp ?? 10) : y.price.depositGbp } }))}>
                    <RadioListItem value="full-online" label="Pay in full online" description="Patients pay the whole price when they book." />
                    <RadioListItem value="deposit-online" label="Pay a deposit online" description="Patients pay part when they book and the rest at the appointment." />
                    <RadioListItem value="in-pharmacy" label="Pay in the pharmacy" description="Nothing is taken online." />
                  </RadioList>
                  {p.payment === 'deposit-online' && <MoneyInput label="Deposit taken at booking" width="14rem" value={p.depositGbp} isDisabled={readOnly} error={errs.deposit} onChange={(v) => up((y) => ({ ...y, price: { ...y.price, depositGbp: v } }))} />}
                  {p.privatePriceGbp !== null && (
                    <p className="cx-set__example cx-num">
                      {p.payment === 'full-online'
                        ? `Patients pay ${money(p.privatePriceGbp)} online when they book.`
                        : p.payment === 'deposit-online' && p.depositGbp !== null && !errs.deposit
                          ? `Patients pay ${money(p.depositGbp)} online when they book, and ${money(p.privatePriceGbp - p.depositGbp)} at the appointment.`
                          : p.payment === 'in-pharmacy'
                            ? `Patients pay ${money(p.privatePriceGbp)} at the appointment.`
                            : ''}
                    </p>
                  )}

                  <RadioList
                    label="Refunds"
                    value={p.refunds === 'branch' ? 'branch' : 'own'}
                    isDisabled={readOnly}
                    onChange={(v: string) =>
                      up((y) => ({
                        ...y,
                        price: { ...y.price, refunds: v === 'branch' ? 'branch' : { bands: structuredClone(refundsS.value?.bands ?? [{ moreThanHours: 24, refundPct: 100 }]), otherwisePct: refundsS.value?.otherwisePct ?? 0 } },
                      }))
                    }
                  >
                    <RadioListItem
                      value="branch"
                      label="Use this branch's refund rules"
                      description={
                        <>
                          The same rules as every other service. <Link to="/pm/settings/refund-rules" className="cx-link">See Refund rules</Link>
                        </>
                      }
                    />
                    <RadioListItem value="own" label="Set rules for this service" description="For services that cost you money to prepare, such as a vaccine ordered in." />
                  </RadioList>
                  {refundRule && (
                    <div className="cx-rule__list">
                      {refundRule.bands.map((b, i) => (
                        <SentenceRule
                          key={i}
                          disabled={readOnly}
                          error={errs[`refund-${i}`]}
                          removeLabel={`Remove the rule for more than ${b.moreThanHours} hours`}
                          onRemove={refundRule.bands.length > 1 ? () => setRefunds({ ...refundRule, bands: refundRule.bands.filter((_, j) => j !== i) }) : undefined}
                          parts={[
                            i === 0 ? 'If a patient cancels more than' : 'More than',
                            { label: 'Hours before the appointment', value: b.moreThanHours, suffix: 'hours', onChange: (h) => setRefunds({ ...refundRule, bands: refundRule.bands.map((z, j) => (j === i ? { ...z, moreThanHours: h } : z)) }) },
                            'before, refund',
                            { label: 'Refund', value: b.refundPct, suffix: '%', max: 100, onChange: (pct) => setRefunds({ ...refundRule, bands: refundRule.bands.map((z, j) => (j === i ? { ...z, refundPct: pct } : z)) }) },
                          ]}
                        />
                      ))}
                      <SentenceRule disabled={readOnly} parts={['Less notice than that: refund', { label: 'Refund with less notice', value: refundRule.otherwisePct, suffix: '%', max: 100, onChange: (pct) => setRefunds({ ...refundRule, otherwisePct: pct }) }]} />
                      {!readOnly && (
                        <div>
                          <Button
                            label="Add band"
                            variant="ghost"
                            size="sm"
                            icon={<Icon name="plus" size={13} />}
                            onClick={() => {
                              const last = refundRule.bands[refundRule.bands.length - 1];
                              setRefunds({ ...refundRule, bands: [...refundRule.bands, { moreThanHours: Math.max(1, Math.round((last?.moreThanHours ?? 24) / 2)), refundPct: 50 }] });
                            }}
                          />
                        </div>
                      )}
                      {examplePct !== null && examplePrice > 0 && (
                        <p className="cx-set__example cx-num">
                          Booked for {money(examplePrice)}, cancelled {exampleHours} hours before: refund {money((examplePrice * examplePct) / 100)}.
                        </p>
                      )}
                    </div>
                  )}

                  <Switch
                    label="Discount codes can be used"
                    description="Patients can enter a code from Discount codes when they book."
                    value={p.discountCodesAllowed}
                    isDisabled={readOnly}
                    onChange={(discountCodesAllowed) => up((y) => ({ ...y, price: { ...y.price, discountCodesAllowed } }))}
                  />
                </>
              ) : (
                <p className="cx-set__help">Patients don't pay for this service. To charge patients who aren't eligible for NHS, turn on the private appointment under Patient journey.</p>
              )}
            </Section>

            <Section id="messages" n={next()} heading="Patient messages" help="What patients are sent about this service, and how.">
              <div className="cx-svc__msgtable">
                <Table verticalAlign="middle">
                  <TableHeader>
                    <TableRow isHeaderRow>
                      <TableHeaderCell scope="col">Moment</TableHeaderCell>
                      <TableHeaderCell scope="col">Email</TableHeaderCell>
                      <TableHeaderCell scope="col">SMS</TableHeaderCell>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {MOMENTS.map((m) => (
                      <TableRow key={m.moment}>
                        <TableCell>{m.label}</TableCell>
                        {(['email', 'sms'] as const).map((ch) => (
                          <TableCell key={ch}>
                            <CheckboxInput
                              label={`${m.label} by ${ch === 'sms' ? 'SMS' : 'email'}`}
                              isLabelHidden
                              isDisabled={readOnly}
                              value={msgOn(m.moment, ch)}
                              onChange={(on) => up((y) => ({ ...y, messages: { ...y.messages, moments: y.messages.moments.map((r) => (r.moment === m.moment ? { ...r, [ch]: on } : r)) } }))}
                            />
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="cx-svc__group">
                <p className="cx-set__strong">Reminders</p>
                {x.messages.reminders.length === 0 && <p className="cx-set__help">No reminders. Patients who forget may not turn up.</p>}
                <ul className="cx-svc__reminders">
                  {x.messages.reminders.map((r, i) => {
                    const setR = (patch: Partial<typeof r>) => up((y) => ({ ...y, messages: { ...y.messages, reminders: y.messages.reminders.map((z, j) => (j === i ? { ...z, ...patch } : z)) } }));
                    return (
                      <li key={i} className="cx-rule__line" data-invalid={errs[`reminder-${i}`] ? true : undefined}>
                        <span className="cx-rule__field">
                          <NumberInput label={`Reminder ${i + 1}: how long before`} isLabelHidden width={88} min={1} isDisabled={readOnly} value={Number.isNaN(r.amount) ? null : r.amount} status={errorStatus(errs[`reminder-${i}`])} onChange={(v) => setR({ amount: num(v) })} />
                        </span>
                        <Selector label={`Reminder ${i + 1}: unit`} isLabelHidden width={110} isDisabled={readOnly} value={r.unit} onChange={(unit: string) => setR({ unit: unit as 'hours' | 'days' })} options={[{ value: 'hours', label: r.amount === 1 ? 'hour' : 'hours' }, { value: 'days', label: r.amount === 1 ? 'day' : 'days' }]} />
                        <span className="cx-rule__words">before, by</span>
                        <Selector label={`Reminder ${i + 1}: sent by`} isLabelHidden width={110} isDisabled={readOnly} value={r.channel} onChange={(channel: string) => setR({ channel: channel as 'email' | 'sms' })} options={[{ value: 'email', label: 'email' }, { value: 'sms', label: 'SMS' }]} />
                        {!readOnly && <Button label={`Remove reminder ${i + 1}`} isIconOnly variant="ghost" icon={<Icon name="trash" size={14} />} onClick={() => up((y) => ({ ...y, messages: { ...y.messages, reminders: y.messages.reminders.filter((_, j) => j !== i) } }))} />}
                      </li>
                    );
                  })}
                </ul>
                {!readOnly && (
                  <div>
                    <Button label="Add reminder" variant="ghost" size="sm" icon={<Icon name="plus" size={13} />} onClick={() => up((y) => ({ ...y, messages: { ...y.messages, reminders: [...y.messages.reminders, { amount: 2, unit: 'hours', channel: 'sms' }] } }))} />
                  </div>
                )}
              </div>

              <div className="cx-svc__group">
                <p className="cx-set__strong">Aftercare</p>
                <div className="cx-rule__line" data-invalid={errs.aftercare ? true : undefined}>
                  <span className="cx-rule__words">Send</span>
                  <span className="cx-rule__field">
                    <NumberInput label="Aftercare: how long after" isLabelHidden width={88} min={0} isDisabled={readOnly} value={Number.isNaN(x.messages.aftercare.afterAmount) ? null : x.messages.aftercare.afterAmount} status={errorStatus(errs.aftercare)} onChange={(v) => up((y) => ({ ...y, messages: { ...y.messages, aftercare: { ...y.messages.aftercare, afterAmount: num(v) } } }))} />
                  </span>
                  <Selector label="Aftercare: unit" isLabelHidden width={110} isDisabled={readOnly} value={x.messages.aftercare.afterUnit} onChange={(u: string) => up((y) => ({ ...y, messages: { ...y.messages, aftercare: { ...y.messages.aftercare, afterUnit: u as 'hours' | 'days' } } }))} options={[{ value: 'hours', label: 'hours' }, { value: 'days', label: 'days' }]} />
                  <span className="cx-rule__words">after the consultation</span>
                </div>
                <div className="cx-svc__pair is-wide">
                  <Selector
                    label="Aftercare message"
                    isDisabled={readOnly}
                    value={x.messages.aftercare.templateId ?? ''}
                    onChange={(id: string) => up((y) => ({ ...y, messages: { ...y.messages, aftercare: { ...y.messages.aftercare, templateId: id || null } } }))}
                    options={[{ value: '', label: 'Healthya standard aftercare' }, ...templates.map((t) => ({ value: t.id, label: t.name }))]}
                  />
                  <Button label="Preview" variant="secondary" icon={<Icon name="eye" size={14} />} onClick={() => setAftercare(true)} />
                </div>
              </div>

              <div className="cx-svc__msgfoot">
                <p className="cx-set__help cx-num">
                  SMS is billed to your account at {notes.value?.smsPricePence ?? 4}p a message. {smsCount === 0 ? 'Nothing goes by SMS for this service.' : `${smsCount} ${smsCount === 1 ? 'message goes' : 'messages go'} by SMS for each booking.`}
                </p>
                {!readOnly && <Button label="Use branch defaults" variant="ghost" size="sm" onClick={() => up((y) => ({ ...y, messages: branchMessageDefaults(notes.value) }))} />}
              </div>
            </Section>

            <Section id="follow-up" n={next()} heading="Follow-up" help="Bringing patients back when they're due.">
              <Switch
                label="Remind patients when they're due back"
                description="They show in the Patients due back view, and get a reminder to book."
                value={x.followUp.dueBack !== null}
                isDisabled={readOnly}
                onChange={(on) => up((y) => ({ ...y, followUp: { ...y.followUp, dueBack: on ? { amount: 3, unit: 'months' } : null } }))}
              />
              {x.followUp.dueBack && (
                <div className="cx-rule__line" data-invalid={errs.dueBack ? true : undefined}>
                  <span className="cx-rule__words">Due back</span>
                  <span className="cx-rule__field">
                    <NumberInput label="Due back after" isLabelHidden width={88} min={1} isDisabled={readOnly} value={Number.isNaN(x.followUp.dueBack.amount) ? null : x.followUp.dueBack.amount} status={errorStatus(errs.dueBack)} onChange={(v) => up((y) => ({ ...y, followUp: { ...y.followUp, dueBack: { ...y.followUp.dueBack!, amount: num(v) } } }))} />
                  </span>
                  <Selector label="Due back unit" isLabelHidden width={120} isDisabled={readOnly} value={x.followUp.dueBack.unit} onChange={(u: string) => up((y) => ({ ...y, followUp: { ...y.followUp, dueBack: { ...y.followUp.dueBack!, unit: u as 'weeks' | 'months' } } }))} options={[{ value: 'weeks', label: 'weeks' }, { value: 'months', label: 'months' }]} />
                  <span className="cx-rule__words">after the consultation</span>
                </div>
              )}
              {x.followUp.dueBack && x.offered && (
                <p className="cx-svc__recall">
                  <Icon name="megaphone" size={14} />
                  <span>
                    {recallActive() ? (
                      <>
                        To invite them as soon as they're due, by text, WhatsApp or email:{' '}
                        <Link className="cx-link" to={`/pm/recall/campaigns/new?service=${x.id}`}>
                          Send a Recall invite automatically
                        </Link>
                      </>
                    ) : (
                      <>
                        Recall can invite them as soon as they're due.{' '}
                        <Link className="cx-link" to="/pm/recall">
                          See what it would bring in
                        </Link>
                      </>
                    )}
                  </span>
                </p>
              )}
              <Switch
                label="Suggest a follow-up booking at the end of the consultation"
                description="The clinician is prompted to book the next appointment before the patient leaves."
                value={x.followUp.suggestBooking}
                isDisabled={readOnly}
                onChange={(suggestBooking) => up((y) => ({ ...y, followUp: { ...y.followUp, suggestBooking } }))}
              />
            </Section>

            <Section id="website" n={next()} heading="On your website" help="How this service is listed on your website and booking page.">
              <div className="cx-set__split">
                <div className="cx-set__form">
                  <Switch label="Show on your website and booking page" value={x.website.show} isDisabled={readOnly} onChange={(show) => up((y) => ({ ...y, website: { ...y.website, show } }))} />
                  <TextInput label="Name patients see" value={x.website.displayName} isDisabled={readOnly || !x.website.show} status={errorStatus(errs.displayName)} onChange={(v: string) => up((y) => ({ ...y, website: { ...y.website, displayName: v.slice(0, 60) } }))} />
                  <TextArea
                    label="Short description"
                    rows={3}
                    maxLength={160}
                    value={x.website.description}
                    isDisabled={readOnly || !x.website.show}
                    onChange={(description) => up((y) => ({ ...y, website: { ...y.website, description } }))}
                  />
                  <FileInput
                    label="Image"
                    description="A landscape photo works best. JPG or PNG."
                    mode="dropzone"
                    accept="image/*"
                    value={null}
                    isDisabled={readOnly || !x.website.show}
                    onChange={(files) => {
                      const f = Array.isArray(files) ? files[0] : files;
                      if (f) up((y) => ({ ...y, website: { ...y.website, imageUrl: f.name } }));
                    }}
                  />
                  {x.website.imageUrl && (
                    <p className="cx-set__help">
                      Added: {x.website.imageUrl}.{' '}
                      <button type="button" className="cx-link" onClick={() => up((y) => ({ ...y, website: { ...y.website, imageUrl: null } }))}>
                        Remove
                      </button>
                    </p>
                  )}
                  <Switch label="Feature on your home page" value={x.website.featured} isDisabled={readOnly || !x.website.show} onChange={(featured) => up((y) => ({ ...y, website: { ...y.website, featured } }))} />
                </div>
                <div className="cx-set__previewpane">
                  <p className="cx-set__strong">How patients see it</p>
                  {x.website.show ? (
                    <div className="cx-svc__card" aria-label="Preview of the service card">
                      <div className="cx-svc__cardimg">{x.website.imageUrl ? <Icon name="picture" size={22} /> : <Icon name="stethoscope" size={22} />}</div>
                      <div className="cx-svc__cardbody">
                        {x.website.featured && <Badge variant="info" label="Featured" />}
                        <p className="cx-svc__cardname">{x.website.displayName || x.name}</p>
                        <p className="cx-svc__carddesc">{x.website.description}</p>
                        <p className="cx-svc__cardprice cx-num">{x.funding === 'nhs' ? 'Free on the NHS for eligible patients' : p.privatePriceGbp === null ? 'Price to be confirmed' : `From ${money(p.privatePriceGbp)}`}</p>
                        <span className="cx-svc__cardbtn" aria-hidden="true">
                          Book now
                        </span>
                      </div>
                    </div>
                  ) : (
                    <p className="cx-set__help">Hidden. Patients can't find it on your website, though your team can still book it.</p>
                  )}
                </div>
              </div>
            </Section>

            <Section id="alerts" n={next()} heading="Team alerts" help="Who gets an email when a patient books this service.">
              <CheckboxList label="Email them when a patient books" isLabelHidden value={x.alertUserIds} isDisabled={readOnly} onChange={(alertUserIds) => up((y) => ({ ...y, alertUserIds }))}>
                {alertable(users).map((u) => (
                  <CheckboxListItem key={u.id} value={u.id} label={u.name} description={ROLE_NAMES[u.role] ?? u.role} />
                ))}
              </CheckboxList>
            </Section>

            {/* ---------- Dialogs ---------- */}

            <Dialog
              open={off}
              onClose={() => setOff(false)}
              heading={`Stop offering ${x.name}?`}
              footer={
                <>
                  <Button label="Keep offering it" variant="secondary" onClick={() => setOff(false)} />
                  <Button
                    label="Stop offering"
                    variant="destructive"
                    onClick={() => {
                      up((y) => ({ ...y, offered: false }));
                      setOff(false);
                    }}
                  />
                </>
              }
            >
              <StopText bookings={upcoming} />
              <UpcomingBookings serviceId={x.id} bookings={upcoming} />
            </Dialog>

            <FreeDialog service={free} onClose={() => setFree(null)} onConfirm={() => up((y) => ({ ...y, offered: true }))} />

            <Dialog open={preview} onClose={() => setPreview(false)} heading={`${x.name}: what patients go through`} size="large" footer={<Button label="Close" variant="primary" onClick={() => setPreview(false)} />}>
              <ol className="cx-svc__preview">
                {x.journey.steps.flatMap((st) => {
                  const rows = [
                    <li key={st.kind}>
                      <p className="cx-set__strong">{st.label || STEP_NAMES[st.kind]}</p>
                      <p className="cx-set__help">
                        {st.kind === 'signup-pds' && 'The patient enters their details, and ConX checks them against NHS records.'}
                        {st.kind === 'questionnaire' && `${x.journey.questionnaire?.name ?? 'The questionnaire'}.${x.journey.questionnaireOptional ? ' They can skip it.' : ''}`}
                        {st.kind === 'book' &&
                          `They choose ${x.types.map((t) => `${KINDS.find((k) => k.kind === t.kind)!.label.toLowerCase()} (${amount(t.lengthMins, 'minutes')})`).join(', ')}, then a time from ${amount(x.booking.minNotice.amount, x.booking.minNotice.unit)} to ${amount(x.booking.maxAhead.amount, x.booking.maxAhead.unit)} ahead.${priced && p.privatePriceGbp !== null ? (p.payment === 'full-online' ? ` They pay ${money(p.privatePriceGbp)}.` : p.payment === 'deposit-online' && p.depositGbp !== null ? ` They pay a ${money(p.depositGbp)} deposit.` : ' They pay at the pharmacy.') : ''}`}
                      </p>
                    </li>,
                  ];
                  if (st.kind === 'questionnaire' && x.journey.reviewAnswers)
                    rows.push(
                      <li key="review">
                        <p className="cx-set__strong">Check your answers</p>
                        <p className="cx-set__help">A list of their answers, with a way to change any of them.</p>
                      </li>,
                    );
                  return rows;
                })}
              </ol>
              {x.funding === 'nhs' && x.journey.privateIfNotNhsEligible && (
                <p className="cx-set__dialogtext cx-num">Not eligible for NHS? They're offered a private appointment{p.privatePriceGbp !== null ? ` at ${money(p.privatePriceGbp)}` : ''}.</p>
              )}
              {!x.booking.online && <p className="cx-set__dialogtext">Online booking is off, so patients can only book by calling or coming in.</p>}
            </Dialog>

            <Dialog open={questions} onClose={() => setQuestions(false)} heading={x.journey.questionnaire?.name ?? 'Questionnaire'} footer={<Button label="Close" variant="primary" onClick={() => setQuestions(false)} />}>
              <dl className="cx-set__preview">
                <div>
                  <dt>Version</dt>
                  <dd className="cx-num">{x.journey.questionnaire?.version}</dd>
                </div>
                <div>
                  <dt>Set by</dt>
                  <dd>Healthya's clinical team, from the PGD</dd>
                </div>
              </dl>
              <p className="cx-set__dialogtext">The questions can't be changed at a branch. If one of them causes problems, tell Healthya support from the Help menu.</p>
            </Dialog>

            <Dialog open={aftercare} onClose={() => setAftercare(false)} heading={`Aftercare for ${x.name}`} footer={<Button label="Close" variant="primary" onClick={() => setAftercare(false)} />}>
              <p className="cx-set__help cx-num">
                Sent by email {amount(x.messages.aftercare.afterAmount, x.messages.aftercare.afterUnit)} after the consultation{msgOn('aftercare', 'email') ? '' : ', once email aftercare is ticked above'}. Sample patient shown.
              </p>
              <div className="cx-set__message">{fill(chosenTemplate?.body ?? STANDARD_AFTERCARE, branch)}</div>
            </Dialog>

            <Dialog
              open={copyTo !== null}
              onClose={() => setCopyTo(null)}
              heading={`Copy ${x.name} to another branch`}
              footer={
                <>
                  <Button label="Cancel" variant="secondary" onClick={() => setCopyTo(null)} />
                  <Button
                    label="Copy settings"
                    variant="primary"
                    isDisabled={!copyTo?.length}
                    onClick={() => {
                      const names = sampleBranches.filter((b) => copyTo?.includes(b.id)).map((b) => b.name);
                      toast(`${x.name} settings copied to ${names.join(' and ')}`);
                      setCopyTo(null);
                    }}
                  />
                </>
              }
            >
              <div className="cx-set__form">
                <CheckboxList label="Branches" value={copyTo ?? []} onChange={setCopyTo}>
                  {sampleBranches
                    .filter((b) => b.id !== branchId)
                    .map((b) => (
                      <CheckboxListItem key={b.id} value={b.id} label={b.name} />
                    ))}
                </CheckboxList>
                <p className="cx-set__dialogtext">Copies booking rules, the patient journey, price and payment, messages and follow-up, as saved here. Who delivers it, rooms and team alerts stay as they are at each branch.</p>
              </div>
            </Dialog>

            <Dialog
              open={copyFrom !== null}
              onClose={() => setCopyFrom(null)}
              heading={`Copy into ${x.name}`}
              footer={
                <>
                  <Button label="Cancel" variant="secondary" onClick={() => setCopyFrom(null)} />
                  <Button
                    label="Copy"
                    variant="primary"
                    isDisabled={!copyFrom?.from || !copyFrom.parts.length}
                    onClick={() => {
                      const src = list.find((y) => y.id === copyFrom?.from);
                      if (src && copyFrom) {
                        const c = structuredClone(src);
                        up((y) => ({
                          ...y,
                          booking: copyFrom.parts.includes('booking') ? c.booking : y.booking,
                          journey: copyFrom.parts.includes('journey') ? { ...y.journey, questionnaireOptional: c.journey.questionnaireOptional, reviewAnswers: c.journey.reviewAnswers } : y.journey,
                          messages: copyFrom.parts.includes('messages') ? c.messages : y.messages,
                          followUp: copyFrom.parts.includes('followup') ? c.followUp : y.followUp,
                        }));
                      }
                      setCopyFrom(null);
                    }}
                  />
                </>
              }
            >
              {copyFrom && (
                <div className="cx-set__form">
                  <Selector label="Copy from" placeholder="Choose a service" hasSearch value={copyFrom.from} onChange={(from: string) => setCopyFrom({ ...copyFrom, from })} options={list.filter((y) => y.id !== x.id).map((y) => ({ value: y.id, label: y.name }))} />
                  <CheckboxList label="What to copy" value={copyFrom.parts} onChange={(parts) => setCopyFrom({ ...copyFrom, parts })}>
                    <CheckboxListItem value="booking" label="Booking rules" />
                    <CheckboxListItem value="journey" label="Questionnaire and answer checks" description="The steps and their labels stay as they are." />
                    <CheckboxListItem value="messages" label="Patient messages" />
                    <CheckboxListItem value="followup" label="Follow-up" />
                  </CheckboxList>
                  <p className="cx-set__help">Nothing changes until you save.</p>
                </div>
              )}
            </Dialog>
          </div>
        );
      }}
    </Frame>
  );
}
