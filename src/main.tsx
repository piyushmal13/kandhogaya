import './lib/installApiBase';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Defer telemetry/error SDK initialization until after initial paint
const bootMonitoring = () => {
  void import('./lib/sentry').then(({ initSentry }) => initSentry());
};

if (typeof window !== 'undefined') {
  const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void }).requestIdleCallback;
  if (typeof ric === 'function') {
    ric(bootMonitoring, { timeout: 2000 });
  } else {
    window.setTimeout(bootMonitoring, 600);
  }
}
