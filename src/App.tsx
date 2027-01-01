import { lazy, Suspense } from 'react';
import { Navigate, Outlet, Route, RouterProvider, createBrowserRouter, createRoutesFromElements, useLocation, useParams } from 'react-router-dom';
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
import { ThisWeek } from './pages/pm/recall/ThisWeek';
import { AudiencesPage } from './pages/pm/recall/AudiencesPage';
import { AudiencePage } from './pages/pm/recall/AudiencePage';
import { InvitesPage } from './pages/pm/recall/InvitesPage';
import { CampaignPage } from './pages/pm/recall/CampaignPage';
import { NewCampaign } from './pages/pm/recall/NewCampaign';
import { TemplatesPage } from './pages/pm/recall/TemplatesPage';
import { ListBuilder } from './pages/pm/recall/ListBuilder';
import { ContactsPage } from './pages/pm/recall/ContactsPage';
import { ReportsPage } from './pages/pm/reports/ReportsPage';
import { ProfilePage } from './pages/pm/account/ProfilePage';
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

/** Every old /pm/recall address lands on the page that replaced it, with its query. */
function OldRecall() {
  const [page = '', id] = (useParams()['*'] ?? '').split('/');
  const { search } = useLocation();
  const to =
    page === 'invites' || page === 'campaigns' ? (id === 'new' ? '/pm/campaigns/new' : `/pm/campaigns/all${id ? `/${id}` : ''}`)
    : page === 'due' ? '/pm/campaigns/audiences'
    : page === 'lists' || page === 'audiences' ? `/pm/campaigns/audiences${id ? `/${id}` : ''}`
    : page === 'contacts' ? '/pm/patients/contacts'
    : '/pm/campaigns';
  return <Navigate to={to + search.replace('audience=', 'list=')} replace />;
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
      <Route path="patients/contacts" element={<ContactsPage />} />
      <Route path="patients/:id" element={<PatientRecordPage />} />
      <Route path="appointments" element={<AppointmentsPage />} />
      <Route path="appointments/:id" element={<AppointmentsPage />} />
      <Route path="orders" element={<OrdersPage />} />
      <Route path="orders/:id" element={<OrdersPage />} />
      <Route path="sick-notes" element={<SickNotesPage />} />
      <Route path="sick-notes/:id" element={<SickNotesPage />} />
      <Route path="campaigns" element={<ThisWeek />} />
      <Route path="campaigns/all" element={<InvitesPage />} />
      <Route path="campaigns/all/:id" element={<CampaignPage />} />
      <Route path="campaigns/new" element={<NewCampaign />} />
      <Route path="campaigns/audiences" element={<AudiencesPage />} />
      <Route path="campaigns/audiences/new" element={<ListBuilder />} />
      <Route path="campaigns/audiences/:id" element={<AudiencePage />} />
      <Route path="campaigns/audiences/:id/edit" element={<ListBuilder />} />
      <Route path="campaigns/templates" element={<TemplatesPage />} />
      <Route path="recall/*" element={<OldRecall />} />
      <Route path="communications" element={<CommunicationsPage />} />
      <Route path="payments" element={<PaymentsPage />} />
      <Route path="payments/:id" element={<PaymentsPage />} />
      <Route path="reports" element={<ReportsPage />} />
      <Route path="reports/:id" element={<ReportsPage />} />
      <Route path="account" element={<Navigate to="profile" replace />} />
      <Route path="account/profile" element={<ProfilePage />} />
      <Route path="account/billing" element={<Navigate to="/pm/settings/plan-and-billing" replace />} />
      <Route path="account/products" element={<ProductsPage />} />
      <Route path="help" element={<HelpPage />} />
      <Route path="help/articles/:id" element={<HelpPage />} />
      <Route path="help/request" element={<RequestPage />} />
      <Route path="help/issues" element={<IssuesPage />} />
      <Route path="settings" element={<SettingsPage />} />
      <Route path="settings/recall" element={<Navigate to="/pm/settings/campaigns" replace />} />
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
