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
import { WhosDue } from './pages/pm/recall/WhosDue';
import { InvitesPage } from './pages/pm/recall/InvitesPage';
import { InviteResults } from './pages/pm/recall/InviteResults';
import { ListsPage } from './pages/pm/recall/ListsPage';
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

/** Old Recall addresses (campaigns, audiences) land on the page that replaced them, with their query. */
function OldRecall({ to }: { to: string }) {
  const { id } = useParams();
  const { search } = useLocation();
  return <Navigate to={`/pm/recall/${to}${id ? `/${id}` : ''}${search.replace('audience=', 'list=')}`} replace />;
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
      <Route path="recall" element={<ThisWeek />} />
      <Route path="recall/due" element={<WhosDue />} />
      <Route path="recall/invites" element={<InvitesPage />} />
      <Route path="recall/invites/new" element={<InvitesPage create />} />
      <Route path="recall/invites/:id" element={<InviteResults />} />
      <Route path="recall/lists" element={<ListsPage />} />
      <Route path="recall/lists/new" element={<ListBuilder />} />
      <Route path="recall/lists/:id" element={<ListBuilder />} />
      <Route path="recall/contacts" element={<ContactsPage />} />
      <Route path="recall/campaigns" element={<OldRecall to="invites" />} />
      <Route path="recall/campaigns/new" element={<OldRecall to="invites/new" />} />
      <Route path="recall/campaigns/:id" element={<OldRecall to="invites" />} />
      <Route path="recall/audiences" element={<OldRecall to="lists" />} />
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
