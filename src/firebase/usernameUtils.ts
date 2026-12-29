export const MIN_USERNAME_LEN = 3;
export const MAX_USERNAME_LEN = 20;

const ALLOWED_CHARS_RE = /^[a-zA-Z0-9_\u0621-\u064A\u0660-\u0669]+$/;
const HAS_LETTER_RE = /[a-zA-Z\u0621-\u064A]/;

const RESERVED_NAMES = new Set([
  'admin',
  'administrator',
  'moderator',
  'mod',
  'support',
  'system',
  'owner',
  'staff',
  'root',
  'arabchess',
  'chess',
  'official',
  'bot',
  'stockfish',
  'ادمن',
  'الادمن',
  'مشرف',
  'المشرف',
  'ادارة',
  'إدارة',
  'الادارة',
  'الإدارة',
  'دعم',
  'الدعم',
  'النظام',
  'شطرنج',
  'الرسمي',
]);

export interface UsernameValidationResult {
  valid: boolean;
  normalized: string;
  key: string;
  errorAr: string;
  errorEn: string;
}

export function normalizeUsername(raw: string): string {
  return raw.trim();
}

/**
 * Deterministic UTF-8 hex key for case-insensitive uniqueness in Firestore (/usernames/{key}).
 * Works safely for both Arabic and English usernames with zero regex edge cases.
 */
export function toUsernameKey(username: string): string {
  const lower = username.trim().toLowerCase();
  const bytes = new TextEncoder().encode(lower);
  let hex = '';
  for (const b of bytes) {
    hex += b.toString(16).padStart(2, '0');
  }
  return `u_${hex}`.slice(0, 128);
}

export function validateUsername(raw: string): UsernameValidationResult {
  const normalized = normalizeUsername(raw);
  const key = normalized ? toUsernameKey(normalized) : '';

  if (normalized.length < MIN_USERNAME_LEN) {
    return {
      valid: false,
      normalized,
      key,
      errorAr: `يجب أن يكون الاسم ${MIN_USERNAME_LEN} أحرف على الأقل.`,
      errorEn: `Username must be at least ${MIN_USERNAME_LEN} characters.`,
    };
  }

  if (normalized.length > MAX_USERNAME_LEN) {
    return {
      valid: false,
      normalized,
      key,
      errorAr: `يجب ألا يتجاوز الاسم ${MAX_USERNAME_LEN} حرفاً.`,
      errorEn: `Username must be at most ${MAX_USERNAME_LEN} characters.`,
    };
  }

  if (/\s/.test(normalized)) {
    return {
      valid: false,
      normalized,
      key,
      errorAr: 'لا يُسمح بالمسافات في اسم المستخدم (استخدم _ بدلاً منها).',
      errorEn: 'Spaces are not allowed (use _ instead).',
    };
  }

  if (!ALLOWED_CHARS_RE.test(normalized)) {
    return {
      valid: false,
      normalized,
      key,
      errorAr: 'يُسمح فقط بالحروف العربية أو الإنجليزية والأرقام والشرطة السفلية (_).',
      errorEn: 'Only Arabic/English letters, numbers, and underscores (_) are allowed.',
    };
  }

  if (normalized.startsWith('_') || normalized.endsWith('_') || normalized.includes('__')) {
    return {
      valid: false,
      normalized,
      key,
      errorAr: 'لا يبدأ الاسم أو ينتهي بشرطة سفلية (_) ولا يحتوي على __ متتالية.',
      errorEn: 'Cannot start/end with _ or contain consecutive __.',
    };
  }

  if (!HAS_LETTER_RE.test(normalized)) {
    return {
      valid: false,
      normalized,
      key,
      errorAr: 'يجب أن يحتوي الاسم على حرف واحد على الأقل (ليس أرقاماً فقط).',
      errorEn: 'Username must contain at least one letter.',
    };
  }

  if (RESERVED_NAMES.has(normalized.toLowerCase())) {
    return {
      valid: false,
      normalized,
      key,
      errorAr: 'هذا الاسم محجوز للنظام ولا يمكن استخدامه.',
      errorEn: 'This username is reserved and cannot be used.',
    };
  }

  return { valid: true, normalized, key, errorAr: '', errorEn: '' };
}

export function generateFallbackUsername(uid: string): string {
  const short = uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toLowerCase() || 'player';
  return `player_${short}`.slice(0, MAX_USERNAME_LEN);
}
