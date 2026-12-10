// 랭킹: 기간(주간·월간·전체) × 종류(마음씨·토닥·기록·이야기)
import { json, kst, weekStart, monthStart, dayStartTs } from '../../server/util.js';
import { ready } from '../../server/schema.js';
import { currentUser, publicUser } from '../../server/auth.js';

const KINDS = {
  points: { label: '마음씨', unit: '점' },
  todak: { label: '응원왕', unit: '번 토닥' },
  checkin: { label: '기록왕', unit: '일 기록' },
  meditate: { label: '명상가', unit: '번 명상' },
  story: { label: '이야기꾼', unit: '개 글·댓글' },
};

function sqlFor(kind, period, since) {
  const pub = "u.status = 'active' AND u.rank_public = 1 AND u.provider != 'system'";
  if (kind === 'points') {
    if (period === 'all') return [`SELECT u.id, u.nickname, u.avatar, u.points, u.role, u.points AS v FROM users u WHERE ${pub} AND u.points > 0`, []];
    return [`SELECT u.id, u.nickname, u.avatar, u.points, u.role, SUM(l.points) AS v FROM points_ledger l JOIN users u ON u.id = l.user_id WHERE ${pub} AND l.created_at >= ? GROUP BY u.id HAVING v > 0`, [since]];
  }
  if (kind === 'todak') return [`SELECT u.id, u.nickname, u.avatar, u.points, u.role, COUNT(*) AS v FROM todaks t JOIN users u ON u.id = t.user_id WHERE ${pub} AND t.created_at >= ? GROUP BY u.id`, [since]];
  if (kind === 'meditate') return [`SELECT u.id, u.nickname, u.avatar, u.points, u.role, COUNT(*) AS v FROM activities a JOIN users u ON u.id = a.user_id WHERE ${pub} AND a.type = 'meditate' AND a.created_at >= ? GROUP BY u.id`, [since]];
  if (kind === 'checkin') return [`SELECT u.id, u.nickname, u.avatar, u.points, u.role, COUNT(*) AS v FROM checkins c JOIN users u ON u.id = c.user_id WHERE ${pub} AND c.created_at >= ? GROUP BY u.id`, [since]];
  return [`SELECT u.id, u.nickname, u.avatar, u.points, u.role, SUM(n) AS v FROM (
      SELECT user_id, COUNT(*) AS n FROM posts WHERE status = 'visible' AND board != 'notice' AND anon = 0 AND created_at >= ? GROUP BY user_id
      UNION ALL SELECT user_id, COUNT(*) AS n FROM comments WHERE status = 'visible' AND anon = 0 AND created_at >= ? GROUP BY user_id
    ) x JOIN users u ON u.id = x.user_id WHERE ${pub} GROUP BY u.id`, [since, since]];
}

export async function onRequestGet(ctx) {
  await ready(ctx.env);
  const db = ctx.env.DB;
  const p = new URL(ctx.request.url).searchParams;
  const kind = KINDS[p.get('kind')] ? p.get('kind') : 'points';
  const period = ['week', 'month', 'all'].includes(p.get('period')) ? p.get('period') : 'week';
  const t = kst().day;
  const fromDay = period === 'week' ? weekStart(t) : period === 'month' ? monthStart(t) : '2020-01-01';
  const since = dayStartTs(fromDay);
  const [sql, vals] = sqlFor(kind, period, since);
  const rows = (await db.prepare(`SELECT * FROM (${sql}) ORDER BY v DESC, id ASC LIMIT 50`).bind(...vals).all()).results;
  let prevRank = 0, prevV = null;
  const items = rows.map((r, i) => {
    const rank = r.v === prevV ? prevRank : i + 1;
    prevRank = rank; prevV = r.v;
    return { rank, value: r.v, user: publicUser(r) };
  });
  const me = await currentUser(ctx);
  let mine = null;
  if (me && me.status === 'active') {
    const [s2, v2] = sqlFor(kind, period, since);
    const all = (await db.prepare(`SELECT id, v FROM (${s2.replace(" AND u.rank_public = 1", '')}) ORDER BY v DESC`).bind(...v2).all()).results;
    const idx = all.findIndex((r) => r.id === me.id);
    mine = { rank: idx >= 0 ? all.filter((r) => r.v > all[idx].v).length + 1 : null, value: idx >= 0 ? all[idx].v : 0, of: all.length, hidden: !me.rank_public };
  }
  return json({ ok: true, kind, period, from: fromDay, to: t, unit: KINDS[kind].unit, label: KINDS[kind].label, items, me: mine });
}

