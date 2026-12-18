import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ALL_SYNC_KEYS } from './store/storage.ts';
import { restoreFromOfflineDbIfNeeded } from './utils/offlineSync.ts';
import { flushEncryptedWrites, initEncryptedStorage } from './utils/storageCrypto.ts';
import './index.css';

registerSW({ immediate: true });

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  const flushOnExit = () => {
    void flushEncryptedWrites();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flushOnExit();
    }
  });
  window.addEventListener('pagehide', flushOnExit);
  window.addEventListener('beforeunload', flushOnExit);
}

async function bootstrapApp() {
  try {
    await restoreFromOfflineDbIfNeeded(ALL_SYNC_KEYS);
  } catch {
    // Proceed safely if IndexedDB is unavailable
  }
  try {
    await initEncryptedStorage();
  } catch {
    // Handled inside storageCrypto
  }
  createRoot(document.getElementById('root')!).render(<App />);
}

void bootstrapApp();
