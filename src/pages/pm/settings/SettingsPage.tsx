import { useEffect, type ComponentType } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import { SettingsNav } from '../../../components/settings/SettingsNav';
import { PageHeader } from '../../../components/shell/PageHeader';
import { EmptyView, SampleDataNote } from '../../../components/ui/States';
import { DEFAULT_SETTING, settingById } from '../../../lib/settings';
import { sampleBranches } from '../../../lib/sample';
import type { PmContext } from '../PmLayout';
import type { PageProps } from './frame';
import { NotificationsPage, MessageTemplatesPage, PlanPage } from './MessagePages';
import { DiscountCodesPage, PaymentMethodsPage, RefundRulesPage } from './PaymentPages';
import { OpeningHoursPage, PharmacyDetailsPage } from './PharmacyPages';
import { ConsultationPricesPage, DocumentFeesPage, MedicinePricingPage } from './PricePages';
import { ServicesPage, ShopProductsPage } from './ServicePages';
import { RotaSetupPage, TeamAlertsPage, UsersPage } from './TeamPages';
import '../patients.css';
import './settings.css';

const PAGES: Record<string, ComponentType<PageProps>> = {
  'pharmacy-details': PharmacyDetailsPage,
  'opening-hours': OpeningHoursPage,
  'users-and-roles': UsersPage,
  'rota-setup': RotaSetupPage,
  services: ServicesPage,
  'shop-products': ShopProductsPage,
  'consultation-prices': ConsultationPricesPage,
  'medicine-pricing': MedicinePricingPage,
  'document-fees': DocumentFeesPage,
  'refund-rules': RefundRulesPage,
  'payment-methods': PaymentMethodsPage,
  'discount-codes': DiscountCodesPage,
  notifications: NotificationsPage,
  'message-templates': MessageTemplatesPage,
  'team-alerts': TeamAlertsPage,
  'plan-and-products': PlanPage,
};

/**
 * Settings for one branch: the list of settings on the left, the chosen one on the right.
 * Each setting has its own address. Below 1024 wide the list is the index page and a
 * setting opens full width with a link back.
 */
export function SettingsPage() {
  const { id } = useParams();
  const { branchId } = useOutletContext<PmContext>();
  const branch = sampleBranches.find((b) => b.id === branchId)?.name ?? 'This branch';
  const def = settingById(id ?? DEFAULT_SETTING);
  const Page = def ? PAGES[def.id] : null;

  useEffect(() => {
    document.title = `${def && id ? `${def.title} · ` : ''}Settings · ConX admin`;
  }, [def, id]);

  return (
    <div className={`cx-set ${id ? '' : 'is-index'}`}>
      <PageHeader title={`Settings · ${branch}`} subtitle={`Changes here apply to ${branch} only.`} actions={null} />
      <div className="cx-set__panes">
        <aside className="cx-set__nav">
          <SettingsNav current={def?.id ?? null} />
        </aside>
        <div className="cx-set__main">
          {def && Page ? (
            <Page key={`${branchId}|${def.id}`} def={def} branchId={branchId} branch={branch} />
          ) : (
            <div className="cx-set__card">
              <EmptyView icon="search" title="No setting at this address" body="It may have moved. Search on the left, or start from the list." action={<Link to="/pm/settings" className="cx-link">All settings</Link>} />
            </div>
          )}
          <SampleDataNote />
        </div>
      </div>
    </div>
  );
}
