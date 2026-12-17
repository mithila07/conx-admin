import { usePageTitle } from '../../../lib/title';
import { useCallback, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import type { AccountData, Billing, PmHome } from '../../../types/contract';
import { StatusBadge } from '../../../components/data/StatusBadge';
import { Toast, type ToastData } from '../../../components/patients/bits';
import { PageHeader } from '../../../components/shell/PageHeader';
import { Icon } from '../../../components/ui/Icon';
import { SettingsLink } from '../../../components/ui/SettingsLink';
import { ErrorView, SampleDataNote, Skeleton } from '../../../components/ui/States';
import { formatMoney } from '../../../lib/format';
import { fmtDate } from '../../../lib/patients';
import { SUPPORT } from '../../../lib/help';
import { withRecall, withSickNotes } from '../../../lib/products';
import { useMock } from '../../../lib/useMock';
import { Fact, Section } from './parts';

/** The payment provider's secure page for card or bank details. Sample: the provider is to be confirmed. */
const PROVIDER_URL = 'https://pay.example.com/update';

const INVOICE_STATUS: Record<Billing['invoices'][number]['status'], { label: string; tone: 'success' | 'info' | 'critical' }> = {
  paid: { label: 'Paid', tone: 'success' },
  due: { label: 'Due', tone: 'info' },
  failed: { label: 'Failed', tone: 'critical' },
};

/**
 * Review states, so each can be seen on the mock: ?billing=none (no plan on record),
 * ?billing=failed (the last payment failed) and ?billing=viewer (not the account owner).
 */
function reviewState(b: Billing, mode: string | null): Billing {
  if (mode === 'none') return { ...b, plan: null, invoices: [], usage: [], paymentMethod: null };
  if (mode === 'failed')
    return {
      ...b,
      paymentFailed: { since: '2026-12-01', pauseOn: '2026-12-15' },
      invoices: b.invoices.map((i, k) => (k === 0 ? { ...i, status: 'failed' as const } : i)),
    };
  if (mode === 'viewer') return { ...b, isOwner: false };
  return b;
}

/** Billing and usage (account-and-help-design.md, section 3). Replaces Subscription. No seats: ConX is priced per branch. */
export function BillingPage() {
  usePageTitle('Billing and usage');
  const [params] = useSearchParams();
  const { state, data, retry } = useMock<AccountData>('account');
  const home = useMock<PmHome>('pm-home');
  const [toast, setToast] = useState<ToastData | null>(null);
  const toastDone = useCallback(() => setToast(null), []);
  const b = useMemo(() => (data ? reviewState(data.billing, params.get('billing')) : null), [data, params]);

  const products = home.data ? withRecall(withSickNotes(home.data.products)).filter((p) => p.state === 'in-use') : [];
  const usageTotal = b ? b.usage.reduce((s, u) => s + u.costGbp, 0) : 0;
  const readOnly = !!b && !b.isOwner;

  const update = () => window.open(PROVIDER_URL, '_blank', 'noopener');

  return (
    <div className="cx-acc">
      <PageHeader title="Billing and usage" subtitle="Your plan, what you’ve used this month, invoices and how you pay" actions={null} />

      {state === 'error' ? (
        <div className="cx-acc__card">
          <ErrorView what="billing" onRetry={retry} />
        </div>
      ) : !b ? (
        <div className="cx-acc__stack" aria-busy="true">
          {[0, 1, 2].map((k) => (
            <div key={k} className="cx-acc__card">
              <Skeleton width="25%" height={18} />
              <Skeleton width="60%" height={12} style={{ marginTop: 12 }} />
            </div>
          ))}
        </div>
      ) : (
        <div className="cx-acc__stack">
          {b.paymentFailed && (
            <Banner
              status="error"
              title={`Your payment on ${fmtDate(b.paymentFailed.since)} didn’t go through`}
              description={`Update how you pay by ${fmtDate(b.paymentFailed.pauseOn)}, or ConX admin and online booking pause on that day. Nothing is lost.`}
              endContent={readOnly ? undefined : <Button label="Update payment method" variant="primary" onClick={update} />}
            />
          )}
          {readOnly && <Banner status="info" title={`Only ${b.ownerName} can change billing.`} description="You can see the plan, usage and invoices. Ask them to update how you pay or download an invoice for you." />}

          {!b.plan ? (
            <Section heading="Your plan">
              <p className="cx-acc__p">Your branch is on legacy terms, so there’s no plan to show here. Contact your account manager to see your plan.</p>
              <div className="cx-help__support">
                <a className="cx-help__phone cx-num" href={`tel:${SUPPORT.tel}`}>
                  {SUPPORT.phone}
                </a>
                <span className="cx-acc__muted">{SUPPORT.hours}</span>
              </div>
            </Section>
          ) : (
            <Section heading="Your plan">
              <dl className="cx-acc__facts">
                <Fact label="Plan">{b.plan.name}</Fact>
                <Fact label="Price">
                  <span className="cx-num">
                    {formatMoney(b.plan.priceGbp)} a {b.plan.period}
                  </span>
                </Fact>
                <Fact label="Billed">{b.plan.period === 'month' ? 'Monthly' : 'Yearly'}</Fact>
                <Fact label="Renews on">{fmtDate(b.plan.renewsOn)}</Fact>
              </dl>
            </Section>
          )}

          {b.plan && (
            <Section heading="Usage this month" help="1 to 31 Dec 2026, so far. Added to the next invoice on top of the plan.">
              <Table className="cx-acc__table">
                <TableHeader>
                  <TableRow>
                    <TableHeaderCell>Item</TableHeaderCell>
                    <TableHeaderCell className="cx-table__num">Used</TableHeaderCell>
                    <TableHeaderCell className="cx-table__num">Cost</TableHeaderCell>
                    <TableHeaderCell>See it in</TableHeaderCell>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {b.usage.map((u) => (
                    <TableRow key={u.item}>
                      <TableCell>
                        {u.item}
                        {u.unitGbp != null && <span className="cx-acc__muted"> · {formatMoney(u.unitGbp)} each</span>}
                      </TableCell>
                      <TableCell className="cx-table__num">
                        <span className="cx-num">{u.quantity.toLocaleString('en-GB')}</span>
                      </TableCell>
                      <TableCell className="cx-table__num">
                        <span className="cx-num">{formatMoney(u.costGbp)}</span>
                      </TableCell>
                      <TableCell>
                        <span className="cx-acc__links">
                          <Link to={u.href} className="cx-link">
                            {u.href.includes('communications') ? 'Communications' : u.href.includes('sick-notes') ? 'Sick notes' : 'Payments'}
                          </Link>
                          {u.href.includes('communications') && <SettingsLink to="notifications">Notifications</SettingsLink>}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="cx-acc__total">
                    <TableCell>Usage so far</TableCell>
                    <TableCell />
                    <TableCell className="cx-table__num">
                      <span className="cx-num">{formatMoney(usageTotal)}</span>
                    </TableCell>
                    <TableCell />
                  </TableRow>
                </TableBody>
              </Table>
            </Section>
          )}

          <div className="cx-acc__cols">
            <Section heading="Invoices" help="Healthya’s invoices to your branch. Download a copy for your accounts.">
              {b.invoices.length === 0 ? (
                <p className="cx-acc__note">No invoices yet. Your first one appears here on the day it’s issued.</p>
              ) : (
                <Table className="cx-acc__table">
                  <TableHeader>
                    <TableRow>
                      <TableHeaderCell>Date</TableHeaderCell>
                      <TableHeaderCell>Number</TableHeaderCell>
                      <TableHeaderCell className="cx-table__num">Amount</TableHeaderCell>
                      <TableHeaderCell>Status</TableHeaderCell>
                      <TableHeaderCell>
                        <span className="cx-visually-hidden">Download</span>
                      </TableHeaderCell>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {b.invoices.map((i) => (
                      <TableRow key={i.id}>
                        <TableCell>{fmtDate(i.date)}</TableCell>
                        <TableCell>
                          <span className="cx-num">{i.number}</span>
                        </TableCell>
                        <TableCell className="cx-table__num">
                          <span className="cx-num">{formatMoney(i.amountGbp)}</span>
                        </TableCell>
                        <TableCell>
                          <StatusBadge tone={INVOICE_STATUS[i.status].tone} label={INVOICE_STATUS[i.status].label} />
                        </TableCell>
                        <TableCell className="cx-table__num">
                          <Button
                            label="Download PDF"
                            variant="ghost"
                            size="sm"
                            icon={<Icon name="download" size={14} />}
                            onClick={() => {
                              printInvoice(i, b);
                              setToast({ text: `Invoice ${i.number} is ready to save as PDF` });
                            }}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Section>

            <div className="cx-acc__stack">
              <Section heading="How you pay">
                {b.paymentMethod ? (
                  <p className="cx-acc__p">
                    <Icon name={b.paymentMethod.kind === 'card' ? 'credit-card' : 'bank'} size={14} /> {b.paymentMethod.kind === 'card' ? 'Card' : 'Direct Debit'} ending <span className="cx-num">{b.paymentMethod.last4}</span>
                  </p>
                ) : (
                  <p className="cx-acc__note">Nothing set up yet.</p>
                )}
                {!readOnly && (
                  <div className="cx-help__support">
                    <div>
                      <Button label={b.paymentMethod ? 'Update' : 'Set up payment'} variant="secondary" icon={<Icon name="arrow-up-right-from-square" size={14} />} onClick={update} />
                    </div>
                    <span className="cx-acc__muted">Opens our payment provider’s secure page. ConX never sees your card or bank details.</span>
                  </div>
                )}
              </Section>

              <Section heading="Products on your plan">
                {products.length === 0 ? (
                  <p className="cx-acc__note">{home.state === 'loading' ? 'Loading products' : 'No products yet.'}</p>
                ) : (
                  <ul className="cx-acc__caps">
                    {products.map((p) => (
                      <li key={p.id}>
                        <Icon name="check" size={12} /> {p.name}
                      </li>
                    ))}
                  </ul>
                )}
                <Link to="/pm/account/products" className="cx-link">
                  See all Healthya products <Icon name="arrow-small-right" size={14} />
                </Link>
              </Section>
            </div>
          </div>

          <SampleDataNote />
        </div>
      )}
      <Toast toast={toast} onDone={toastDone} />
    </div>
  );
}

/** A plain invoice in a new window, ready for Save as PDF. The real one comes from Healthya's billing system. */
function printInvoice(i: Billing['invoices'][number], b: Billing) {
  const w = window.open('', '_blank', 'width=720,height=900');
  if (!w) return;
  const doc = w.document;
  doc.title = `Invoice ${i.number}`;
  const body = doc.body;
  body.style.font = '14px system-ui, sans-serif';
  body.style.padding = '40px';
  const line = (tag: string, text: string) => {
    const el = doc.createElement(tag);
    el.textContent = text;
    body.appendChild(el);
  };
  line('h1', `Invoice ${i.number}`);
  line('p', `Date: ${fmtDate(i.date)}`);
  line('p', `Plan: ${b.plan?.name ?? 'No plan on record'}`);
  line('p', `Amount: ${formatMoney(i.amountGbp)}`);
  line('p', `Status: ${INVOICE_STATUS[i.status].label}`);
  line('p', 'Sample invoice for design review.');
  w.setTimeout(() => w.print(), 200);
}
