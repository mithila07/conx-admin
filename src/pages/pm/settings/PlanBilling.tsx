import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { Selector } from '@astryxdesign/core/Selector';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Tooltip } from '@astryxdesign/core/Tooltip';
import type { BillingInvoice, InvoiceStatus, PaymentMethod, PlanAndBilling } from '../../../types/contract';
import { CardLogo, DirectDebitLogo } from '../../../components/ui/PaymentLogos';
import { Tabs } from '../../../components/patients/Tabs';
import { StatusBadge } from '../../../components/data/StatusBadge';
import { Icon } from '../../../components/ui/Icon';
import { formatMoney } from '../../../lib/format';
import { SUPPORT } from '../../../lib/help';
import { day, text, useSetting } from '../../../lib/settings';
import { EXPIRING, RYFT_SSO_URL, billingReview as reviewState, invoiceTotal, type BillingView } from '../../../lib/billing';
import { Block, Dialog, Frame, type PageProps } from './frame';

type Tab = 'overview' | 'usage' | 'payment' | 'invoices' | 'prices';
const TABS: { id: Tab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'usage', label: 'Usage this month' },
  { id: 'payment', label: 'Payment method' },
  { id: 'invoices', label: 'Invoices' },
  { id: 'prices', label: 'Price changes' },
];

const STATUS: Record<InvoiceStatus, { label: string; tone: 'success' | 'info' | 'critical' | 'neutral' }> = {
  upcoming: { label: 'Upcoming', tone: 'info' },
  paid: { label: 'Paid', tone: 'success' },
  failed: { label: 'Failed', tone: 'critical' },
  refunded: { label: 'Refunded', tone: 'neutral' },
};

/** Pence under £1, pounds above: "4p each", "£1.50 each". */
const unitPrice = (gbp: number) => (gbp < 1 ? `${Math.round(gbp * 100)}p` : formatMoney(gbp));
const priceWords = (p: PlanAndBilling['prices'][number]) => (p.priceGbp === null ? 'Included' : `${unitPrice(p.priceGbp)} ${p.unit === 'month' ? 'a month' : 'each'}`);
const methodWords = (m: PaymentMethod) => (m.kind === 'card' ? `${m.brand} ••${m.last4}, expires ${m.expires}` : `Direct Debit · ${m.bank} ••${m.last2}`);
const methodShort = (m: PaymentMethod) => (m.kind === 'card' ? `${m.brand} ••${m.last4}` : `${m.bank} ••${m.last2}`);
const usageCost = (v: PlanAndBilling) => v.usage.reduce((n, u) => n + (u.unitGbp ?? 0) * u.count, 0);
const fixedCost = (v: PlanAndBilling) => v.prices.filter((p) => p.unit === 'month' && p.priceGbp).reduce((n, p) => n + (p.priceGbp ?? 0), 0);
const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());


/** Plan and billing (plan-and-billing-design.md): plan, prices, usage, how you pay, invoices and price changes. */
export function PlanBillingPage({ def, branchId }: PageProps) {
  const s = useSetting<PlanAndBilling>(def.id, branchId);
  const [params, setParams] = useSearchParams();
  const mode = params.get('billing');
  const tab = (TABS.find((t) => t.id === params.get('tab'))?.id ?? 'overview') as Tab;
  const go = (t: Tab) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        if (t === 'overview') n.delete('tab');
        else n.set('tab', t);
        return n;
      },
      { replace: true },
    );


  return (
    <Frame def={def} s={s} readOnlyNote={<></>}>
      {(stored, { toast }) => {
        const v = reviewState(stored, mode);
        const next = fixedCost(v) + usageCost(v);
        const cardExpiring = v.payment?.kind === 'card' && v.payment.expires === EXPIRING;

        return (
          <div className="cx-bill">
            {v.plan.pharmacies.length > 1 && <Pharmacies names={v.plan.pharmacies} />}

            {/* 4.1: only when something needs doing */}
            {!v.payment && (
              <Banner status="error" title={`Add a payment method in Ryft by ${day(v.nextPaymentOn)} so your service isn't interrupted.`} endContent={<RyftButton variant="primary" />} />
            )}
            {v.failed && (
              <Banner
                status="error"
                title={`Your payment of ${formatMoney(v.failed.amountGbp)} on ${day(v.failed.on)} failed. We'll try again on ${day(v.failed.retryOn)}.`}
                description="Pay it now or change how you pay in Ryft."
                endContent={<RyftButton label="Pay in Ryft" variant="primary" />}
              />
            )}
            {cardExpiring && v.payment?.kind === 'card' && (
              <Banner status="warning" title={`Your card ending ${v.payment.last4} expires at the end of this month.`} description="Add a new card in Ryft and make it the default." endContent={<RyftButton />} />
            )}
            {v.methods.some((m) => m.pending) && <Banner status="success" title="Direct Debit is being set up in Ryft. It can take up to 3 working days." description={v.payment ? `${methodShort(v.payment)} stays the default until you change it in Ryft.` : undefined} />}

            <Tabs label="Plan and billing" items={TABS} current={tab} onChange={(t) => go(t as Tab)} controls="cx-bill-panel" />

            <div id="cx-bill-panel" role="tabpanel" className="cx-bill__panel">
              {tab === 'overview' && <Overview v={v} next={next} go={go} onChange={() => go('payment')} />}
              {tab === 'usage' && <Usage v={v} />}
              {tab === 'payment' && (
                <PaymentTab v={v} />
              )}
              {tab === 'invoices' && <Invoices v={v} toast={toast} />}
              {tab === 'prices' && <PriceChanges v={v} />}
            </div>

          </div>
        );
      }}
    </Frame>
  );
}

/** "This plan covers 3 pharmacies", with the names on request. */
function Pharmacies({ names }: { names: string[] }) {
  const [open, setOpen] = useState(false);
  return (
    <p className="cx-set__help is-wide">
      This plan covers {names.length} pharmacies.{' '}
      <button type="button" className="cx-link" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'Hide them' : 'See which'}
      </button>
      {open && <span className="cx-bill__sites">{names.join(', ')}. Usage here is for this pharmacy; the plan total is for the whole account.</span>}
    </p>
  );
}

/* ---------------- Overview ---------------- */

function Overview({ v, next, go, onChange }: { v: BillingView; next: number; go: (t: Tab) => void; onChange: () => void }) {
  const fixed = fixedCost(v);
  const used = usageCost(v);
  return (
    <>
      <div className="cx-bill__cards">
        <section className="cx-set__card cx-bill__card" aria-labelledby="bill-plan">
          <h3 id="bill-plan" className="cx-bill__label">
            Your plan
          </h3>
          <p className="cx-bill__big">{v.plan.name}</p>
          <p className="cx-set__help">Active since {day(v.plan.since)}</p>
          <p className="cx-num">{formatMoney(fixed)} a month + what you use</p>
          <div className="cx-bill__foot">
            <Button label="See prices" variant="secondary" size="sm" onClick={() => document.getElementById('bill-prices')?.focus()} />
          </div>
        </section>
        <section className="cx-set__card cx-bill__card" aria-labelledby="bill-next">
          <h3 id="bill-next" className="cx-bill__label">
            Next payment
          </h3>
          <p className="cx-bill__big cx-num">About {formatMoney(next)}</p>
          <p className="cx-set__help">On {day(v.nextPaymentOn)}, plus VAT</p>
          <p className="cx-num">
            {formatMoney(fixed)} fixed + {formatMoney(used)} used so far
          </p>
          <div className="cx-bill__foot">
            <Button label="See usage" variant="secondary" size="sm" onClick={() => go('usage')} />
          </div>
        </section>
        <section className="cx-set__card cx-bill__card" aria-labelledby="bill-pay">
          <h3 id="bill-pay" className="cx-bill__label">
            Paying by
          </h3>
          {v.payment ? (
            <>
              <p className="cx-bill__big cx-bill__paying">
                {v.payment.kind === 'direct-debit' ? (
                  <DirectDebitLogo height={26} />
                ) : (
                  <>
                    <CardLogo brand={v.payment.brand} height={22} /> <span className="cx-num">••{v.payment.last4}</span>
                  </>
                )}
              </p>
              <p className="cx-set__help">{v.payment.kind === 'card' ? `Expires ${v.payment.expires}` : `${v.payment.bank} ••${v.payment.last2}`}</p>
            </>
          ) : (
            <>
              <p className="cx-bill__big">Not set up</p>
              <p className="cx-set__help">Add a card or Direct Debit in Ryft.</p>
            </>
          )}
          <p>Taken on the {ordinal(v.billingDay)} of each month</p>
          <div className="cx-bill__foot">
            <Button label="See payment methods" variant="secondary" size="sm" onClick={onChange} />
          </div>
        </section>
      </div>

      <div className="cx-set__card is-flush">
        <div className="cx-set__toolbar">
          <h3 id="bill-prices" className="cx-set__cardtitle" tabIndex={-1}>
            Your prices
          </h3>
        </div>
        <Table verticalAlign="middle">
          <TableHeader>
            <TableRow isHeaderRow>
              <TableHeaderCell scope="col">What</TableHeaderCell>
              <TableHeaderCell scope="col" className="cx-table__num">
                Price
              </TableHeaderCell>
              <TableHeaderCell scope="col">
                <span className="cx-visually-hidden">How it's charged</span>
              </TableHeaderCell>
            </TableRow>
          </TableHeader>
          <TableBody>
            {v.prices.map((p) => (
              <TableRow key={p.id}>
                <TableCell>
                  <span className="cx-bill__what">
                    {p.what}
                    {p.help && <Help text={p.help} what={p.what} />}
                  </span>
                </TableCell>
                <TableCell className="cx-table__num">
                  <span className="cx-num">
                    {priceWords(p)}
                    {p.wasGbp !== undefined && ' '}
                    {p.wasGbp !== undefined && (
                      <s className="cx-set__muted">
                        <span className="cx-visually-hidden">was </span>
                        {unitPrice(p.wasGbp)}
                      </s>
                    )}
                  </span>
                </TableCell>
                <TableCell>
                  <span className="cx-set__muted">{p.note}</span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="cx-set__tablenote">Prices exclude VAT at {v.vatPct}%.</p>
      </div>

      <Block heading="Healthya products">
        <ul className="cx-bill__products">
          {v.products.map((p) => (
            <li key={p.id}>
              <span>
                <span className="cx-set__strong">{p.name}</span>
                <span className="cx-set__sub">{p.line}</span>
              </span>
              {p.state === 'in-use' ? (
                <span className="cx-bill__pstate">
                  <span className="cx-num">{p.priceGbp === null ? 'Included' : `${formatMoney(p.priceGbp)} a month`}</span>
                  <StatusBadge tone="success" label="In use" />
                </span>
              ) : (
                <span className="cx-bill__pstate">
                  <span className="cx-num cx-set__muted">From {formatMoney(p.priceGbp ?? 0)} a month</span>
                  <Link to="/pm/account/products" className="cx-link">
                    Ask about it
                  </Link>
                </span>
              )}
            </li>
          ))}
        </ul>
        <p className="cx-set__help">
          To change or end your plan, call Healthya on{' '}
          <a className="cx-link cx-num" href={`tel:${SUPPORT.tel}`}>
            {SUPPORT.phone}
          </a>
          .
        </p>
      </Block>
    </>
  );
}

/** An ⓘ button with one line, on hover and focus. */
function Help({ text: t, what }: { text: string; what: string }) {
  const [el, setEl] = useState<HTMLButtonElement | null>(null);
  return (
    <>
      <button type="button" ref={setEl} className="cx-bill__info" aria-label={`What counts: ${what}`}>
        <Icon name="info" size={13} />
      </button>
      {el && <Tooltip anchorRef={{ current: el }} content={t} />}
    </>
  );
}

/* ---------------- Usage this month ---------------- */

type Line = { id: string; what: string; sub?: React.ReactNode; count: React.ReactNode; price: string; listGbp: number; lastGbp: number | null; discount?: { label: string; gbp: number } };

/** The month as a statement: every fixed charge, every usage charge at its list price, each discount on its own line, then VAT and the total. */
function Usage({ v }: { v: BillingView }) {
  const price = (id: string) => v.prices.find((p) => p.id === id);
  const fixed: Line[] = v.prices
    .filter((p) => p.unit === 'month' && p.priceGbp)
    .map((p) => {
      const list = p.wasGbp ?? p.priceGbp!;
      return {
        id: p.id,
        what: p.what,
        count: 'Monthly',
        price: `${formatMoney(list)} a month`,
        listGbp: list,
        lastGbp: list,
        discount: p.wasGbp !== undefined ? { label: `${p.what}: ${formatMoney(p.wasGbp - p.priceGbp!)} off a month`, gbp: p.wasGbp - p.priceGbp! } : undefined,
      };
    });
  const used: Line[] = v.usage.map((u) => {
    const pr = price(u.id);
    const each = pr?.wasGbp ?? u.unitGbp;
    const list = (each ?? 0) * u.count;
    return {
      id: u.id,
      what: u.what,
      sub: u.split && (
        <span className="cx-set__sub cx-num">
          {u.split.map((x, i) => (
            <span key={x.label}>
              {i > 0 && ' · '}
              {x.label}{' '}
              {x.href ? (
                <Link to={x.href} className="cx-link">
                  {x.count}
                </Link>
              ) : (
                x.count
              )}
            </span>
          ))}
        </span>
      ),
      count: (
        <Link to={u.href} className="cx-link cx-num" aria-label={`${u.count} ${u.what}, open ${u.linkLabel}`}>
          {u.count.toLocaleString('en-GB')}
        </Link>
      ),
      price: each === null ? 'Included' : `${unitPrice(each)} each`,
      listGbp: list,
      lastGbp: u.lastMonthGbp,
      discount: pr?.wasGbp !== undefined && u.unitGbp !== null ? { label: `${u.what}: ${unitPrice(pr.wasGbp - u.unitGbp)} off each, ${u.count} used`, gbp: (pr.wasGbp - u.unitGbp) * u.count } : undefined,
    };
  });
  const lines = [...fixed, ...used];
  const discounts = lines.filter((l) => l.discount).map((l) => l.discount!);
  const gross = lines.reduce((n, l) => n + l.listGbp, 0);
  const off = discounts.reduce((n, d) => n + d.gbp, 0);
  const net = gross - off;
  const vat = Math.round(net * v.vatPct) / 100;
  const max = Math.max(...lines.map((l) => Math.max(l.listGbp, l.lastGbp ?? 0)), 1);

  const csv = () => {
    const rows = [
      ['What', 'Used', 'Price', 'Cost'],
      ...lines.map((l) => [l.what, typeof l.count === 'string' ? l.count : String(v.usage.find((u) => u.id === l.id)?.count ?? ''), l.price, l.listGbp.toFixed(2)]),
      ...discounts.map((d) => [`Discount: ${d.label}`, '', '', (-d.gbp).toFixed(2)]),
      ['Before VAT', '', '', net.toFixed(2)],
      [`VAT at ${v.vatPct}%`, '', '', vat.toFixed(2)],
      ['Total so far', '', '', (net + vat).toFixed(2)],
    ];
    const blob = new Blob([rows.map((r) => r.map((c) => `"${c}"`).join(',')).join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `usage-${v.period.from}-to-${v.period.asOf}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const row = (l: Line) => (
    <TableRow key={l.id}>
      <TableCell>
        <span className="cx-set__strong">{l.what}</span>
        {l.sub}
      </TableCell>
      <TableCell className="cx-table__num">{typeof l.count === 'string' ? <span className="cx-set__muted">{l.count}</span> : l.count}</TableCell>
      <TableCell className="cx-table__num">
        <span className="cx-num">{l.price}</span>
      </TableCell>
      <TableCell className="cx-table__num">
        <span className="cx-num">{formatMoney(l.listGbp)}</span>
      </TableCell>
      <TableCell>
        {l.lastGbp === null ? (
          <span className="cx-set__muted">No charge</span>
        ) : (
          <span className="cx-bill__vs">
            <span className="cx-bill__bars" aria-hidden="true">
              <span className="cx-bill__bar is-now" style={{ width: `${((l.listGbp - (l.discount?.gbp ?? 0)) / max) * 100}%` }} />
              <span className="cx-bill__bar" style={{ width: `${(l.lastGbp / max) * 100}%` }} />
            </span>
            <span className="cx-num cx-set__muted">
              {formatMoney(l.listGbp - (l.discount?.gbp ?? 0))} now, {formatMoney(l.lastGbp)} last month{l.discount ? ', after discount' : ''}
            </span>
          </span>
        )}
      </TableCell>
    </TableRow>
  );
  const group = (label: string) => (
    <TableRow className="cx-bill__group">
      <TableCell colSpan={5}>
        <span className="cx-bill__grouplabel">{label}</span>
      </TableCell>
    </TableRow>
  );
  const sum = (label: string, gbp: number, cls = '') => (
    <TableRow className={`cx-bill__sum ${cls}`}>
      <TableCell colSpan={3}>{label}</TableCell>
      <TableCell className="cx-table__num">
        <span className="cx-num">{gbp < 0 ? `−${formatMoney(-gbp)}` : formatMoney(gbp)}</span>
      </TableCell>
      <TableCell />
    </TableRow>
  );

  return (
    <div className="cx-set__card is-flush">
      <div className="cx-set__toolbar cx-bill__usagehead">
        <p className="cx-num">
          {day(v.period.from)} to {day(v.period.to)} · so far <strong>{formatMoney(net + vat)}</strong> with VAT, paid on {day(v.nextPaymentOn)}
          <span className="cx-set__sub">Usage to {day(v.period.asOf)}, updated daily. Charges are shown at full price, with each discount taken off below.</span>
        </p>
        <Button label="Export CSV" variant="secondary" size="sm" icon={<Icon name="download" size={13} />} onClick={csv} />
      </div>
      <Table verticalAlign="middle">
        <TableHeader>
          <TableRow isHeaderRow>
            <TableHeaderCell scope="col">What</TableHeaderCell>
            <TableHeaderCell scope="col" className="cx-table__num">
              Used
            </TableHeaderCell>
            <TableHeaderCell scope="col" className="cx-table__num">
              Price
            </TableHeaderCell>
            <TableHeaderCell scope="col" className="cx-table__num">
              Cost
            </TableHeaderCell>
            <TableHeaderCell scope="col">Against last month</TableHeaderCell>
          </TableRow>
        </TableHeader>
        <TableBody>
          {group('Every month')}
          {fixed.map(row)}
          {group('Used this month')}
          {used.map(row)}
          {discounts.length > 0 && group('Discounts')}
          {discounts.map((d) => (
            <TableRow key={d.label} className="cx-bill__discount">
              <TableCell colSpan={3}>
                <span className="cx-bill__discountlabel">
                  <Icon name="badge-percent" size={14} /> {d.label}
                </span>
              </TableCell>
              <TableCell className="cx-table__num">
                <span className="cx-num">−{formatMoney(d.gbp)}</span>
              </TableCell>
              <TableCell />
            </TableRow>
          ))}
          {sum('Total at full price', gross)}
          {off > 0 && sum('Discounts', -off, 'is-off')}
          {sum('Before VAT', net)}
          {sum(`VAT at ${v.vatPct}%`, vat)}
          {sum('Total so far', net + vat, 'is-total')}
        </TableBody>
      </Table>
    </div>
  );
}

/* ---------------- Payment method ---------------- */

function PaymentTab({ v }: { v: BillingView }) {
  const d = v.details;
  // Default first, then the rest as Ryft lists them
  const methods = [...v.methods].sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
  return (
    <>
      <section className="cx-set__card cx-set__block" aria-labelledby="bill-how">
        <div className="cx-bill__howhead">
          <div>
            <h3 id="bill-how" className="cx-set__blocktitle">
              How you pay
            </h3>
            <p className="cx-set__help">Your payment details are kept by Ryft, our payment provider, not in ConX. To add, change or remove a way to pay, sign in to your Ryft account.</p>
          </div>
          <RyftButton variant={v.payment ? 'secondary' : 'primary'} />
        </div>
        {methods.length === 0 ? (
          <div className="cx-bill__method">
            <span className="cx-bill__methodicon" aria-hidden="true">
              <Icon name="credit-card" size={18} />
            </span>
            <span>
              <span className="cx-set__strong">Not set up</span>
              <span className="cx-set__sub">Add a card or Direct Debit in Ryft before {day(v.nextPaymentOn)}.</span>
            </span>
          </div>
        ) : (
          <ul className="cx-bill__methods">
            {methods.map((m) => (
              <li key={m.id} className={`cx-bill__method ${m.isDefault ? 'is-default' : ''}`}>
                <span className="cx-bill__methodicon" aria-hidden="true">
                  {m.kind === 'direct-debit' ? <DirectDebitLogo height={18} /> : <CardLogo brand={m.brand} height={m.brand.toLowerCase() === 'visa' ? 14 : 20} />}
                </span>
                <span>
                  <span className="cx-bill__methodname">
                    <span className="cx-set__strong">{methodWords(m)}</span>
                    {m.isDefault && <StatusBadge tone="success" label="Default" />}
                    {m.pending && <StatusBadge tone="info" label="Being set up" />}
                  </span>
                  <span className="cx-set__sub">{m.isDefault ? `Pays the monthly ConX invoice, taken on the ${ordinal(v.billingDay)}.` : m.pending ? 'Ready within 3 working days.' : 'Saved in Ryft. Not used unless it becomes the default.'}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Block heading="Billing details" help="From your Ryft account, and printed on every invoice. To change them, use Manage in Ryft.">
        <dl className="cx-bill__details">
          <div>
            <dt>Business name</dt>
            <dd>{d.businessName}</dd>
          </div>
          <div>
            <dt>Billing address</dt>
            <dd className="cx-bill__address">{d.address}</dd>
          </div>
          <div>
            <dt>Billing emails</dt>
            <dd>{d.emails.join(', ')}</dd>
          </div>
          <div>
            <dt>VAT number</dt>
            <dd className="cx-num">{d.vatNumber || 'None'}</dd>
          </div>
          <div>
            <dt>Purchase order reference</dt>
            <dd className="cx-num">{d.poRef || 'None'}</dd>
          </div>
        </dl>
      </Block>

    </>
  );
}

/** Opens the branch's Ryft account in a new tab, signed in with their ConX account (set up at onboarding). */
function RyftButton({ label = 'Manage in Ryft', variant = 'secondary' }: { label?: string; variant?: 'primary' | 'secondary' }) {
  return <Button label={label} variant={variant} size="sm" icon={<Icon name="arrow-up-right-from-square" size={13} />} onClick={() => window.open(RYFT_SSO_URL, '_blank', 'noopener')} />;
}

/* ---------------- Invoices ---------------- */

function Invoices({ v, toast }: { v: BillingView; toast: (t: string) => void }) {
  const years = useMemo(() => [...new Set(v.invoices.map((i) => i.date.slice(0, 4)))], [v.invoices]);
  const [year, setYear] = useState(years[0] ?? '');
  const [open, setOpen] = useState<BillingInvoice | null>(null);
  const [emailing, setEmailing] = useState<BillingInvoice | null>(null);
  const [to, setTo] = useState('');
  const rows = v.invoices.filter((i) => i.date.startsWith(year));
  const period = (i: BillingInvoice) => `${day(i.from)} to ${day(i.to)}`;

  return (
    <div className="cx-set__card is-flush">
      <div className="cx-set__toolbar cx-bill__usagehead">
        <Selector label="Year" isLabelHidden width={120} value={year} onChange={(y: string) => setYear(y)} options={years.map((y) => ({ value: y, label: y }))} />
        <Button label="Download all (ZIP)" variant="secondary" size="sm" icon={<Icon name="download" size={13} />} onClick={() => toast(`Invoices for ${year} downloaded as a ZIP`)} />
      </div>
      {rows.length === 0 ? (
        <p className="cx-set__tablenote">No invoices yet. Your first one appears here on the day it's issued.</p>
      ) : (
        <Table verticalAlign="middle">
          <TableHeader>
            <TableRow isHeaderRow>
              <TableHeaderCell scope="col">Date</TableHeaderCell>
              <TableHeaderCell scope="col">Period</TableHeaderCell>
              <TableHeaderCell scope="col" className="cx-table__num">
                Amount with VAT
              </TableHeaderCell>
              <TableHeaderCell scope="col">Status</TableHeaderCell>
              <TableHeaderCell scope="col">
                <span className="cx-visually-hidden">Actions</span>
              </TableHeaderCell>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((i) => (
              <TableRow key={i.id}>
                <TableCell>
                  <span className="cx-num">{day(i.date)}</span>
                </TableCell>
                <TableCell>
                  <span className="cx-num">{period(i)}</span>
                </TableCell>
                <TableCell className="cx-table__num">
                  <span className="cx-num">
                    {i.status === 'upcoming' ? 'About ' : ''}
                    {formatMoney(invoiceTotal(i))}
                  </span>
                </TableCell>
                <TableCell>
                  <StatusBadge tone={STATUS[i.status].tone} label={STATUS[i.status].label} />
                </TableCell>
                <TableCell className="cx-table__num">
                  <span className="cx-bill__acts is-end">
                    {i.status === 'upcoming' && <Button label="See what's in it" variant="ghost" size="sm" onClick={() => setOpen(i)} />}
                    {i.status === 'failed' && <RyftButton label="Pay in Ryft" variant="primary" />}
                    {i.status !== 'upcoming' && <Button label="Download PDF" variant="ghost" size="sm" icon={<Icon name="download" size={13} />} onClick={() => printInvoice(i, v)} />}
                    {i.status !== 'upcoming' && (
                      <MoreMenu size="sm" variant="ghost"
                        label={`More for invoice ${i.number}`}
                        items={[
                          { label: "See what's in it", onClick: () => setOpen(i) },
                          { label: 'Email to…', onClick: () => setEmailing(i) },
                        ]}
                      />
                    )}
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={!!open} onClose={() => setOpen(null)} heading={open ? `Invoice ${open.number}` : ''} footer={<Button label="Close" variant="primary" onClick={() => setOpen(null)} />}>
        {open && (
          <>
            <p className="cx-set__dialogtext cx-num">
              {period(open)}. {open.status === 'upcoming' ? `Usage so far, to ${day(v.period.asOf)}.` : `Issued ${day(open.date)}.`}
            </p>
            <dl className="cx-bill__lines cx-num">
              {open.lines.map((l) => (
                <div key={l.what}>
                  <dt>{l.what}</dt>
                  <dd>{formatMoney(l.gbp)}</dd>
                </div>
              ))}
              <div>
                <dt>VAT at {v.vatPct}%</dt>
                <dd>{formatMoney(open.vatGbp)}</dd>
              </div>
              <div className="is-total">
                <dt>Total</dt>
                <dd>{formatMoney(invoiceTotal(open))}</dd>
              </div>
            </dl>
          </>
        )}
      </Dialog>

      <Dialog
        open={!!emailing}
        onClose={() => setEmailing(null)}
        heading={emailing ? `Email invoice ${emailing.number}` : ''}
        size="small"
        footer={
          <>
            <Button label="Cancel" variant="secondary" onClick={() => setEmailing(null)} />
            <Button
              label="Send"
              variant="primary"
              isDisabled={!emailOk(to)}
              onClick={() => {
                toast(`Invoice ${emailing!.number} sent to ${to.trim()}`);
                setEmailing(null);
                setTo('');
              }}
            />
          </>
        }
      >
        <TextInput label="Email address" type="email" description="For example, your accountant." value={to} onChange={(e) => setTo(text(e))} />
      </Dialog>
    </div>
  );
}

/** A plain invoice in a new window, ready for Save as PDF. The real one comes from Healthya's billing system. */
function printInvoice(i: BillingInvoice, v: BillingView) {
  const w = window.open('', '_blank', 'width=720,height=900');
  if (!w) return;
  const doc = w.document;
  doc.title = `Invoice ${i.number}`;
  doc.body.style.font = '14px system-ui, sans-serif';
  doc.body.style.padding = '40px';
  const line = (tag: string, t: string) => {
    const el = doc.createElement(tag);
    el.textContent = t;
    doc.body.appendChild(el);
  };
  line('h1', `Invoice ${i.number}`);
  line('p', `${v.details.businessName}${v.details.poRef ? `, PO ${v.details.poRef}` : ''}`);
  line('p', `Issued ${day(i.date)}, for ${day(i.from)} to ${day(i.to)}`);
  i.lines.forEach((l) => line('p', `${l.what}: ${formatMoney(l.gbp)}`));
  line('p', `VAT at ${v.vatPct}%: ${formatMoney(i.vatGbp)}`);
  line('h2', `Total ${formatMoney(invoiceTotal(i))}`);
  line('p', 'Sample invoice for design review.');
  w.setTimeout(() => w.print(), 200);
}

/* ---------------- Price changes ---------------- */

function PriceChanges({ v }: { v: BillingView }) {
  const upcoming = v.priceChanges.filter((c) => c.on > v.period.asOf);
  const past = v.priceChanges.filter((c) => c.on <= v.period.asOf);
  const row = (c: PlanAndBilling['priceChanges'][number], soon: boolean) => (
    <li key={`${c.on}-${c.what}`} className={soon ? 'is-soon' : ''}>
      <span className="cx-num cx-bill__when">{day(c.on)}</span>
      <span>
        <span className="cx-set__strong">
          {c.what} <span className="cx-num">{c.fromGbp > 0 ? `${unitPrice(c.fromGbp)} → ${unitPrice(c.toGbp)}` : `${unitPrice(c.toGbp)} a month`}</span>
        </span>
        <span className="cx-set__sub">{soon ? 'Applies from your next bill after this date.' : c.fromGbp > 0 ? 'Applied.' : 'Plan started.'}</span>
      </span>
    </li>
  );
  return (
    <>
      <Block heading="Coming up">{upcoming.length ? <ul className="cx-bill__timeline">{upcoming.map((c) => row(c, true))}</ul> : <p className="cx-set__help">No price changes planned.</p>}</Block>
      <Block heading="Earlier changes">{past.length ? <ul className="cx-bill__timeline">{past.map((c) => row(c, false))}</ul> : <p className="cx-set__help">None yet.</p>}</Block>
    </>
  );
}
