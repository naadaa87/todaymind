// 오늘의 쉼: 마음 날씨(체크인), 호흡·소리·카드·테스트 기록, 오늘의 하늘
import { route, json, fail, readJson, clip, int, kst, addDays, hasCrisisWords } from '../../../server/util.js';
import { ready } from '../../../server/schema.js';
import { currentUser, requireUser } from '../../../server/auth.js';
import { award, rewardOf } from '../../../server/game.js';
import { logChallengeDay } from '../../../server/challenge.js';
import MED from '../../../public/assets/data/meditations.json';

const MED_LEN = Object.fromEntries(MED.items.map((m) => [m.id, m.min * 60]));

export const WEATHERS = { sunny: 5, partly: 4, fog: 3, cloudy: 3, rain: 2, storm: 1 };
const TAGS = ['잘 잤어요', '피곤해요', '긴장돼요', '설레요', '외로워요', '화가 나요', '고마워요', '무기력해요', '바빠요', '평온해요', '불안해요', '뿌듯해요'];
const TYPES = ['moon', 'sound', 'wind', 'chat', 'hand', 'forest'];

async function checkin(ctx) {
  const db = ctx.env.DB;
  const u = await requireUser(ctx);
  const b = await readJson(ctx.request);
  if (!(b.weather in WEATHERS)) return fail('weather_required');
  const energy = int(b.energy, 3, 1, 5);
  const tags = Array.isArray(b.tags) ? b.tags.filter((t) => TAGS.includes(t)).slice(0, 5) : [];
  const memo = clip(b.memo, 140);
  const { day, hour } = kst();
  const existing = await db.prepare('SELECT id FROM checkins WHERE user_id = ? AND day = ?').bind(u.id, day).first();
  if (existing) {
    await db.prepare('UPDATE checkins SET weather = ?, energy = ?, tags = ?, memo = ? WHERE id = ?').bind(b.weather, energy, JSON.stringify(tags), memo, existing.id).run();
  } else {
    await db.prepare('INSERT INTO checkins (user_id, day, weather, energy, tags, memo, created_at) VALUES (?,?,?,?,?,?,?)').bind(u.id, day, b.weather, energy, JSON.stringify(tags), memo, Date.now()).run();
  }
  const awards = [];
  let streak = u.streak;
  if (!existing) {
    streak = u.last_checkin === addDays(day, -1) ? u.streak + 1 : 1;
    await db.prepare('UPDATE users SET streak = ?, best_streak = MAX(best_streak, ?), last_checkin = ? WHERE id = ?').bind(streak, streak, day, u.id).run();
    awards.push(await award(db, u.id, 'checkin'));
    if (streak % 30 === 0) awards.push(await award(db, u.id, 'streak30', { ref: day }));
    else if (streak % 7 === 0) awards.push(await award(db, u.id, 'streak7', { ref: day }));
    const wc = await db.prepare("SELECT * FROM challenges WHERE slug = 'weather-21'").first();
    if (wc) {
      const r = await logChallengeDay(db, u.id, wc);
      if (r.awards) awards.push(...r.awards);
    }
  }
  // 힘든 날이 이어지는지 확인
  const hard = await db.prepare("SELECT COUNT(*) AS n FROM checkins WHERE user_id = ? AND day >= ? AND weather IN ('storm','rain')").bind(u.id, addDays(day, -6)).first();
  const help = hasCrisisWords(memo || '') || (b.weather === 'storm' && hard.n >= 3);
  const reward = await rewardOf(db, u.id, awards);
  return json({ ok: true, day, streak, updated: !!existing, help, reward, hour });
}

async function todayCheckin(ctx) {
  const u = await currentUser(ctx);
  if (!u || u.status !== 'active') return json({ ok: true, item: null });
  const row = await ctx.env.DB.prepare('SELECT day, weather, energy, tags, memo FROM checkins WHERE user_id = ? AND day = ?').bind(u.id, kst().day).first();
  return json({ ok: true, item: row ? { ...row, tags: JSON.parse(row.tags || '[]') } : null, streak: u.streak });
}

async function activity(ctx) {
  const db = ctx.env.DB;
  const u = await requireUser(ctx);
  const b = await readJson(ctx.request);
  const { day, hour } = kst();
  const type = b.type;
  let value = null, action = null;
  if (type === 'breath') {
    const sec = int(b.value, 0, 0, 3600);
    if (sec < 50) return fail('too_short');
    value = String(sec); action = 'breath';
  } else if (type === 'sound') {
    const sec = int(b.value, 0, 0, 7200);
    if (sec < 600) return fail('too_short');
    value = String(sec); action = 'sound';
  } else if (type === 'card') {
    value = String(int(b.value, 0, 0, 999)); action = 'card';
  } else if (type === 'test') {
    if (!TYPES.includes(b.value)) return fail('bad_type');
    value = b.value; action = 'test';
    await db.prepare('UPDATE users SET rest_type = ? WHERE id = ?').bind(value, u.id).run();
  } else if (type === 'meditate') {
    // value: 명상 id 또는 'timer', sec: 실제로 들은 시간(초)
    const id = String(b.value || '');
    const sec = int(b.sec, 0, 0, 7200);
    const full = id === 'timer' ? 0 : MED_LEN[id];
    if (id !== 'timer' && !full) return fail('bad_type');
    const need = id === 'timer' ? 120 : Math.min(full * 0.6, 240);
    if (sec < need) return fail('too_short');
    value = `${id}|${sec}`; action = 'meditate';
  } else return fail('bad_type');
  // 같은 종류는 잠깐 사이에 두 번 기록하지 않음
  const recent = await db.prepare('SELECT 1 FROM activities WHERE user_id = ? AND type = ? AND created_at > ?').bind(u.id, type, Date.now() - (type === 'card' ? 2000 : 45000)).first();
  if (recent) return json({ ok: true, reward: null });
  await db.prepare('INSERT INTO activities (user_id, type, value, day, hour, created_at) VALUES (?,?,?,?,?,?)').bind(u.id, type, value, day, hour, Date.now()).run();
  const awards = [await award(db, u.id, action)];
  if (type === 'meditate') {
    const ch = await db.prepare("SELECT * FROM challenges WHERE slug = 'meditate-7' AND status = 'open'").first();
    if (ch) { const r = await logChallengeDay(db, u.id, ch); if (r.awards) awards.push(...r.awards); }
  }
  const reward = await rewardOf(db, u.id, awards);
  return json({ ok: true, reward });
}

async function pulse(ctx) {
  const db = ctx.env.DB;
  const { day } = kst();
  const r = await db.batch([
    db.prepare('SELECT weather, COUNT(*) AS n FROM checkins WHERE day = ? GROUP BY weather').bind(day),
    db.prepare("SELECT type, COUNT(*) AS n, COUNT(DISTINCT user_id) AS u FROM activities WHERE day = ? GROUP BY type").bind(day),
    db.prepare("SELECT COUNT(DISTINCT user_id) AS n FROM points_ledger WHERE day = ? AND action != 'attend'").bind(day),
  ]);
  const weather = r[0].results;
  const total = weather.reduce((s, w) => s + w.n, 0);
  const acts = Object.fromEntries(r[1].results.map((a) => [a.type, a.n]));
  return json({ ok: true, day, checkins: total, weather: total >= 5 ? weather : null, breaths: acts.breath || 0, meditates: acts.meditate || 0, sounds: acts.sound || 0, cards: acts.card || 0, active: r[2].results[0].n });
}

const withDb = (fn) => async (ctx, p) => { await ready(ctx.env); return fn(ctx, p); };

export const onRequest = (ctx) => route(ctx, [
  ['POST', 'checkin', withDb(checkin)],
  ['GET', 'checkin', withDb(todayCheckin)],
  ['POST', 'activity', withDb(activity)],
  ['GET', 'pulse', withDb(pulse)],
]);
