/**
 * معلم‌یار — بانک کلیدهای Google Gemini با چرخش خودکار
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 * نکتهٔ امنیتی: کلیدها فقط روی دستگاه خود معلم (localStorage یا AsyncStorage) می‌مانند؛
 * هرگز در مخزن عمومی GitHub یا نسخهٔ پشتیبان داده‌ها ذخیره نمی‌شوند.
 */


import { kvGet, kvSet } from './keyStore';
import { createKeyStateStore, type KeyState, type KeyStatus } from './keyState';

const LS_KEYS = 'moallemyar.gemini.keys';
const LS_KEY_STATE = 'moallemyar.gemini.keyState';
const LS_KEY = 'moallemyar.gemini.key'; // تک‌کلید قدیمی — مهاجرت داده می‌شود
const LS_MODEL = 'moallemyar.gemini.model';

let memKeys: string[] | null = null;
let memModel: string | null = null;

/* ذخیره‌سازی پایدار: وب localStorage · نیتیو AsyncStorage (keyStore) */
function lsGet(k: string): string | null {
  return kvGet(k);
}
function lsSet(k: string, v: string | null) {
  kvSet(k, v);
}

export type GeminiKeyStatus = KeyStatus;
export type GeminiKeyState = KeyState;

const geminiStates = createKeyStateStore(LS_KEY_STATE);

/** گزارش سلامت یک کلید از سرور به کلاینت — فقط ۴ نویسهٔ آخر، هرگز خود کلید */
export type KeyHealthUpdate = {
  provider: 'gemini' | 'groq' | 'extra';
  /** شناسهٔ ارائه‌دهندهٔ افزوده (sambanova/…) — فقط وقتی provider برابر extra است */
  id?: string;
  tail: string;
  status: 'limit' | 'bad';
  retryAfterSec?: number;
};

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
  geminiStates.drop(keyTail(k));
}

export function removeGeminiKey(key: string) {
  saveKeys(loadKeys().filter((x) => x !== key));
  geminiStates.drop(keyTail(key));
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
/** اولین کلید سالم Gemini برای فرستادن به سرور (نامعتبر/پرشده کنار می‌رود) */
export function activeGeminiKey(): string | undefined {
  return geminiKeyPool().find(isGeminiKeyEligible);
}

export function clearGeminiKey() {
  saveKeys([]);
  resetGeminiKeyStates();
}

/* ---------------- وضعیت هر کلید (سهمیه/اعتبار) ---------------- */

export function geminiKeyState(key: string): GeminiKeyState {
  return geminiStates.get(keyTail(key));
}

export function isGeminiKeyEligible(key: string): boolean {
  return geminiStates.eligible(keyTail(key));
}

export function markGeminiKeyLimit(key: string, retryAfterSec?: number) {
  geminiStates.markLimit(keyTail(key), retryAfterSec);
}

export function markGeminiKeyBad(key: string) {
  geminiStates.markBad(keyTail(key));
}

/** «شارژ مجدد همه» — همهٔ کلیدها دوباره برای چرخش آماده می‌شوند */
export function resetGeminiKeyStates() {
  geminiStates.reset();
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
const LS_EXTRA_STATE = 'moallemyar.aikeys.extra.state.v1';
const extraStates = createKeyStateStore(LS_EXTRA_STATE);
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
  extraStates.drop(extraStateId(provider, k));
  return true;
}

export function removeExtraKey(provider: string, key: string) {
  const map = { ...loadExtra() };
  map[provider] = (map[provider] || []).filter((x) => x !== key);
  saveExtra(map);
  extraStates.drop(extraStateId(provider, key));
}

/* ---------------- وضعیت سلامت کلیدهای افزوده (سهمیه/اعتبار) ---------------- */

function extraStateId(provider: string, key: string): string {
  return `${provider}:${keyTail(key)}`;
}

export function extraKeyState(provider: string, key: string): GeminiKeyState {
  return extraStates.get(extraStateId(provider, key));
}

export function isExtraKeyEligible(provider: string, key: string): boolean {
  return extraStates.eligible(extraStateId(provider, key));
}

export function markExtraKeyLimit(provider: string, key: string, retryAfterSec?: number) {
  extraStates.markLimit(extraStateId(provider, key), retryAfterSec);
}

export function markExtraKeyBad(provider: string, key: string) {
  extraStates.markBad(extraStateId(provider, key));
}

/** «شارژ مجدد» کلیدهای افزوده — همه دوباره برای چرخش آماده می‌شوند */
export function resetExtraKeyStates() {
  extraStates.reset();
}

/** همهٔ کلیدهای سالم هوش‌های افزوده برای ارسال با درخواست (چرخش کامل در یک درخواست) */
export function extraKeyEntries(): Array<{ p: ExtraKeyProviderId; k: string }> {
  const out: Array<{ p: ExtraKeyProviderId; k: string }> = [];
  const map = loadExtra();
  for (const id of EXTRA_IDS) {
    for (const k of map[id] || []) {
      if (isExtraKeyEligible(id, k)) out.push({ p: id, k });
    }
  }
  return out.slice(0, 8);
}

/** اولین کلید سالم هر ارائه‌دهنده (سازگاری با فراخوانی‌های قبلی) */
export function extraKeyPools(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const e of extraKeyEntries()) {
    if (!out[e.p]) out[e.p] = e.k;
  }
  return out;
}

/** فقط برای تست‌ها */
export function resetExtraKeyMem() {
  memExtra = null;
  extraStates.reload();
}

/** پس از بارگذاری کلیدهای ذخیره‌شده روی دستگاه (hydrateKeyStore) حافظهٔ ماژول از نو خوانده شود */
export function reloadAiKeysFromStore() {
  memKeys = null;
  memModel = null;
  memExtra = null;
  geminiStates.reload();
  extraStates.reload();
}
