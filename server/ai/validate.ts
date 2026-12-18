/**
 * معلم‌یار — اعتبارسنجی ورودی درخواست‌های چت سمت سرور
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 *
 * ابزار سازگار با Zod (safeParse-like) بدون وابستگی جدید:
 * خروجی یا { ok: true, value } است یا { ok: false, errors } — هیچ ورودی
 * خامی به موتورها نمی‌رسد و سقف‌ها از سمت سرور تحمیل می‌شوند.
 */
import type { ChatTurn } from '../../lib/teacher/aiErrors';

export type ChatRequest = {
  turns: ChatTurn[];
  system?: string;
  userGeminiKey?: string;
  userGroqKey?: string;
  keyless?: boolean;
};

export type ValidateResult = { ok: true; value: ChatRequest } | { ok: false; errors: string[] };

export const LIMITS = {
  maxTurns: 80,
  maxTurnChars: 24_000,
  maxSystemChars: 4_000,
  maxKeyChars: 200,
} as const;

const ROLES = new Set(['system', 'user', 'assistant']);
/** شکل ظاهری کلیدهای مجاز: Google (AIza…/AQ.…) یا Groq (gsk_…) — چیز دیگری پذیرفته نمی‌شود */
const KEY_RE = /^(AIza[\w-]{12,}|AQ\.[\w-]{16,}|gsk_[\w-]{10,})$/;

export function checkKey(v: unknown, field: string, errors: string[]): string | undefined {
  if (v === undefined || v === null || v === '') return undefined;
  if (typeof v !== 'string' || v.length > LIMITS.maxKeyChars || !KEY_RE.test(v.trim())) {
    errors.push(`${field}: کلید نامعتبر است`);
    return undefined;
  }
  return v.trim();
}

export function validateChatRequest(body: unknown): ValidateResult {
  const errors: string[] = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, errors: ['body: باید شیء باشد'] };
  }
  const b = body as Record<string, unknown>;

  let turns: ChatTurn[] = [];
  if (!Array.isArray(b.turns) || b.turns.length === 0) {
    errors.push('turns: دست‌کم یک پیام لازم است');
  } else if (b.turns.length > LIMITS.maxTurns) {
    errors.push(`turns: حداکثر ${LIMITS.maxTurns} پیام`);
  } else {
    b.turns.forEach((t, i) => {
      if (!t || typeof t !== 'object') {
        errors.push(`turns[${i}]: نامعتبر`);
        return;
      }
      const turn = t as Record<string, unknown>;
      if (typeof turn.role !== 'string' || !ROLES.has(turn.role)) {
        errors.push(`turns[${i}].role`);
      }
      if (typeof turn.content !== 'string' || !turn.content.trim()) {
        errors.push(`turns[${i}].content`);
      } else if (turn.content.length > LIMITS.maxTurnChars) {
        errors.push(`turns[${i}].content: حداکثر ${LIMITS.maxTurnChars} نویسه`);
      } else {
        turns.push({ role: turn.role as ChatTurn['role'], content: turn.content });
      }
    });
  }

  let system: string | undefined;
  if (b.system !== undefined && b.system !== null && b.system !== '') {
    if (typeof b.system !== 'string' || b.system.length > LIMITS.maxSystemChars) {
      errors.push(`system: حداکثر ${LIMITS.maxSystemChars} نویسه`);
    } else {
      system = b.system;
    }
  }

  const userGeminiKey = checkKey(b.userGeminiKey, 'userGeminiKey', errors);
  const userGroqKey = checkKey(b.userGroqKey, 'userGroqKey', errors);
  const keyless = b.keyless === true;

  if (errors.length) return { ok: false, errors };
  const value: ChatRequest = { turns, ...(system ? { system } : {}), ...(userGeminiKey ? { userGeminiKey } : {}), ...(userGroqKey ? { userGroqKey } : {}), keyless };
  return { ok: true, value };
}
