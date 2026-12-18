import { Capacitor, registerPlugin } from '@capacitor/core';
import { ReminderSettings } from '../types/apna';
import { getTodayIso } from './calculations';

interface ApnaNotificationsPlugin {
  checkNotificationPermission(): Promise<{ state: 'granted' | 'denied' | 'default'; granted: boolean; sdkInt?: number }>;
  requestNotificationPermission(): Promise<{ state: 'granted' | 'denied' | 'default'; granted: boolean; sdkInt?: number }>;
  showLocalNotification(options: { title: string; body: string; tag?: string }): Promise<{ shown: boolean }>;
}

const ApnaNotifications = registerPlugin<ApnaNotificationsPlugin>('ApnaNotifications');

function isNativeAndroidPlatform(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

const LAST_FIRED_STORAGE_KEY = 'apna_v2_reminder_last_fired';
const LAST_OPEN_SHOWN_KEY = 'apna_v2_reminder_last_open_shown';
const REMINDER_TAG = 'apna-hisab-reminder';

export const REMINDER_NOTIFICATION_TITLE = 'Apna Hisab Plus — Apna Paisa, Apni Bachat';
export const REMINDER_NOTIFICATION_BODY = 'Aaj ki bachat shamil karne ka waqt ho gaya hai!';

export function playReminderAlarmSound(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [
      { freq: 587.33, start: 0, dur: 0.16 },
      { freq: 739.99, start: 0.14, dur: 0.16 },
      { freq: 880, start: 0.28, dur: 0.28 },
      { freq: 587.33, start: 0.65, dur: 0.16 },
      { freq: 739.99, start: 0.79, dur: 0.16 },
      { freq: 1174.66, start: 0.93, dur: 0.38 },
    ];

    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      gain.gain.setValueAtTime(0.001, now + n.start);
      gain.gain.linearRampToValueAtTime(0.22, now + n.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
    }
  } catch {
    // Ignore autoplay restrictions before user gesture
  }
}

export function triggerDeviceVibration(): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([300, 120, 300, 120, 400]);
    }
  } catch {
    // Ignore unsupported vibration API
  }
}

export function parseTimeToMinutes(timeStr: string): number {
  const [hh, mm] = (timeStr || '20:00').split(':').map(Number);
  const safeH = Number.isFinite(hh) && hh >= 0 && hh <= 23 ? hh : 20;
  const safeM = Number.isFinite(mm) && mm >= 0 && mm <= 59 ? mm : 0;
  return safeH * 60 + safeM;
}

export function getReminderPeriodKey(
  settings: ReminderSettings,
  now: Date = new Date()
): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const iso = `${y}-${m}-${d}`;
  if (settings.frequency === 'MONTHLY') return `${y}-${m}`;
  if (settings.frequency === 'WEEKLY') {
    const startOfYear = new Date(y, 0, 1);
    const days = Math.floor((now.getTime() - startOfYear.getTime()) / 86_400_000);
    const week = Math.ceil((days + startOfYear.getDay() + 1) / 7);
    return `${y}-W${String(week).padStart(2, '0')}`;
  }
  return iso;
}

export function getNextReminderTimestamp(
  settings: ReminderSettings,
  now: Date = new Date()
): number {
  const [hh, mm] = (settings.time || '20:00').split(':').map(Number);
  const safeH = Number.isFinite(hh) && hh >= 0 && hh <= 23 ? hh : 20;
  const safeM = Number.isFinite(mm) && mm >= 0 && mm <= 59 ? mm : 0;

  const candidate = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    safeH,
    safeM,
    0,
    0
  );

  if (candidate.getTime() <= now.getTime()) {
    if (settings.frequency === 'MONTHLY') {
      candidate.setMonth(candidate.getMonth() + 1);
    } else if (settings.frequency === 'WEEKLY') {
      candidate.setDate(candidate.getDate() + 7);
    } else {
      candidate.setDate(candidate.getDate() + 1);
    }
  }
  return candidate.getTime();
}

export function getReminderFireToken(
  settings: ReminderSettings,
  now: Date = new Date()
): string {
  return `${getReminderPeriodKey(settings, now)}@${settings.time || '20:00'}`;
}

export function isReminderDueNow(
  settings: ReminderSettings,
  now: Date = new Date()
): boolean {
  if (!settings.enabled) return false;
  const nowMins = now.getHours() * 60 + now.getMinutes();
  const targetMins = parseTimeToMinutes(settings.time);
  if (nowMins < targetMins) return false;
  try {
    const token = getReminderFireToken(settings, now);
    return localStorage.getItem(LAST_FIRED_STORAGE_KEY) !== token;
  } catch {
    return false;
  }
}

export function markReminderFired(
  settings: ReminderSettings,
  now: Date = new Date()
): void {
  try {
    localStorage.setItem(LAST_FIRED_STORAGE_KEY, getReminderFireToken(settings, now));
    localStorage.setItem(LAST_OPEN_SHOWN_KEY, getTodayIso());
  } catch {
    // ignore
  }
}

export function shouldShowReminderOnOpen(settings: ReminderSettings): boolean {
  if (!settings.enabled) return false;
  try {
    return localStorage.getItem(LAST_OPEN_SHOWN_KEY) !== getTodayIso();
  } catch {
    return true;
  }
}

export function markReminderShownOnOpen(): void {
  try {
    localStorage.setItem(LAST_OPEN_SHOWN_KEY, getTodayIso());
  } catch {
    // ignore
  }
}

export function getNotificationPermissionState(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function checkNativeNotificationPermissionState(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (isNativeAndroidPlatform()) {
    try {
      const res = await ApnaNotifications.checkNotificationPermission();
      return res.state;
    } catch {
      // Fallback to Web Notification API check below
    }
  }
  return getNotificationPermissionState();
}

export async function requestNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (isNativeAndroidPlatform()) {
    try {
      const res = await ApnaNotifications.requestNotificationPermission();
      return res.state;
    } catch {
      return 'denied';
    }
  }
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted' || Notification.permission === 'denied') {
    return Notification.permission;
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export async function showLocalNotification(
  title: string = REMINDER_NOTIFICATION_TITLE,
  body: string = REMINDER_NOTIFICATION_BODY,
  options?: { ringAlarm?: boolean; soundEnabled?: boolean; tag?: string }
): Promise<boolean> {
  if (options?.ringAlarm) {
    if (options.soundEnabled !== false) {
      playReminderAlarmSound();
    }
    triggerDeviceVibration();
  }

  const tag = options?.tag || REMINDER_TAG;

  if (isNativeAndroidPlatform()) {
    try {
      const perm = await ApnaNotifications.checkNotificationPermission();
      if (!perm.granted) {
        return false;
      }
      const res = await ApnaNotifications.showLocalNotification({ title, body, tag });
      return Boolean(res?.shown);
    } catch {
      return false;
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag,
          renotify: true,
          requireInteraction: true,
          vibrate: [300, 120, 300, 120, 400],
          data: { url: '/' },
        } as NotificationOptions & { renotify?: boolean; vibrate?: number[] });
        return true;
      }
    }
  } catch {
    // Fallback to direct Notification API below
  }

  try {
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      tag,
    });
    return true;
  } catch {
    return false;
  }
}

export async function syncReminderWithServiceWorker(
  settings: ReminderSettings,
  title: string = REMINDER_NOTIFICATION_TITLE,
  body: string = REMINDER_NOTIFICATION_BODY
): Promise<void> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    const payload = {
      enabled: settings.enabled,
      frequency: settings.frequency,
      time: settings.time,
      title,
      body,
      nextTimestamp: getNextReminderTimestamp(settings),
      lastFiredPeriod: undefined,
    };

    const target = reg.active || navigator.serviceWorker.controller;
    if (target) {
      target.postMessage({ type: 'SCHEDULE_REMINDER', payload });
    }

    // Attempt Periodic Background Sync if browser supports it (wakes SW even when closed)
    const regWithSync = reg as ServiceWorkerRegistration & {
      periodicSync?: {
        register: (tag: string, opts: { minInterval: number }) => Promise<void>;
      };
      sync?: {
        register: (tag: string) => Promise<void>;
      };
    };

    if (settings.enabled) {
      if (regWithSync.periodicSync) {
        try {
          await regWithSync.periodicSync.register('apna-hisab-reminder-check', {
            minInterval: 60 * 60 * 1000, // 1 hour minimum browser interval
          });
        } catch {
          // Periodic sync requires permission/install in some browsers
        }
      }
      if (regWithSync.sync) {
        try {
          await regWithSync.sync.register('apna-hisab-reminder-check');
        } catch {
          // Ignore unsupported background sync
        }
      }
    }
  } catch {
    // Service worker unavailable
  }
}
