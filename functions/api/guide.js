// 등급·포인트·뱃지 안내 (공개)
import { json } from '../../server/util.js';
import { ready } from '../../server/schema.js';
import { LEVELS, RULES, BADGES } from '../../server/game.js';

export async function onRequestGet(ctx) {
  await ready(ctx.env);
  const db = ctx.env.DB;
  const counts = (await db.prepare('SELECT badge_id, COUNT(*) AS n FROM badges_earned GROUP BY badge_id').all()).results;
  const members = await db.prepare("SELECT COUNT(*) AS n FROM users WHERE status = 'active' AND provider != 'system'").first();
  const levels = (await db.prepare("SELECT level, COUNT(*) AS n FROM users WHERE status = 'active' AND provider != 'system' GROUP BY level").all()).results;
  const c = Object.fromEntries(counts.map((x) => [x.badge_id, x.n]));
  const lv = Object.fromEntries(levels.map((x) => [x.level, x.n]));
  return json({
    ok: true,
    levels: LEVELS.map((l) => ({ ...l, members: lv[l.lv] || 0 })),
    rules: Object.entries(RULES).filter(([k, r]) => k !== 'admin').map(([k, r]) => ({ action: k, ...r })),
    badges: BADGES.map((b) => ({ id: b.id, group: b.group, icon: b.icon, name: b.name, desc: b.desc, owners: c[b.id] || 0 })),
    members: members.n,
  });
}
