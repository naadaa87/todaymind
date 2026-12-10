// 홈 화면에 필요한 정보를 한 번에
import { json, kst, weekStart, dayStartTs } from '../../server/util.js';
import { ready, fillRecurring } from '../../server/schema.js';
import { publicUser, anonUser } from '../../server/auth.js';

export async function onRequestGet(ctx) {
  await ready(ctx.env);
  const db = ctx.env.DB;
  await fillRecurring(db);
  const { day, iso } = kst();
  const since = dayStartTs(weekStart(day));
  const AUTH = 'u.id AS uid, u.nickname, u.avatar, u.points, u.role, u.status AS ustatus';
  const r = await db.batch([
    db.prepare(`SELECT s.id AS session_id, s.starts_at, COALESCE(s.capacity, c.capacity) AS cap,
      COALESCE((SELECT SUM(b.people) FROM bookings b WHERE b.session_id = s.id AND b.status IN ('requested','confirmed','attended')),0) AS taken,
      c.id, c.title, c.kind, c.category, c.emoji, c.color, c.area, c.price, c.duration, c.lang, c.unit, c.team_size
      FROM class_sessions s JOIN classes c ON c.id = s.class_id WHERE s.status = 'open' AND c.status = 'open' AND s.starts_at > ? ORDER BY s.starts_at LIMIT 8`).bind(iso),
    db.prepare(`SELECT p.id, p.board, p.title, p.anon, substr(p.body,1,90) AS snippet, p.todak_count, p.comment_count, p.created_at, ${AUTH}
      FROM posts p JOIN users u ON u.id = p.user_id WHERE p.status = 'visible' AND p.board NOT IN ('notice','line','diary') ORDER BY p.id DESC LIMIT 5`),
    db.prepare(`SELECT p.id, p.board, p.body, p.anon, p.todak_count, p.created_at, ${AUTH} FROM posts p JOIN users u ON u.id = p.user_id
      WHERE p.status = 'visible' AND p.board IN ('line','diary') ORDER BY p.id DESC LIMIT 8`),
    db.prepare(`SELECT u.id, u.nickname, u.avatar, u.points, u.role, SUM(l.points) AS v FROM points_ledger l JOIN users u ON u.id = l.user_id
      WHERE u.status = 'active' AND u.rank_public = 1 AND u.provider != 'system' AND l.created_at >= ? GROUP BY u.id ORDER BY v DESC LIMIT 5`).bind(since),
    db.prepare("SELECT id, title FROM posts WHERE board = 'notice' AND status = 'visible' ORDER BY pinned DESC, id DESC LIMIT 1"),
    db.prepare(`SELECT c.id, c.title, c.emoji, c.color, c.days, c.points, (SELECT COUNT(*) FROM challenge_joins j WHERE j.challenge_id = c.id) AS joined
      FROM challenges c WHERE c.status = 'open' ORDER BY c.sort LIMIT 6`),
    db.prepare('SELECT weather, COUNT(*) AS n FROM checkins WHERE day = ? GROUP BY weather').bind(day),
    db.prepare("SELECT COUNT(*) AS n FROM activities WHERE day = ? AND type = 'breath'").bind(day),
    db.prepare("SELECT COUNT(*) AS n FROM users WHERE status = 'active' AND provider != 'system'"),
    db.prepare("SELECT COUNT(*) AS n FROM activities WHERE day = ? AND type = 'meditate'").bind(day),
    db.prepare("SELECT (SELECT COUNT(*) FROM letters WHERE created_at >= ?) AS letters, (SELECT COUNT(*) FROM postits WHERE status = 'visible') AS postits, (SELECT COUNT(*) FROM capsule_pulls) AS pulls, (SELECT COUNT(*) FROM pairs WHERE done_at IS NOT NULL) AS pairs, (SELECT COUNT(*) FROM arts WHERE status = 'visible') AS arts").bind(dayStartTs(day)),
  ]);
  const au = (x) => (x.anon ? anonUser(x.uid, x.id, true) : x.ustatus === 'deleted' || !x.nickname ? { nickname: '떠난 회원', avatar: { emoji: '🍂', color: 'sand' }, levelIcon: '🌰' } : publicUser({ id: x.uid, nickname: x.nickname, avatar: x.avatar, points: x.points, role: x.role }));
  const weather = r[6].results;
  const checkins = weather.reduce((s, w) => s + w.n, 0);
  return json({
    ok: true, day,
    sessions: r[0].results.map((s) => ({ ...s, left: Math.max(0, s.cap - s.taken) })),
    posts: r[1].results.map((p) => ({ id: p.id, board: p.board, title: p.title, snippet: p.snippet, todak: p.todak_count, comments: p.comment_count, createdAt: p.created_at, author: au(p) })),
    lines: r[2].results.map((p) => ({ id: p.id, board: p.board, body: p.body, todak: p.todak_count, createdAt: p.created_at, author: au(p) })),
    ranking: r[3].results.map((x, i) => ({ rank: i + 1, value: x.v, user: publicUser(x) })),
    notice: r[4].results[0] || null,
    challenges: r[5].results,
    pulse: { checkins, weather: checkins >= 5 ? weather : null, breaths: r[7].results[0].n, members: r[8].results[0].n, meditates: r[9].results[0].n },
    lounge: r[10].results[0],
  });
}
