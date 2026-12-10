// 공용 도구: 응답, 시간(KST), 입력 검증, 암호화, 쿠키, 라우터

export class HttpError extends Error {
  constructor(status, code, extra) { super(code); this.status = status; this.code = code; this.extra = extra || {}; }
}

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });
}

export function fail(code, status = 400, extra = {}) {
  return json({ ok: false, error: code, ...extra }, status);
}

export const DAY_MS = 864e5;
const KST = 9 * 3600e3;

export function kst(ts = Date.now()) {
  const d = new Date(ts + KST);
  return { day: d.toISOString().slice(0, 10), hour: d.getUTCHours(), dow: d.getUTCDay(), iso: d.toISOString().slice(0, 16) };
}
export const today = () => kst().day;
export function addDays(day, n) {
  const d = new Date(day + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function dayStartTs(day) { return Date.parse(day + 'T00:00:00+09:00'); }
export function weekStart(day = today()) {
  const dow = new Date(day + 'T00:00:00Z').getUTCDay();
  return addDays(day, -((dow + 6) % 7));
}
export function monthStart(day = today()) { return day.slice(0, 8) + '01'; }
export function validDay(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s)); }
export function daysBetween(a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / DAY_MS) + 1; }
// SQL 조각: 밀리초 타임스탬프 → KST 날짜
export const SQL_DAY = (col) => `date(${col}/1000 + 32400, 'unixepoch')`;

export function clip(s, n) {
  if (typeof s !== 'string') return null;
  const t = s.replace(/\u0000/g, '').trim();
  return t ? t.slice(0, n) : null;
}
export function int(v, def = 0, min = -Infinity, max = Infinity) {
  const n = Number.parseInt(v, 10);
  if (!Number.isFinite(n)) return def;
  return Math.min(max, Math.max(min, n));
}

export async function readJson(request, max = 30000) {
  const text = await request.text();
  if (text.length > max) throw new HttpError(413, 'too_large');
  if (!text) return {};
  try { return JSON.parse(text); } catch { throw new HttpError(400, 'bad_json'); }
}

// 같은 사이트에서 온 요청인지 확인 (CSRF 방지)
export function sameOrigin(request) {
  const origin = request.headers.get('origin');
  const host = new URL(request.url).host;
  if (origin) { try { return new URL(origin).host === host; } catch { return false; } }
  const site = request.headers.get('sec-fetch-site');
  return !site || site === 'same-origin' || site === 'none';
}

const enc = new TextEncoder();
function b64url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromB64url(str) {
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}
export function randomToken(bytes = 32) { return b64url(crypto.getRandomValues(new Uint8Array(bytes))); }
export function randomCode(len = 6) {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const r = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(r, (x) => abc[x % abc.length]).join('');
}
export async function sha256(str) {
  const h = await crypto.subtle.digest('SHA-256', enc.encode(str));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export async function hashPassword(password, saltB64) {
  const salt = saltB64 ? fromB64url(saltB64) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100000 }, key, 256);
  return { hash: b64url(new Uint8Array(bits)), salt: b64url(salt) };
}
export function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const x = enc.encode(a), y = enc.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] || 0) ^ (y[i] || 0);
  return diff === 0;
}

export function getCookie(request, name) {
  const c = request.headers.get('cookie') || '';
  const m = c.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]*)'));
  return m ? decodeURIComponent(m[1]) : null;
}
export function setCookie(name, value, { maxAge = 0, path = '/', httpOnly = true, sameSite = 'Lax' } = {}) {
  return `${name}=${encodeURIComponent(value)}; Path=${path}; ${httpOnly ? 'HttpOnly; ' : ''}Secure; SameSite=${sameSite}; Max-Age=${maxAge}`;
}

export function deviceOf(ua = '') {
  if (/iPad|Tablet|SM-T/i.test(ua)) return 'tablet';
  if (/Mobi|Android|iPhone/i.test(ua)) return 'mobile';
  return 'desktop';
}
export function isBot(ua = '') {
  return !ua || /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|python|curl|wget/i.test(ua);
}

export function hasCrisisWords(text = '') {
  return /(죽고\s?싶|자살|자해|사라지고\s?싶|살기\s?싫|끝내고\s?싶|목숨을\s?끊)/.test(text);
}

// 아주 작은 라우터: [[path]].js 안에서 '메서드 경로' 패턴으로 나눔
export async function route(ctx, table) {
  const { request } = ctx;
  const raw = ctx.params && ctx.params.path;
  const parts = (Array.isArray(raw) ? raw : raw ? [raw] : []).filter(Boolean);
  const method = request.method;
  try {
    if (method !== 'GET' && method !== 'HEAD' && !sameOrigin(request)) return fail('bad_origin', 403);
    for (const [m, pattern, fn] of table) {
      if (m !== method && !(m === 'GET' && method === 'HEAD')) continue;
      const pp = pattern ? pattern.split('/') : [];
      if (pp.length !== parts.length) continue;
      const params = {};
      let ok = true;
      for (let i = 0; i < pp.length; i++) {
        if (pp[i].startsWith(':')) params[pp[i].slice(1)] = decodeURIComponent(parts[i]);
        else if (pp[i] !== parts[i]) { ok = false; break; }
      }
      if (ok) return await fn(ctx, params);
    }
    return fail('not_found', 404);
  } catch (e) {
    if (e instanceof HttpError) return fail(e.code, e.status, e.extra);
    console.error(e && e.stack || e);
    return fail('server_error', 500);
  }
}
