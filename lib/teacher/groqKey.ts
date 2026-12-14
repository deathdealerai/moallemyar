/**
 * معلم‌یار — بانک کلیدهای Groq با چرخش خودکار
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * موتور پشتیبان هوش مصنوعی: اگر سهمیهٔ Gemini پر شود، کار معلم متوقف نمی‌شود
 * و گفت‌وگو با کلیدهای Groq ادامه می‌یابد. کلیدهای شخصی روی دستگاه معلم می‌مانند؛
 * کلیدهای مشترک (build یا فهرست زنده) برای همهٔ کاربران از lib/teacher/keyFeed می‌آیند.
 */
import { keyTail } from './aiKey';
import { sharedKeys } from './keyFeed';

const LS_KEYS = 'moallemyar.groq.keys';
const LS_KEY_STATE = 'moallemyar.groq.keyState';

let memKeys: string[] | null = null;
let memState: Record<string, GroqKeyState> | null = null;

function lsGet(k: string): string | null {
  try {
    const v = (globalThis as any)?.localStorage?.getItem?.(k);
    return typeof v === 'string' ? v : null;
  } catch {
    return null;
  }
}
function lsSet(k: string, v: string | null) {
  try {
    if (v == null || v === '') (globalThis as any)?.localStorage?.removeItem?.(k);
    else (globalThis as any)?.localStorage?.setItem?.(k, v);
  } catch {
    /* حافظهٔ محلی در دسترس نیست — فقط mem */
  }
}

export type GroqKeyStatus = 'ok' | 'limit' | 'bad';
export type GroqKeyState = { status: GroqKeyStatus; retryAt?: number; strikes?: number };

/** شکل ظاهری کلید Groq: gsk_… */
export function looksLikeGroqKey(key: string): boolean {
  return /^gsk_[A-Za-z0-9_-]{10,}$/.test((key || '').trim());
}

/* ---------------- فهرست کلیدها ---------------- */

function loadKeys(): string[] {
  if (memKeys) return memKeys;
  let list: string[] = [];
  try {
    const raw = lsGet(LS_KEYS);
    if (raw) list = JSON.parse(raw);
    if (!Array.isArray(list)) list = [];
  } catch {
    list = [];
  }
  memKeys = list.map((k) => String(k || '').trim()).filter(Boolean);
  return memKeys;
}

function saveKeys(list: string[]) {
  memKeys = list;
  lsSet(LS_KEYS, JSON.stringify(list));
}

export function getGroqKeys(): string[] {
  return [...loadKeys()];
}

export function addGroqKey(key: string) {
  const k = (key || '').trim();
  if (!k) return;
  const list = [...loadKeys()];
  if (list.includes(k)) return; // تکراری — ترتیب چرخش حفظ می‌شود
  list.push(k);
  saveKeys(list);
}

export function removeGroqKey(key: string) {
  saveKeys(loadKeys().filter((x) => x !== key));
}

/** استخر چرخش: کلیدهای شخصی + کلیدهای مشترک برنامه (بدون تکرار) */
export function groqKeyPool(): string[] {
  const all = [...loadKeys(), ...sharedKeys('groq')].map((k) => (k || '').trim()).filter(Boolean);
  return [...new Set(all)];
}

export function clearGroqKeys() {
  saveKeys([]);
  resetGroqKeyStates();
}

/* ---------------- وضعیت هر کلید (سهمیه/اعتبار) ---------------- */

function loadState(): Record<string, GroqKeyState> {
  if (memState) return memState;
  try {
    const raw = lsGet(LS_KEY_STATE);
    const j = raw ? JSON.parse(raw) : {};
    memState = j && typeof j === 'object' ? j : {};
  } catch {
    memState = {};
  }
  return memState!;
}

function saveState(st: Record<string, GroqKeyState>) {
  memState = st;
  lsSet(LS_KEY_STATE, JSON.stringify(st));
}

export function groqKeyState(key: string): GroqKeyState {
  return loadState()[keyTail(key)] || { status: 'ok' };
}

export function isGroqKeyEligible(key: string): boolean {
  const st = groqKeyState(key);
  if (st.status === 'bad') return false;
  if (st.status === 'limit' && st.retryAt && Date.now() < st.retryAt) return false;
  return true;
}

/** سهمیهٔ کلید تمام شد — تا «شارژ بعدی» کنار می‌رود (با تشدید تدریجی مهلت) */
export function markGroqKeyLimit(key: string, retryAfterSec?: number) {
  const st = loadState();
  const t = keyTail(key);
  const prev = st[t] || { status: 'ok' as const };
  const strikes = (prev.strikes || 0) + 1;
  const fallbackMs = Math.min(90000 * Math.pow(3, Math.min(strikes - 1, 3)), 30 * 60 * 1000); // ۹۰ ثانیه تا ۳۰ دقیقه
  const waitMs = retryAfterSec && retryAfterSec > 0 ? retryAfterSec * 1000 : fallbackMs;
  st[t] = { status: 'limit', retryAt: Date.now() + waitMs, strikes };
  saveState(st);
}

/** کلید نامعتبر — تا اصلاح/حذف توسط معلم کنار می‌رود */
export function markGroqKeyBad(key: string) {
  const st = loadState();
  st[keyTail(key)] = { status: 'bad' };
  saveState(st);
}

/** «شارژ مجدد همه» — همهٔ کلیدها دوباره برای چرخش آماده می‌شوند */
export function resetGroqKeyStates() {
  saveState({});
}
