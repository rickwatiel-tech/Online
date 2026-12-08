// Local account system: accounts and their saves live in this browser's storage.
import { SaveData, defaultSave, deleteStoredSave, normalizeSave, readStoredSave, writeSaveFor } from './meta';

export interface AccountRec {
  name: string;
  salt: string;
  hash: string;
  created: number;
}

const ACC_KEY = 'rs-accounts-v2';
const SESSION_KEY = 'rs-session-v2';

// ---------------------------------------------------------------- sha-256 (sync, dependency free)
const primes: number[] = [];
for (let n = 2; primes.length < 64; n++) if (primes.every((p) => n % p)) primes.push(n);
const frac = (x: number) => x - Math.floor(x);
const K = primes.map((p) => Math.floor(frac(Math.cbrt(p)) * 4294967296) >>> 0);
const H0 = primes.slice(0, 8).map((p) => Math.floor(frac(Math.sqrt(p)) * 4294967296) >>> 0);

export function sha256(msg: string): string {
  const bytes = new TextEncoder().encode(msg);
  const l = bytes.length;
  const total = ((l + 9 + 63) >> 6) << 6;
  const buf = new Uint8Array(total);
  buf.set(bytes);
  buf[l] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(total - 4, (l * 8) >>> 0);
  dv.setUint32(total - 8, Math.floor((l * 8) / 4294967296));
  const h = H0.slice();
  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h[0] = (h[0] + a) >>> 0; h[1] = (h[1] + b) >>> 0; h[2] = (h[2] + c) >>> 0; h[3] = (h[3] + d) >>> 0;
    h[4] = (h[4] + e) >>> 0; h[5] = (h[5] + f) >>> 0; h[6] = (h[6] + g) >>> 0; h[7] = (h[7] + hh) >>> 0;
  }
  return h.map((x) => x.toString(16).padStart(8, '0')).join('');
}

function derive(salt: string, pw: string): string {
  let h = sha256(salt + ':' + pw);
  for (let i = 0; i < 1500; i++) h = sha256(h + salt + pw);
  return h;
}

// ---------------------------------------------------------------- accounts
function readAccounts(): Record<string, AccountRec> {
  try {
    return JSON.parse(localStorage.getItem(ACC_KEY) || '{}');
  } catch {
    return {};
  }
}
function writeAccounts(a: Record<string, AccountRec>) {
  try {
    localStorage.setItem(ACC_KEY, JSON.stringify(a));
  } catch {
    /* ignore */
  }
}

export function accountCount(): number {
  return Object.keys(readAccounts()).length;
}
export function accountExists(name: string): boolean {
  return !!readAccounts()[name.toLowerCase()];
}
export function accountInfo(name: string): AccountRec | null {
  return readAccounts()[name.toLowerCase()] ?? null;
}

export function guestHasProgress(): boolean {
  const g = readStoredSave('guest');
  return !!g && (g.runs > 0 || g.inventory.length > 0 || g.gold !== 150);
}

export type AuthResult = { ok: true; user: string } | { ok: false; error: string };

export function createAccount(name: string, pw: string, importGuest: boolean): AuthResult {
  const n = name.trim();
  if (!/^[A-Za-z0-9_-]{3,16}$/.test(n)) return { ok: false, error: 'Username must be 3–16 letters, numbers, _ or -' };
  if (n.toLowerCase() === 'guest') return { ok: false, error: 'That username is reserved' };
  if (pw.length < 4) return { ok: false, error: 'Password must be at least 4 characters' };
  const accs = readAccounts();
  if (accs[n.toLowerCase()]) return { ok: false, error: 'That username is already taken' };
  const salt = Math.random().toString(36).slice(2) + Date.now().toString(36);
  accs[n.toLowerCase()] = { name: n, salt, hash: derive(salt, pw), created: Date.now() };
  writeAccounts(accs);
  const guest = importGuest ? readStoredSave('guest') : null;
  const save = guest ?? defaultSave();
  save.created = Date.now();
  writeSaveFor(n, save);
  return { ok: true, user: n };
}

export function login(name: string, pw: string): AuthResult {
  const rec = readAccounts()[name.trim().toLowerCase()];
  if (!rec) return { ok: false, error: 'No account with that username' };
  if (derive(rec.salt, pw) !== rec.hash) return { ok: false, error: 'Incorrect password' };
  return { ok: true, user: rec.name };
}

export function deleteAccount(name: string) {
  const accs = readAccounts();
  delete accs[name.toLowerCase()];
  writeAccounts(accs);
  deleteStoredSave(name);
}

export function getSession(): string | null {
  try {
    return localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}
export function setSession(user: string | null) {
  try {
    if (user) localStorage.setItem(SESSION_KEY, user);
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
}

// ---------------------------------------------------------------- portable save codes
export function exportCode(s: SaveData): string {
  return 'RS2.' + btoa(unescape(encodeURIComponent(JSON.stringify(s))));
}
export function importCode(code: string): SaveData | null {
  try {
    const t = code.trim();
    if (!t.startsWith('RS2.')) return null;
    return normalizeSave(JSON.parse(decodeURIComponent(escape(atob(t.slice(4))))));
  } catch {
    return null;
  }
}
