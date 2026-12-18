/* Service Worker Background Reminder & Notification Handler for Apna Hisab */
const REMINDER_DB_NAME = 'apna_hisab_reminders_db';
const REMINDER_STORE = 'config';
const REMINDER_CONFIG_KEY = 'active_reminder';
const REMINDER_TAG = 'apna-hisab-reminder';

function openReminderDb() {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(REMINDER_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(REMINDER_STORE)) {
          db.createObjectStore(REMINDER_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function saveReminderConfig(cfg) {
  const db = await openReminderDb();
  if (!db) return;
  try {
    const tx = db.transaction(REMINDER_STORE, 'readwrite');
    tx.objectStore(REMINDER_STORE).put({ id: REMINDER_CONFIG_KEY, ...cfg });
  } catch {
    // ignore storage errors
  }
}

async function getReminderConfig() {
  const db = await openReminderDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(REMINDER_STORE, 'readonly');
      const req = tx.objectStore(REMINDER_STORE).get(REMINDER_CONFIG_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function getLocalIsoDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function computePeriodKey(frequency, date) {
  const iso = getLocalIsoDate(date);
  if (frequency === 'MONTHLY') return iso.slice(0, 7);
  if (frequency === 'WEEKLY') {
    const startOfYear = new Date(date.getFullYear(), 0, 1);
    const days = Math.floor((date.getTime() - startOfYear.getTime()) / 86400000);
    const week = Math.ceil((days + startOfYear.getDay() + 1) / 7);
    return `${date.getFullYear()}-W${String(week).padStart(2, '0')}`;
  }
  return iso;
}

async function clearScheduledNotifications() {
  try {
    const existing = await self.registration.getNotifications({
      tag: REMINDER_TAG,
      includeTriggered: true,
    });
    for (const n of existing) {
      n.close();
    }
  } catch {
    // ignore
  }
}

async function scheduleOrCheckReminder(cfg) {
  if (!cfg || !cfg.enabled) {
    await clearScheduledNotifications();
    return;
  }

  const title = cfg.title || 'Apna Hisab Plus — Apna Paisa, Apni Bachat';
  const body = cfg.body || 'Aaj ki bachat shamil karne ka waqt ho gaya hai!';

  // 1. If Notification Triggers API (TimestampTrigger) is supported, schedule OS-level wakeup
  if (typeof self.TimestampTrigger === 'function' && typeof cfg.nextTimestamp === 'number') {
    try {
      await clearScheduledNotifications();
      await self.registration.showNotification(title, {
        body,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag: REMINDER_TAG,
        renotify: true,
        requireInteraction: true,
        vibrate: [300, 120, 300, 120, 400],
        showTrigger: new self.TimestampTrigger(cfg.nextTimestamp),
        data: { url: '/', scheduledAt: cfg.nextTimestamp },
      });
      return;
    } catch {
      // Fallback to periodicSync / immediate time check below
    }
  }

  // 2. Check if due right now in background sync / periodicSync
  const now = new Date();
  const [hh, mm] = String(cfg.time || '20:00').split(':').map(Number);
  const nowMins = now.getHours() * 60 + now.getMinutes();
  const targetMins = (Number.isFinite(hh) ? hh : 20) * 60 + (Number.isFinite(mm) ? mm : 0);
  const currentPeriod = computePeriodKey(cfg.frequency || 'DAILY', now);
  const fireToken = `${currentPeriod}@${cfg.time || '20:00'}`;

  if (nowMins >= targetMins && cfg.lastFiredToken !== fireToken) {
    await saveReminderConfig({ ...cfg, lastFiredToken: fireToken });
    await self.registration.showNotification(title, {
      body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag: REMINDER_TAG,
      renotify: true,
      requireInteraction: true,
      vibrate: [300, 120, 300, 120, 400],
      data: { url: '/' },
    });
  }
}

self.addEventListener('message', (event) => {
  const msg = event.data;
  if (!msg || typeof msg !== 'object') return;
  if (msg.type === 'SCHEDULE_REMINDER' && msg.payload) {
    event.waitUntil(
      saveReminderConfig(msg.payload).then(() => scheduleOrCheckReminder(msg.payload))
    );
  } else if (msg.type === 'CHECK_REMINDER_NOW') {
    event.waitUntil(
      getReminderConfig().then((cfg) => (cfg ? scheduleOrCheckReminder(cfg) : undefined))
    );
  }
});

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'apna-hisab-reminder-check') {
    event.waitUntil(
      getReminderConfig().then((cfg) => (cfg ? scheduleOrCheckReminder(cfg) : undefined))
    );
  }
});

self.addEventListener('sync', (event) => {
  if (event.tag === 'apna-hisab-reminder-check') {
    event.waitUntil(
      getReminderConfig().then((cfg) => (cfg ? scheduleOrCheckReminder(cfg) : undefined))
    );
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
