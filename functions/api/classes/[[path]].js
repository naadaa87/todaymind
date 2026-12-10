// 클래스·모임 목록, 상세, 예약 신청, 취소, 오픈 알림
import { route, json, fail, readJson, clip, int, kst, addDays } from '../../../server/util.js';
import { ready, fillRecurring } from '../../../server/schema.js';
import { currentUser, requireUser, publicUser } from '../../../server/auth.js';
import { award, rewardOf, notify } from '../../../server/game.js';

const TAKEN = "COALESCE((SELECT SUM(b.people) FROM bookings b WHERE b.session_id = s.id AND b.status IN ('requested','confirmed','attended')),0)";
const nowIso = () => kst().iso;

async function list(ctx) {
  const db = ctx.env.DB;
  await fillRecurring(db);
  const p = new URL(ctx.request.url).searchParams;
  const where = ["c.status IN ('open','soon')"], vals = [];
  for (const k of ['kind', 'category', 'area', 'lang']) {
    const v = clip(p.get(k), 20);
    if (v) { where.push(`c.${k} = ?`); vals.push(v); }
  }
  if (p.get('free') === '1') where.push('c.price = 0');
  const classes = (await db.prepare(`SELECT c.id, c.kind, c.category, c.title, c.summary, c.area, c.place, c.price, c.capacity, c.duration, c.emoji, c.color, c.lang, c.first_ok, c.status, c.unit, c.team_size
    FROM classes c WHERE ${where.join(' AND ')} ORDER BY c.sort, c.id`).bind(...vals).all()).results;
  const until = addDays(kst().day, 35) + 'T23:59';
  const sessions = (await db.prepare(`SELECT s.id, s.class_id, s.starts_at, COALESCE(s.capacity, c.capacity) AS cap, ${TAKEN} AS taken
    FROM class_sessions s JOIN classes c ON c.id = s.class_id WHERE s.status = 'open' AND s.starts_at > ? AND s.starts_at <= ? ORDER BY s.starts_at`).bind(nowIso(), until).all()).results;
  const by = {};
  for (const s of sessions) (by[s.class_id] = by[s.class_id] || []).push({ id: s.id, startsAt: s.starts_at, left: Math.max(0, s.cap - s.taken), cap: s.cap });
  const reviews = (await db.prepare("SELECT class_id, COUNT(*) AS n FROM posts WHERE board = 'review' AND status = 'visible' AND class_id IS NOT NULL GROUP BY class_id").all()).results;
  const rv = Object.fromEntries(reviews.map((r) => [r.class_id, r.n]));
  return json({ ok: true, items: classes.map((c) => ({ ...c, sessions: (by[c.id] || []).slice(0, 6), reviews: rv[c.id] || 0 })) });
}

async function upcoming(ctx) {
  const db = ctx.env.DB;
  await fillRecurring(db);
  const limit = int(new URL(ctx.request.url).searchParams.get('limit'), 8, 1, 30);
  const rows = (await db.prepare(`SELECT s.id AS session_id, s.starts_at, COALESCE(s.capacity, c.capacity) AS cap, ${TAKEN} AS taken,
    c.id, c.title, c.kind, c.category, c.emoji, c.color, c.area, c.price, c.duration, c.lang, c.unit, c.team_size
    FROM class_sessions s JOIN classes c ON c.id = s.class_id WHERE s.status = 'open' AND c.status = 'open' AND s.starts_at > ? ORDER BY s.starts_at LIMIT ?`).bind(nowIso(), limit).all()).results;
  return json({ ok: true, items: rows.map((r) => ({ ...r, left: Math.max(0, r.cap - r.taken) })) });
}

async function detail(ctx, { id }) {
  const db = ctx.env.DB;
  await fillRecurring(db);
  const c = await db.prepare("SELECT * FROM classes WHERE id = ? AND status IN ('open','soon','closed')").bind(int(id)).first();
  if (!c) return fail('not_found', 404);
  const until = addDays(kst().day, 63) + 'T23:59';
  const sessions = (await db.prepare(`SELECT s.id, s.starts_at, COALESCE(s.capacity, c.capacity) AS cap, ${TAKEN} AS taken
    FROM class_sessions s JOIN classes c ON c.id = s.class_id WHERE s.class_id = ? AND s.status = 'open' AND s.starts_at > ? AND s.starts_at <= ? ORDER BY s.starts_at LIMIT 24`).bind(c.id, nowIso(), until).all()).results;
  const u = await currentUser(ctx);
  let mine = [];
  if (u) mine = (await db.prepare("SELECT b.id, b.session_id, b.status, s.starts_at FROM bookings b JOIN class_sessions s ON s.id = b.session_id WHERE b.user_id = ? AND b.class_id = ? AND b.status != 'cancelled' ORDER BY s.starts_at DESC").bind(u.id, c.id).all()).results;
  const reviews = (await db.prepare(`SELECT p.id, p.title, substr(p.body,1,160) AS snippet, p.todak_count, p.created_at, u.* FROM posts p JOIN users u ON u.id = p.user_id
    WHERE p.board = 'review' AND p.class_id = ? AND p.status = 'visible' ORDER BY p.id DESC LIMIT 6`).bind(c.id).all()).results
    .map((r) => ({ id: r.id, title: r.title, snippet: r.snippet, todak: r.todak_count, createdAt: r.created_at, author: publicUser(r) }));
  delete c.recur;
  return json({ ok: true, item: c, sessions: sessions.map((s) => ({ id: s.id, startsAt: s.starts_at, left: Math.max(0, s.cap - s.taken), cap: s.cap })), mine, reviews });
}

async function book(ctx, { id }) {
  const db = ctx.env.DB;
  const u = await requireUser(ctx);
  const b = await readJson(ctx.request);
  const c = await db.prepare("SELECT * FROM classes WHERE id = ? AND status = 'open'").bind(int(id)).first();
  if (!c) return fail('class_closed');
  const s = await db.prepare(`SELECT s.*, COALESCE(s.capacity, ?) AS cap, ${TAKEN} AS taken FROM class_sessions s WHERE s.id = ? AND s.class_id = ?`).bind(c.capacity, int(b.sessionId), c.id).first();
  if (!s || s.status !== 'open' || s.starts_at <= nowIso()) return fail('session_closed');
  const people = int(b.people, 1, 1, c.unit === 'team' ? 2 : 4);
  if (s.cap - s.taken < people) return fail('sold_out');
  const name = clip(b.name, 30);
  const phone = clip(b.phone, 20)?.replace(/[^\d-]/g, '');
  if (!name) return fail('name_required');
  if (!phone || phone.replace(/-/g, '').length < 9) return fail('phone_required');
  if (!b.agree) return fail('agree_required');
  if (await db.prepare("SELECT 1 FROM bookings WHERE user_id = ? AND session_id = ? AND status != 'cancelled'").bind(u.id, s.id).first()) return fail('already_booked');
  const today = kst().day;
  const cnt = await db.prepare(`SELECT COUNT(*) AS n FROM bookings WHERE user_id = ? AND created_at > ?`).bind(u.id, Date.now() - 864e5).first();
  if (cnt.n >= 10) return fail('too_many');
  const r = await db.prepare(`INSERT INTO bookings (user_id, class_id, session_id, people, name, phone, memo, status, channel, created_at, updated_at)
    VALUES (?,?,?,?,?,?,?,'requested',?,?,?)`).bind(u.id, c.id, s.id, people, name, phone, clip(b.memo, 300), clip(b.channel, 30), Date.now(), Date.now()).run();
  await notify(db, u.id, 'booking', `'${c.title}' 예약 신청이 접수됐어요. 확정되면 다시 알려 드릴게요.`, '/my/#bookings');
  const reward = await rewardOf(db, u.id, [await award(db, u.id, 'book', { ref: r.meta.last_row_id })]);
  return json({ ok: true, bookingId: r.meta.last_row_id, startsAt: s.starts_at, reward, today });
}

async function cancel(ctx, { bid }) {
  const db = ctx.env.DB;
  const u = await requireUser(ctx);
  const bk = await db.prepare('SELECT b.*, s.starts_at FROM bookings b JOIN class_sessions s ON s.id = b.session_id WHERE b.id = ? AND b.user_id = ?').bind(int(bid), u.id).first();
  if (!bk) return fail('not_found', 404);
  if (!['requested', 'confirmed'].includes(bk.status)) return fail('cannot_cancel');
  if (bk.starts_at <= nowIso()) return fail('already_started');
  await db.prepare("UPDATE bookings SET status = 'cancelled', updated_at = ? WHERE id = ?").bind(Date.now(), bk.id).run();
  return json({ ok: true });
}

async function notifyMe(ctx, { id }) {
  const db = ctx.env.DB;
  const c = await db.prepare('SELECT id, title FROM classes WHERE id = ?').bind(int(id)).first();
  if (!c) return fail('not_found', 404);
  const u = await currentUser(ctx);
  const b = await readJson(ctx.request);
  const contact = clip(b.contact, 100);
  if (!u && !contact) return fail('contact_required');
  if (!b.agree) return fail('agree_required');
  await db.prepare(`INSERT INTO forms (kind, user_id, name, phone, email, payload, channel, created_at) VALUES ('waitlist', ?, ?, ?, ?, ?, ?, ?)`)
    .bind(u ? u.id : null, clip(b.name, 30) || (u && u.nickname), contact && !contact.includes('@') ? contact : null, contact && contact.includes('@') ? contact : (u && u.email), JSON.stringify({ classId: c.id, title: c.title }), clip(b.channel, 30), Date.now()).run();
  return json({ ok: true });
}

const withDb = (fn) => async (ctx, p) => { await ready(ctx.env); return fn(ctx, p); };

export const onRequest = (ctx) => route(ctx, [
  ['GET', '', withDb(list)],
  ['GET', 'upcoming', withDb(upcoming)],
  ['GET', ':id', withDb(detail)],
  ['POST', ':id/book', withDb(book)],
  ['POST', ':id/notify', withDb(notifyMe)],
  ['POST', 'bookings/:bid/cancel', withDb(cancel)],
]);
