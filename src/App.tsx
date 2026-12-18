import { lazy, Suspense, type ReactNode } from 'react';
import { recallActive } from './lib/addons';
import { Navigate, Outlet, Route, useParams, useSearchParams, RouterProvider, createBrowserRouter, createRoutesFromElements } from 'react-router-dom';
import { PmLayout } from './pages/pm/PmLayout';
import { AdminLayout } from './pages/admin/AdminLayout';
import { PmHomePage } from './pages/pm/PmHomePage';
import { AdminHomePage } from './pages/admin/AdminHomePage';
import { PatientsPage } from './pages/pm/PatientsPage';
import { PatientRecordPage } from './pages/pm/PatientRecordPage';
import { SettingsPage } from './pages/pm/settings/SettingsPage';
import { OrdersPage } from './pages/pm/orders/OrdersPage';
import { AppointmentsPage } from './pages/pm/appointments/AppointmentsPage';
import { PaymentsPage } from './pages/pm/payments/PaymentsPage';
import { SickNotesPage } from './pages/pm/sicknotes/SickNotesPage';
import { CommunicationsPage } from './pages/pm/communications/CommunicationsPage';
import { RecallHome } from './pages/pm/recall/RecallHome';
import { SentDetail, SentPage } from './pages/pm/recall/SentPage';
import { ListBuilder, ListsPage } from './pages/pm/recall/ListsPage';
import { ReportsPage } from './pages/pm/reports/ReportsPage';
import { ProfilePage } from './pages/pm/account/ProfilePage';
import { BillingPage } from './pages/pm/account/BillingPage';
import { ProductsPage } from './pages/pm/account/ProductsPage';
import { HelpPage } from './pages/pm/help/HelpPage';
import { RequestPage } from './pages/pm/help/RequestPage';
import { IssuesPage } from './pages/pm/help/IssuesPage';
import { SignedOutPage } from './pages/auth/SignedOutPage';
import { LaterPhasePage } from './pages/LaterPhasePage';
import { ComponentsPage } from './pages/dev/ComponentsPage';
import { AstryxProvider } from './components/astryx/AstryxProvider';
// Review-only trial, loaded on its own so it adds nothing to the app's own pages
const AstryxTrialPage = lazy(() => import('./pages/dev/AstryxTrialPage'));

/** The old New campaign address opens the invite sheet on Who's due instead. */
function OldNewCampaign() {
  const [p] = useSearchParams();
  const service = p.get('service');
  const audience = p.get('audience');
  const count = p.get('count');
  const invite = service ? service : audience ? `list:${audience}` : count ? `people:${count}:${p.get('source') ?? 'chosen'}` : null;
  return <Navigate to={invite ? `/pm/recall?invite=${encodeURIComponent(invite)}` : '/pm/recall'} replace />;
}
function OldCampaign() {
  const { id } = useParams();
  return <Navigate to={`/pm/recall/sent/${id}`} replace />;
}

/** Without the add-on, Recall is Who's due only (read only, with Request). */
function RecallOnly({ children }: { children: ReactNode }) {
  return recallActive() ? <>{children}</> : <Navigate to="/pm/recall" replace />;
}

// A data router, so Settings can ask before leaving with unsaved changes (useBlocker).
const router = createBrowserRouter(
  createRoutesFromElements(
    // One pathless root, so every page sits inside the Astryx provider (it needs the router for links)
    <Route
      element={
        <AstryxProvider>
          <Outlet />
        </AstryxProvider>
      }
    >
    <Route path="/" element={<Navigate to="/pm/home" replace />} />

    <Route path="/pm" element={<PmLayout />}>
      <Route index element={<Navigate to="home" replace />} />
      <Route path="home" element={<PmHomePage />} />
      <Route path="patients" element={<PatientsPage />} />
      <Route path="patients/:id" element={<PatientRecordPage />} />
      <Route path="appointments" element={<AppointmentsPage />} />
      <Route path="appointments/:id" element={<AppointmentsPage />} />
      <Route path="orders" element={<OrdersPage />} />
      <Route path="orders/:id" element={<OrdersPage />} />
      <Route path="sick-notes" element={<SickNotesPage />} />
      <Route path="sick-notes/:id" element={<SickNotesPage />} />
      <Route path="recall" element={<RecallHome />} />
      <Route path="recall/sent" element={<RecallOnly><SentPage /></RecallOnly>} />
      <Route path="recall/sent/:id" element={<RecallOnly><SentDetail /></RecallOnly>} />
      <Route path="recall/lists" element={<RecallOnly><ListsPage /></RecallOnly>} />
      <Route path="recall/lists/new" element={<RecallOnly><ListBuilder /></RecallOnly>} />
      {/* Old addresses from before the pharmacy counter pass */}
      <Route path="recall/campaigns" element={<Navigate to="/pm/recall/sent" replace />} />
      <Route path="recall/campaigns/new" element={<OldNewCampaign />} />
      <Route path="recall/campaigns/:id" element={<OldCampaign />} />
      <Route path="recall/audiences" element={<Navigate to="/pm/recall/lists" replace />} />
      <Route path="communications" element={<CommunicationsPage />} />
      <Route path="payments" element={<PaymentsPage />} />
      <Route path="payments/:id" element={<PaymentsPage />} />
      <Route path="reports" element={<ReportsPage />} />
      <Route path="reports/:id" element={<ReportsPage />} />
      <Route path="account" element={<Navigate to="profile" replace />} />
      <Route path="account/profile" element={<ProfilePage />} />
      <Route path="account/billing" element={<BillingPage />} />
      <Route path="account/products" element={<ProductsPage />} />
      <Route path="help" element={<HelpPage />} />
      <Route path="help/articles/:id" element={<HelpPage />} />
      <Route path="help/request" element={<RequestPage />} />
      <Route path="help/issues" element={<IssuesPage />} />
      <Route path="settings" element={<SettingsPage />} />
      <Route path="settings/:id" element={<SettingsPage />} />
      <Route path="settings/:id/:sub" element={<SettingsPage />} />
      <Route path=":section" element={<LaterPhasePage />} />
    </Route>

    <Route path="/signed-out" element={<SignedOutPage />} />

    <Route path="/admin" element={<AdminLayout />}>
      <Route index element={<Navigate to="home" replace />} />
      <Route path="home" element={<AdminHomePage />} />
      <Route path=":section" element={<LaterPhasePage />} />
    </Route>

    {/* Review only. Not in any menu; removed before anything ports to ConX. */}
    <Route path="/dev/components" element={<ComponentsPage />} />
    <Route
      path="/dev/astryx"
      element={
        <Suspense fallback={null}>
          <AstryxTrialPage />
        </Suspense>
      }
    />

    <Route path="*" element={<Navigate to="/pm/home" replace />} />
    </Route>,
  ),
  { basename: import.meta.env.BASE_URL.replace(/\/$/, '') || undefined },
);

export default function App() {
  return <RouterProvider router={router} />;
}
