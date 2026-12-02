import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ThemeProvider } from '@/components/theme-provider';
import { TooltipProvider } from '@/components/ui/tooltip';
import { migrateLegacyStorage } from '@/lib/legacy-storage';
import '@/lib/i18n';
import './index.css';

// До первого рендера: настройки читаются из localStorage при монтировании.
migrateLegacyStorage();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <TooltipProvider delay={300}>
        <App />
      </TooltipProvider>
    </ThemeProvider>
  </StrictMode>,
);
