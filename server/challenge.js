// 챌린지 인증 공용 로직
import { kst } from './util.js';
import { award, notify } from './game.js';

export async function logChallengeDay(db, userId, challenge) {
  const { day } = kst();
  const j = await db.prepare('SELECT * FROM challenge_joins WHERE user_id = ? AND challenge_id = ?').bind(userId, challenge.id).first();
  if (!j) return { error: 'not_joined' };
  if (j.completed_at) return { error: 'already_done' };
  const ins = await db.prepare('INSERT OR IGNORE INTO challenge_logs (user_id, challenge_id, day, created_at) VALUES (?,?,?,?)').bind(userId, challenge.id, day, Date.now()).run();
  if (!ins.meta.changes) return { error: 'already_today' };
  const done = j.days_done + 1;
  const completed = done >= challenge.days;
  await db.prepare('UPDATE challenge_joins SET days_done = ?, last_day = ?, completed_at = ? WHERE user_id = ? AND challenge_id = ?')
    .bind(done, day, completed ? Date.now() : null, userId, challenge.id).run();
  const awards = [await award(db, userId, 'ch_day', { ref: `${challenge.id}:${day}` })];
  if (completed) {
    awards.push(await award(db, userId, 'ch_done', { ref: challenge.id, points: challenge.points, label: `'${challenge.title}' 완주` }));
    await notify(db, userId, 'challenge', `${challenge.emoji} '${challenge.title}' 챌린지를 완주했어요!`, '/challenges/');
  }
  return { done, completed, awards };
}
