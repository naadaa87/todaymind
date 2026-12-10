// 마음 전시관: 마음 편지, 응원의 벽, 마음 캡슐, 우리 사이 테스트, 마음 무늬 갤러리
import { route, json, fail, readJson, clip, int, kst, dayStartTs, randomCode, sha256, hasCrisisWords } from '../../../server/util.js';
import { ready, getSetting } from '../../../server/schema.js';
import { currentUser, requireUser, publicUser } from '../../../server/auth.js';
import { award, rewardOf, notify } from '../../../server/game.js';
import L from '../../../public/assets/data/lounge.json';

const FLOWERS = new Set(L.flowers.map((f) => f.id));
const WRAPS = new Set(L.wraps.map((w) => w.id));
const COLORS = new Set(L.postitColors.map((c) => c.id));
const CAPS = L.capsules;
const WEATHERS = Object.keys(L.art.palettes);
const QN = L.questions.length;
const VN = L.values.length;
const todayStart = () => dayStartTs(kst().day);

async function wallTheme(db) {
  return (await getSetting(db, 'wall')) || { id: 'default', title: '응원의 벽', desc: '누군가에게 짧은 응원을 남겨 주세요.' };
}

/* ── 전시관 첫 화면 ── */
async function summary(ctx) {
  const db = ctx.env.DB;
  const wall = await wallTheme(db);
  const t0 = todayStart();
  const r = await db.batch([
    db.prepare('SELECT (SELECT COUNT(*) FROM letters) AS letters, (SELECT COUNT(*) FROM letters WHERE created_at >= ?) AS lettersToday, (SELECT COUNT(*) FROM postits WHERE status = \'visible\' AND theme = ?) AS postits, (SELECT COUNT(*) FROM capsule_pulls) AS pulls, (SELECT COUNT(*) FROM pairs WHERE done_at IS NOT NULL) AS pairs, (SELECT COUNT(*) FROM arts WHERE status = \'visible\') AS arts').bind(t0, wall.id),
    db.prepare("SELECT id, text, color, hearts FROM postits WHERE status = 'visible' AND theme = ? ORDER BY id DESC LIMIT 6").bind(wall.id),
    db.prepare("SELECT a.id, a.title, a.params, a.hearts, u.nickname FROM arts a JOIN users u ON u.id = a.user_id WHERE a.status = 'visible' ORDER BY a.id DESC LIMIT 4"),
    db.prepare(`SELECT p.id, p.title, substr(p.body,1,80) AS snippet, c.title AS class_title, c.emoji FROM posts p LEFT JOIN classes c ON c.id = p.class_id
      WHERE p.board = 'review' AND p.status = 'visible' ORDER BY p.id DESC LIMIT 3`),
  ]);
  return json({
    ok: true, wall, counts: r[0].results[0],
    postits: r[1].results, arts: r[2].results.map((a) => ({ ...a, params: JSON.parse(a.params) })), withs: r[3].results,
  });
}

/* ── 마음 편지 ── */
async function letterCreate(ctx) {
  const db = ctx.env.DB;
  const u = await requireUser(ctx);
  const b = await readJson(ctx.request);
  const to = clip(b.to, 20);
  const from = clip(b.from, 20) || u.nickname;
  const flowers = Array.isArray(b.flowers) ? [...new Set(b.flowers.filter((f) => FLOWERS.has(f)))] : [];
  const message = clip(b.message, 500);
  if (!to) return fail('to_required');
  if (flowers.length !== 3) return fail('flowers_required');
  if (!message || message.length < 5) return fail('message_required');
  const wrap = WRAPS.has(b.wrap) ? b.wrap : 'peach';
  const cnt = await db.prepare('SELECT COUNT(*) AS n FROM letters WHERE user_id = ? AND created_at > ?').bind(u.id, Date.now() - 864e5).first();
  if (cnt.n >= 10) return fail('too_many');
  let code;
  for (let i = 0; i < 4; i++) {
    code = randomCode(10);
    if (!(await db.prepare('SELECT 1 FROM letters WHERE code = ?').bind(code).first())) break;
  }
  await db.prepare('INSERT INTO letters (code, user_id, to_name, from_name, flowers, wrap, message, created_at) VALUES (?,?,?,?,?,?,?,?)')
    .bind(code, u.id, to, from, JSON.stringify(flowers), wrap, message, Date.now()).run();
  const reward = await rewardOf(db, u.id, [await award(db, u.id, 'letter', { ref: code })]);
  return json({ ok: true, code, reward });
}

async function letterView(ctx, { code }) {
  const db = ctx.env.DB;
  const l = await db.prepare("SELECT * FROM letters WHERE code = ? AND status = 'visible'").bind(String(code).slice(0, 20)).first();
  if (!l) return fail('not_found', 404);
  const me = await currentUser(ctx);
  const mine = !!(me && me.id === l.user_id);
  if (!mine) {
    await db.prepare('UPDATE letters SET opens = opens + 1, first_open = COALESCE(first_open, ?) WHERE id = ?').bind(Date.now(), l.id).run();
    if (!l.first_open) {
      await notify(db, l.user_id, 'letter', `💌 ${l.to_name}님에게 보낸 마음 편지가 열렸어요`, '/my/#lounge');
      const got = await award(db, l.user_id, 'letter_read', { ref: l.code });
      if (got.points) await rewardOf(db, l.user_id, [got]);
    }
  }
  return json({ ok: true, mine, item: { to: l.to_name, from: l.from_name, flowers: JSON.parse(l.flowers || '[]'), wrap: l.wrap, message: l.message, createdAt: l.created_at, opens: mine ? l.opens : undefined } });
}

async function letterMine(ctx) {
  const u = await requireUser(ctx);
  const rows = (await ctx.env.DB.prepare('SELECT code, to_name, flowers, opens, first_open, created_at FROM letters WHERE user_id = ? ORDER BY id DESC LIMIT 50').bind(u.id).all()).results;
  return json({ ok: true, items: rows.map((r) => ({ ...r, flowers: JSON.parse(r.flowers || '[]') })) });
}

async function letterReport(ctx, { code }) {
  const db = ctx.env.DB;
  const l = await db.prepare('SELECT id FROM letters WHERE code = ?').bind(String(code)).first();
  if (!l) return fail('not_found', 404);
  const me = await currentUser(ctx);
  const b = await readJson(ctx.request);
  await db.prepare('INSERT INTO reports (target_type, target_id, user_id, reason, created_at) VALUES (?,?,?,?,?)').bind('letter', l.id, me ? me.id : null, clip(b.reason, 200) || '편지 신고', Date.now()).run();
  return json({ ok: true });
}

/* ── 응원의 벽 ── */
async function wallList(ctx) {
  const db = ctx.env.DB;
  const wall = await wallTheme(db);
  const p = new URL(ctx.request.url).searchParams;
  const page = int(p.get('page'), 1, 1, 100);
  const sort = p.get('sort') === 'hot' ? 'p.hearts DESC, p.id DESC' : 'p.id DESC';
  const rows = (await db.prepare(`SELECT p.id, p.user_id, p.text, p.color, p.anon, p.hearts, p.created_at, u.nickname FROM postits p JOIN users u ON u.id = p.user_id
    WHERE p.status = 'visible' AND p.theme = ? ORDER BY ${sort} LIMIT 48 OFFSET ?`).bind(wall.id, (page - 1) * 48).all()).results;
  const total = await db.prepare("SELECT COUNT(*) AS n FROM postits WHERE status = 'visible' AND theme = ?").bind(wall.id).first();
  const me = await currentUser(ctx);
  let hearts = new Set();
  if (me && rows.length) hearts = new Set((await db.prepare(`SELECT postit_id FROM postit_hearts WHERE user_id = ? AND postit_id IN (${rows.map(() => '?').join(',')})`).bind(me.id, ...rows.map((r) => r.id)).all()).results.map((r) => r.postit_id));
  return json({
    ok: true, wall, total: total.n, page,
    items: rows.map((r) => ({ id: r.id, text: r.text, color: r.color, hearts: r.hearts, createdAt: r.created_at, by: r.anon ? null : r.nickname, mine: !!(me && me.id === r.user_id), myHeart: hearts.has(r.id) })),
  });
}

async function wallCreate(ctx) {
  const db = ctx.env.DB;
  const u = await requireUser(ctx);
  const b = await readJson(ctx.request);
  const text = clip(b.text, 80);
  if (!text || text.length < 2) return fail('text_required');
  const color = COLORS.has(b.color) ? b.color : 'yellow';
  const wall = await wallTheme(db);
  const recent = await db.prepare('SELECT COUNT(*) AS n, MAX(created_at) AS last FROM postits WHERE user_id = ? AND created_at > ?').bind(u.id, Date.now() - 864e5).first();
  if (recent.n >= 5) return fail('too_many');
  if (recent.last && Date.now() - recent.last < 15000) return fail('too_fast');
  const help = hasCrisisWords(text);
  const r = await db.prepare('INSERT INTO postits (user_id, text, color, anon, theme, status, created_at) VALUES (?,?,?,?,?,?,?)')
    .bind(u.id, text, color, b.anon === false ? 0 : 1, wall.id, help ? 'review' : 'visible', Date.now()).run();
  const reward = help ? null : await rewardOf(db, u.id, [await award(db, u.id, 'postit', { ref: r.meta.last_row_id })]);
  return json({ ok: true, id: r.meta.last_row_id, help, reward });
}

async function wallHeart(ctx, { id }) {
  const db = ctx.env.DB;
  const u = await requireUser(ctx);
  const p = await db.prepare("SELECT id, user_id FROM postits WHERE id = ? AND status = 'visible'").bind(int(id)).first();
  if (!p) return fail('not_found', 404);
  if (p.user_id === u.id) return fail('own_item');
  const had = await db.prepare('SELECT 1 FROM postit_hearts WHERE postit_id = ? AND user_id = ?').bind(p.id, u.id).first();
  if (had) await db.prepare('DELETE FROM postit_hearts WHERE postit_id = ? AND user_id = ?').bind(p.id, u.id).run();
  else await db.prepare('INSERT INTO postit_hearts (postit_id, user_id, created_at) VALUES (?,?,?)').bind(p.id, u.id, Date.now()).run();
  const c = await db.prepare('SELECT COUNT(*) AS n FROM postit_hearts WHERE postit_id = ?').bind(p.id).first();
  await db.prepare('UPDATE postits SET hearts = ? WHERE id = ?').bind(c.n, p.id).run();
  return json({ ok: true, on: !had, count: c.n });
}

async function wallReport(ctx, { id }) {
  const db = ctx.env.DB;
  const u = await requireUser(ctx);
  const pid = int(id);
  await db.prepare('INSERT INTO reports (target_type, target_id, user_id, reason, created_at) VALUES (?,?,?,?,?)').bind('postit', pid, u.id, '포스트잇 신고', Date.now()).run();
  const n = await db.prepare("SELECT COUNT(DISTINCT user_id) AS n FROM reports WHERE target_type = 'postit' AND target_id = ?").bind(pid).first();
  if (n.n >= 3) await db.prepare("UPDATE postits SET status = 'review' WHERE id = ? AND status = 'visible'").bind(pid).run();
  return json({ ok: true });
}

/* ── 마음 캡슐 ── */
async function ticketsOf(db, userId) {
  const t0 = todayStart(), { day } = kst();
  const r = await db.batch([
    db.prepare('SELECT COUNT(*) AS n FROM letters WHERE user_id = ? AND created_at >= ?').bind(userId, t0),
    db.prepare('SELECT COUNT(*) AS n FROM postits WHERE user_id = ? AND created_at >= ?').bind(userId, t0),
    db.prepare("SELECT COUNT(*) AS n FROM activities WHERE user_id = ? AND day = ? AND type = 'meditate'").bind(userId, day),
    db.prepare('SELECT COUNT(*) AS n FROM capsule_pulls WHERE user_id = ? AND day = ?').bind(userId, day),
  ]);
  const ways = { daily: true, letter: r[0].results[0].n > 0, postit: r[1].results[0].n > 0, meditate: r[2].results[0].n > 0 };
  const max = 1 + (ways.letter ? 1 : 0) + (ways.postit ? 1 : 0) + (ways.meditate ? 1 : 0);
  const used = r[3].results[0].n;
  return { max, used, left: Math.max(0, max - used), ways };
}

async function capsuleState(ctx) {
  const db = ctx.env.DB;
  const u = await currentUser(ctx);
  if (!u || u.status !== 'active') return json({ ok: true, login: false, owned: [], tickets: null });
  const owned = (await db.prepare('SELECT item, count, first_at FROM capsules WHERE user_id = ?').bind(u.id).all()).results;
  return json({ ok: true, login: true, owned, tickets: await ticketsOf(db, u.id) });
}

function pickCapsule() {
  const x = Math.random();
  const r = x < 0.05 ? 3 : x < 0.30 ? 2 : 1;
  const pool = CAPS.filter((c) => c.r === r);
  return pool[Math.floor(Math.random() * pool.length)];
}

async function capsulePull(ctx) {
  const db = ctx.env.DB;
  const u = await requireUser(ctx);
  const t = await ticketsOf(db, u.id);
  if (t.left <= 0) return fail('no_ticket', 400, { tickets: t });
  const c = pickCapsule();
  const had = await db.prepare('SELECT count FROM capsules WHERE user_id = ? AND item = ?').bind(u.id, c.id).first();
  const now = Date.now();
  await db.batch([
    had ? db.prepare('UPDATE capsules SET count = count + 1 WHERE user_id = ? AND item = ?').bind(u.id, c.id)
      : db.prepare('INSERT INTO capsules (user_id, item, count, first_at) VALUES (?,?,1,?)').bind(u.id, c.id, now),
    db.prepare('INSERT INTO capsule_pulls (user_id, item, dup, day, created_at) VALUES (?,?,?,?,?)').bind(u.id, c.id, had ? 1 : 0, kst().day, now),
  ]);
  const awards = had ? [await award(db, u.id, 'capsule_dup', { ref: `${c.id}:${now}` })] : [];
  const reward = await rewardOf(db, u.id, awards);
  return json({ ok: true, item: c.id, dup: !!had, tickets: { ...t, used: t.used + 1, left: t.left - 1 }, reward });
}

/* ── 우리 사이 테스트 ── */
function validAnswers(a) { return Array.isArray(a) && a.length === QN && a.every((x) => Number.isInteger(x) && x >= 0 && x < 4); }
function validValues(v) { return Array.isArray(v) && v.length === 3 && new Set(v).size === 3 && v.every((x) => Number.isInteger(x) && x >= 0 && x < VN); }
function pairResult(p) {
  const a = JSON.parse(p.a_answers), g = JSON.parse(p.b_guess), bb = JSON.parse(p.b_answers);
  const av = JSON.parse(p.a_values || '[]'), bv = JSON.parse(p.b_values || '[]');
  const know = a.reduce((s, x, i) => s + (g[i] === x ? 1 : 0), 0) * 10;
  const similar = a.reduce((s, x, i) => s + (bb[i] === x ? 1 : 0), 0) * 10;
  const type = know >= 70 && similar >= 70 ? 'mirror' : know >= 70 ? 'puzzle' : similar >= 70 ? 'sprout' : know < 40 && similar < 40 ? 'scope' : 'bell';
  return { aName: p.a_name, bName: p.b_name, rel: p.rel, a, guess: g, b: bb, aValues: av, bValues: bv, common: av.filter((x) => bv.includes(x)), know, similar, type, doneAt: p.done_at };
}

async function pairCreate(ctx) {
  const db = ctx.env.DB;
  const b = await readJson(ctx.request);
  if (b.hp) return fail('bad_request');
  const name = clip(b.name, 12);
  if (!name) return fail('name_required');
  if (!validAnswers(b.answers)) return fail('answers_required');
  if (!validValues(b.values)) return fail('values_required');
  const rel = L.rels.includes(b.rel) ? b.rel : L.rels[1];
  const u = await currentUser(ctx);
  const ip = ctx.request.headers.get('cf-connecting-ip') || '';
  const ipHash = (await sha256(`${ip}|${kst().day}|todaymind`)).slice(0, 24);
  const n = await db.prepare('SELECT COUNT(*) AS n FROM pairs WHERE ip_hash = ? AND created_at > ?').bind(ipHash, Date.now() - 864e5).first();
  if (n.n >= 15) return fail('too_many');
  const code = randomCode(8);
  await db.prepare('INSERT INTO pairs (code, user_id, a_name, rel, a_answers, a_values, ip_hash, created_at) VALUES (?,?,?,?,?,?,?,?)')
    .bind(code, u && u.status === 'active' ? u.id : null, name, rel, JSON.stringify(b.answers), JSON.stringify(b.values), ipHash, Date.now()).run();
  const reward = u && u.status === 'active' ? await rewardOf(db, u.id, [await award(db, u.id, 'pair_make', { ref: code })]) : null;
  return json({ ok: true, code, reward });
}

async function pairView(ctx, { code }) {
  const db = ctx.env.DB;
  const p = await db.prepare('SELECT * FROM pairs WHERE code = ?').bind(String(code).slice(0, 12)).first();
  if (!p) return fail('not_found', 404);
  const me = await currentUser(ctx);
  const mine = !!(me && p.user_id && me.id === p.user_id);
  if (!p.done_at) return json({ ok: true, status: 'waiting', aName: p.a_name, rel: p.rel, mine, createdAt: p.created_at });
  return json({ ok: true, status: 'done', mine, result: pairResult(p) });
}

async function pairAnswer(ctx, { code }) {
  const db = ctx.env.DB;
  const p = await db.prepare('SELECT * FROM pairs WHERE code = ?').bind(String(code).slice(0, 12)).first();
  if (!p) return fail('not_found', 404);
  if (p.done_at) return fail('already_done');
  const b = await readJson(ctx.request);
  if (b.hp) return fail('bad_request');
  const me = await currentUser(ctx);
  if (me && p.user_id && me.id === p.user_id) return fail('own_item');
  const name = clip(b.name, 12);
  if (!name) return fail('name_required');
  if (!validAnswers(b.guess) || !validAnswers(b.answers)) return fail('answers_required');
  if (!validValues(b.values)) return fail('values_required');
  const bUser = me && me.status === 'active' ? me.id : null;
  const now = Date.now();
  const upd = await db.prepare('UPDATE pairs SET b_name = ?, b_user_id = ?, b_guess = ?, b_answers = ?, b_values = ?, done_at = ? WHERE id = ? AND done_at IS NULL')
    .bind(name, bUser, JSON.stringify(b.guess), JSON.stringify(b.answers), JSON.stringify(b.values), now, p.id).run();
  if (!upd.meta.changes) return fail('already_done');
  const row = await db.prepare('SELECT * FROM pairs WHERE id = ?').bind(p.id).first();
  if (p.user_id) {
    await notify(db, p.user_id, 'pair', `👫 ${name}님이 우리 사이 테스트에 답했어요. 결과를 확인해 보세요`, `/lounge/pair/?k=${p.code}`);
    const got = await award(db, p.user_id, 'pair_done', { ref: p.code });
    await rewardOf(db, p.user_id, [got]);
  }
  const reward = bUser ? await rewardOf(db, bUser, [await award(db, bUser, 'pair_join', { ref: p.code })]) : null;
  return json({ ok: true, result: pairResult(row), reward });
}

async function pairMine(ctx) {
  const u = await requireUser(ctx);
  const rows = (await ctx.env.DB.prepare('SELECT code, a_name, b_name, rel, created_at, done_at, a_answers, b_guess, b_answers, a_values, b_values FROM pairs WHERE user_id = ? OR b_user_id = ? ORDER BY id DESC LIMIT 30').bind(u.id, u.id).all()).results;
  return json({ ok: true, items: rows.map((r) => ({ code: r.code, aName: r.a_name, bName: r.b_name, rel: r.rel, createdAt: r.created_at, doneAt: r.done_at, ...(r.done_at ? (({ know, similar, type }) => ({ know, similar, type }))(pairResult(r)) : {}) })) });
}

/* ── 마음 무늬 갤러리 ── */
function cleanParams(p) {
  if (!p || typeof p !== 'object') return null;
  const w = WEATHERS.includes(p.w) ? p.w : null;
  if (!w) return null;
  const tags = Array.isArray(p.tags) ? p.tags.filter((t) => L.art.tags.includes(t)).slice(0, 3) : [];
  return { w, e: int(p.e, 3, 1, 5), tags, seed: int(p.seed, 1, 1, 999999) };
}

async function galleryList(ctx) {
  const db = ctx.env.DB;
  const p = new URL(ctx.request.url).searchParams;
  const page = int(p.get('page'), 1, 1, 100);
  const sort = p.get('sort') === 'hot' ? 'a.hearts DESC, a.id DESC' : 'a.id DESC';
  const mineOnly = p.get('mine') === '1';
  const me = await currentUser(ctx);
  const where = ["a.status = 'visible'"], vals = [];
  if (mineOnly && me) { where.push('a.user_id = ?'); vals.push(me.id); }
  const rows = (await db.prepare(`SELECT a.id, a.user_id, a.title, a.params, a.hearts, a.created_at, u.nickname, u.avatar, u.points, u.role FROM arts a JOIN users u ON u.id = a.user_id
    WHERE ${where.join(' AND ')} ORDER BY ${sort} LIMIT 24 OFFSET ?`).bind(...vals, (page - 1) * 24).all()).results;
  const total = await db.prepare(`SELECT COUNT(*) AS n FROM arts a WHERE ${where.join(' AND ')}`).bind(...vals).first();
  let hearts = new Set();
  if (me && rows.length) hearts = new Set((await db.prepare(`SELECT art_id FROM art_hearts WHERE user_id = ? AND art_id IN (${rows.map(() => '?').join(',')})`).bind(me.id, ...rows.map((r) => r.id)).all()).results.map((r) => r.art_id));
  return json({
    ok: true, total: total.n, page,
    items: rows.map((r) => ({ id: r.id, title: r.title, params: JSON.parse(r.params), hearts: r.hearts, createdAt: r.created_at, author: publicUser({ id: r.user_id, nickname: r.nickname, avatar: r.avatar, points: r.points, role: r.role }), mine: !!(me && me.id === r.user_id), myHeart: hearts.has(r.id) })),
  });
}

async function galleryCreate(ctx) {
  const db = ctx.env.DB;
  const u = await requireUser(ctx);
  const b = await readJson(ctx.request);
  const params = cleanParams(b.params);
  if (!params) return fail('bad_request');
  const title = clip(b.title, 20) || '오늘의 마음';
  const n = await db.prepare('SELECT COUNT(*) AS n FROM arts WHERE user_id = ? AND created_at > ?').bind(u.id, Date.now() - 864e5).first();
  if (n.n >= 3) return fail('too_many');
  const r = await db.prepare('INSERT INTO arts (user_id, title, params, status, created_at) VALUES (?,?,?,?,?)')
    .bind(u.id, title, JSON.stringify(params), hasCrisisWords(title) ? 'review' : 'visible', Date.now()).run();
  const reward = await rewardOf(db, u.id, [await award(db, u.id, 'art', { ref: r.meta.last_row_id })]);
  return json({ ok: true, id: r.meta.last_row_id, reward });
}

async function galleryHeart(ctx, { id }) {
  const db = ctx.env.DB;
  const u = await requireUser(ctx);
  const a = await db.prepare("SELECT id, user_id FROM arts WHERE id = ? AND status = 'visible'").bind(int(id)).first();
  if (!a) return fail('not_found', 404);
  if (a.user_id === u.id) return fail('own_item');
  const had = await db.prepare('SELECT 1 FROM art_hearts WHERE art_id = ? AND user_id = ?').bind(a.id, u.id).first();
  if (had) await db.prepare('DELETE FROM art_hearts WHERE art_id = ? AND user_id = ?').bind(a.id, u.id).run();
  else await db.prepare('INSERT INTO art_hearts (art_id, user_id, created_at) VALUES (?,?,?)').bind(a.id, u.id, Date.now()).run();
  const c = await db.prepare('SELECT COUNT(*) AS n FROM art_hearts WHERE art_id = ?').bind(a.id).first();
  await db.prepare('UPDATE arts SET hearts = ? WHERE id = ?').bind(c.n, a.id).run();
  return json({ ok: true, on: !had, count: c.n });
}

async function galleryDelete(ctx, { id }) {
  const db = ctx.env.DB;
  const u = await requireUser(ctx);
  const a = await db.prepare('SELECT user_id FROM arts WHERE id = ?').bind(int(id)).first();
  if (!a || a.user_id !== u.id) return fail('forbidden', 403);
  await db.prepare("UPDATE arts SET status = 'deleted' WHERE id = ?").bind(int(id)).run();
  return json({ ok: true });
}

const withDb = (fn) => async (ctx, p) => { await ready(ctx.env); return fn(ctx, p); };

export const onRequest = (ctx) => route(ctx, [
  ['GET', 'summary', withDb(summary)],
  ['POST', 'letters', withDb(letterCreate)],
  ['GET', 'letters', withDb(letterMine)],
  ['GET', 'letters/:code', withDb(letterView)],
  ['POST', 'letters/:code/report', withDb(letterReport)],
  ['GET', 'wall', withDb(wallList)],
  ['POST', 'wall', withDb(wallCreate)],
  ['POST', 'wall/:id/heart', withDb(wallHeart)],
  ['POST', 'wall/:id/report', withDb(wallReport)],
  ['GET', 'capsule', withDb(capsuleState)],
  ['POST', 'capsule/pull', withDb(capsulePull)],
  ['POST', 'pairs', withDb(pairCreate)],
  ['GET', 'pairs', withDb(pairMine)],
  ['GET', 'pairs/:code', withDb(pairView)],
  ['POST', 'pairs/:code', withDb(pairAnswer)],
  ['GET', 'gallery', withDb(galleryList)],
  ['POST', 'gallery', withDb(galleryCreate)],
  ['POST', 'gallery/:id/heart', withDb(galleryHeart)],
  ['POST', 'gallery/:id/delete', withDb(galleryDelete)],
]);
