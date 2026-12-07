import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { PmLayout } from './pages/pm/PmLayout';
import { AdminLayout } from './pages/admin/AdminLayout';
import { PmHomePage } from './pages/pm/PmHomePage';
import { AdminHomePage } from './pages/admin/AdminHomePage';
import { LaterPhasePage } from './pages/LaterPhasePage';
import { ComponentsPage } from './pages/dev/ComponentsPage';

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || undefined}>
      <Routes>
        <Route path="/" element={<Navigate to="/pm/home" replace />} />

        <Route path="/pm" element={<PmLayout />}>
          <Route index element={<Navigate to="home" replace />} />
          <Route path="home" element={<PmHomePage />} />
          <Route path=":section" element={<LaterPhasePage />} />
        </Route>

        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Navigate to="home" replace />} />
          <Route path="home" element={<AdminHomePage />} />
          <Route path=":section" element={<LaterPhasePage />} />
        </Route>

        {/* Review only. Not in any menu; removed before anything ports to ConX. */}
        <Route path="/dev/components" element={<ComponentsPage />} />

        <Route path="*" element={<Navigate to="/pm/home" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
