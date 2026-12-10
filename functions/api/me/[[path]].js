// 마이페이지: 내 정보, 포인트, 뱃지, 예약, 기록, 알림, 설정
import { route, json, fail, readJson, clip, int, hashPassword, safeEqual, kst } from '../../../server/util.js';
import { ready } from '../../../server/schema.js';
import { currentUser, requireUser, meUser, clearSessionCookie, checkNickname } from '../../../server/auth.js';
import { award, rewardOf, missionStatus, BADGES, LEVELS, RULES } from '../../../server/game.js';

const AVATARS = ['🌱', '🐻', '🐰', '🦊', '🐱', '🐶', '🐼', '🐨', '🐯', '🐸', '🐧', '🦉', '🐳', '🐢', '🌻', '🍀', '🌙', '☁️', '🍵', '🎐'];
const COLORS = ['mint', 'sky', 'peach', 'lilac', 'sun', 'sage', 'rose', 'sand'];

async function me(ctx) {
  const u = await currentUser(ctx);
  if (!u) return json({ ok: true, user: null });
  const db = ctx.env.DB;
  let reward = null;
  if (u.status === 'active') {
    await db.prepare('UPDATE users SET last_seen = ? WHERE id = ?').bind(Date.now(), u.id).run();
    const a = await award(db, u.id, 'attend');
    if (a.points) reward = await rewardOf(db, u.id, [a]);
  }
  const fresh = await db.prepare('SELECT * FROM users WHERE id = ?').bind(u.id).first();
  const unread = await db.prepare('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND is_read = 0').bind(u.id).first();
  const missions = u.status === 'active' ? await missionStatus(db, u.id) : null;
  return json({ ok: true, user: meUser(fresh), unread: unread.n, missions, reward });
}

async function summary(ctx) {
  const u = await requireUser(ctx);
  const db = ctx.env.DB;
  const q = (sql) => db.prepare(sql).bind(u.id);
  const r = await db.batch([
    q('SELECT COUNT(*) AS n FROM checkins WHERE user_id = ?'),
    q("SELECT COUNT(*) AS n FROM activities WHERE user_id = ? AND type = 'breath'"),
    q("SELECT COUNT(*) AS n FROM posts WHERE user_id = ? AND status != 'deleted'"),
    q('SELECT COUNT(*) AS n FROM badges_earned WHERE user_id = ?'),
    q("SELECT COUNT(*) AS n FROM bookings WHERE user_id = ? AND status IN ('requested','confirmed')"),
    q('SELECT COUNT(*) AS n FROM challenge_joins WHERE user_id = ? AND completed_at IS NULL'),
    q("SELECT COUNT(*) AS n FROM users WHERE referred_by = ? AND status = 'active'"),
    q("SELECT COUNT(*) AS n FROM activities WHERE user_id = ? AND type = 'meditate'"),
    q('SELECT COUNT(*) AS n FROM letters WHERE user_id = ?'),
    q('SELECT COUNT(*) AS n FROM capsules WHERE user_id = ?'),
  ]);
  const n = (i) => r[i].results[0].n;
  return json({ ok: true, checkins: n(0), breaths: n(1), posts: n(2), badges: n(3), upcoming: n(4), challenges: n(5), invites: n(6), meditates: n(7), letters: n(8), capsules: n(9), badgeTotal: BADGES.length });
}

async function profile(ctx) {
  const u = await requireUser(ctx);
  const db = ctx.env.DB;
  const b = await readJson(ctx.request);
  const sets = [], vals = [];
  if (b.nickname != null && b.nickname !== u.nickname) {
    const n = clip(b.nickname, 20);
    const e = checkNickname(n); if (e) return fail(e);
    if (await db.prepare('SELECT 1 FROM users WHERE nickname = ? AND id != ?').bind(n, u.id).first()) return fail('nickname_taken');
    sets.push('nickname = ?'); vals.push(n);
  }
  if (b.bio != null) { sets.push('bio = ?'); vals.push(clip(b.bio, 80)); }
  if (b.avatar != null) {
    const [e, c] = String(b.avatar).split('|');
    if (AVATARS.includes(e) && COLORS.includes(c)) { sets.push('avatar = ?'); vals.push(`${e}|${c}`); }
  }
  if (b.rankPublic != null) { sets.push('rank_public = ?'); vals.push(b.rankPublic ? 1 : 0); }
  if (b.marketing != null) { sets.push('marketing = ?'); vals.push(b.marketing ? 1 : 0); }
  if (sets.length) await db.prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`).bind(...vals, u.id).run();
  const fresh = await db.prepare('SELECT * FROM users WHERE id = ?').bind(u.id).first();
  let reward = null;
  if (fresh.bio && fresh.avatar && fresh.avatar !== '🌱|mint') reward = await rewardOf(db, u.id, [await award(db, u.id, 'profile')]);
  return json({ ok: true, user: meUser(fresh), reward });
}

async function password(ctx) {
  const u = await requireUser(ctx);
  if (u.provider !== 'email') return fail('not_email_account');
  const b = await readJson(ctx.request);
  const { hash } = await hashPassword(String(b.current || ''), u.pw_salt);
  if (!safeEqual(hash, u.pw_hash)) return fail('wrong_password');
  const pw = String(b.next || '');
  if (pw.length < 8 || pw.length > 100 || !/[a-zA-Z]/.test(pw) || !/\d/.test(pw)) return fail('password_weak');
  const h = await hashPassword(pw);
  await ctx.env.DB.prepare('UPDATE users SET pw_hash = ?, pw_salt = ? WHERE id = ?').bind(h.hash, h.salt, u.id).run();
  return json({ ok: true });
}

async function points(ctx) {
  const u = await requireUser(ctx);
  const page = int(new URL(ctx.request.url).searchParams.get('page'), 1, 1, 500);
  const rows = (await ctx.env.DB.prepare('SELECT action, points, label, created_at FROM points_ledger WHERE user_id = ? ORDER BY id DESC LIMIT 30 OFFSET ?').bind(u.id, (page - 1) * 30).all()).results;
  return json({ ok: true, items: rows, rules: Object.entries(RULES).filter(([k, r]) => r.pt && k !== 'admin').map(([k, r]) => ({ action: k, ...r })), levels: LEVELS });
}

async function badges(ctx) {
  const u = await requireUser(ctx);
  const got = (await ctx.env.DB.prepare('SELECT badge_id, created_at FROM badges_earned WHERE user_id = ?').bind(u.id).all()).results;
  const map = Object.fromEntries(got.map((g) => [g.badge_id, g.created_at]));
  return json({ ok: true, items: BADGES.map((b) => ({ id: b.id, group: b.group, icon: b.icon, name: b.name, desc: b.desc, earnedAt: map[b.id] || null })) });
}

async function bookings(ctx) {
  const u = await requireUser(ctx);
  const rows = (await ctx.env.DB.prepare(`SELECT b.id, b.status, b.people, b.created_at, s.starts_at, c.id AS class_id, c.title, c.emoji, c.color, c.area, c.place, c.price, c.kind
    FROM bookings b JOIN class_sessions s ON s.id = b.session_id JOIN classes c ON c.id = b.class_id WHERE b.user_id = ? ORDER BY s.starts_at DESC LIMIT 100`).bind(u.id).all()).results;
  return json({ ok: true, items: rows });
}

async function myPosts(ctx) {
  const u = await requireUser(ctx);
  const rows = (await ctx.env.DB.prepare("SELECT id, board, title, substr(body,1,80) AS snippet, todak_count, comment_count, created_at FROM posts WHERE user_id = ? AND status = 'visible' ORDER BY id DESC LIMIT 50").bind(u.id).all()).results;
  return json({ ok: true, items: rows });
}

async function checkins(ctx) {
  const u = await requireUser(ctx);
  let month = new URL(ctx.request.url).searchParams.get('month');
  if (!/^\d{4}-\d{2}$/.test(month || '')) month = kst().day.slice(0, 7);
  const rows = (await ctx.env.DB.prepare('SELECT day, weather, energy, tags, memo FROM checkins WHERE user_id = ? AND day LIKE ? ORDER BY day').bind(u.id, month + '%').all()).results;
  const all = (await ctx.env.DB.prepare('SELECT weather, COUNT(*) AS n FROM checkins WHERE user_id = ? GROUP BY weather').bind(u.id).all()).results;
  return json({ ok: true, month, items: rows, totals: all, streak: u.streak, best: u.best_streak });
}

async function myChallenges(ctx) {
  const u = await requireUser(ctx);
  const rows = (await ctx.env.DB.prepare(`SELECT c.id, c.slug, c.title, c.emoji, c.color, c.days, c.points, j.days_done, j.last_day, j.completed_at, j.joined_at
    FROM challenge_joins j JOIN challenges c ON c.id = j.challenge_id WHERE j.user_id = ? ORDER BY j.completed_at IS NOT NULL, j.joined_at DESC`).bind(u.id).all()).results;
  return json({ ok: true, items: rows, today: kst().day });
}

// 월간 마음 리포트
async function report(ctx) {
  const u = await requireUser(ctx);
  const db = ctx.env.DB;
  let month = new URL(ctx.request.url).searchParams.get('month') || kst().day.slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(month)) month = kst().day.slice(0, 7);
  const from = month + '-01';
  const [y, m] = month.split('-').map(Number);
  const to = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  const prevMonth = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
  const t0 = Date.parse(from + 'T00:00:00+09:00'), t1 = Date.parse(to + 'T23:59:59+09:00');
  const r = await db.batch([
    db.prepare('SELECT day, weather, energy, tags FROM checkins WHERE user_id = ? AND day BETWEEN ? AND ? ORDER BY day').bind(u.id, from, to),
    db.prepare("SELECT type, value, hour FROM activities WHERE user_id = ? AND day BETWEEN ? AND ? AND type IN ('meditate','breath','sound','card')").bind(u.id, from, to),
    db.prepare('SELECT COUNT(*) AS n FROM letters WHERE user_id = ? AND created_at BETWEEN ? AND ?').bind(u.id, t0, t1),
    db.prepare('SELECT COUNT(*) AS n FROM postits WHERE user_id = ? AND created_at BETWEEN ? AND ?').bind(u.id, t0, t1),
    db.prepare("SELECT COUNT(*) AS n FROM posts WHERE user_id = ? AND status != 'deleted' AND created_at BETWEEN ? AND ?").bind(u.id, t0, t1),
    db.prepare('SELECT COUNT(*) AS n FROM todaks WHERE user_id = ? AND created_at BETWEEN ? AND ?').bind(u.id, t0, t1),
    db.prepare('SELECT COUNT(*) AS n FROM checkins WHERE user_id = ? AND day LIKE ?').bind(u.id, prevMonth + '%'),
    db.prepare('SELECT COALESCE(SUM(points),0) AS n FROM points_ledger WHERE user_id = ? AND day BETWEEN ? AND ?').bind(u.id, from, to),
    db.prepare("SELECT COUNT(*) AS n FROM bookings WHERE user_id = ? AND status = 'attended' AND created_at BETWEEN ? AND ?").bind(u.id, t0 - 60 * 864e5, t1),
  ]);
  const ck = r[0].results.map((c) => ({ ...c, tags: JSON.parse(c.tags || '[]') }));
  const weather = {}, tags = {};
  let energy = 0, best = 0, run = 0, prev = null;
  for (const c of ck) {
    weather[c.weather] = (weather[c.weather] || 0) + 1;
    energy += c.energy || 0;
    for (const t of c.tags) tags[t] = (tags[t] || 0) + 1;
    const d = Date.parse(c.day);
    run = prev && d - prev === 864e5 ? run + 1 : 1; prev = d; best = Math.max(best, run);
  }
  const acts = r[1].results;
  const med = acts.filter((a) => a.type === 'meditate');
  const medSec = med.reduce((s2, a) => s2 + (parseInt(String(a.value).split('|')[1], 10) || 0), 0);
  const favCount = {};
  for (const a of med) { const id = String(a.value).split('|')[0]; favCount[id] = (favCount[id] || 0) + 1; }
  const fav = Object.entries(favCount).sort((a, b) => b[1] - a[1])[0];
  const hours = acts.map((a) => a.hour).filter((h) => h != null);
  const nightOwl = hours.filter((h) => h >= 22 || h < 4).length, early = hours.filter((h) => h >= 5 && h < 9).length;
  return json({
    ok: true, month, from, to, prevMonth,
    checkins: ck.length, prevCheckins: r[6].results[0].n, bestRun: best,
    weather, avgEnergy: ck.length ? Math.round((energy / ck.length) * 10) / 10 : null,
    tags: Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([t, n]) => ({ t, n })),
    days: ck.map((c) => ({ day: c.day, weather: c.weather })),
    meditates: med.length, medMinutes: Math.round(medSec / 60), favMeditation: fav ? fav[0] : null,
    breaths: acts.filter((a) => a.type === 'breath').length, sounds: acts.filter((a) => a.type === 'sound').length, cards: acts.filter((a) => a.type === 'card').length,
    letters: r[2].results[0].n, postits: r[3].results[0].n, posts: r[4].results[0].n, todaks: r[5].results[0].n, points: r[7].results[0].n, attended: r[8].results[0].n,
    rhythm: nightOwl > early ? 'night' : early > nightOwl ? 'morning' : 'any',
  });
}

async function notifications(ctx) {
  const u = await requireUser(ctx, { allowPending: true });
  const rows = (await ctx.env.DB.prepare('SELECT id, kind, text, link, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 30').bind(u.id).all()).results;
  return json({ ok: true, items: rows });
}
async function readAll(ctx) {
  const u = await requireUser(ctx, { allowPending: true });
  await ctx.env.DB.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').bind(u.id).run();
  return json({ ok: true });
}

async function deleteRecords(ctx) {
  const u = await requireUser(ctx);
  const db = ctx.env.DB;
  await db.batch([
    db.prepare('DELETE FROM checkins WHERE user_id = ?').bind(u.id),
    db.prepare("UPDATE users SET streak = 0, last_checkin = NULL WHERE id = ?").bind(u.id),
  ]);
  return json({ ok: true });
}

async function withdraw(ctx) {
  const u = await requireUser(ctx, { allowPending: true });
  const b = await readJson(ctx.request);
  if (b.confirm !== '탈퇴') return fail('confirm_required');
  const db = ctx.env.DB;
  await db.batch([
    db.prepare("UPDATE users SET status = 'deleted', email = NULL, pw_hash = NULL, pw_salt = NULL, provider_id = NULL, nickname = NULL, bio = NULL, rank_public = 0, marketing = 0 WHERE id = ?").bind(u.id),
    db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(u.id),
    db.prepare('DELETE FROM checkins WHERE user_id = ?').bind(u.id),
    db.prepare('DELETE FROM notifications WHERE user_id = ?').bind(u.id),
    db.prepare("UPDATE posts SET status = 'deleted' WHERE user_id = ?").bind(u.id),
    db.prepare("UPDATE comments SET status = 'deleted' WHERE user_id = ?").bind(u.id),
    db.prepare("UPDATE bookings SET status = 'cancelled', name = NULL, phone = NULL WHERE user_id = ? AND status IN ('requested','confirmed')").bind(u.id),
    db.prepare("UPDATE letters SET status = 'deleted' WHERE user_id = ?").bind(u.id),
    db.prepare("UPDATE postits SET status = 'deleted' WHERE user_id = ?").bind(u.id),
    db.prepare("UPDATE arts SET status = 'deleted' WHERE user_id = ?").bind(u.id),
    db.prepare('DELETE FROM pairs WHERE user_id = ?').bind(u.id),
    db.prepare('UPDATE pairs SET b_user_id = NULL WHERE b_user_id = ?').bind(u.id),
    db.prepare('DELETE FROM capsules WHERE user_id = ?').bind(u.id),
  ]);
  return json({ ok: true }, 200, { 'set-cookie': clearSessionCookie() });
}

const withDb = (fn) => async (ctx, p) => { await ready(ctx.env); return fn(ctx, p); };

export const onRequest = (ctx) => route(ctx, [
  ['GET', '', withDb(me)],
  ['GET', 'summary', withDb(summary)],
  ['POST', 'profile', withDb(profile)],
  ['POST', 'password', withDb(password)],
  ['GET', 'points', withDb(points)],
  ['GET', 'badges', withDb(badges)],
  ['GET', 'bookings', withDb(bookings)],
  ['GET', 'posts', withDb(myPosts)],
  ['GET', 'checkins', withDb(checkins)],
  ['GET', 'report', withDb(report)],
  ['GET', 'challenges', withDb(myChallenges)],
  ['GET', 'notifications', withDb(notifications)],
  ['POST', 'notifications/read', withDb(readAll)],
  ['POST', 'delete-records', withDb(deleteRecords)],
  ['POST', 'withdraw', withDb(withdraw)],
]);
