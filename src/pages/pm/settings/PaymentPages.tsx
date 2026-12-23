import { CheckboxList, CheckboxListItem } from '@astryxdesign/core/CheckboxList';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { StatusBadge } from '../../../components/data/StatusBadge';
import { Banner } from '@astryxdesign/core/Banner';
import { Icon } from '../../../components/ui/Icon';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { DateInput } from '@astryxdesign/core/DateInput';
import { MoneyInput } from '../../../components/astryx/MoneyInput';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { TextInput } from '@astryxdesign/core/TextInput';
import { errorStatus } from '../../../components/astryx/status';
import { useState } from 'react';
import type { ConsultationPrices, DiscountCode, PaymentMethods, RefundBand, RefundRules, SettingFile } from '../../../types/contract';
import { SentenceRule } from '../../../components/settings/SentenceRule';
import { EmptyView } from '../../../components/ui/States';
import { TODAY, day, money, num, text, useSetting } from '../../../lib/settings';
import { useMock } from '../../../lib/useMock';
import { Block, Dialog, Frame, type PageProps } from './frame';
import { Selector } from '@astryxdesign/core/Selector';

/* ---------------- Refund rules ---------------- */

/** Sample defaults, to confirm. */
const RECOMMENDED: RefundRules = { bands: [{ moreThanHours: 24, refundPct: 100 }, { moreThanHours: 2, refundPct: 50 }], otherwisePct: 0, dna: { depositPct: 0, fullPct: 0 } };
const pctOk = (n: number) => n >= 0 && n <= 100;
const pctError = (n: number) => (pctOk(n) ? null : 'Enter a refund between 0% and 100%.');

function bandError(bands: RefundBand[], i: number): string | null {
  const b = bands[i];
  if (!(b.moreThanHours > 0)) return 'Enter the hours, above 0.';
  if (i > 0 && !(b.moreThanHours < bands[i - 1].moreThanHours)) return `This must be fewer than ${bands[i - 1].moreThanHours} hours, the rule above it.`;
  return pctError(b.refundPct);
}

const refundPct = (r: RefundRules, hoursBefore: number) => r.bands.find((b) => hoursBefore > b.moreThanHours)?.refundPct ?? r.otherwisePct;
const hoursWords = (h: number) => (h >= 48 && h % 24 === 0 ? `${h / 24} days` : `${h} ${h === 1 ? 'hour' : 'hours'}`);

/** One example for each rule: a notice period that falls inside it. */
function exampleNotices(r: RefundRules): number[] {
  const hs = r.bands.map((b) => b.moreThanHours);
  const out = hs.map((h, i) => (i === 0 ? h * 2 : Math.max(h + 1, Math.round((h + hs[i - 1]) / 2))));
  const last = hs[hs.length - 1];
  return [...out, last > 1 ? Math.max(1, Math.floor(last / 2)) : 0.5];
}

export function RefundRulesPage({ def, branchId }: PageProps) {
  const s = useSetting<RefundRules>(def.id, branchId);
  const v = s.value;
  const valid = (r: RefundRules) => r.bands.every((_, i) => !bandError(r.bands, i)) && pctOk(r.otherwisePct) && pctOk(r.dna.depositPct) && pctOk(r.dna.fullPct);
  const errors = v && v.bands.length ? v.bands.filter((_, i) => bandError(v.bands, i)).length + [v.otherwisePct, v.dna.depositPct, v.dna.fullPct].filter((n) => !pctOk(n)).length : 0;
  // ?state=empty shows a branch that has never set rules
  const [started, setStarted] = useState(false);

  return (
    <Frame def={def} s={s} errors={errors}>
      {(v, { empty }) => {
        const none = v.bands.length === 0 || (empty && !started);
        if (none) {
          return (
            <>
              <Banner
                status="warning"
                title="No refund rules set"
                description="Patients who cancel get nothing back. Start from the recommended rules, then change them to suit you."
                endContent={
                  <Button
                    label="Use recommended rules"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setStarted(true);
                      s.set(RECOMMENDED);
                    }}
                  />
                }
              />
              <Block heading="Recommended rules" help="What most pharmacies start with.">
                <ul className="cx-set__list">
                  <li>Cancelled more than 24 hours before: 100% back.</li>
                  <li>Between 24 and 2 hours before: 50% back.</li>
                  <li>Less than 2 hours before, or a no-show: nothing back.</li>
                </ul>
              </Block>
            </>
          );
        }

        const setBand = (i: number, patch: Partial<RefundBand>) => s.set((x) => ({ ...x, bands: x.bands.map((b, j) => (j === i ? { ...b, ...patch } : b)) }));
        const last = v.bands[v.bands.length - 1];
        const ok = valid(v);
        const price = 30;
        const deposit = 10;

        return (
          <>
            <Block heading="Cancellations" help="How much a patient gets back depends on how much notice they give.">
              <div className="cx-rule__list">
                {v.bands.map((b, i) => (
                  <SentenceRule
                    key={i}
                    error={bandError(v.bands, i)}
                    onRemove={v.bands.length > 1 ? () => s.set((x) => ({ ...x, bands: x.bands.filter((_, j) => j !== i) })) : undefined}
                    removeLabel={`Remove the rule for more than ${b.moreThanHours} hours`}
                    parts={[
                      i === 0 ? 'If a patient cancels more than' : `Between ${hoursWords(v.bands[i - 1].moreThanHours)} and`,
                      { label: 'Hours before the appointment', value: b.moreThanHours, min: 1, max: 720, suffix: 'hours', onChange: (n) => setBand(i, { moreThanHours: n }) },
                      'before, refund',
                      { label: 'Refund, per cent', value: b.refundPct, min: 0, max: 100, suffix: '%', onChange: (n) => setBand(i, { refundPct: n }) },
                    ]}
                  />
                ))}
                <SentenceRule
                  error={pctError(v.otherwisePct)}
                  parts={[
                    `Less than ${hoursWords(last.moreThanHours)} before, refund`,
                    { label: 'Refund for the shortest notice, per cent', value: v.otherwisePct, min: 0, max: 100, suffix: '%', onChange: (n) => s.set((x) => ({ ...x, otherwisePct: n })) },
                  ]}
                />
              </div>
              <div>
                <Button label="Add band" variant="secondary" icon={<Icon name="plus" size={14} />} isDisabled={!(last.moreThanHours > 1)} onClick={() => s.set((x) => ({ ...x, bands: [...x.bands, { moreThanHours: Math.max(1, Math.floor(last.moreThanHours / 2)), refundPct: x.otherwisePct }] }))} />
              </div>
            </Block>

            <Block heading="No-show" help="When a patient doesn't turn up and hasn't cancelled.">
              <div className="cx-rule__list">
                <SentenceRule
                  error={pctError(v.dna.depositPct) ?? pctError(v.dna.fullPct)}
                  parts={[
                    'Refund',
                    { label: 'Refund of the deposit, per cent', value: v.dna.depositPct, min: 0, max: 100, suffix: '%', onChange: (n) => s.set((x) => ({ ...x, dna: { ...x.dna, depositPct: n } })) },
                    'of the deposit and',
                    { label: 'Refund of the full price, per cent', value: v.dna.fullPct, min: 0, max: 100, suffix: '%', onChange: (n) => s.set((x) => ({ ...x, dna: { ...x.dna, fullPct: n } })) },
                    'of the full price.',
                  ]}
                />
              </div>
            </Block>

            <Block heading="What a patient gets back" help={`Worked out from the rules above, for a ${money(price)} service with a ${money(deposit)} deposit. It updates as you change them.`}>
              {ok ? (
                <Table verticalAlign="middle">
                  <TableHeader>
<TableRow isHeaderRow>
                    <TableHeaderCell scope="col">What happened</TableHeaderCell>
                    <TableHeaderCell scope="col" className="cx-table__num">Paid {money(price)} in full</TableHeaderCell>
                    <TableHeaderCell scope="col" className="cx-table__num">Paid the {money(deposit)} deposit</TableHeaderCell>
                  </TableRow>
</TableHeader>
                  <TableBody>
                    {exampleNotices(v).map((h) => {
                      const pct = refundPct(v, h);
                      return (
                        <TableRow key={h}>
                          <TableCell>Cancelled {h < 1 ? '30 minutes' : hoursWords(h)} before</TableCell>
                          <TableCell className="cx-table__num">
                            <span className="cx-num">
                              {money((price * pct) / 100)} back <span className="cx-set__muted">({pct}%)</span>
                            </span>
                          </TableCell>
                          <TableCell className="cx-table__num">
                            <span className="cx-num">{money((deposit * pct) / 100)} back</span>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                    <TableRow>
                      <TableCell>No-show</TableCell>
                      <TableCell className="cx-table__num">
                        <span className="cx-num">
                          {money((price * v.dna.fullPct) / 100)} back <span className="cx-set__muted">({v.dna.fullPct}%)</span>
                        </span>
                      </TableCell>
                      <TableCell className="cx-table__num">
                        <span className="cx-num">{money((deposit * v.dna.depositPct) / 100)} back</span>
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              ) : (
                <p className="cx-set__help">Fix the rules above to see the examples.</p>
              )}
              <p className="cx-set__help is-wide">Refunds go back to the card used online. Money taken at the pharmacy is refunded at the till, not here.</p>
            </Block>
          </>
        );
      }}
    </Frame>
  );
}

/* ---------------- Payment methods ---------------- */

export function PaymentMethodsPage({ def, branchId }: PageProps) {
  const s = useSetting<PaymentMethods>(def.id, branchId);
  return (
    <Frame def={def} s={s} readOnlyNote={<Banner status="info" title="Healthya support makes changes to payment methods. Ask them from the Help menu." />}>
      {(v) => (
        <>
          <Block heading="Online card payments" help="Deposits and full payments patients make when they book or order online.">
            <dl className="cx-set__preview">
              <div>
                <dt>Status</dt>
                <dd>{v.online.status === 'connected' ? <Badge variant="success" label="Connected" icon={<Icon name="check" size={12} />} /> : <Badge variant="warning" label="Not connected" icon={<Icon name="triangle-warning" size={12} />} />}</dd>
              </div>
              <div>
                <dt>Card provider</dt>
                <dd>{v.online.provider}</dd>
              </div>
              <div>
                <dt>Paid out to</dt>
                <dd className="cx-num">Bank account ending {v.online.payoutEnding}</dd>
              </div>
              <div>
                <dt>Paid out</dt>
                <dd>{v.online.payoutSchedule}</dd>
              </div>
            </dl>
          </Block>
          <Block heading="In-pharmacy payments" help="Money taken at the counter. Your team records it in ConX so it shows in Payments.">
            <dl className="cx-set__preview">
              <div>
                <dt>Status</dt>
                <dd>{v.inPharmacy.on ? <Badge variant="success" label="Recorded in ConX" icon={<Icon name="check" size={12} />} /> : <Badge variant="neutral" label="Not recorded" />}</dd>
              </div>
              <div>
                <dt>Taken as</dt>
                <dd>{v.inPharmacy.methods.join(', ')}</dd>
              </div>
            </dl>
          </Block>
        </>
      )}
    </Frame>
  );
}

/* ---------------- Discount codes ---------------- */

type CodeDraft = { code: string; kind: 'percent' | 'fixed'; amount: number; services: string[]; start: string; end: string; limit: number };
const BLANK: CodeDraft = { code: '', kind: 'percent', amount: 10, services: [], start: TODAY, end: '', limit: NaN };
const discountText = (c: Pick<DiscountCode, 'kind' | 'amount'>) => (c.kind === 'percent' ? `${c.amount}% off` : `${money(c.amount)} off`);
const pays = (price: number, c: Pick<DiscountCode, 'kind' | 'amount'>) => Math.max(0, c.kind === 'percent' ? price * (1 - c.amount / 100) : price - c.amount);

function codeStatus(c: DiscountCode): { tone: 'success' | 'info' | 'neutral'; label: string } {
  if (c.ended || c.end < TODAY) return { tone: 'neutral', label: 'Ended' };
  if (c.limit !== null && c.used >= c.limit) return { tone: 'neutral', label: 'Used up' };
  if (c.start > TODAY) return { tone: 'info', label: 'Scheduled' };
  return { tone: 'success', label: 'Active' };
}

export function DiscountCodesPage({ def, branchId }: PageProps) {
  const s = useSetting<DiscountCode[]>(def.id, branchId);
  const prices = useMock<SettingFile<ConsultationPrices>>('settings/consultation-prices', branchId);
  const services = prices.data?.value.rows ?? [];
  const [creating, setCreating] = useState(false);
  const [d, setD] = useState<CodeDraft>(BLANK);
  const [tried, setTried] = useState(false);
  const [end, setEnd] = useState<DiscountCode | null>(null);

  const codes = s.value ?? [];
  const err: Partial<Record<keyof CodeDraft, string>> = {};
  if (!/^[A-Z0-9]{4,16}$/.test(d.code)) err.code = 'Use 4 to 16 letters and numbers, no spaces.';
  else if (codes.some((c) => c.code === d.code)) err.code = 'This code already exists.';
  if (!(d.amount > 0) || (d.kind === 'percent' && d.amount > 100)) err.amount = d.kind === 'percent' ? 'Enter a percentage from 1 to 100.' : 'Enter an amount above £0.';
  if (!d.start) err.start = 'Choose a start date.';
  if (!d.end) err.end = 'Choose an end date.';
  else if (d.start && d.end < d.start) err.end = 'The end date must be on or after the start date.';
  if (!Number.isNaN(d.limit) && !(d.limit >= 1)) err.limit = 'Enter 1 or more, or leave it empty for no limit.';
  const show = (k: keyof CodeDraft) => (tried ? err[k] : undefined);
  const exampleService = services.find((x) => d.services.includes(x.service)) ?? services[0];

  return (
    <Frame
      def={def}
      s={s}
      actions={
        <Button label="Create code" variant="primary" icon={<Icon name="plus" size={14} />} onClick={() => {
            setD(BLANK);
            setTried(false);
            setCreating(true);
          }} />
      }
    >
      {(list, { empty, toast }) => {
        const rows = empty ? [] : list;
        const create = () => {
          if (Object.keys(err).length) return setTried(true);
          s.commit((x) => [{ id: `d${Date.now()}`, code: d.code, kind: d.kind, amount: d.amount, services: d.services, start: d.start, end: d.end, used: 0, limit: Number.isNaN(d.limit) ? null : d.limit, ended: false }, ...x], `Created ${d.code}`);
          setCreating(false);
          toast(`${d.code} created`);
        };
        return (
          <>
            <div className="cx-set__card is-flush">
              {rows.length === 0 ? (
                <EmptyView compact icon="ticket" title="No discount codes yet" body="Create a code and patients can enter it when they book online." action={<Button label="Create code" variant="primary" onClick={() => setCreating(true)} />} />
              ) : (
                <Table verticalAlign="top">
                  <TableHeader>
<TableRow isHeaderRow>
                    <TableHeaderCell scope="col">Code</TableHeaderCell>
                    <TableHeaderCell scope="col">Discount</TableHeaderCell>
                    <TableHeaderCell scope="col">Works on</TableHeaderCell>
                    <TableHeaderCell scope="col">Valid</TableHeaderCell>
                    <TableHeaderCell scope="col" className="cx-table__num">Used</TableHeaderCell>
                    <TableHeaderCell scope="col">Status</TableHeaderCell>
                    <TableHeaderCell scope="col">
                      <span className="cx-visually-hidden">Actions</span>
                    </TableHeaderCell>
                  </TableRow>
</TableHeader>
                  <TableBody>
                    {rows.map((c) => {
                      const st = codeStatus(c);
                      return (
                        <TableRow key={c.id}>
                          <TableCell>
                            <span className="cx-set__code">{c.code}</span>
                          </TableCell>
                          <TableCell>
                            <span className="cx-num">{discountText(c)}</span>
                          </TableCell>
                          <TableCell>{c.services.length ? c.services.join(', ') : 'Every service'}</TableCell>
                          <TableCell>
                            <span className="cx-num">
                              {day(c.start)} to {day(c.end)}
                            </span>
                          </TableCell>
                          <TableCell>
                            <span className="cx-num">{c.limit === null ? `${c.used}, no limit` : `${c.used} of ${c.limit}`}</span>
                          </TableCell>
                          <TableCell>
                            <StatusBadge tone={st.tone} label={st.label} />
                          </TableCell>
                          <TableCell>
                            {(st.label === 'Active' || st.label === 'Scheduled') && (
                              <>
                                <MoreMenu
                                  label={`More actions for ${c.code}`}
                                  variant="ghost"
                                  size="sm"
                                  items={[
                                    {
                                      label: 'Copy code',
                                      onClick: () => {
                                        void navigator.clipboard?.writeText(c.code);
                                        toast(`${c.code} copied`);
                                      },
                                    },
                                    { label: 'End now', variant: 'destructive', onClick: () => setEnd(c) },
                                  ]}
                                />
                              </>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
              <p className="cx-set__tablenote">Codes work on online bookings only. A code is never applied to an NHS service.</p>
            </div>

            <Dialog
              open={creating}
              onClose={() => setCreating(false)}
              heading="Create discount code"
              size="large"
              footer={
                <>
                  <Button label="Cancel" variant="secondary" onClick={() => setCreating(false)} />
                  <Button label="Create code" variant="primary" onClick={create} />
                </>
              }
            >
              <div className="cx-set__form">
                <div className="cx-set__lookup">
                  <TextInput label="Code" description="What the patient types in. Letters and numbers only." value={d.code} status={errorStatus(show('code'))} onChange={(e) => setD((x) => ({ ...x, code: text(e).toUpperCase().replace(/[^A-Z0-9]/g, '') }))} />
                  <Button label="Generate" variant="secondary" onClick={() => setD((x) => ({ ...x, code: `SAVE${Math.random().toString(36).slice(2, 6).toUpperCase()}` }))} />
                </div>
                <div className="cx-set__grid">
                  <Selector label="Type of discount" value={d.kind} onChange={(v) => setD((x) => ({ ...x, kind: v as CodeDraft['kind'] }))} options={[
                      { value: 'percent', label: 'Percentage off' },
                      { value: 'fixed', label: 'Fixed amount off' },
                    ]} />
                  {d.kind === 'percent' ? (
                    <NumberInput label="Percentage off" units="%" min={1} max={100} value={Number.isNaN(d.amount) ? null : d.amount} status={errorStatus(show('amount'))} onChange={(e) => setD((x) => ({ ...x, amount: num(e) }))} />
                  ) : (
                    <MoneyInput label="Amount off" min={0} value={Number.isNaN(d.amount) ? null : d.amount} error={show('amount')} onChange={(e) => setD((x) => ({ ...x, amount: num(e) }))} />
                  )}
                </div>
                <CheckboxList
                  label="Services it works on"
                  description="Tick none and it works on every private service."
                  value={d.services}
                  onChange={(services) => setD((x) => ({ ...x, services }))}
                >
                  {services.map((x) => (
                    <CheckboxListItem key={x.id} value={x.service} label={x.service} />
                  ))}
                </CheckboxList>
                <div className="cx-set__grid">
                  <DateInput label="Starts" value={(d.start || undefined) as never} status={errorStatus(show('start'))} onChange={(e) => setD((x) => ({ ...x, start: text(e ?? '') }))} />
                  <DateInput label="Ends" value={(d.end || undefined) as never} status={errorStatus(show('end'))} onChange={(e) => setD((x) => ({ ...x, end: text(e ?? '') }))} />
                </div>
                <NumberInput label="Usage limit (optional)" description="How many times the code can be used in total. Leave empty for no limit." min={1} value={Number.isNaN(d.limit) ? null : d.limit} status={errorStatus(show('limit'))} onChange={(e) => setD((x) => ({ ...x, limit: num(e) }))} />
                {exampleService && !err.amount && (
                  <p className="cx-set__example cx-num">
                    With this code, {exampleService.service} costs the patient {money(pays(exampleService.priceGbp, d))} and not {money(exampleService.priceGbp)}.
                  </p>
                )}
              </div>
            </Dialog>

            <Dialog
              open={end !== null}
              onClose={() => setEnd(null)}
              heading={`End ${end?.code ?? ''} now?`}
              size="small"
              footer={
                <>
                  <Button label="Keep it" variant="secondary" onClick={() => setEnd(null)} />
                  <Button
                    label="End code"
                    variant="destructive"
                    onClick={() => {
                      if (end) {
                        s.commit((x) => x.map((c) => (c.id === end.id ? { ...c, ended: true } : c)), `Ended ${end.code}`);
                        toast(`${end.code} ended`);
                      }
                      setEnd(null);
                    }}
                  />
                </>
              }
            >
              <p className="cx-set__dialogtext">The code stops working straight away. Patients who already booked with it keep their discount. It can't be started again.</p>
            </Dialog>
          </>
        );
      }}
    </Frame>
  );
}
