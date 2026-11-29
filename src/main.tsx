import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/space-grotesk';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import './styles/global.css';
import App from './App';
import { AuthProvider } from './state/auth';
import { DraftProvider } from './state/draft';
import { ServerProvider } from './state/server';
import { ToastProvider } from './state/toast';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <AuthProvider>
        <ServerProvider>
          <DraftProvider>
            <App />
          </DraftProvider>
        </ServerProvider>
      </AuthProvider>
    </ToastProvider>
  </StrictMode>,
);
