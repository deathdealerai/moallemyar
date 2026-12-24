/**
 * معلم‌یار — بانک کلیدهای Groq با چرخش خودکار
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * موتور پشتیبان هوش مصنوعی: اگر سهمیهٔ Gemini پر شود، کار معلم متوقف نمی‌شود
 * و گفت‌وگو با کلیدهای Groq ادامه می‌یابد. کلیدهای شخصی روی دستگاه معلم می‌مانند؛
 * کلیدهای پلتفرم سمت سرور (Vercel Functions) تأمین می‌شوند و هرگز وارد کلاینت نمی‌شوند.
 */
import { keyTail } from './aiKey';
import { kvGet, kvSet } from './keyStore';
import { createKeyStateStore, type KeyState, type KeyStatus } from './keyState';

const LS_KEYS = 'moallemyar.groq.keys';
const LS_KEY_STATE = 'moallemyar.groq.keyState';

let memKeys: string[] | null = null;
const groqStates = createKeyStateStore(LS_KEY_STATE);

/* ذخیره‌سازی پایدار: وب localStorage · نیتیو AsyncStorage (keyStore) */
function lsGet(k: string): string | null {
  return kvGet(k);
}
function lsSet(k: string, v: string | null) {
  kvSet(k, v);
}

export type GroqKeyStatus = KeyStatus;
export type GroqKeyState = KeyState;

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
  groqStates.drop(keyTail(k));
}

export function removeGroqKey(key: string) {
  saveKeys(loadKeys().filter((x) => x !== key));
  groqStates.drop(keyTail(key));
}

/** استخر چرخش کلاینت: فقط کلیدهای شخصی این دستگاه (کلیدهای برنامه از سرور می‌آیند) */
export function groqKeyPool(): string[] {
  const all = loadKeys().map((k) => (k || '').trim()).filter(Boolean);
  return [...new Set(all)];
}

/** اولین کلید سالم Groq برای فرستادن به سرور (نامعتبر/پرشده کنار می‌رود) */
export function activeGroqKey(): string | undefined {
  return groqKeyPool().find(isGroqKeyEligible);
}

export function clearGroqKeys() {
  saveKeys([]);
  resetGroqKeyStates();
}

/* ---------------- وضعیت هر کلید (سهمیه/اعتبار) ---------------- */

export function groqKeyState(key: string): GroqKeyState {
  return groqStates.get(keyTail(key));
}

export function isGroqKeyEligible(key: string): boolean {
  return groqStates.eligible(keyTail(key));
}

export function markGroqKeyLimit(key: string, retryAfterSec?: number) {
  groqStates.markLimit(keyTail(key), retryAfterSec);
}

export function markGroqKeyBad(key: string) {
  groqStates.markBad(keyTail(key));
}

/** «شارژ مجدد همه» — همهٔ کلیدها دوباره برای چرخش آماده می‌شوند */
export function resetGroqKeyStates() {
  groqStates.reset();
}

/** پس از بارگذاری کلیدهای ذخیره‌شده روی دستگاه (hydrateKeyStore) حافظهٔ ماژول از نو خوانده شود */
export function reloadGroqKeysFromStore() {
  memKeys = null;
  groqStates.reload();
}
