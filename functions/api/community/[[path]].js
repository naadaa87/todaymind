// 커뮤니티: 게시판, 글, 댓글, 토닥, 신고
import { route, json, fail, readJson, clip, int, hasCrisisWords } from '../../../server/util.js';
import { ready } from '../../../server/schema.js';
import { currentUser, requireUser, publicUser, anonUser } from '../../../server/auth.js';
import { indexNow, postIndexable } from '../../../server/seo.js';
import { award, rewardOf, notify } from '../../../server/game.js';

export const BOARDS = [
  { id: 'notice', name: '공지', desc: '오늘마음 소식과 안내', icon: '📢', adminOnly: true },
  { id: 'free', name: '쉼터', desc: '오늘 있었던 일, 쉬어 가는 이야기', icon: '🛋️', anon: true },
  { id: 'line', name: '오늘의 한 줄', desc: '한 줄로 남기는 오늘', icon: '✍️', short: true, anon: true },
  { id: 'diary', name: '명상 일기', desc: '명상을 마치고 남기는 지금의 마음', icon: '🧘', short: true, anon: true },
  { id: 'review', name: '클래스 후기', desc: '다녀온 클래스와 모임 이야기', icon: '🎐' },
  { id: 'tip', name: '쉼 노하우', desc: '나만의 쉬는 법, 추천 장소·책·음악', icon: '💡' },
  { id: 'meet', name: '함께해요', desc: '같이 걷기, 같이 앉기 모임 제안', icon: '🤝' },
  { id: 'qna', name: '궁금해요', desc: '클래스와 서비스에 대한 질문', icon: '❓', anon: true },
];
const BOARD_IDS = BOARDS.map((b) => b.id);
const AUTHOR = 'u.id AS uid, u.nickname, u.avatar, u.points, u.role, u.status AS ustatus';
const author = (r, pid, isAuthor) => (r.anon ? anonUser(r.uid, pid, isAuthor) : r.ustatus === 'deleted' || !r.nickname ? { id: null, nickname: '떠난 회원', avatar: { emoji: '🍂', color: 'sand' }, level: 1, levelIcon: '🌰', levelName: '씨앗' } : publicUser({ id: r.uid, nickname: r.nickname, avatar: r.avatar, points: r.points, role: r.role }));
const isShort = (b) => b === 'line' || b === 'diary';

function postOut(r, full = false) {
  return {
    id: r.id, board: r.board, title: r.title, snippet: full ? undefined : (r.body || '').slice(0, isShort(r.board) ? 200 : 140), body: full ? r.body : undefined,
    classId: r.class_id, classTitle: r.class_title || null, todak: r.todak_count, comments: r.comment_count, views: r.views,
    pinned: !!r.pinned, anon: !!r.anon, createdAt: r.created_at, updatedAt: r.updated_at, author: author(r, r.id, true),
  };
}

async function boards(ctx) {
  const db = ctx.env.DB;
  const rows = (await db.prepare("SELECT board, COUNT(*) AS n, MAX(created_at) AS last FROM posts WHERE status = 'visible' GROUP BY board").all()).results;
  const m = Object.fromEntries(rows.map((r) => [r.board, r]));
  return json({ ok: true, items: BOARDS.map((b) => ({ ...b, count: (m[b.id] && m[b.id].n) || 0, last: (m[b.id] && m[b.id].last) || null })) });
}

async function list(ctx) {
  const db = ctx.env.DB;
  const p = new URL(ctx.request.url).searchParams;
  const board = p.get('board');
  const sort = p.get('sort') || 'new';
  const q = clip(p.get('q'), 40);
  const page = int(p.get('page'), 1, 1, 200);
  const size = int(p.get('size'), 15, 1, 40);
  const where = ["p.status = 'visible'"], vals = [];
  if (board && BOARD_IDS.includes(board)) { where.push('p.board = ?'); vals.push(board); }
  else if (board === 'all-but-notice' || !board) where.push("p.board != 'notice'");
  if (q) { where.push('(p.title LIKE ? OR p.body LIKE ?)'); vals.push(`%${q}%`, `%${q}%`); }
  if (p.get('class')) { where.push('p.class_id = ?'); vals.push(int(p.get('class'))); }
  const order = sort === 'hot' ? '(p.todak_count * 3 + p.comment_count * 2 + p.views * 0.1) DESC, p.id DESC' : sort === 'todak' ? 'p.todak_count DESC, p.id DESC' : 'p.id DESC';
  const sql = `SELECT p.*, ${AUTHOR}, c.title AS class_title FROM posts p JOIN users u ON u.id = p.user_id LEFT JOIN classes c ON c.id = p.class_id WHERE ${where.join(' AND ')}`;
  const rows = (await db.prepare(`${sql} ORDER BY ${order} LIMIT ? OFFSET ?`).bind(...vals, size, (page - 1) * size).all()).results;
  const total = await db.prepare(`SELECT COUNT(*) AS n FROM posts p WHERE ${where.join(' AND ')}`).bind(...vals).first();
  let pinned = [];
  if (page === 1 && board !== 'notice' && !q && !p.get('class')) {
    pinned = (await db.prepare(`SELECT p.*, ${AUTHOR} FROM posts p JOIN users u ON u.id = p.user_id WHERE p.board = 'notice' AND p.pinned = 1 AND p.status = 'visible' ORDER BY p.id DESC LIMIT 2`).all()).results;
  }
  const me = await currentUser(ctx);
  let mine = new Set();
  if (me && rows.length) {
    const ids = rows.map((r) => r.id);
    mine = new Set((await db.prepare(`SELECT post_id FROM todaks WHERE user_id = ? AND post_id IN (${ids.map(() => '?').join(',')})`).bind(me.id, ...ids).all()).results.map((r) => r.post_id));
  }
  return json({ ok: true, items: rows.map((r) => ({ ...postOut(r), myTodak: mine.has(r.id) })), pinned: pinned.map((r) => postOut(r)), total: total.n, page, size });
}

async function create(ctx) {
  const db = ctx.env.DB;
  const u = await requireUser(ctx);
  const b = await readJson(ctx.request);
  const board = BOARD_IDS.includes(b.board) ? b.board : null;
  if (!board) return fail('board_required');
  if (board === 'notice' && !['admin', 'staff'].includes(u.role)) return fail('forbidden', 403);
  const def = BOARDS.find((x) => x.id === board);
  const title = def.short ? null : clip(b.title, 80);
  const body = clip(b.body, def.short ? 200 : 5000);
  if (!def.short && !title) return fail('title_required');
  if (!body || body.length < 2) return fail('body_required');
  const recent = await db.prepare('SELECT COUNT(*) AS n FROM posts WHERE user_id = ? AND created_at > ?').bind(u.id, Date.now() - 864e5).first();
  if (recent.n >= 10) return fail('too_many');
  const last = await db.prepare('SELECT created_at FROM posts WHERE user_id = ? ORDER BY id DESC LIMIT 1').bind(u.id).first();
  if (last && Date.now() - last.created_at < 20000) return fail('too_fast');
  let classId = null;
  if (board === 'review') {
    classId = int(b.classId, 0) || null;
    if (!classId || !(await db.prepare('SELECT 1 FROM classes WHERE id = ?').bind(classId).first())) return fail('class_required');
  }
  const flagged = hasCrisisWords(`${title || ''} ${body}`) ? 1 : 0;
  const anon = def.anon && b.anon ? 1 : 0;
  const r = await db.prepare('INSERT INTO posts (board, user_id, title, body, class_id, flagged, anon, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)')
    .bind(board, u.id, title, body, classId, flagged, anon, Date.now(), Date.now()).run();
  const id = r.meta.last_row_id;
  const awards = [];
  if (board !== 'notice') awards.push(await award(db, u.id, board === 'line' ? 'line' : board === 'diary' ? 'diary' : 'post', { ref: id }));
  if (board === 'review' && classId) {
    const att = await db.prepare("SELECT 1 FROM bookings WHERE user_id = ? AND class_id = ? AND status = 'attended'").bind(u.id, classId).first();
    if (att) awards.push(await award(db, u.id, 'review', { ref: classId }));
  }
  const reward = await rewardOf(db, u.id, awards);
  if (!flagged && postIndexable({ board, anon })) ctx.waitUntil(indexNow([`/community/post/?id=${id}`, '/sitemap-community.xml']));
  return json({ ok: true, id, help: !!flagged, reward });
}

async function detail(ctx, { id }) {
  const db = ctx.env.DB;
  const pid = int(id);
  const r = await db.prepare(`SELECT p.*, ${AUTHOR}, c.title AS class_title FROM posts p JOIN users u ON u.id = p.user_id LEFT JOIN classes c ON c.id = p.class_id WHERE p.id = ? AND p.status = 'visible'`).bind(pid).first();
  if (!r) return fail('not_found', 404);
  await db.prepare('UPDATE posts SET views = views + 1 WHERE id = ?').bind(pid).run();
  const comments = (await db.prepare(`SELECT c.id, c.body, c.created_at, c.status, c.anon, ${AUTHOR} FROM comments c JOIN users u ON u.id = c.user_id WHERE c.post_id = ? AND c.status = 'visible' ORDER BY c.id`).bind(pid).all()).results;
  const me = await currentUser(ctx);
  const myTodak = me ? !!(await db.prepare('SELECT 1 FROM todaks WHERE post_id = ? AND user_id = ?').bind(pid, me.id).first()) : false;
  return json({
    ok: true, item: { ...postOut(r, true), views: r.views + 1, myTodak, mine: !!(me && me.id === r.uid), anonOk: !!(BOARDS.find((x) => x.id === r.board) || {}).anon },
    comments: comments.map((c) => ({ id: c.id, body: c.body, createdAt: c.created_at, author: author(c, pid, c.uid === r.uid && (c.anon || r.anon)), mine: !!(me && me.id === c.uid) })),
  });
}

async function update(ctx, { id }) {
  const db = ctx.env.DB;
  const u = await requireUser(ctx);
  const p = await db.prepare("SELECT * FROM posts WHERE id = ? AND status = 'visible'").bind(int(id)).first();
  if (!p || p.user_id !== u.id) return fail('forbidden', 403);
  const b = await readJson(ctx.request);
  const def = BOARDS.find((x) => x.id === p.board);
  const title = def.short ? null : clip(b.title, 80);
  const body = clip(b.body, def.short ? 200 : 5000);
  if ((!def.short && !title) || !body) return fail('body_required');
  if (def.anon && typeof b.anon === 'boolean') await db.prepare('UPDATE posts SET anon = ? WHERE id = ?').bind(b.anon ? 1 : 0, p.id).run();
  const flagged = hasCrisisWords(`${title || ''} ${body}`) ? 1 : p.flagged;
  await db.prepare('UPDATE posts SET title = ?, body = ?, flagged = ?, updated_at = ? WHERE id = ?').bind(title, body, flagged, Date.now(), p.id).run();
  return json({ ok: true, help: hasCrisisWords(`${title || ''} ${body}`) });
}

async function remove(ctx, { id }) {
  const db = ctx.env.DB;
  const u = await requireUser(ctx);
  const p = await db.prepare('SELECT user_id FROM posts WHERE id = ?').bind(int(id)).first();
  if (!p || (p.user_id !== u.id && !['admin', 'staff'].includes(u.role))) return fail('forbidden', 403);
  await db.prepare("UPDATE posts SET status = 'deleted', updated_at = ? WHERE id = ?").bind(Date.now(), int(id)).run();
  return json({ ok: true });
}

async function comment(ctx, { id }) {
  const db = ctx.env.DB;
  const u = await requireUser(ctx);
  const p = await db.prepare("SELECT id, user_id, title, board, anon FROM posts WHERE id = ? AND status = 'visible'").bind(int(id)).first();
  if (!p) return fail('not_found', 404);
  const b = await readJson(ctx.request);
  const body = clip(b.body, 1000);
  const anon = (BOARDS.find((x) => x.id === p.board) || {}).anon && (b.anon || (p.anon && p.user_id === u.id)) ? 1 : 0;
  if (!body) return fail('body_required');
  const recent = await db.prepare('SELECT COUNT(*) AS n FROM comments WHERE user_id = ? AND created_at > ?').bind(u.id, Date.now() - 864e5).first();
  if (recent.n >= 60) return fail('too_many');
  const flagged = hasCrisisWords(body) ? 1 : 0;
  const r = await db.prepare('INSERT INTO comments (post_id, user_id, body, flagged, anon, created_at) VALUES (?,?,?,?,?,?)').bind(p.id, u.id, body, flagged, anon, Date.now()).run();
  await db.prepare("UPDATE posts SET comment_count = (SELECT COUNT(*) FROM comments WHERE post_id = ? AND status = 'visible') WHERE id = ?").bind(p.id, p.id).run();
  if (p.user_id !== u.id) await notify(db, p.user_id, 'comment', `${anon ? '누군가' : u.nickname + '님'}이 '${(p.title || '내 한 줄').slice(0, 20)}'에 댓글을 남겼어요`, `/community/post/?id=${p.id}`);
  const reward = await rewardOf(db, u.id, [await award(db, u.id, 'comment', { ref: r.meta.last_row_id })]);
  return json({ ok: true, id: r.meta.last_row_id, help: !!flagged, reward });
}

async function removeComment(ctx, { id }) {
  const db = ctx.env.DB;
  const u = await requireUser(ctx);
  const c = await db.prepare('SELECT * FROM comments WHERE id = ?').bind(int(id)).first();
  if (!c || (c.user_id !== u.id && !['admin', 'staff'].includes(u.role))) return fail('forbidden', 403);
  await db.prepare("UPDATE comments SET status = 'deleted' WHERE id = ?").bind(c.id).run();
  await db.prepare("UPDATE posts SET comment_count = (SELECT COUNT(*) FROM comments WHERE post_id = ? AND status = 'visible') WHERE id = ?").bind(c.post_id, c.post_id).run();
  return json({ ok: true });
}

async function todak(ctx, { id }) {
  const db = ctx.env.DB;
  const u = await requireUser(ctx);
  const p = await db.prepare("SELECT id, user_id, title, todak_count FROM posts WHERE id = ? AND status = 'visible'").bind(int(id)).first();
  if (!p) return fail('not_found', 404);
  if (p.user_id === u.id) return fail('own_post');
  const had = await db.prepare('SELECT 1 FROM todaks WHERE post_id = ? AND user_id = ?').bind(p.id, u.id).first();
  if (had) {
    await db.prepare('DELETE FROM todaks WHERE post_id = ? AND user_id = ?').bind(p.id, u.id).run();
  } else {
    await db.prepare('INSERT INTO todaks (post_id, user_id, created_at) VALUES (?,?,?)').bind(p.id, u.id, Date.now()).run();
  }
  const cnt = await db.prepare('SELECT COUNT(*) AS n FROM todaks WHERE post_id = ?').bind(p.id).first();
  await db.prepare('UPDATE posts SET todak_count = ? WHERE id = ?').bind(cnt.n, p.id).run();
  let reward = null;
  if (!had) {
    const awards = [await award(db, u.id, 'todak_give', { ref: p.id })];
    const got = await award(db, p.user_id, 'todak_get', { ref: `${p.id}:${u.id}` });
    if (got.points) await rewardOf(db, p.user_id, [got]);
    if ([1, 10, 20, 50].includes(cnt.n)) await notify(db, p.user_id, 'todak', `'${(p.title || '내 한 줄').slice(0, 20)}'에 토닥이 ${cnt.n}개 모였어요`, `/community/post/?id=${p.id}`);
    reward = await rewardOf(db, u.id, awards);
  }
  return json({ ok: true, on: !had, count: cnt.n, reward });
}

async function report(ctx) {
  const db = ctx.env.DB;
  const u = await requireUser(ctx);
  const b = await readJson(ctx.request);
  if (!['post', 'comment'].includes(b.type)) return fail('bad_type');
  const reason = clip(b.reason, 200) || '기타';
  await db.prepare('INSERT INTO reports (target_type, target_id, user_id, reason, created_at) VALUES (?,?,?,?,?)').bind(b.type, int(b.id), u.id, reason, Date.now()).run();
  return json({ ok: true });
}

const withDb = (fn) => async (ctx, p) => { await ready(ctx.env); return fn(ctx, p); };

export const onRequest = (ctx) => route(ctx, [
  ['GET', 'boards', withDb(boards)],
  ['GET', 'posts', withDb(list)],
  ['POST', 'posts', withDb(create)],
  ['GET', 'posts/:id', withDb(detail)],
  ['POST', 'posts/:id', withDb(update)],
  ['POST', 'posts/:id/delete', withDb(remove)],
  ['POST', 'posts/:id/comments', withDb(comment)],
  ['POST', 'posts/:id/todak', withDb(todak)],
  ['POST', 'comments/:id/delete', withDb(removeComment)],
  ['POST', 'report', withDb(report)],
]);
