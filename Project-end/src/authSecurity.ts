export type AuthRole = 'admin' | 'resident';

export interface JwtHeader {
  alg: string;
  typ: string;
}

export interface JwtPayload {
  sub: string;
  role: AuthRole;
  username?: string;
  displayName?: string;
  iat?: number;
  exp?: number;
}

export interface DecodedJwt {
  header: JwtHeader;
  payload: JwtPayload;
  signature: string;
  raw: string;
}

export interface PasswordRuleResult {
  key: string;
  label: string;
  passed: boolean;
}

export interface PasswordEvaluation {
  isValid: boolean;
  score: number;
  maxScore: number;
  strengthLabel: 'อ่อนมาก' | 'อ่อน' | 'ปานกลาง' | 'ปลอดภัยสูง';
  strengthColor: string;
  rules: PasswordRuleResult[];
}

export interface StoredCredential {
  role: AuthRole;
  originalUsername: string;
  currentUsername: string;
  password: string;
  displayName?: string;
  updatedAt: string;
}

const CREDENTIAL_STORAGE_KEY = 'rmutt_credential_overrides';

function base64UrlEncode(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(input: string): string {
  const pad = input.length % 4 === 0 ? '' : '='.repeat(4 - (input.length % 4));
  const base64 = input.replace(/-/g, '+').replace(/_/g, '/') + pad;
  const binary = atob(base64);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** สร้าง JWT มาตรฐาน 3 ส่วน (Header.Payload.Signature) สำหรับใช้งานฝั่งหน้าบ้านระหว่างรอ Backend */
export function createClientJwt(payload: Omit<JwtPayload, 'iat' | 'exp'>, expiresInSeconds = 8 * 60 * 60): string {
  const now = Math.floor(Date.now() / 1000);
  const header: JwtHeader = { alg: 'HS256', typ: 'JWT' };
  const fullPayload: JwtPayload = {
    ...payload,
    iat: now,
    exp: now + expiresInSeconds,
  };
  const h = base64UrlEncode(JSON.stringify(header));
  const p = base64UrlEncode(JSON.stringify(fullPayload));
  // สร้าง signature จำลองแบบ deterministic จาก header.payload เพื่อให้รูปแบบตรง JWT 3 ส่วน
  let hash = 2166136261;
  const combined = `${h}.${p}.rmutt-residence-jwt`;
  for (let i = 0; i < combined.length; i++) {
    hash ^= combined.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const sig = base64UrlEncode(`sig-${(hash >>> 0).toString(16)}-${now}`);
  return `${h}.${p}.${sig}`;
}

export function decodeJwt(token: string | null | undefined): DecodedJwt | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(base64UrlDecode(parts[0])) as JwtHeader;
    const payload = JSON.parse(base64UrlDecode(parts[1])) as JwtPayload;
    if (!payload || typeof payload.sub !== 'string' || !payload.role) return null;
    return { header, payload, signature: parts[2], raw: token };
  } catch {
    return null;
  }
}

export function isJwtExpired(token: string | null | undefined): boolean {
  const decoded = decodeJwt(token);
  if (!decoded) return true;
  if (!decoded.payload.exp) return false;
  return Date.now() >= decoded.payload.exp * 1000;
}

export function formatJwtTimestamp(unixSec?: number): string {
  if (!unixSec) return '-';
  return new Date(unixSec * 1000).toLocaleString('th-TH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** ตรวจสอบชื่อผู้ใช้งาน (Case-Sensitive): ต้องเป็น A-Z, a-z, 0-9, ., _, - ยาว 4-30 ตัว และไม่มีช่องว่าง */
export function validateUsername(username: string): { valid: boolean; error?: string } {
  const trimmed = username.trim();
  if (trimmed.length < 4 || trimmed.length > 30) {
    return { valid: false, error: 'ชื่อผู้ใช้งานต้องมีความยาว 4–30 ตัวอักษร' };
  }
  if (/\s/.test(trimmed)) {
    return { valid: false, error: 'ชื่อผู้ใช้งานต้องไม่มีช่องว่าง' };
  }
  if (!/^[A-Za-z0-9._-]+$/.test(trimmed)) {
    return { valid: false, error: 'ใช้ได้เฉพาะตัวอักษรภาษาอังกฤษ (A-Z, a-z), ตัวเลข และ . _ - เท่านั้น' };
  }
  return { valid: true };
}

/** ตรวจความปลอดภัยรหัสผ่านครบทั้งตัวพิมพ์ใหญ่ ตัวพิมพ์เล็ก ตัวเลข อักขระพิเศษ และความยาว >= 8 */
export function evaluatePassword(password: string, username = ''): PasswordEvaluation {
  const cleanUser = username.trim();
  const rules: PasswordRuleResult[] = [
    { key: 'minLength', label: 'ความยาวอย่างน้อย 8 ตัวอักษร', passed: password.length >= 8 },
    { key: 'hasUpper', label: 'มีตัวอักษรพิมพ์ใหญ่ (A-Z) อย่างน้อย 1 ตัว', passed: /[A-Z]/.test(password) },
    { key: 'hasLower', label: 'มีตัวอักษรพิมพ์เล็ก (a-z) อย่างน้อย 1 ตัว', passed: /[a-z]/.test(password) },
    { key: 'hasNumber', label: 'มีตัวเลข (0-9) อย่างน้อย 1 ตัว', passed: /[0-9]/.test(password) },
    {
      key: 'hasSpecial',
      label: 'มีอักขระพิเศษ (!@#$%^&* ฯลฯ) อย่างน้อย 1 ตัว',
      passed: /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?~`]/.test(password),
    },
    { key: 'noSpaces', label: 'ไม่มีช่องว่างในรหัสผ่าน', passed: password.length > 0 && !/\s/.test(password) },
    {
      key: 'notSameAsUser',
      label: 'ไม่ซ้ำกับชื่อผู้ใช้งาน',
      passed: password.length > 0 && (!cleanUser || password.toLowerCase() !== cleanUser.toLowerCase()),
    },
  ];

  const score = rules.filter((r) => r.passed).length;
  const maxScore = rules.length;
  const isValid = score === maxScore;

  let strengthLabel: PasswordEvaluation['strengthLabel'] = 'อ่อนมาก';
  let strengthColor = '#ef4444';
  if (score >= 7) {
    strengthLabel = 'ปลอดภัยสูง';
    strengthColor = '#10b981';
  } else if (score >= 5) {
    strengthLabel = 'ปานกลาง';
    strengthColor = '#f59e0b';
  } else if (score >= 3) {
    strengthLabel = 'อ่อน';
    strengthColor = '#f97316';
  }

  return { isValid, score, maxScore, strengthLabel, strengthColor, rules };
}

export const credentialStore = {
  getAll(): StoredCredential[] {
    try {
      const raw = localStorage.getItem(CREDENTIAL_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  saveAll(list: StoredCredential[]): void {
    try {
      localStorage.setItem(CREDENTIAL_STORAGE_KEY, JSON.stringify(list));
    } catch {
      // ignore storage errors
    }
  },

  findByCurrentUsername(username: string): StoredCredential | undefined {
    const all = this.getAll();
    // ตรวจแบบตรงตัวอักษรพิมพ์ใหญ่-เล็กก่อน
    return all.find((c) => c.currentUsername === username);
  },

  findCaseMismatch(username: string): StoredCredential | undefined {
    const all = this.getAll();
    const lower = username.toLowerCase();
    return all.find((c) => c.currentUsername.toLowerCase() === lower && c.currentUsername !== username);
  },

  findByOriginalUsername(role: AuthRole, originalUsername: string): StoredCredential | undefined {
    return this.getAll().find((c) => c.role === role && c.originalUsername === originalUsername);
  },

  upsert(entry: StoredCredential): void {
    const list = this.getAll();
    const idx = list.findIndex(
      (c) =>
        c.role === entry.role &&
        (c.originalUsername === entry.originalUsername || c.currentUsername === entry.originalUsername),
    );
    if (idx >= 0) {
      list[idx] = entry;
    } else {
      list.push(entry);
    }
    this.saveAll(list);
  },
};
