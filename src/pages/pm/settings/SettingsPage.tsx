import { useEffect, type ComponentType } from 'react';
import { Link, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { SettingsNav } from '../../../components/settings/SettingsNav';
import { EmptyView, SampleDataNote } from '../../../components/ui/States';
import { DEFAULT_SETTING, settingById } from '../../../lib/settings';
import { sampleBranches } from '../../../lib/sample';
import type { PmContext } from '../PmLayout';
import type { PageProps } from './frame';
import { NotificationsPage, MessageTemplatesPage } from './MessagePages';
import { PlanBillingPage } from './PlanBilling';
import { DiscountCodesPage, PaymentMethodsPage, RefundRulesPage } from './PaymentPages';
import { OpeningHoursPage, PharmacyDetailsPage } from './PharmacyPages';
import { ConsultationPricesPage, DocumentFeesPage, MedicinePricingPage } from './PricePages';
import { ShopProductsPage } from './ServicePages';
import { ServicesPage } from './ServiceList';
import { RotaSetupPage, TeamAlertsPage } from './TeamPages';
import { UsersPage } from './UsersPage';
import { RecallSettingsPage } from './RecallSettings';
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
  campaigns: RecallSettingsPage,
  'team-alerts': TeamAlertsPage,
  'plan-and-billing': PlanBillingPage,
};

/**
 * Settings for one branch, as its own space. From 1200 wide the list of settings takes the main
 * sidebar's place (see PmLayout) and the chosen setting fills the body, as wide as any other page.
 * Below that there is no sidebar: /pm/settings is the index page of grouped cards, and a setting
 * opens full width with ← Settings. Each setting has its own address at every width.
 */
export function SettingsPage() {
  const { id } = useParams();
  const { branchId } = useOutletContext<PmContext>();
  const branch = sampleBranches.find((b) => b.id === branchId)?.name ?? 'This branch';
  // From 1200 wide the index address shows a setting: the first of a filtered list, or the first of all
  const [params] = useSearchParams();
  const def = settingById(id ?? params.get('only')?.split(',')[0] ?? DEFAULT_SETTING);
  const Page = def ? PAGES[def.id] : null;

  useEffect(() => {
    document.title = `${def && id ? `${def.title} · ` : ''}Settings · ConX admin`;
  }, [def, id]);

  return (
    <div className={`cx-set ${id ? '' : 'is-index'}`}>
      {!id && (
        <div className="cx-set__index">
          <h1 className="cx-visually-hidden">Settings</h1>
          <SettingsNav current={null} />
        </div>
      )}
      <div className="cx-set__main">
        {def && Page ? (
          <Page key={`${branchId}|${def.id}`} def={def} branchId={branchId} branch={branch} />
        ) : (
          <div className="cx-set__card">
            <EmptyView icon="search" title="No setting at this address" body="It may have moved. Search the settings list, or start from the top." action={<Link to="/pm/settings" className="cx-link">All settings</Link>} />
          </div>
        )}
        <SampleDataNote />
      </div>
    </div>
  );
}
