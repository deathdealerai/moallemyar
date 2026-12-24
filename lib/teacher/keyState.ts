/**
 * معلم‌یار — انبار مشترک وضعیت سلامت کلیدها (سالم / سهمیه‌پر / نامعتبر)
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * Gemini، Groq و هوش‌های افزوده هر سه یک الگوی وضعیت دارند؛ اینجا یک‌بار
 * پیاده شده تا منطق «کنار گذاشتن کلید خراب/پرشده و مهلت انتظار» تکرار نشود.
 * وضعیت با keyStore ذخیره می‌شود تا بستن برنامه آن را پاک نکند.
 */
import { kvGet, kvSet } from './keyStore';

export type KeyStatus = 'ok' | 'limit' | 'bad';
export type KeyState = { status: KeyStatus; retryAt?: number; strikes?: number };

export type KeyStateStore = {
  get(id: string): KeyState;
  eligible(id: string): boolean;
  markLimit(id: string, retryAfterSec?: number): void;
  markBad(id: string): void;
  reset(): void;
  drop(id: string): void;
  reload(): void;
};

export function createKeyStateStore(lsKey: string): KeyStateStore {
  let mem: Record<string, KeyState> | null = null;

  function load(): Record<string, KeyState> {
    if (mem) return mem;
    try {
      const raw = kvGet(lsKey);
      const j = raw ? JSON.parse(raw) : {};
      mem = j && typeof j === 'object' ? j : {};
    } catch {
      mem = {};
    }
    return mem!;
  }

  function save(st: Record<string, KeyState>) {
    mem = st;
    kvSet(lsKey, JSON.stringify(st));
  }

  function get(id: string): KeyState {
    return load()[id] || { status: 'ok' };
  }

  function eligible(id: string): boolean {
    const st = get(id);
    if (st.status === 'bad') return false;
    if (st.status === 'limit' && st.retryAt && Date.now() < st.retryAt) return false;
    return true;
  }

  /** سهمیهٔ کلید تمام شد — تا «شارژ بعدی» کنار می‌رود (با تشدید تدریجی مهلت) */
  function markLimit(id: string, retryAfterSec?: number) {
    const st = load();
    const prev = st[id] || { status: 'ok' as const };
    const strikes = (prev.strikes || 0) + 1;
    const fallbackMs = Math.min(90000 * Math.pow(3, Math.min(strikes - 1, 3)), 30 * 60 * 1000); // ۹۰ ثانیه تا ۳۰ دقیقه
    const waitMs = retryAfterSec && retryAfterSec > 0 ? retryAfterSec * 1000 : fallbackMs;
    st[id] = { status: 'limit', retryAt: Date.now() + waitMs, strikes };
    save(st);
  }

  /** کلید نامعتبر — تا اصلاح/حذف توسط معلم کنار می‌رود */
  function markBad(id: string) {
    const st = load();
    st[id] = { status: 'bad' };
    save(st);
  }

  function reset() {
    save({});
  }

  /** پاک‌کردن وضعیت یک کلید (حذف یا افزودن دوبارهٔ همان کلید) */
  function drop(id: string) {
    const st = load();
    if (!(id in st)) return;
    const next = { ...st };
    delete next[id];
    save(next);
  }

  return {
    get,
    eligible,
    markLimit,
    markBad,
    reset,
    drop,
    reload: () => {
      mem = null;
    },
  };
}
