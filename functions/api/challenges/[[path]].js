// 챌린지: 목록, 참여, 오늘 인증
import { route, json, fail, int, kst } from '../../../server/util.js';
import { ready } from '../../../server/schema.js';
import { currentUser, requireUser } from '../../../server/auth.js';
import { rewardOf } from '../../../server/game.js';
import { logChallengeDay } from '../../../server/challenge.js';

async function list(ctx) {
  const db = ctx.env.DB;
  const rows = (await db.prepare(`SELECT c.*, (SELECT COUNT(*) FROM challenge_joins j WHERE j.challenge_id = c.id) AS joined,
    (SELECT COUNT(*) FROM challenge_joins j WHERE j.challenge_id = c.id AND j.completed_at IS NOT NULL) AS finished,
    (SELECT COUNT(*) FROM challenge_logs l WHERE l.challenge_id = c.id AND l.day = ?) AS today
    FROM challenges c WHERE c.status = 'open' ORDER BY c.sort`).bind(kst().day).all()).results;
  const u = await currentUser(ctx);
  let mine = {};
  if (u) {
    const j = (await db.prepare('SELECT challenge_id, days_done, last_day, completed_at FROM challenge_joins WHERE user_id = ?').bind(u.id).all()).results;
    mine = Object.fromEntries(j.map((x) => [x.challenge_id, x]));
  }
  return json({ ok: true, today: kst().day, items: rows.map((c) => ({ ...c, mine: mine[c.id] || null })) });
}

async function join(ctx, { id }) {
  const db = ctx.env.DB;
  const u = await requireUser(ctx);
  const c = await db.prepare("SELECT * FROM challenges WHERE id = ? AND status = 'open'").bind(int(id)).first();
  if (!c) return fail('not_found', 404);
  const active = await db.prepare('SELECT COUNT(*) AS n FROM challenge_joins WHERE user_id = ? AND completed_at IS NULL').bind(u.id).first();
  if (active.n >= 4) return fail('too_many_challenges');
  const r = await db.prepare('INSERT OR IGNORE INTO challenge_joins (user_id, challenge_id, joined_at) VALUES (?,?,?)').bind(u.id, c.id, Date.now()).run();
  return json({ ok: true, joined: !!r.meta.changes });
}

async function check(ctx, { id }) {
  const db = ctx.env.DB;
  const u = await requireUser(ctx);
  const c = await db.prepare("SELECT * FROM challenges WHERE id = ? AND status = 'open'").bind(int(id)).first();
  if (!c) return fail('not_found', 404);
  if (c.slug === 'weather-21') return fail('auto_challenge');
  const r = await logChallengeDay(db, u.id, c);
  if (r.error) return fail(r.error);
  const reward = await rewardOf(db, u.id, r.awards);
  return json({ ok: true, done: r.done, completed: r.completed, reward });
}

async function leave(ctx, { id }) {
  const u = await requireUser(ctx);
  await ctx.env.DB.prepare('DELETE FROM challenge_joins WHERE user_id = ? AND challenge_id = ? AND completed_at IS NULL').bind(u.id, int(id)).run();
  return json({ ok: true });
}

const withDb = (fn) => async (ctx, p) => { await ready(ctx.env); return fn(ctx, p); };

export const onRequest = (ctx) => route(ctx, [
  ['GET', '', withDb(list)],
  ['POST', ':id/join', withDb(join)],
  ['POST', ':id/check', withDb(check)],
  ['POST', ':id/leave', withDb(leave)],
]);
