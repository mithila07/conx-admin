import { lazy, Suspense } from 'react';
import { Navigate, Outlet, Route, RouterProvider, createBrowserRouter, createRoutesFromElements } from 'react-router-dom';
import { PmLayout } from './pages/pm/PmLayout';
import { AdminLayout } from './pages/admin/AdminLayout';
import { PmHomePage } from './pages/pm/PmHomePage';
import { AdminHomePage } from './pages/admin/AdminHomePage';
import { PatientsPage } from './pages/pm/PatientsPage';
import { PatientRecordPage } from './pages/pm/PatientRecordPage';
import { SettingsPage } from './pages/pm/settings/SettingsPage';
import { LaterPhasePage } from './pages/LaterPhasePage';
import { ComponentsPage } from './pages/dev/ComponentsPage';
import { AstryxProvider } from './components/astryx/AstryxProvider';
// Review-only trial, loaded on its own so it adds nothing to the app's own pages
const AstryxTrialPage = lazy(() => import('./pages/dev/AstryxTrialPage'));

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
      <Route path="settings" element={<SettingsPage />} />
      <Route path="settings/:id" element={<SettingsPage />} />
      <Route path=":section" element={<LaterPhasePage />} />
    </Route>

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
