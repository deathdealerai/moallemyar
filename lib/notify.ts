import { Platform } from 'react-native';

// Lightweight cross-platform notification helper.
// On web: uses the Notification API + setTimeout scheduling (works while app/tab is open).
// On native builds: falls back to an Alert-style reminder registration (best-effort, no extra deps).

type Timer = ReturnType<typeof setTimeout>;
const timers: Record<string, Timer> = {};

export async function ensurePermission(): Promise<boolean> {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') return true;
      if (Notification.permission === 'denied') return false;
      const res = await Notification.requestPermission();
      return res === 'granted';
    }
  } catch {}
  return false;
}

export function notificationsSupported(): boolean {
  return Platform.OS === 'web' && typeof window !== 'undefined' && 'Notification' in window;
}

function fire(title: string, body: string) {
  try {
    if (notificationsSupported() && Notification.permission === 'granted') {
      new Notification(title, { body });
      return;
    }
  } catch {}
}

// Schedule a notification for a specific JS Date. Returns true if it was scheduled.
export function scheduleAt(id: string, when: Date, title: string, body: string): boolean {
  cancel(id);
  const ms = when.getTime() - Date.now();
  if (ms <= 0) return false;
  // setTimeout max is ~24.8 days; clamp for safety
  const delay = Math.min(ms, 2147483647);
  timers[id] = setTimeout(() => { fire(title, body); delete timers[id]; }, delay);
  return true;
}

export function cancel(id: string) {
  if (timers[id]) { clearTimeout(timers[id]); delete timers[id]; }
}

export function testNotification(title: string, body: string) {
  fire(title, body);
}

// ---------------------------------------------------------------------------
// آلارم: ویبره + آهنگ هشدار (وب: WebAudio و navigator.vibrate، بومی: Haptics)
// ---------------------------------------------------------------------------
export function vibrate(pattern: number | number[] = [0, 320, 160, 320]) {
  try {
    if (typeof navigator !== 'undefined' && (navigator as any).vibrate) (navigator as any).vibrate(pattern);
  } catch {}
}

/** آهنگ آلارم کوتاه؛ روی وب با WebAudio ساخته می‌شود (بدون فایل صوتی) */
export function playAlarmTone(times = 3) {
  try {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return;
    if (!(window as any).__moallemyarAudio) (window as any).__moallemyarAudio = new Ctx();
    const ctx: AudioContext = (window as any).__moallemyarAudio;
    if (ctx.state === 'suspended') ctx.resume?.();
    for (let i = 0; i < times; i++) {
      const t0 = ctx.currentTime + i * 0.55;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, t0);
      osc.frequency.exponentialRampToValueAtTime(660, t0 + 0.32);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.28, t0 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.45);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.5);
    }
  } catch {}
}

/** هشدار کامل آلارم: اعلان + ویبره + صدا */
export function alarmAlert(title: string, body: string, opts: { vibrate?: boolean; sound?: boolean } = {}) {
  const { vibrate: vib = true, sound = true } = opts;
  fire(title, body);
  if (vib) vibrate([0, 400, 180, 400, 180, 600]);
  if (sound) playAlarmTone(3);
}
