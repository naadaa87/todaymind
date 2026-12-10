// 회원가입·로그인 (이메일, 구글, 카카오)
import { route, json, fail, readJson, clip, hashPassword, safeEqual, randomToken, randomCode, setCookie, getCookie, HttpError } from '../../../server/util.js';
import { ready } from '../../../server/schema.js';
import { createSession, sessionCookie, clearSessionCookie, destroySession, currentUser, requireUser, oauthConfig, meUser, checkNickname } from '../../../server/auth.js';
import { award, rewardOf, notify } from '../../../server/game.js';

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i;
const STATE_COOKIE = 'tm_oauth';

async function uniqueRefCode(db) {
  for (let i = 0; i < 5; i++) {
    const c = randomCode(6);
    if (!(await db.prepare('SELECT 1 FROM users WHERE ref_code = ?').bind(c).first())) return c;
  }
  return randomCode(8);
}

async function finishSignup(db, userId, refCode) {
  const awards = [await award(db, userId, 'signup')];
  if (refCode) {
    const inviter = await db.prepare("SELECT id, nickname FROM users WHERE ref_code = ? AND status = 'active' AND id != ?").bind(String(refCode).toUpperCase(), userId).first();
    if (inviter) {
      await db.prepare('UPDATE users SET referred_by = ? WHERE id = ? AND referred_by IS NULL').bind(inviter.id, userId).run();
      awards.push(await award(db, userId, 'invited'));
      await award(db, inviter.id, 'invite', { ref: userId });
      await notify(db, inviter.id, 'invite', '초대한 친구가 오늘마음에 가입했어요. +100 마음씨', '/my/');
    }
  }
  await notify(db, userId, 'welcome', '오늘마음에 오신 것을 환영해요. 첫 마음 날씨를 남겨 볼까요?', '/rest/#checkin');
  return rewardOf(db, userId, awards);
}

async function signup(ctx) {
  const db = ctx.env.DB;
  const b = await readJson(ctx.request);
  if (b.hp) return fail('spam');
  if (b.t && Date.now() - Number(b.t) < 2500) return fail('too_fast');
  const email = clip(b.email, 200)?.toLowerCase();
  const nickname = clip(b.nickname, 20);
  const password = typeof b.password === 'string' ? b.password : '';
  if (!email || !EMAIL.test(email)) return fail('email_invalid');
  if (password.length < 8 || password.length > 100 || !/[a-zA-Z]/.test(password) || !/\d/.test(password)) return fail('password_weak');
  const nickErr = checkNickname(nickname); if (nickErr) return fail(nickErr);
  if (!b.agreeTerms || !b.agreePrivacy || !b.age19) return fail('agree_required');
  if (await db.prepare('SELECT 1 FROM users WHERE email = ?').bind(email).first()) return fail('email_taken');
  if (await db.prepare('SELECT 1 FROM users WHERE nickname = ?').bind(nickname).first()) return fail('nickname_taken');
  const { hash, salt } = await hashPassword(password);
  const r = await db.prepare(`INSERT INTO users (email, pw_hash, pw_salt, provider, nickname, avatar, marketing, ref_code, signup_channel, created_at, last_seen)
    VALUES (?,?,?,'email',?,?,?,?,?,?,?)`).bind(email, hash, salt, nickname, clip(b.avatar, 30) || '🌱|mint', b.marketing ? 1 : 0, await uniqueRefCode(db), clip(b.channel, 30), Date.now(), Date.now()).run();
  const userId = r.meta.last_row_id;
  const reward = await finishSignup(db, userId, clip(b.ref, 10));
  const token = await createSession(db, userId);
  const user = await db.prepare('SELECT * FROM users WHERE id = ?').bind(userId).first();
  return json({ ok: true, user: meUser(user), reward }, 200, { 'set-cookie': sessionCookie(token) });
}

async function login(ctx) {
  const db = ctx.env.DB;
  const b = await readJson(ctx.request);
  const email = clip(b.email, 200)?.toLowerCase();
  const password = typeof b.password === 'string' ? b.password : '';
  if (!email || !password) return fail('missing');
  const u = await db.prepare("SELECT * FROM users WHERE email = ? AND provider = 'email'").bind(email).first();
  if (!u) return fail('login_failed', 401);
  if (u.locked_until && u.locked_until > Date.now()) return fail('locked', 429, { until: u.locked_until });
  if (u.status === 'suspended' || u.status === 'deleted') return fail('account_unavailable', 403);
  const { hash } = await hashPassword(password, u.pw_salt);
  if (!safeEqual(hash, u.pw_hash)) {
    const fails = (u.fail_count || 0) + 1;
    await db.prepare('UPDATE users SET fail_count = ?, locked_until = ? WHERE id = ?').bind(fails >= 5 ? 0 : fails, fails >= 5 ? Date.now() + 10 * 60e3 : null, u.id).run();
    return fail(fails >= 5 ? 'locked' : 'login_failed', fails >= 5 ? 429 : 401);
  }
  await db.prepare('UPDATE users SET fail_count = 0, locked_until = NULL, last_seen = ? WHERE id = ?').bind(Date.now(), u.id).run();
  const token = await createSession(db, u.id);
  return json({ ok: true, user: meUser(u) }, 200, { 'set-cookie': sessionCookie(token) });
}

async function logout(ctx) {
  await destroySession(ctx);
  return json({ ok: true }, 200, { 'set-cookie': clearSessionCookie() });
}

async function providers(ctx) {
  const c = await oauthConfig(ctx.env);
  return json({ ok: true, google: !!(c.google.clientId && c.google.clientSecret), kakao: !!c.kakao.restKey });
}

function safeNext(n) { return typeof n === 'string' && /^\/[a-zA-Z0-9\-_/?=&#.%]*$/.test(n) && !n.startsWith('//') ? n.slice(0, 200) : '/my/'; }

async function oauthStart(ctx, provider) {
  const db = ctx.env.DB;
  const cfg = await oauthConfig(ctx.env);
  const url = new URL(ctx.request.url);
  const redirect = `${url.origin}/api/auth/${provider}/callback`;
  if (provider === 'google' && !(cfg.google.clientId && cfg.google.clientSecret)) return Response.redirect(url.origin + '/login/?error=provider_off', 302);
  if (provider === 'kakao' && !cfg.kakao.restKey) return Response.redirect(url.origin + '/login/?error=provider_off', 302);
  const state = randomToken(24);
  await db.prepare('DELETE FROM oauth_states WHERE created_at < ?').bind(Date.now() - 15 * 60e3).run();
  await db.prepare('INSERT INTO oauth_states (state, provider, next, ref, created_at) VALUES (?,?,?,?,?)')
    .bind(state, provider, safeNext(url.searchParams.get('next')), clip(url.searchParams.get('ref'), 10), Date.now()).run();
  let to;
  if (provider === 'google') {
    to = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
      client_id: cfg.google.clientId, redirect_uri: redirect, response_type: 'code', scope: 'openid email profile', state, prompt: 'select_account',
    });
  } else {
    to = 'https://kauth.kakao.com/oauth/authorize?' + new URLSearchParams({ client_id: cfg.kakao.restKey, redirect_uri: redirect, response_type: 'code', state });
  }
  return new Response(null, { status: 302, headers: { location: to, 'set-cookie': setCookie(STATE_COOKIE, state, { maxAge: 900, path: '/api/auth' }) } });
}

async function oauthProfile(provider, cfg, code, redirect) {
  if (provider === 'google') {
    const t = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code, client_id: cfg.google.clientId, client_secret: cfg.google.clientSecret, redirect_uri: redirect, grant_type: 'authorization_code' }),
    }).then((r) => r.json());
    if (!t.access_token) throw new HttpError(400, 'oauth_token');
    const p = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { authorization: 'Bearer ' + t.access_token } }).then((r) => r.json());
    if (!p.sub) throw new HttpError(400, 'oauth_profile');
    return { id: String(p.sub), email: p.email && p.email_verified ? String(p.email).toLowerCase() : null, name: p.given_name || p.name || '' };
  }
  const params = { grant_type: 'authorization_code', client_id: cfg.kakao.restKey, redirect_uri: redirect, code };
  if (cfg.kakao.clientSecret) params.client_secret = cfg.kakao.clientSecret;
  const t = await fetch('https://kauth.kakao.com/oauth/token', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded;charset=utf-8' }, body: new URLSearchParams(params),
  }).then((r) => r.json());
  if (!t.access_token) throw new HttpError(400, 'oauth_token');
  const p = await fetch('https://kapi.kakao.com/v2/user/me', { headers: { authorization: 'Bearer ' + t.access_token } }).then((r) => r.json());
  if (!p.id) throw new HttpError(400, 'oauth_profile');
  const acc = p.kakao_account || {};
  return { id: String(p.id), email: acc.email && acc.is_email_verified ? String(acc.email).toLowerCase() : null, name: (acc.profile && acc.profile.nickname) || '' };
}

async function oauthCallback(ctx, provider) {
  const db = ctx.env.DB;
  const url = new URL(ctx.request.url);
  const back = (q) => new Response(null, { status: 302, headers: { location: url.origin + q, 'set-cookie': setCookie(STATE_COOKIE, '', { maxAge: 0, path: '/api/auth' }) } });
  const state = url.searchParams.get('state');
  const code = url.searchParams.get('code');
  if (url.searchParams.get('error')) return back('/login/?error=oauth_cancel');
  if (!state || !code || state !== getCookie(ctx.request, STATE_COOKIE)) return back('/login/?error=oauth_state');
  const st = await db.prepare('SELECT * FROM oauth_states WHERE state = ? AND provider = ?').bind(state, provider).first();
  await db.prepare('DELETE FROM oauth_states WHERE state = ?').bind(state).run();
  if (!st || Date.now() - st.created_at > 15 * 60e3) return back('/login/?error=oauth_state');
  let prof;
  try { prof = await oauthProfile(provider, await oauthConfig(ctx.env), code, `${url.origin}/api/auth/${provider}/callback`); }
  catch (e) { console.error(e); return back('/login/?error=oauth_fail'); }

  let u = await db.prepare('SELECT * FROM users WHERE provider = ? AND provider_id = ?').bind(provider, prof.id).first();
  if (u && (u.status === 'suspended' || u.status === 'deleted')) return back('/login/?error=account_unavailable');
  if (!u) {
    if (prof.email && (await db.prepare('SELECT 1 FROM users WHERE email = ?').bind(prof.email).first())) return back('/login/?error=email_exists');
    const r = await db.prepare(`INSERT INTO users (email, provider, provider_id, status, ref_code, signup_channel, created_at, last_seen)
      VALUES (?,?,?,'pending',?,?,?,?)`).bind(prof.email, provider, prof.id, await uniqueRefCode(db), provider, Date.now(), Date.now()).run();
    u = { id: r.meta.last_row_id, status: 'pending' };
  } else {
    await db.prepare('UPDATE users SET last_seen = ? WHERE id = ?').bind(Date.now(), u.id).run();
  }
  const token = await createSession(db, u.id);
  const dest = u.status === 'pending'
    ? `/signup/complete/?next=${encodeURIComponent(st.next || '/my/')}${st.ref ? '&ref=' + encodeURIComponent(st.ref) : ''}&name=${encodeURIComponent((prof.name || '').slice(0, 12))}`
    : (st.next || '/my/');
  return new Response(null, { status: 302, headers: [['location', url.origin + dest], ['set-cookie', sessionCookie(token)], ['set-cookie', setCookie(STATE_COOKIE, '', { maxAge: 0, path: '/api/auth' })]] });
}

async function complete(ctx) {
  const db = ctx.env.DB;
  const u = await requireUser(ctx, { allowPending: true });
  if (u.status !== 'pending') return json({ ok: true, user: meUser(u) });
  const b = await readJson(ctx.request);
  const nickname = clip(b.nickname, 20);
  const nickErr = checkNickname(nickname); if (nickErr) return fail(nickErr);
  if (!b.agreeTerms || !b.agreePrivacy || !b.age19) return fail('agree_required');
  if (await db.prepare('SELECT 1 FROM users WHERE nickname = ? AND id != ?').bind(nickname, u.id).first()) return fail('nickname_taken');
  await db.prepare("UPDATE users SET nickname = ?, avatar = ?, marketing = ?, status = 'active', signup_channel = COALESCE(?, signup_channel) WHERE id = ?")
    .bind(nickname, clip(b.avatar, 30) || '🌱|mint', b.marketing ? 1 : 0, clip(b.channel, 30), u.id).run();
  const reward = await finishSignup(db, u.id, clip(b.ref, 10));
  const user = await db.prepare('SELECT * FROM users WHERE id = ?').bind(u.id).first();
  return json({ ok: true, user: meUser(user), reward });
}

async function nicknameCheck(ctx) {
  await ready(ctx.env);
  const n = clip(new URL(ctx.request.url).searchParams.get('n'), 20);
  const e = checkNickname(n);
  if (e) return json({ ok: false, error: e });
  const me = await currentUser(ctx);
  const taken = await ctx.env.DB.prepare('SELECT id FROM users WHERE nickname = ?').bind(n).first();
  return json({ ok: !taken || (me && taken.id === me.id), error: taken && !(me && taken.id === me.id) ? 'nickname_taken' : null });
}

const withDb = (fn) => async (ctx, p) => { await ready(ctx.env); return fn(ctx, p); };

export const onRequest = (ctx) => route(ctx, [
  ['GET', 'providers', withDb(providers)],
  ['GET', 'nickname', nicknameCheck],
  ['POST', 'signup', withDb(signup)],
  ['POST', 'login', withDb(login)],
  ['POST', 'logout', withDb(logout)],
  ['POST', 'complete', withDb(complete)],
  ['GET', 'google', withDb((c) => oauthStart(c, 'google'))],
  ['GET', 'google/callback', withDb((c) => oauthCallback(c, 'google'))],
  ['GET', 'kakao', withDb((c) => oauthStart(c, 'kakao'))],
  ['GET', 'kakao/callback', withDb((c) => oauthCallback(c, 'kakao'))],
]);
