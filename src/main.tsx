import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import '@flaticon/flaticon-uicons/css/regular/straight.css';
import '@flaticon/flaticon-uicons/css/brands/all.css';
import './styles/tokens.css';
import './styles/base.css';
// Astryx: component styles, then our theme layer (every Astryx token reads a --conx-* token)
import '@astryxdesign/core/astryx.css';
import './styles/astryx-theme.css';
import { registerConxIcons } from './components/astryx/icons';
import App from './App';

// Astryx's own icons (chevrons, close, ticks) drawn with Flaticon
registerConxIcons();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
