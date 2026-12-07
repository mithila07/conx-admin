import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import '@flaticon/flaticon-uicons/css/regular/straight.css';
import './styles/tokens.css';
import './styles/base.css';
import { applyPolarisBridge } from './styles/polaris-bridge';
import App from './App';

// Polaris buttons with an in-app href ("/pm/services") would do a full page load to the domain root.
// Route them through the SPA instead, so they work under a sub-path such as GitHub Pages.
document.addEventListener(
  'click',
  (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const host = (e.target as Element | null)?.closest?.('s-button[href], s-link[href]');
    const href = host?.getAttribute('href');
    if (!host || !href || !href.startsWith('/') || href.startsWith('//') || host.getAttribute('target')) return;
    e.preventDefault();
    window.history.pushState({}, '', import.meta.env.BASE_URL.replace(/\/$/, '') + href);
    window.dispatchEvent(new PopStateEvent('popstate'));
  },
  true,
);

// Map our tokens onto Polaris before first paint, so buttons never flash the stock colours.
applyPolarisBridge().finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
