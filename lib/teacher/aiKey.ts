/**
 * معلم‌یار — بانک کلیدهای Google Gemini با چرخش خودکار
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 * نکتهٔ امنیتی: کلیدها فقط روی دستگاه خود معلم (localStorage یا AsyncStorage) می‌مانند؛
 * هرگز در مخزن عمومی GitHub یا نسخهٔ پشتیبان داده‌ها ذخیره نمی‌شوند.
 */


import { kvGet, kvSet } from './keyStore';

const LS_KEYS = 'moallemyar.gemini.keys';
const LS_KEY_STATE = 'moallemyar.gemini.keyState';
const LS_KEY = 'moallemyar.gemini.key'; // تک‌کلید قدیمی — مهاجرت داده می‌شود
const LS_MODEL = 'moallemyar.gemini.model';

let memKeys: string[] | null = null;
let memState: Record<string, GeminiKeyState> | null = null;
let memModel: string | null = null;

/* ذخیره‌سازی پایدار: وب localStorage · نیتیو AsyncStorage (keyStore) */
function lsGet(k: string): string | null {
  return kvGet(k);
}
function lsSet(k: string, v: string | null) {
  kvSet(k, v);
}

export type GeminiKeyStatus = 'ok' | 'limit' | 'bad';
export type GeminiKeyState = { status: GeminiKeyStatus; retryAt?: number; strikes?: number };

/** نمایش امن کلید: فقط ۴ نویسهٔ آخر */
export function keyTail(key: string): string {
  const k = (key || '').trim();
  return k.length <= 6 ? k : `…${k.slice(-4)}`;
}

/** شکل ظاهری کلید Google AI: قدیمی AIza… یا جدید AQ.… */
export function looksLikeGeminiKey(key: string): boolean {
  return /^(AIza[\w-]{12,}|AQ\.[\w-]{16,})$/.test((key || '').trim());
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
  // مهاجرت از تک‌کلید قدیمی
  const legacy = lsGet(LS_KEY);
  if (list.length === 0 && legacy && legacy.trim()) list = [legacy.trim()];
  memKeys = list.map((k) => String(k || '').trim()).filter(Boolean);
  return memKeys;
}

function saveKeys(list: string[]) {
  memKeys = list;
  lsSet(LS_KEYS, JSON.stringify(list));
  lsSet(LS_KEY, null);
}

export function getGeminiKeys(): string[] {
  return [...loadKeys()];
}

export function addGeminiKey(key: string) {
  const k = (key || '').trim();
  if (!k) return;
  const list = [...loadKeys()];
  if (list.includes(k)) return; // تکراری — ترتیب چرخش حفظ می‌شود
  list.push(k);
  saveKeys(list);
}

export function removeGeminiKey(key: string) {
  saveKeys(loadKeys().filter((x) => x !== key));
}

/** استخر چرخش کلاینت: فقط کلیدهای شخصی این دستگاه (کلیدهای برنامه از سرور می‌آیند) */
export function geminiKeyPool(): string[] {
  const all = loadKeys().map((k) => (k || '').trim()).filter(Boolean);
  return [...new Set(all)];
}

/* --- سازگاری با API تک‌کلید قدیمی --- */
export function getGeminiKey(): string | null {
  return loadKeys()[0] ?? null;
}
export function setGeminiKey(key: string) {
  const k = (key || '').trim();
  saveKeys(k ? [k] : []);
}
export function clearGeminiKey() {
  saveKeys([]);
  resetGeminiKeyStates();
}

/* ---------------- وضعیت هر کلید (سهمیه/اعتبار) ---------------- */

function loadState(): Record<string, GeminiKeyState> {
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

function saveState(st: Record<string, GeminiKeyState>) {
  memState = st;
  lsSet(LS_KEY_STATE, JSON.stringify(st));
}

export function geminiKeyState(key: string): GeminiKeyState {
  return loadState()[keyTail(key)] || { status: 'ok' };
}

export function isGeminiKeyEligible(key: string): boolean {
  const st = geminiKeyState(key);
  if (st.status === 'bad') return false;
  if (st.status === 'limit' && st.retryAt && Date.now() < st.retryAt) return false;
  return true;
}

/** سهمیهٔ کلید تمام شد — تا «شارژ بعدی» کنار می‌رود (با تشدید تدریجی مهلت) */
export function markGeminiKeyLimit(key: string, retryAfterSec?: number) {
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
export function markGeminiKeyBad(key: string) {
  const st = loadState();
  st[keyTail(key)] = { status: 'bad' };
  saveState(st);
}

/** «شارژ مجدد همه» — همهٔ کلیدها دوباره برای چرخش آماده می‌شوند */
export function resetGeminiKeyStates() {
  saveState({});
}

/* ---------------- مدل انتخاب‌شده ---------------- */

export function getGeminiModel(): string | null {
  return lsGet(LS_MODEL) ?? memModel;
}

export function setGeminiModel(model: string | null) {
  memModel = model || null;
  lsSet(LS_MODEL, model || null);
}

export function clearGeminiModel() {
  setGeminiModel(null);
}

/* ---------------- هوش‌های دیگر (SambaNova/OpenRouter/OpenAI/DeepSeek/Mistral) ----------------
 * کلیدهای ارائه‌دهندههای افزوده — فقط روی همین دستگاه (localStorage)،
 * با همان الگوی کلیدهای شخصی Gemini؛ هرگز وارد باندل/سرور نمی‌شوند.
 */

const LS_EXTRA = 'moallemyar.aikeys.extra.v1';
const EXTRA_IDS = ['cloudflare', 'sambanova', 'openrouter', 'openai', 'deepseek', 'mistral'] as const;
export type ExtraKeyProviderId = (typeof EXTRA_IDS)[number];

export const EXTRA_PROVIDER_IDS: readonly ExtraKeyProviderId[] = EXTRA_IDS;

let memExtra: Record<string, string[]> | null = null;

function loadExtra(): Record<string, string[]> {
  if (memExtra) return memExtra;
  let map: Record<string, string[]> = {};
  try {
    const raw = lsGet(LS_EXTRA);
    const j = raw ? JSON.parse(raw) : null;
    if (j && typeof j === 'object') {
      for (const id of EXTRA_IDS) {
        const list = Array.isArray((j as any)[id]) ? (j as any)[id] : [];
        map[id] = list.map((k: unknown) => String(k || '').trim()).filter(Boolean).slice(0, 10);
      }
    }
  } catch {
    map = {};
  }
  memExtra = map;
  return memExtra;
}

function saveExtra(map: Record<string, string[]>) {
  memExtra = map;
  lsSet(LS_EXTRA, JSON.stringify(map));
}

/** شکل ظاهری کلید هر ارائه‌دهنده (OpenAI/DeepSeek: sk-…؛ SambaNova: hex یا UUID؛ Mistral: بلند بدون پیشوند خاص) */
export function looksLikeExtraKey(provider: string, key: string): boolean {
  const k = (key || '').trim();
  if (provider === 'openai' || provider === 'deepseek') return /^sk-[\w-]{16,}$/.test(k);
  if (provider === 'sambanova') return /^[A-Za-z0-9_-]{16,}$/.test(k);
  if (provider === 'mistral') return /^[A-Za-z0-9_-]{20,}$/.test(k) && !/^sk-/.test(k);
  if (provider === 'cloudflare') return /^[A-Za-z0-9_-]{35,50}$/.test(k);
  if (provider === 'openrouter') return /^sk-or-v1-[A-Za-z0-9_-]{16,}$/.test(k);
  return false;
}

export function getExtraKeys(provider: string): string[] {
  return [...(loadExtra()[provider] || [])];
}

/** افزودن کلید — false یعنی تکراری یا شکل نامعتبر */
export function addExtraKey(provider: string, key: string): boolean {
  const k = (key || '').trim();
  if (!EXTRA_IDS.includes(provider as ExtraKeyProviderId)) return false;
  if (!looksLikeExtraKey(provider, k)) return false;
  const map = { ...loadExtra() };
  const list = [...(map[provider] || [])];
  if (list.includes(k)) return false;
  list.push(k);
  map[provider] = list;
  saveExtra(map);
  return true;
}

export function removeExtraKey(provider: string, key: string) {
  const map = { ...loadExtra() };
  map[provider] = (map[provider] || []).filter((x) => x !== key);
  saveExtra(map);
}

/** اولین کلید سالم هر ارائه‌دهنده برای ارسال با درخواست چت */
export function extraKeyPools(): Record<string, string> {
  const out: Record<string, string> = {};
  const map = loadExtra();
  for (const id of EXTRA_IDS) {
    const first = (map[id] || [])[0];
    if (first) out[id] = first;
  }
  return out;
}

/** فقط برای تست‌ها */
export function resetExtraKeyMem() {
  memExtra = null;
}

/** پس از بارگذاری کلیدهای ذخیره‌شده روی دستگاه (hydrateKeyStore) حافظهٔ ماژول از نو خوانده شود */
export function reloadAiKeysFromStore() {
  memKeys = null;
  memState = null;
  memModel = null;
  memExtra = null;
}
