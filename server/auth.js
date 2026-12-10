// 로그인 세션, 현재 회원, 관리자 권한
import { getCookie, setCookie, randomToken, sha256, HttpError, safeEqual } from './util.js';
import { ready, getSetting } from './schema.js';
import { levelInfo } from './game.js';

export const SESSION_COOKIE = 'tm_s';
export const ADMIN_COOKIE = 'tm_admin';
const SESSION_DAYS = 30;

export async function createSession(db, userId, kind = 'user', days = SESSION_DAYS) {
  const token = randomToken(32);
  const now = Date.now();
  await db.prepare('INSERT INTO sessions (token_hash, user_id, kind, created_at, expires_at) VALUES (?,?,?,?,?)')
    .bind(await sha256(token), userId, kind, now, now + days * 864e5).run();
  return token;
}
export function sessionCookie(token, days = SESSION_DAYS) {
  return setCookie(SESSION_COOKIE, token, { maxAge: days * 86400 });
}
export function clearSessionCookie() { return setCookie(SESSION_COOKIE, '', { maxAge: 0 }); }

export async function currentUser(ctx) {
  if (ctx.data && 'user' in ctx.data) return ctx.data.user;
  await ready(ctx.env);
  const token = getCookie(ctx.request, SESSION_COOKIE);
  let user = null;
  if (token && token.length > 20) {
    const row = await ctx.env.DB.prepare(`SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ? AND s.kind = 'user' AND s.expires_at > ? AND u.status IN ('active','pending')`).bind(await sha256(token), Date.now()).first();
    user = row || null;
  }
  ctx.data = ctx.data || {};
  ctx.data.user = user;
  return user;
}

export async function requireUser(ctx, { allowPending = false } = {}) {
  const u = await currentUser(ctx);
  if (!u) throw new HttpError(401, 'login_required');
  if (u.status === 'pending' && !allowPending) throw new HttpError(403, 'need_complete');
  return u;
}

export async function destroySession(ctx) {
  const token = getCookie(ctx.request, SESSION_COOKIE);
  if (token) await ctx.env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run();
}

export function avatarOf(u) {
  const [emoji, color] = String(u.avatar || '🌱|mint').split('|');
  return { emoji: emoji || '🌱', color: color || 'mint' };
}

export function publicUser(u) {
  if (!u) return null;
  const lv = levelInfo(u.points || 0);
  return { id: u.id, nickname: u.nickname, avatar: avatarOf(u), level: lv.lv, levelName: lv.name, levelIcon: lv.icon, role: u.role };
}

// 익명 글·댓글 작성자 표시: 같은 글 안에서는 같은 이름, 글이 다르면 다른 이름
const ANIMALS = [['구름', '☁️', 'sky'], ['별', '⭐', 'sun'], ['고양이', '🐱', 'peach'], ['토끼', '🐰', 'rose'], ['다람쥐', '🐿️', 'sand'], ['수달', '🦦', 'sky'],
  ['펭귄', '🐧', 'mint'], ['부엉이', '🦉', 'sage'], ['고래', '🐳', 'sky'], ['여우', '🦊', 'peach'], ['양', '🐑', 'lilac'], ['곰', '🐻', 'sand']];
export function anonUser(uid, pid, isAuthor = false) {
  const h = (Math.imul(uid | 0, 2654435761) ^ Math.imul((pid | 0) + 7, 40503)) >>> 0;
  const a = ANIMALS[h % ANIMALS.length];
  return { id: null, nickname: `익명의 ${a[0]}`, avatar: { emoji: a[1], color: a[2] }, anon: true, isAuthor: !!isAuthor };
}

export function meUser(u) {
  return {
    ...publicUser(u), email: u.email, provider: u.provider, status: u.status, bio: u.bio, points: u.points,
    levelInfo: levelInfo(u.points || 0), streak: u.streak, bestStreak: u.best_streak, lastCheckin: u.last_checkin,
    rankPublic: !!u.rank_public, marketing: !!u.marketing, restType: u.rest_type, refCode: u.ref_code, createdAt: u.created_at,
  };
}

// 관리자: ADMIN_PASSWORD로 로그인한 관리자 세션, 또는 role이 admin/staff인 회원
export async function adminOf(ctx) {
  await ready(ctx.env);
  const token = getCookie(ctx.request, ADMIN_COOKIE);
  if (token && token.length > 20) {
    const row = await ctx.env.DB.prepare("SELECT user_id FROM sessions WHERE token_hash = ? AND kind = 'admin' AND expires_at > ?")
      .bind(await sha256(token), Date.now()).first();
    if (row) return { via: 'password', userId: row.user_id || null, role: 'admin' };
  }
  const u = await currentUser(ctx);
  if (u && (u.role === 'admin' || u.role === 'staff') && u.status === 'active') return { via: 'member', userId: u.id, role: u.role, nickname: u.nickname };
  return null;
}
export async function requireAdmin(ctx, roles = ['admin', 'staff']) {
  const a = await adminOf(ctx);
  if (!a || !roles.includes(a.role)) throw new HttpError(401, 'admin_required');
  return a;
}
export function checkAdminPassword(env, pw) {
  return !!env.ADMIN_PASSWORD && typeof pw === 'string' && safeEqual(pw, env.ADMIN_PASSWORD);
}

// 소셜 로그인 설정: Cloudflare 환경 변수가 우선, 없으면 관리자 화면에서 저장한 값
export async function oauthConfig(env) {
  const saved = (await getSetting(env.DB, 'oauth', {})) || {};
  const g = saved.google || {}, k = saved.kakao || {};
  return {
    google: { clientId: env.GOOGLE_CLIENT_ID || g.clientId || '', clientSecret: env.GOOGLE_CLIENT_SECRET || g.clientSecret || '' },
    kakao: { restKey: env.KAKAO_REST_KEY || k.restKey || '', clientSecret: env.KAKAO_CLIENT_SECRET || k.clientSecret || '' },
  };
}

const RESERVED = /(관리자|운영자|오늘마음|admin|운영팀|official|system)/i;
export function checkNickname(n) {
  if (!n || n.length < 2 || n.length > 12) return 'nickname_length';
  if (!/^[가-힣a-zA-Z0-9_]+$/.test(n)) return 'nickname_chars';
  if (RESERVED.test(n)) return 'nickname_reserved';
  return null;
}
