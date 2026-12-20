// 관리자 API: 로그인, KPI, 예약·클래스·회원·게시판·문의·설정 관리
import { route, json, fail, readJson, clip, int, kst, addDays, validDay, daysBetween, dayStartTs, SQL_DAY, setCookie, hashPassword, randomCode, randomToken, sha256, getCookie } from '../../../server/util.js';
import { ready, getSetting, setSetting, fillRecurring } from '../../../server/schema.js';
import { requireAdmin, adminOf, checkAdminPassword, ADMIN_COOKIE, publicUser, oauthConfig } from '../../../server/auth.js';
import { award, notify, checkBadges, LEVELS, BADGES, RULES, levelOf } from '../../../server/game.js';
import { SITE, indexNow, seoSettings, clearSeoCache, apexLive, INDEXNOW_KEY } from '../../../server/seo.js';

const DB = (ctx) => ctx.env.DB;
async function all(db, sql, ...b) { return (await db.prepare(sql).bind(...b).all()).results; }
async function one(db, sql, ...b) { return (await db.prepare(sql).bind(...b).first()) || {}; }

function range(ctx) {
  const p = new URL(ctx.request.url).searchParams;
  const t = kst().day;
  let to = validDay(p.get('to')) ? p.get('to') : t;
  let from = validDay(p.get('from')) ? p.get('from') : addDays(to, -27);
  if (from > to) [from, to] = [to, from];
  const n = Math.min(daysBetween(from, to), 400);
  from = addDays(to, -(n - 1));
  const pto = addDays(from, -1), pfrom = addDays(pto, -(n - 1));
  return { from, to, n, pfrom, pto, ts: [dayStartTs(from), dayStartTs(addDays(to, 1))], pts: [dayStartTs(pfrom), dayStartTs(addDays(pto, 1))] };
}
function days(from, to) { const out = []; for (let d = from; d <= to; d = addDays(d, 1)) out.push(d); return out; }
function series(rows, from, to, key = 'v') { const m = Object.fromEntries(rows.map((r) => [r.day, r[key]])); return days(from, to).map((d) => m[d] || 0); }
const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0);

// ───────── 인증 ─────────
async function status(ctx) {
  const a = await adminOf(ctx);
  return json({ ok: true, loggedIn: !!a, role: a && a.role, via: a && a.via, nickname: a && a.nickname, passwordSet: !!ctx.env.ADMIN_PASSWORD });
}
async function login(ctx) {
  const b = await readJson(ctx.request);
  if (!ctx.env.ADMIN_PASSWORD) return fail('password_not_set');
  const key = 'admin_fail';
  const f = (await getSetting(DB(ctx), key, { n: 0, until: 0 })) || { n: 0, until: 0 };
  if (f.until > Date.now()) return fail('locked', 429);
  if (!checkAdminPassword(ctx.env, b.password)) {
    const n = f.n + 1;
    await setSetting(DB(ctx), key, { n: n >= 8 ? 0 : n, until: n >= 8 ? Date.now() + 15 * 60e3 : 0 });
    return fail('wrong_password', 401);
  }
  await setSetting(DB(ctx), key, { n: 0, until: 0 });
  const token = randomToken(32);
  await DB(ctx).prepare("INSERT INTO sessions (token_hash, user_id, kind, created_at, expires_at) VALUES (?, 0, 'admin', ?, ?)").bind(await sha256(token), Date.now(), Date.now() + 7 * 864e5).run();
  return json({ ok: true }, 200, { 'set-cookie': setCookie(ADMIN_COOKIE, token, { maxAge: 7 * 86400, path: '/api/admin', sameSite: 'Strict' }) });
}
async function logout(ctx) {
  const tok = getCookie(ctx.request, ADMIN_COOKIE);
  if (tok) await DB(ctx).prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(tok)).run();
  return json({ ok: true }, 200, { 'set-cookie': setCookie(ADMIN_COOKIE, '', { maxAge: 0, path: '/api/admin', sameSite: 'Strict' }) });
}

// ───────── KPI 계산 ─────────
async function trafficCards(db, from, to) {
  const r = await one(db, `SELECT COUNT(DISTINCT vid) AS visitors, COUNT(DISTINCT sid) AS sessions, COUNT(*) AS pageviews,
    COUNT(DISTINCT CASE WHEN new_visitor = 1 THEN vid END) AS newv FROM events WHERE type = 'pageview' AND day BETWEEN ? AND ?`, from, to);
  const e = await one(db, `SELECT COALESCE(SUM(value),0) AS secs FROM events WHERE type = 'ping' AND day BETWEEN ? AND ?`, from, to);
  const b = await one(db, `SELECT COUNT(*) AS n FROM (SELECT sid, COUNT(*) AS pv FROM events WHERE type = 'pageview' AND day BETWEEN ? AND ? GROUP BY sid) x
    WHERE pv = 1 AND COALESCE((SELECT SUM(value) FROM events p WHERE p.sid = x.sid AND p.type = 'ping'),0) < 10`, from, to);
  return { visitors: r.visitors || 0, sessions: r.sessions || 0, pageviews: r.pageviews || 0, newVisitors: r.newv || 0,
    pagesPerSession: r.sessions ? Math.round((r.pageviews / r.sessions) * 10) / 10 : 0, avgEngage: r.sessions ? Math.round(e.secs / r.sessions) : 0, bounce: pct(b.n || 0, r.sessions || 0) };
}
async function bizCards(db, ts) {
  const [a, b] = ts;
  const r = await db.batch([
    db.prepare("SELECT COUNT(*) AS n FROM users WHERE created_at >= ? AND created_at < ? AND provider != 'system' AND status != 'pending'").bind(a, b),
    db.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(people),0) AS p FROM bookings WHERE created_at >= ? AND created_at < ?").bind(a, b),
    db.prepare("SELECT COUNT(*) AS n FROM bookings WHERE created_at >= ? AND created_at < ? AND status IN ('confirmed','attended')").bind(a, b),
    db.prepare("SELECT COUNT(*) AS n FROM bookings b JOIN class_sessions s ON s.id = b.session_id WHERE b.status = 'attended' AND s.starts_at >= ? AND s.starts_at < ?").bind(kst(a).iso, kst(b).iso),
    db.prepare("SELECT COUNT(DISTINCT user_id) AS n FROM points_ledger WHERE created_at >= ? AND created_at < ?").bind(a, b),
    db.prepare("SELECT COUNT(*) AS n FROM posts WHERE created_at >= ? AND created_at < ? AND board != 'notice'").bind(a, b),
    db.prepare("SELECT COUNT(*) AS n FROM comments WHERE created_at >= ? AND created_at < ?").bind(a, b),
    db.prepare("SELECT COUNT(*) AS n FROM checkins WHERE created_at >= ? AND created_at < ?").bind(a, b),
    db.prepare("SELECT COUNT(*) AS n FROM forms WHERE created_at >= ? AND created_at < ?").bind(a, b),
    db.prepare("SELECT COUNT(*) AS n FROM challenge_joins WHERE completed_at >= ? AND completed_at < ?").bind(a, b),
    db.prepare("SELECT COUNT(*) AS n FROM activities WHERE created_at >= ? AND created_at < ? AND type = 'breath'").bind(a, b),
    db.prepare("SELECT COUNT(*) AS n FROM activities WHERE created_at >= ? AND created_at < ? AND type = 'meditate'").bind(a, b),
    db.prepare('SELECT COUNT(*) AS n FROM letters WHERE created_at >= ? AND created_at < ?').bind(a, b),
    db.prepare('SELECT COUNT(*) AS n FROM pairs WHERE done_at >= ? AND done_at < ?').bind(a, b),
  ]);
  const n = (i, k = 'n') => r[i].results[0][k] || 0;
  return { signups: n(0), bookings: n(1), bookingPeople: n(1, 'p'), confirmed: n(2), attended: n(3), activeMembers: n(4), posts: n(5), comments: n(6), checkins: n(7), forms: n(8), challengeDone: n(9), breaths: n(10), meditates: n(11), letters: n(12), pairs: n(13) };
}

async function overview(ctx) {
  const db = DB(ctx), R = range(ctx);
  const [cur, prev, bc, bp] = [await trafficCards(db, R.from, R.to), await trafficCards(db, R.pfrom, R.pto), await bizCards(db, R.ts), await bizCards(db, R.pts)];
  const c = { ...cur, ...bc, signupRate: pct(bc.signups, cur.visitors), bookingRate: pct(bc.bookings, cur.visitors) };
  const p = { ...prev, ...bp, signupRate: pct(bp.signups, prev.visitors), bookingRate: pct(bp.bookings, prev.visitors) };
  const [a, b] = R.ts;
  const s = await db.batch([
    db.prepare("SELECT day, COUNT(DISTINCT vid) AS v, COUNT(*) AS pv FROM events WHERE type = 'pageview' AND day BETWEEN ? AND ? GROUP BY day").bind(R.from, R.to),
    db.prepare(`SELECT ${SQL_DAY('created_at')} AS day, COUNT(*) AS v FROM users WHERE created_at >= ? AND created_at < ? AND provider != 'system' AND status != 'pending' GROUP BY day`).bind(a, b),
    db.prepare(`SELECT ${SQL_DAY('created_at')} AS day, COUNT(*) AS v FROM bookings WHERE created_at >= ? AND created_at < ? GROUP BY day`).bind(a, b),
    db.prepare(`SELECT day, COUNT(DISTINCT user_id) AS v FROM points_ledger WHERE day BETWEEN ? AND ? GROUP BY day`).bind(R.from, R.to),
  ]);
  const fun = await db.batch([
    db.prepare("SELECT COUNT(DISTINCT vid) AS n FROM events WHERE type = 'pageview' AND day BETWEEN ? AND ?").bind(R.from, R.to),
    db.prepare("SELECT COUNT(DISTINCT vid) AS n FROM events WHERE type = 'pageview' AND path LIKE '/classes/%' AND day BETWEEN ? AND ?").bind(R.from, R.to),
    db.prepare("SELECT COUNT(DISTINCT vid) AS n FROM events WHERE type = 'booking_open' AND day BETWEEN ? AND ?").bind(R.from, R.to),
    db.prepare('SELECT COUNT(DISTINCT user_id) AS n FROM bookings WHERE created_at >= ? AND created_at < ?').bind(a, b),
  ]);
  const t = kst().day;
  const live = await db.batch([
    db.prepare("SELECT COUNT(DISTINCT vid) AS v, COUNT(*) AS pv FROM events WHERE type = 'pageview' AND day = ?").bind(t),
    db.prepare("SELECT COUNT(DISTINCT sid) AS n FROM events WHERE ts > ?").bind(Date.now() - 5 * 60e3),
    db.prepare("SELECT COUNT(*) AS n FROM bookings WHERE status = 'requested'"),
    db.prepare("SELECT COUNT(*) AS n FROM forms WHERE status = 'new'"),
    db.prepare("SELECT COUNT(*) AS n FROM reports WHERE status = 'open'"),
    db.prepare("SELECT (SELECT COUNT(*) FROM posts WHERE flagged = 1 AND status = 'visible') + (SELECT COUNT(*) FROM comments WHERE flagged = 1 AND status = 'visible') + (SELECT COUNT(*) FROM postits WHERE status = 'review') AS n"),
    db.prepare("SELECT COUNT(*) AS n FROM users WHERE created_at >= ? AND provider != 'system' AND status != 'pending'").bind(dayStartTs(t)),
    db.prepare("SELECT COUNT(*) AS n FROM bookings WHERE created_at >= ?").bind(dayStartTs(t)),
  ]);
  const L = (i, k = 'n') => live[i].results[0][k] || 0;
  return json({
    ok: true, range: R, cur: c, prev: p,
    series: { days: days(R.from, R.to), visitors: series(s[0].results, R.from, R.to), pageviews: series(s[0].results, R.from, R.to, 'pv'), signups: series(s[1].results, R.from, R.to), bookings: series(s[2].results, R.from, R.to), active: series(s[3].results, R.from, R.to) },
    funnel: [{ label: '방문자', n: fun[0].results[0].n }, { label: '클래스 조회', n: fun[1].results[0].n }, { label: '예약 창 열기', n: fun[2].results[0].n }, { label: '예약 신청', n: fun[3].results[0].n }],
    today: { visitors: L(0, 'v'), pageviews: L(0, 'pv'), liveSessions: L(1), signups: L(6), bookings: L(7) },
    todo: { bookings: L(2), forms: L(3), reports: L(4), flagged: L(5) },
  });
}

async function traffic(ctx) {
  const db = DB(ctx), R = range(ctx);
  const r = await db.batch([
    db.prepare("SELECT day, COUNT(DISTINCT vid) AS v, COUNT(DISTINCT sid) AS s, COUNT(*) AS pv, COUNT(DISTINCT CASE WHEN new_visitor = 1 THEN vid END) AS nv FROM events WHERE type = 'pageview' AND day BETWEEN ? AND ? GROUP BY day").bind(R.from, R.to),
    db.prepare("SELECT device AS k, COUNT(DISTINCT vid) AS n FROM events WHERE type = 'pageview' AND day BETWEEN ? AND ? GROUP BY device ORDER BY n DESC").bind(R.from, R.to),
    db.prepare("SELECT dow, hour, COUNT(*) AS n FROM events WHERE type = 'pageview' AND day BETWEEN ? AND ? GROUP BY dow, hour").bind(R.from, R.to),
    db.prepare("SELECT COALESCE(country,'?') AS k, COUNT(DISTINCT vid) AS n FROM events WHERE type = 'pageview' AND day BETWEEN ? AND ? GROUP BY k ORDER BY n DESC LIMIT 12").bind(R.from, R.to),
    db.prepare("SELECT COALESCE(lang,'?') AS k, COUNT(DISTINCT vid) AS n FROM events WHERE type = 'pageview' AND day BETWEEN ? AND ? GROUP BY k ORDER BY n DESC LIMIT 8").bind(R.from, R.to),
    db.prepare("SELECT COUNT(DISTINCT vid) AS n FROM events WHERE type = 'pageview' AND day BETWEEN ? AND ? AND user_id IS NOT NULL").bind(R.from, R.to),
  ]);
  const rows = r[0].results;
  return json({
    ok: true, range: R, cards: await trafficCards(db, R.from, R.to), prev: await trafficCards(db, R.pfrom, R.pto),
    series: { days: days(R.from, R.to), visitors: series(rows, R.from, R.to), sessions: series(rows, R.from, R.to, 's'), pageviews: series(rows, R.from, R.to, 'pv'), newVisitors: series(rows, R.from, R.to, 'nv') },
    devices: r[1].results, heat: r[2].results, countries: r[3].results, langs: r[4].results, loggedInVisitors: r[5].results[0].n,
  });
}

async function pages(ctx) {
  const db = DB(ctx), R = range(ctx);
  const r = await db.batch([
    db.prepare("SELECT path, COUNT(*) AS views, COUNT(DISTINCT vid) AS visitors, SUM(landing) AS entries FROM events WHERE type = 'pageview' AND day BETWEEN ? AND ? GROUP BY path ORDER BY views DESC LIMIT 80").bind(R.from, R.to),
    db.prepare("SELECT path, SUM(value) AS secs FROM events WHERE type = 'ping' AND day BETWEEN ? AND ? GROUP BY path").bind(R.from, R.to),
    db.prepare("SELECT path, ROUND(AVG(scroll)) AS sc FROM events WHERE type = 'leave' AND scroll IS NOT NULL AND day BETWEEN ? AND ? GROUP BY path").bind(R.from, R.to),
    db.prepare(`SELECT e.path, COUNT(*) AS n FROM events e WHERE e.type = 'pageview' AND e.day BETWEEN ? AND ?
      AND e.ts = (SELECT MAX(e2.ts) FROM events e2 WHERE e2.sid = e.sid AND e2.type = 'pageview') GROUP BY e.path`).bind(R.from, R.to),
    db.prepare(`SELECT x.path, COUNT(*) AS n FROM (SELECT sid, MIN(path) AS path, COUNT(*) AS pv FROM events WHERE type = 'pageview' AND day BETWEEN ? AND ? GROUP BY sid) x WHERE x.pv = 1 GROUP BY x.path`).bind(R.from, R.to),
    db.prepare("SELECT label AS k, COUNT(*) AS n, COUNT(DISTINCT vid) AS v FROM events WHERE type IN ('click','outbound','share') AND day BETWEEN ? AND ? AND label IS NOT NULL GROUP BY label ORDER BY n DESC LIMIT 40").bind(R.from, R.to),
  ]);
  const m = (i, k) => Object.fromEntries(r[i].results.map((x) => [x.path, x[k]]));
  const secs = m(1, 'secs'), sc = m(2, 'sc'), ex = m(3, 'n'), single = m(4, 'n');
  return json({
    ok: true, range: R,
    items: r[0].results.map((p) => ({ ...p, avgSecs: p.views ? Math.round((secs[p.path] || 0) / p.views) : 0, scroll: sc[p.path] || null, exits: ex[p.path] || 0, exitRate: pct(ex[p.path] || 0, p.views), bounce: pct(single[p.path] || 0, p.entries || 0) })),
    clicks: r[5].results,
  });
}

async function sources(ctx) {
  const db = DB(ctx), R = range(ctx);
  const [a, b] = R.ts;
  const r = await db.batch([
    db.prepare("SELECT COALESCE(channel,'direct') AS k, COUNT(DISTINCT sid) AS sessions, COUNT(DISTINCT vid) AS visitors FROM events WHERE type = 'pageview' AND landing = 1 AND day BETWEEN ? AND ? GROUP BY k ORDER BY sessions DESC").bind(R.from, R.to),
    db.prepare("SELECT COALESCE(signup_channel,'direct') AS k, COUNT(*) AS n FROM users WHERE created_at >= ? AND created_at < ? AND provider != 'system' AND status != 'pending' GROUP BY k").bind(a, b),
    db.prepare("SELECT COALESCE(channel,'direct') AS k, COUNT(*) AS n FROM bookings WHERE created_at >= ? AND created_at < ? GROUP BY k").bind(a, b),
    db.prepare("SELECT ref_host AS k, COUNT(DISTINCT sid) AS n FROM events WHERE type = 'pageview' AND landing = 1 AND ref_host IS NOT NULL AND day BETWEEN ? AND ? GROUP BY k ORDER BY n DESC LIMIT 20").bind(R.from, R.to),
    db.prepare("SELECT utm_source AS s, COALESCE(utm_medium,'') AS m, COALESCE(utm_campaign,'') AS c, COUNT(DISTINCT sid) AS n FROM events WHERE type = 'pageview' AND landing = 1 AND utm_source IS NOT NULL AND day BETWEEN ? AND ? GROUP BY s, m, c ORDER BY n DESC LIMIT 30").bind(R.from, R.to),
    db.prepare("SELECT path AS k, COUNT(DISTINCT sid) AS n FROM events WHERE type = 'pageview' AND landing = 1 AND day BETWEEN ? AND ? GROUP BY path ORDER BY n DESC LIMIT 20").bind(R.from, R.to),
    db.prepare(`SELECT ${SQL_DAY('ts')} AS day, COALESCE(channel,'direct') AS k, COUNT(DISTINCT sid) AS n FROM events WHERE type = 'pageview' AND landing = 1 AND day BETWEEN ? AND ? GROUP BY day, k`).bind(R.from, R.to),
  ]);
  const su = Object.fromEntries(r[1].results.map((x) => [x.k, x.n])), bk = Object.fromEntries(r[2].results.map((x) => [x.k, x.n]));
  const keys = new Set([...r[0].results.map((x) => x.k), ...Object.keys(su), ...Object.keys(bk)]);
  const ch = [...keys].map((k) => { const s = r[0].results.find((x) => x.k === k) || { sessions: 0, visitors: 0 }; return { k, sessions: s.sessions, visitors: s.visitors, signups: su[k] || 0, bookings: bk[k] || 0, signupRate: pct(su[k] || 0, s.visitors), bookingRate: pct(bk[k] || 0, s.visitors) }; })
    .sort((x, y) => y.sessions - x.sessions);
  return json({ ok: true, range: R, channels: ch, referrers: r[3].results, campaigns: r[4].results, landings: r[5].results, daily: r[6].results, days: days(R.from, R.to) });
}

async function members(ctx) {
  const db = DB(ctx), R = range(ctx);
  const [a, b] = R.ts;
  const t = kst().day;
  const r = await db.batch([
    db.prepare("SELECT status AS k, COUNT(*) AS n FROM users WHERE provider != 'system' GROUP BY status"),
    db.prepare("SELECT provider AS k, COUNT(*) AS n FROM users WHERE provider != 'system' AND status = 'active' GROUP BY provider"),
    db.prepare(`SELECT ${SQL_DAY('created_at')} AS day, provider AS k, COUNT(*) AS n FROM users WHERE created_at >= ? AND created_at < ? AND provider != 'system' AND status != 'pending' GROUP BY day, k`).bind(a, b),
    db.prepare("SELECT COUNT(DISTINCT user_id) AS n FROM points_ledger WHERE day = ?").bind(t),
    db.prepare("SELECT COUNT(DISTINCT user_id) AS n FROM points_ledger WHERE day > ?").bind(addDays(t, -7)),
    db.prepare("SELECT COUNT(DISTINCT user_id) AS n FROM points_ledger WHERE day > ?").bind(addDays(t, -30)),
    db.prepare("SELECT level AS k, COUNT(*) AS n FROM users WHERE status = 'active' AND provider != 'system' GROUP BY level"),
    db.prepare(`SELECT COUNT(*) AS cohort,
      SUM(EXISTS(SELECT 1 FROM points_ledger l WHERE l.user_id = u.id AND l.day > ${SQL_DAY('u.created_at')})) AS returned,
      SUM(EXISTS(SELECT 1 FROM points_ledger l WHERE l.user_id = u.id AND l.day BETWEEN date(${SQL_DAY('u.created_at')}, '+1 day') AND date(${SQL_DAY('u.created_at')}, '+7 day'))) AS d7
      FROM users u WHERE u.created_at >= ? AND u.created_at < ? AND u.provider != 'system' AND u.status != 'pending'`).bind(a, b),
    db.prepare(`SELECT u.id, u.nickname, u.avatar, u.points, u.role, SUM(l.points) AS v FROM points_ledger l JOIN users u ON u.id = l.user_id WHERE l.created_at >= ? AND l.created_at < ? AND u.provider != 'system' GROUP BY u.id ORDER BY v DESC LIMIT 10`).bind(a, b),
    db.prepare("SELECT SUM(marketing) AS m, COUNT(*) AS n FROM users WHERE status = 'active' AND provider != 'system'"),
    db.prepare(`SELECT day, COUNT(DISTINCT user_id) AS v FROM points_ledger WHERE day BETWEEN ? AND ? GROUP BY day`).bind(R.from, R.to),
    db.prepare("SELECT CASE WHEN streak = 0 THEN '0' WHEN streak < 3 THEN '1-2' WHEN streak < 7 THEN '3-6' WHEN streak < 14 THEN '7-13' WHEN streak < 30 THEN '14-29' ELSE '30+' END AS k, COUNT(*) AS n FROM users WHERE status = 'active' AND provider != 'system' GROUP BY k"),
    db.prepare("SELECT rest_type AS k, COUNT(*) AS n FROM users WHERE status = 'active' AND rest_type IS NOT NULL GROUP BY rest_type"),
  ]);
  const st = Object.fromEntries(r[0].results.map((x) => [x.k, x.n]));
  const mau = r[5].results[0].n, dau = r[3].results[0].n;
  const ret = r[7].results[0];
  const byDay = {};
  for (const x of r[2].results) { byDay[x.day] = byDay[x.day] || {}; byDay[x.day][x.k] = x.n; }
  const mk = r[9].results[0];
  return json({
    ok: true, range: R, status: st, total: (st.active || 0), providers: r[1].results,
    signupSeries: { days: days(R.from, R.to), email: days(R.from, R.to).map((d) => (byDay[d] && byDay[d].email) || 0), google: days(R.from, R.to).map((d) => (byDay[d] && byDay[d].google) || 0), kakao: days(R.from, R.to).map((d) => (byDay[d] && byDay[d].kakao) || 0) },
    dau, wau: r[4].results[0].n, mau, stickiness: pct(dau, mau),
    activeSeries: series(r[10].results, R.from, R.to),
    levels: LEVELS.map((l) => ({ ...l, n: (r[6].results.find((x) => x.k === l.lv) || {}).n || 0 })),
    retention: { cohort: ret.cohort || 0, returned: ret.returned || 0, d7: ret.d7 || 0, returnRate: pct(ret.returned || 0, ret.cohort || 0), d7Rate: pct(ret.d7 || 0, ret.cohort || 0) },
    top: r[8].results.map((x) => ({ value: x.v, user: publicUser(x) })), marketing: pct(mk.m || 0, mk.n || 0), streaks: r[11].results, restTypes: r[12].results,
  });
}

async function bookingsKpi(ctx) {
  const db = DB(ctx), R = range(ctx);
  const [a, b] = R.ts;
  const [ia, ib] = [kst(a).iso, kst(b).iso];
  const r = await db.batch([
    db.prepare(`SELECT ${SQL_DAY('created_at')} AS day, COUNT(*) AS v, SUM(people) AS p FROM bookings WHERE created_at >= ? AND created_at < ? GROUP BY day`).bind(a, b),
    db.prepare("SELECT status AS k, COUNT(*) AS n, SUM(people) AS p FROM bookings WHERE created_at >= ? AND created_at < ? GROUP BY status").bind(a, b),
    db.prepare(`SELECT c.id, c.title, c.emoji, c.kind, c.price, COUNT(b.id) AS requests, SUM(b.status IN ('confirmed','attended')) AS confirmed, SUM(b.status = 'attended') AS attended,
      SUM(b.status = 'noshow') AS noshow, SUM(b.status = 'cancelled') AS cancelled, SUM(CASE WHEN b.status != 'cancelled' THEN b.people ELSE 0 END) AS people,
      SUM(CASE WHEN b.status IN ('confirmed','attended') THEN b.people * c.price ELSE 0 END) AS amount
      FROM classes c LEFT JOIN bookings b ON b.class_id = c.id AND b.created_at >= ? AND b.created_at < ? GROUP BY c.id ORDER BY requests DESC`).bind(a, b),
    db.prepare(`SELECT s.id, s.starts_at, c.title, COALESCE(s.capacity, c.capacity) AS cap,
      COALESCE((SELECT SUM(bb.people) FROM bookings bb WHERE bb.session_id = s.id AND bb.status IN ('requested','confirmed','attended')),0) AS taken
      FROM class_sessions s JOIN classes c ON c.id = s.class_id WHERE s.starts_at >= ? AND s.starts_at < ? AND s.status = 'open'`).bind(ia, ib),
    db.prepare("SELECT COUNT(DISTINCT vid) AS n FROM events WHERE type = 'pageview' AND path LIKE '/classes/view/%' AND day BETWEEN ? AND ?").bind(R.from, R.to),
    db.prepare("SELECT COUNT(DISTINCT vid) AS n FROM events WHERE type = 'booking_open' AND day BETWEEN ? AND ?").bind(R.from, R.to),
    db.prepare(`SELECT c.area AS k, COUNT(*) AS n FROM bookings b JOIN classes c ON c.id = b.class_id WHERE b.created_at >= ? AND b.created_at < ? GROUP BY c.area ORDER BY n DESC`).bind(a, b),
    db.prepare(`SELECT CAST(strftime('%w', s.starts_at) AS INTEGER) AS dow, CAST(substr(s.starts_at, 12, 2) AS INTEGER) AS hour, COUNT(*) AS n FROM bookings b JOIN class_sessions s ON s.id = b.session_id WHERE b.created_at >= ? AND b.created_at < ? GROUP BY dow, hour`).bind(a, b),
    db.prepare(`SELECT AVG(julianday(s.starts_at) - julianday(datetime(b.created_at/1000 + 32400, 'unixepoch'))) AS lead FROM bookings b JOIN class_sessions s ON s.id = b.session_id WHERE b.created_at >= ? AND b.created_at < ?`).bind(a, b),
    db.prepare("SELECT COUNT(*) AS n FROM forms WHERE kind = 'waitlist' AND created_at >= ? AND created_at < ?").bind(a, b),
    db.prepare("SELECT COUNT(DISTINCT user_id) AS u, COUNT(*) AS n FROM bookings WHERE created_at >= ? AND created_at < ?").bind(a, b),
    db.prepare("SELECT COUNT(*) AS n FROM (SELECT user_id FROM bookings WHERE status IN ('confirmed','attended') GROUP BY user_id HAVING COUNT(*) >= 2)"),
  ]);
  const st = Object.fromEntries(r[1].results.map((x) => [x.k, x.n]));
  const total = r[1].results.reduce((s, x) => s + x.n, 0);
  const sess = r[3].results;
  const cap = sess.reduce((s, x) => s + x.cap, 0), taken = sess.reduce((s, x) => s + Math.min(x.taken, x.cap), 0);
  const paid = r[2].results.reduce((s, x) => s + (x.amount || 0), 0);
  const visitors = (await one(db, "SELECT COUNT(DISTINCT vid) AS n FROM events WHERE type = 'pageview' AND day BETWEEN ? AND ?", R.from, R.to)).n || 0;
  return json({
    ok: true, range: R, total, status: st, people: r[1].results.reduce((s, x) => s + (x.p || 0), 0),
    series: { days: days(R.from, R.to), requests: series(r[0].results, R.from, R.to), people: series(r[0].results, R.from, R.to, 'p') },
    classes: r[2].results, fillRate: pct(taken, cap), sessions: sess.length, seats: cap, seatsTaken: taken, amount: paid,
    funnel: [{ label: '방문자', n: visitors }, { label: '클래스 상세 조회', n: r[4].results[0].n }, { label: '예약 창 열기', n: r[5].results[0].n }, { label: '예약 신청(회원)', n: r[10].results[0].u }, { label: '확정', n: (st.confirmed || 0) + (st.attended || 0) }, { label: '참석', n: st.attended || 0 }],
    areas: r[6].results, heat: r[7].results, leadDays: r[8].results[0].lead ? Math.round(r[8].results[0].lead * 10) / 10 : null,
    waitlist: r[9].results[0].n, cancelRate: pct(st.cancelled || 0, total), noshowRate: pct(st.noshow || 0, (st.attended || 0) + (st.noshow || 0)), repeatMembers: r[11].results[0].n,
  });
}

async function engagement(ctx) {
  const db = DB(ctx), R = range(ctx);
  const [a, b] = R.ts;
  const r = await db.batch([
    db.prepare("SELECT day, COUNT(*) AS v, AVG(energy) AS e FROM checkins WHERE day BETWEEN ? AND ? GROUP BY day").bind(R.from, R.to),
    db.prepare("SELECT weather AS k, COUNT(*) AS n FROM checkins WHERE day BETWEEN ? AND ? GROUP BY weather").bind(R.from, R.to),
    db.prepare("SELECT type AS k, COUNT(*) AS n, COUNT(DISTINCT user_id) AS u FROM activities WHERE day BETWEEN ? AND ? GROUP BY type").bind(R.from, R.to),
    db.prepare("SELECT type AS k, COUNT(*) AS n, COUNT(DISTINCT vid) AS v FROM events WHERE type IN ('breath_start','breath_done','sound_play','card_draw','test_start','test_done','checkin_open','share','med_start','med_done') AND day BETWEEN ? AND ? GROUP BY type").bind(R.from, R.to),
    db.prepare(`SELECT c.id, c.title, c.emoji, c.days, (SELECT COUNT(*) FROM challenge_joins j WHERE j.challenge_id = c.id) AS joined,
      (SELECT COUNT(*) FROM challenge_joins j WHERE j.challenge_id = c.id AND j.completed_at IS NOT NULL) AS done,
      (SELECT COUNT(*) FROM challenge_logs l WHERE l.challenge_id = c.id AND l.day BETWEEN ? AND ?) AS logs FROM challenges c ORDER BY c.sort`).bind(R.from, R.to),
    db.prepare("SELECT action AS k, COUNT(*) AS n, SUM(points) AS p FROM points_ledger WHERE day BETWEEN ? AND ? GROUP BY action ORDER BY p DESC").bind(R.from, R.to),
    db.prepare("SELECT badge_id AS k, COUNT(*) AS n FROM badges_earned WHERE created_at >= ? AND created_at < ? GROUP BY badge_id").bind(a, b),
    db.prepare("SELECT COUNT(*) AS n FROM points_ledger WHERE action = 'mission' AND day BETWEEN ? AND ?").bind(R.from, R.to),
    db.prepare("SELECT day, COUNT(*) AS v FROM activities WHERE type = 'breath' AND day BETWEEN ? AND ? GROUP BY day").bind(R.from, R.to),
    db.prepare("SELECT AVG(energy) AS e FROM checkins WHERE day BETWEEN ? AND ?").bind(R.from, R.to),
    db.prepare("SELECT value AS k, COUNT(*) AS n FROM activities WHERE type = 'test' AND day BETWEEN ? AND ? GROUP BY value").bind(R.from, R.to),
  ]);
  const bmap = Object.fromEntries(r[6].results.map((x) => [x.k, x.n]));
  return json({
    ok: true, range: R,
    series: { days: days(R.from, R.to), checkins: series(r[0].results, R.from, R.to), breaths: series(r[8].results, R.from, R.to) },
    weather: r[1].results, avgEnergy: r[9].results[0].e ? Math.round(r[9].results[0].e * 10) / 10 : null,
    tools: r[2].results, toolEvents: r[3].results, challenges: r[4].results, points: r[5].results, missions: r[7].results[0].n,
    badges: BADGES.map((x) => ({ id: x.id, icon: x.icon, name: x.name, n: bmap[x.id] || 0 })), tests: r[10].results,
    actionLabels: Object.fromEntries(Object.entries(RULES).map(([k, v]) => [k, v.label])),
  });
}

async function communityKpi(ctx) {
  const db = DB(ctx), R = range(ctx);
  const [a, b] = R.ts;
  const r = await db.batch([
    db.prepare(`SELECT ${SQL_DAY('created_at')} AS day, COUNT(*) AS v FROM posts WHERE created_at >= ? AND created_at < ? AND board != 'notice' GROUP BY day`).bind(a, b),
    db.prepare(`SELECT ${SQL_DAY('created_at')} AS day, COUNT(*) AS v FROM comments WHERE created_at >= ? AND created_at < ? GROUP BY day`).bind(a, b),
    db.prepare(`SELECT ${SQL_DAY('created_at')} AS day, COUNT(*) AS v FROM todaks WHERE created_at >= ? AND created_at < ? GROUP BY day`).bind(a, b),
    db.prepare("SELECT board AS k, COUNT(*) AS n, SUM(comment_count) AS c, SUM(todak_count) AS t, SUM(views) AS v FROM posts WHERE created_at >= ? AND created_at < ? AND status != 'deleted' GROUP BY board").bind(a, b),
    db.prepare("SELECT COUNT(DISTINCT user_id) AS n FROM (SELECT user_id FROM posts WHERE created_at >= ? AND created_at < ? UNION SELECT user_id FROM comments WHERE created_at >= ? AND created_at < ?)").bind(a, b, a, b),
    db.prepare("SELECT COUNT(*) AS n, SUM(comment_count > 0) AS answered, SUM(todak_count > 0) AS todaked FROM posts WHERE created_at >= ? AND created_at < ? AND board NOT IN ('notice','line') AND status = 'visible'").bind(a, b),
    db.prepare(`SELECT p.id, p.board, p.title, substr(p.body,1,40) AS snippet, p.todak_count, p.comment_count, p.views, u.nickname FROM posts p JOIN users u ON u.id = p.user_id WHERE p.created_at >= ? AND p.created_at < ? AND p.status = 'visible' ORDER BY p.todak_count * 3 + p.comment_count * 2 + p.views * 0.1 DESC LIMIT 10`).bind(a, b),
    db.prepare("SELECT status AS k, COUNT(*) AS n FROM reports GROUP BY status"),
    db.prepare("SELECT (SELECT COUNT(*) FROM posts WHERE flagged = 1 AND created_at >= ? AND created_at < ?) + (SELECT COUNT(*) FROM comments WHERE flagged = 1 AND created_at >= ? AND created_at < ?) AS n").bind(a, b, a, b),
    db.prepare("SELECT COUNT(DISTINCT vid) AS n FROM events WHERE type = 'pageview' AND path LIKE '/community/%' AND day BETWEEN ? AND ?").bind(R.from, R.to),
  ]);
  const rr = r[5].results[0];
  return json({
    ok: true, range: R,
    series: { days: days(R.from, R.to), posts: series(r[0].results, R.from, R.to), comments: series(r[1].results, R.from, R.to), todaks: series(r[2].results, R.from, R.to) },
    boards: r[3].results, writers: r[4].results[0].n, answerRate: pct(rr.answered || 0, rr.n || 0), todakRate: pct(rr.todaked || 0, rr.n || 0), top: r[6].results,
    reports: r[7].results, flagged: r[8].results[0].n, readers: r[9].results[0].n,
  });
}

const GOAL_KEYS = [
  ['visitors', '방문자'], ['signups', '신규 가입'], ['bookings', '예약 신청'], ['attended', '클래스 참석'],
  ['activeMembers', '활동 회원'], ['checkins', '마음 날씨 기록'], ['posts', '커뮤니티 글'], ['challengeDone', '챌린지 완주'],
];
async function goals(ctx) {
  const db = DB(ctx);
  let month = new URL(ctx.request.url).searchParams.get('month');
  if (!/^\d{4}-\d{2}$/.test(month || '')) month = kst().day.slice(0, 7);
  const from = month + '-01';
  const last = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 0)).toISOString().slice(0, 10);
  const t = kst().day;
  const to = last < t ? last : t;
  const elapsed = to < from ? 0 : daysBetween(from, to), total = daysBetween(from, last);
  const targets = (await getSetting(db, 'goals:' + month, {})) || {};
  const tc = await trafficCards(db, from, to);
  const bc = await bizCards(db, [dayStartTs(from), dayStartTs(addDays(to, 1))]);
  const actual = { ...tc, ...bc };
  return json({
    ok: true, month, elapsed, total,
    items: GOAL_KEYS.map(([k, label]) => {
      const tg = +targets[k] || 0, a = actual[k] || 0;
      const expected = tg ? (tg * elapsed) / total : 0;
      return { key: k, label, target: tg, actual: a, rate: pct(a, tg), pace: tg ? pct(a, expected) : 0, forecast: elapsed ? Math.round((a / elapsed) * total) : 0 };
    }),
  });
}
async function saveGoals(ctx) {
  await requireAdmin(ctx, ['admin']);
  const b = await readJson(ctx.request);
  if (!/^\d{4}-\d{2}$/.test(b.month || '')) return fail('bad_month');
  const t = {};
  for (const [k] of GOAL_KEYS) t[k] = int(b.targets && b.targets[k], 0, 0, 10000000);
  await setSetting(DB(ctx), 'goals:' + b.month, t);
  return json({ ok: true });
}

// ───────── 운영: 예약 ─────────
const BK_STATUS = ['requested', 'confirmed', 'attended', 'noshow', 'cancelled'];
const BK_LABEL = { requested: '신청', confirmed: '확정', attended: '참석', noshow: '불참', cancelled: '취소' };
async function bookingList(ctx, csv = false) {
  const db = DB(ctx);
  const p = new URL(ctx.request.url).searchParams;
  const where = ['1=1'], vals = [];
  if (BK_STATUS.includes(p.get('status'))) { where.push('b.status = ?'); vals.push(p.get('status')); }
  if (p.get('class')) { where.push('b.class_id = ?'); vals.push(int(p.get('class'))); }
  if (p.get('when') === 'upcoming') { where.push('s.starts_at >= ?'); vals.push(kst().iso); }
  if (p.get('when') === 'past') { where.push('s.starts_at < ?'); vals.push(kst().iso); }
  const q = clip(p.get('q'), 40);
  if (q) { where.push('(b.name LIKE ? OR b.phone LIKE ? OR u.nickname LIKE ? OR u.email LIKE ?)'); vals.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`); }
  const page = int(p.get('page'), 1, 1, 1000);
  const lim = csv ? 5000 : 30;
  const rows = await all(db, `SELECT b.*, s.starts_at, c.title, c.emoji, c.price, u.nickname, u.email FROM bookings b JOIN class_sessions s ON s.id = b.session_id JOIN classes c ON c.id = b.class_id JOIN users u ON u.id = b.user_id
    WHERE ${where.join(' AND ')} ORDER BY b.id DESC LIMIT ? OFFSET ?`, ...vals, lim, csv ? 0 : (page - 1) * lim);
  if (csv) {
    const head = ['번호', '신청일시', '클래스', '회차', '인원', '이름', '연락처', '닉네임', '이메일', '상태', '요청사항', '관리 메모', '유입'];
    const fmt = (ts) => kst(ts).iso.replace('T', ' ');
    const lines = [head, ...rows.map((r) => [r.id, fmt(r.created_at), r.title, r.starts_at.replace('T', ' '), r.people, r.name, r.phone, r.nickname, r.email, BK_LABEL[r.status], r.memo, r.admin_memo, r.channel])];
    return csvResponse(lines, 'bookings');
  }
  const total = await one(db, `SELECT COUNT(*) AS n FROM bookings b JOIN class_sessions s ON s.id = b.session_id JOIN users u ON u.id = b.user_id WHERE ${where.join(' AND ')}`, ...vals);
  return json({ ok: true, items: rows, total: total.n, page });
}
function csvResponse(lines, name) {
  const esc = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const body = '﻿' + lines.map((l) => l.map(esc).join(',')).join('\r\n');
  return new Response(body, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="todaymind-${name}-${kst().day}.csv"`, 'cache-control': 'no-store' } });
}
async function bookingUpdate(ctx, { id }) {
  const db = DB(ctx);
  const b = await readJson(ctx.request);
  const bk = await one(db, 'SELECT b.*, c.title FROM bookings b JOIN classes c ON c.id = b.class_id WHERE b.id = ?', int(id));
  if (!bk.id) return fail('not_found', 404);
  const status = BK_STATUS.includes(b.status) ? b.status : bk.status;
  await db.prepare('UPDATE bookings SET status = ?, admin_memo = ?, updated_at = ? WHERE id = ?').bind(status, b.adminMemo != null ? clip(b.adminMemo, 500) : bk.admin_memo, Date.now(), bk.id).run();
  if (status !== bk.status) {
    const msg = { confirmed: `'${bk.title}' 예약이 확정됐어요. 안내 문자를 확인해 주세요.`, cancelled: `'${bk.title}' 예약이 취소됐어요.`, attended: `'${bk.title}'에 함께해 주셔서 고마워요. 후기를 남기면 마음씨 50을 더 드려요.` }[status];
    if (msg) await notify(db, bk.user_id, 'booking', msg, status === 'attended' ? `/community/write/?board=review&class=${bk.class_id}` : '/my/#bookings');
    if (status === 'attended') { await award(db, bk.user_id, 'attended', { ref: bk.id }); await checkBadges(db, bk.user_id); }
  }
  return json({ ok: true });
}

// ───────── 운영: 클래스 ─────────
const CLASS_FIELDS = ['kind', 'category', 'title', 'summary', 'description', 'leader', 'leader_intro', 'area', 'place', 'address', 'emoji', 'color', 'includes', 'notice', 'lang', 'status'];
async function classList(ctx) {
  const db = DB(ctx);
  const rows = await all(db, `SELECT c.*, (SELECT COUNT(*) FROM class_sessions s WHERE s.class_id = c.id AND s.starts_at >= ? AND s.status = 'open') AS upcoming,
    (SELECT COUNT(*) FROM bookings b WHERE b.class_id = c.id AND b.status != 'cancelled') AS bookings FROM classes c ORDER BY c.sort, c.id`, kst().iso);
  return json({ ok: true, items: rows });
}
async function classDetail(ctx, { id }) {
  const db = DB(ctx);
  const c = await one(db, 'SELECT * FROM classes WHERE id = ?', int(id));
  if (!c.id) return fail('not_found', 404);
  const sessions = await all(db, `SELECT s.*, COALESCE(s.capacity, ?) AS cap, COALESCE((SELECT SUM(b.people) FROM bookings b WHERE b.session_id = s.id AND b.status IN ('requested','confirmed','attended')),0) AS taken,
    (SELECT COUNT(*) FROM bookings b WHERE b.session_id = s.id AND b.status != 'cancelled') AS n FROM class_sessions s WHERE s.class_id = ? AND s.starts_at >= ? ORDER BY s.starts_at LIMIT 60`, c.capacity, c.id, addDays(kst().day, -14));
  return json({ ok: true, item: c, sessions });
}
async function classSave(ctx, { id }) {
  await requireAdmin(ctx);
  const db = DB(ctx);
  const b = await readJson(ctx.request);
  const v = {};
  for (const f of CLASS_FIELDS) if (b[f] != null) v[f] = clip(String(b[f]), f === 'description' ? 3000 : 300);
  if (b.price != null) v.price = int(b.price, 0, 0, 10000000);
  if (b.capacity != null) v.capacity = int(b.capacity, 10, 1, 1000);
  if (b.duration != null) v.duration = int(b.duration, 90, 10, 1440);
  if (b.sort != null) v.sort = int(b.sort, 0);
  if (b.first_ok != null) v.first_ok = b.first_ok ? 1 : 0;
  if (b.unit != null) v.unit = b.unit === 'team' ? 'team' : 'person';
  if (b.team_size != null) v.team_size = int(b.team_size, 2, 1, 8);
  if (b.recur !== undefined) {
    const r = b.recur;
    v.recur = r && Array.isArray(r.dows) && r.dows.length && /^\d{2}:\d{2}$/.test(r.time || '') ? JSON.stringify({ dows: r.dows.map((d) => int(d, 0, 0, 6)), time: r.time }) : null;
  }
  if (v.status && !['open', 'soon', 'closed', 'hidden'].includes(v.status)) delete v.status;
  if (id === 'new') {
    if (!v.title || !v.kind) return fail('title_required');
    v.created_at = Date.now();
    const keys = Object.keys(v);
    const r = await db.prepare(`INSERT INTO classes (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`).bind(...keys.map((k) => v[k])).run();
    if (v.recur) await fillRecurring(db, true);
    ctx.waitUntil(indexNow([`/classes/view/?id=${r.meta.last_row_id}`, '/classes/']));
    return json({ ok: true, id: r.meta.last_row_id });
  }
  const keys = Object.keys(v);
  if (keys.length) await db.prepare(`UPDATE classes SET ${keys.map((k) => k + ' = ?').join(', ')} WHERE id = ?`).bind(...keys.map((k) => v[k]), int(id)).run();
  if (v.recur !== undefined) await fillRecurring(db, true);
  ctx.waitUntil(indexNow([`/classes/view/?id=${int(id)}`, '/classes/']));
  return json({ ok: true, id: int(id) });
}
async function sessionAdd(ctx, { id }) {
  await requireAdmin(ctx);
  const b = await readJson(ctx.request);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(b.startsAt || '')) return fail('bad_time');
  await DB(ctx).prepare('INSERT OR IGNORE INTO class_sessions (class_id, starts_at, capacity) VALUES (?,?,?)').bind(int(id), b.startsAt, b.capacity ? int(b.capacity, 0, 1, 1000) : null).run();
  return json({ ok: true });
}
async function sessionUpdate(ctx, { id }) {
  await requireAdmin(ctx);
  const b = await readJson(ctx.request);
  const st = ['open', 'closed', 'cancelled'].includes(b.status) ? b.status : null;
  if (st) await DB(ctx).prepare('UPDATE class_sessions SET status = ? WHERE id = ?').bind(st, int(id)).run();
  if (b.capacity !== undefined) await DB(ctx).prepare('UPDATE class_sessions SET capacity = ? WHERE id = ?').bind(b.capacity ? int(b.capacity, 0, 1, 1000) : null, int(id)).run();
  return json({ ok: true });
}

// ───────── 운영: 회원 ─────────
async function memberList(ctx) {
  const db = DB(ctx);
  const p = new URL(ctx.request.url).searchParams;
  const where = ["provider != 'system'"], vals = [];
  const q = clip(p.get('q'), 40);
  if (q) { where.push('(nickname LIKE ? OR email LIKE ?)'); vals.push(`%${q}%`, `%${q}%`); }
  if (['active', 'pending', 'suspended', 'deleted'].includes(p.get('status'))) { where.push('status = ?'); vals.push(p.get('status')); }
  if (['email', 'google', 'kakao'].includes(p.get('provider'))) { where.push('provider = ?'); vals.push(p.get('provider')); }
  const sort = { points: 'points DESC', recent: 'last_seen DESC', streak: 'streak DESC' }[p.get('sort')] || 'id DESC';
  const page = int(p.get('page'), 1, 1, 1000);
  const rows = await all(db, `SELECT id, email, provider, nickname, avatar, role, status, points, level, streak, best_streak, marketing, rank_public, signup_channel, created_at, last_seen,
    (SELECT COUNT(*) FROM bookings b WHERE b.user_id = users.id AND b.status != 'cancelled') AS bookings,
    (SELECT COUNT(*) FROM posts p WHERE p.user_id = users.id AND p.status = 'visible') AS posts FROM users WHERE ${where.join(' AND ')} ORDER BY ${sort} LIMIT 30 OFFSET ?`, ...vals, (page - 1) * 30);
  const total = await one(db, `SELECT COUNT(*) AS n FROM users WHERE ${where.join(' AND ')}`, ...vals);
  return json({ ok: true, items: rows, total: total.n, page });
}
async function memberDetail(ctx, { id }) {
  const db = DB(ctx);
  const u = await one(db, 'SELECT id, email, provider, nickname, avatar, bio, role, status, points, level, streak, best_streak, marketing, rank_public, rest_type, ref_code, referred_by, signup_channel, created_at, last_seen FROM users WHERE id = ?', int(id));
  if (!u.id) return fail('not_found', 404);
  const r = await db.batch([
    db.prepare('SELECT action, points, label, created_at FROM points_ledger WHERE user_id = ? ORDER BY id DESC LIMIT 40').bind(u.id),
    db.prepare('SELECT badge_id, created_at FROM badges_earned WHERE user_id = ?').bind(u.id),
    db.prepare('SELECT b.id, b.status, b.people, b.created_at, s.starts_at, c.title FROM bookings b JOIN class_sessions s ON s.id = b.session_id JOIN classes c ON c.id = b.class_id WHERE b.user_id = ? ORDER BY b.id DESC LIMIT 20').bind(u.id),
    db.prepare("SELECT id, board, title, substr(body,1,40) AS snippet, status, created_at FROM posts WHERE user_id = ? ORDER BY id DESC LIMIT 20").bind(u.id),
    db.prepare('SELECT COUNT(*) AS n FROM checkins WHERE user_id = ?').bind(u.id),
  ]);
  return json({ ok: true, item: { ...u, levelName: levelOf(u.points).name }, ledger: r[0].results, badges: r[1].results.map((x) => ({ ...BADGES.find((b) => b.id === x.badge_id), at: x.created_at })), bookings: r[2].results, posts: r[3].results, checkins: r[4].results[0].n });
}
async function memberUpdate(ctx, { id }) {
  const a = await requireAdmin(ctx);
  const db = DB(ctx);
  const b = await readJson(ctx.request);
  const u = await one(db, 'SELECT * FROM users WHERE id = ?', int(id));
  if (!u.id || u.provider === 'system') return fail('not_found', 404);
  if (b.role && a.role === 'admin' && ['member', 'leader', 'staff', 'admin'].includes(b.role)) await db.prepare('UPDATE users SET role = ? WHERE id = ?').bind(b.role, u.id).run();
  if (b.status && ['active', 'suspended'].includes(b.status) && u.status !== 'deleted') {
    await db.prepare('UPDATE users SET status = ? WHERE id = ?').bind(b.status, u.id).run();
    if (b.status === 'suspended') await db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(u.id).run();
  }
  return json({ ok: true });
}
async function memberPoints(ctx, { id }) {
  await requireAdmin(ctx, ['admin']);
  const b = await readJson(ctx.request);
  const pts = int(b.points, 0, -100000, 100000);
  if (!pts) return fail('points_required');
  const r = await award(DB(ctx), int(id), 'admin', { points: pts, label: clip(b.reason, 60) || '운영자 지급' });
  if (r.points) await notify(DB(ctx), int(id), 'points', `운영자가 마음씨 ${pts > 0 ? '+' : ''}${pts}을 ${pts > 0 ? '보냈어요' : '조정했어요'}: ${clip(b.reason, 60) || ''}`, '/my/#points');
  return json({ ok: true, ...r });
}
async function memberResetPw(ctx, { id }) {
  await requireAdmin(ctx, ['admin']);
  const u = await one(DB(ctx), "SELECT id, provider FROM users WHERE id = ? AND provider = 'email'", int(id));
  if (!u.id) return fail('not_email_account');
  const temp = 'tm' + randomCode(6).toLowerCase() + Math.floor(10 + Math.random() * 89);
  const h = await hashPassword(temp);
  await DB(ctx).prepare('UPDATE users SET pw_hash = ?, pw_salt = ?, fail_count = 0, locked_until = NULL WHERE id = ?').bind(h.hash, h.salt, u.id).run();
  await DB(ctx).prepare('DELETE FROM sessions WHERE user_id = ?').bind(u.id).run();
  return json({ ok: true, temp });
}

// ───────── 운영: 게시판 ─────────
async function postList(ctx) {
  const db = DB(ctx);
  const p = new URL(ctx.request.url).searchParams;
  const where = ['1=1'], vals = [];
  if (p.get('board')) { where.push('p.board = ?'); vals.push(p.get('board')); }
  if (['visible', 'hidden', 'deleted'].includes(p.get('status'))) { where.push('p.status = ?'); vals.push(p.get('status')); }
  if (p.get('flagged') === '1') where.push('p.flagged = 1');
  const q = clip(p.get('q'), 40);
  if (q) { where.push('(p.title LIKE ? OR p.body LIKE ? OR u.nickname LIKE ?)'); vals.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  const page = int(p.get('page'), 1, 1, 1000);
  const rows = await all(db, `SELECT p.id, p.board, p.title, p.anon, substr(p.body,1,120) AS snippet, p.status, p.pinned, p.flagged, p.todak_count, p.comment_count, p.views, p.created_at, u.nickname, u.id AS uid,
    (SELECT COUNT(*) FROM reports r WHERE r.target_type = 'post' AND r.target_id = p.id AND r.status = 'open') AS reports
    FROM posts p JOIN users u ON u.id = p.user_id WHERE ${where.join(' AND ')} ORDER BY p.id DESC LIMIT 30 OFFSET ?`, ...vals, (page - 1) * 30);
  const total = await one(db, `SELECT COUNT(*) AS n FROM posts p JOIN users u ON u.id = p.user_id WHERE ${where.join(' AND ')}`, ...vals);
  return json({ ok: true, items: rows, total: total.n, page });
}
async function postUpdate(ctx, { id }) {
  await requireAdmin(ctx);
  const b = await readJson(ctx.request);
  const sets = [], vals = [];
  if (['visible', 'hidden', 'deleted'].includes(b.status)) { sets.push('status = ?'); vals.push(b.status); }
  if (b.pinned != null) { sets.push('pinned = ?'); vals.push(b.pinned ? 1 : 0); }
  if (b.flagged != null) { sets.push('flagged = ?'); vals.push(b.flagged ? 1 : 0); }
  if (sets.length) await DB(ctx).prepare(`UPDATE posts SET ${sets.join(', ')} WHERE id = ?`).bind(...vals, int(id)).run();
  return json({ ok: true });
}
async function noticeCreate(ctx) {
  const a = await requireAdmin(ctx);
  const db = DB(ctx);
  const b = await readJson(ctx.request);
  const title = clip(b.title, 80), body = clip(b.body, 5000);
  if (!title || !body) return fail('body_required');
  let uid = a.userId;
  if (!uid) uid = (await one(db, "SELECT id FROM users WHERE provider = 'system' AND provider_id = 'official'")).id;
  const r = await db.prepare("INSERT INTO posts (board, user_id, title, body, pinned, created_at, updated_at) VALUES ('notice', ?, ?, ?, ?, ?, ?)").bind(uid, title, body, b.pinned ? 1 : 0, Date.now(), Date.now()).run();
  return json({ ok: true, id: r.meta.last_row_id });
}
async function commentList(ctx) {
  const db = DB(ctx);
  const p = new URL(ctx.request.url).searchParams;
  const where = ["c.status != 'deleted'"];
  if (p.get('flagged') === '1') where.push('c.flagged = 1');
  const rows = await all(db, `SELECT c.id, c.post_id, c.body, c.status, c.flagged, c.created_at, u.nickname, p.title AS post_title,
    (SELECT COUNT(*) FROM reports r WHERE r.target_type = 'comment' AND r.target_id = c.id AND r.status = 'open') AS reports
    FROM comments c JOIN users u ON u.id = c.user_id JOIN posts p ON p.id = c.post_id WHERE ${where.join(' AND ')} ORDER BY c.id DESC LIMIT 50`);
  return json({ ok: true, items: rows });
}
async function commentUpdate(ctx, { id }) {
  await requireAdmin(ctx);
  const b = await readJson(ctx.request);
  const db = DB(ctx);
  if (['visible', 'hidden', 'deleted'].includes(b.status)) await db.prepare('UPDATE comments SET status = ? WHERE id = ?').bind(b.status, int(id)).run();
  if (b.flagged != null) await db.prepare('UPDATE comments SET flagged = ? WHERE id = ?').bind(b.flagged ? 1 : 0, int(id)).run();
  const c = await one(db, 'SELECT post_id FROM comments WHERE id = ?', int(id));
  if (c.post_id) await db.prepare("UPDATE posts SET comment_count = (SELECT COUNT(*) FROM comments WHERE post_id = ? AND status = 'visible') WHERE id = ?").bind(c.post_id, c.post_id).run();
  return json({ ok: true });
}
async function reportList(ctx) {
  const rows = await all(DB(ctx), `SELECT r.*, u.nickname AS reporter,
    CASE r.target_type WHEN 'post' THEN (SELECT COALESCE(title, substr(body,1,40)) FROM posts WHERE id = r.target_id)
      WHEN 'comment' THEN (SELECT substr(body,1,60) FROM comments WHERE id = r.target_id)
      WHEN 'letter' THEN (SELECT to_name || '에게: ' || substr(message,1,50) FROM letters WHERE id = r.target_id)
      WHEN 'postit' THEN (SELECT substr(text,1,60) FROM postits WHERE id = r.target_id) END AS target_text,
    CASE r.target_type WHEN 'post' THEN r.target_id WHEN 'comment' THEN (SELECT post_id FROM comments WHERE id = r.target_id) ELSE NULL END AS post_id
    FROM reports r LEFT JOIN users u ON u.id = r.user_id ORDER BY r.status = 'open' DESC, r.id DESC LIMIT 100`);
  return json({ ok: true, items: rows });
}
async function reportUpdate(ctx, { id }) {
  await requireAdmin(ctx);
  const b = await readJson(ctx.request);
  if (['open', 'resolved', 'dismissed'].includes(b.status)) await DB(ctx).prepare('UPDATE reports SET status = ? WHERE id = ?').bind(b.status, int(id)).run();
  return json({ ok: true });
}

// ───────── 운영: 문의·신청 ─────────
const FORM_LABEL = { business: '기업·단체', host: '진행자·공간', contact: '일반 문의', waitlist: '오픈 알림' };
async function formList(ctx, csv = false) {
  const db = DB(ctx);
  const p = new URL(ctx.request.url).searchParams;
  const where = ['1=1'], vals = [];
  if (FORM_LABEL[p.get('kind')]) { where.push('kind = ?'); vals.push(p.get('kind')); }
  if (['new', 'contacted', 'progress', 'done', 'hold', 'spam'].includes(p.get('status'))) { where.push('status = ?'); vals.push(p.get('status')); }
  const rows = await all(db, `SELECT * FROM forms WHERE ${where.join(' AND ')} ORDER BY id DESC LIMIT ?`, ...vals, csv ? 5000 : 100);
  if (csv) {
    const lines = [['번호', '접수일시', '종류', '이름', '소속', '연락처', '이메일', '내용', '상태', '메모'], ...rows.map((r) => [r.id, kst(r.created_at).iso.replace('T', ' '), FORM_LABEL[r.kind], r.name, r.org, r.phone, r.email, Object.values(JSON.parse(r.payload || '{}')).join(' / '), r.status, r.memo])];
    return csvResponse(lines, 'forms');
  }
  const counts = await all(db, "SELECT kind, status, COUNT(*) AS n FROM forms GROUP BY kind, status");
  return json({ ok: true, items: rows.map((r) => ({ ...r, payload: JSON.parse(r.payload || '{}') })), counts });
}
async function formUpdate(ctx, { id }) {
  await requireAdmin(ctx);
  const b = await readJson(ctx.request);
  const st = ['new', 'contacted', 'progress', 'done', 'hold', 'spam'].includes(b.status) ? b.status : null;
  await DB(ctx).prepare('UPDATE forms SET status = COALESCE(?, status), memo = COALESCE(?, memo), updated_at = ? WHERE id = ?').bind(st, b.memo != null ? clip(b.memo, 1000) : null, Date.now(), int(id)).run();
  return json({ ok: true });
}

// ───────── 운영: 챌린지 ─────────
async function challengeList(ctx) {
  const rows = await all(DB(ctx), `SELECT c.*, (SELECT COUNT(*) FROM challenge_joins j WHERE j.challenge_id = c.id) AS joined,
    (SELECT COUNT(*) FROM challenge_joins j WHERE j.challenge_id = c.id AND j.completed_at IS NOT NULL) AS done FROM challenges c ORDER BY c.sort`);
  return json({ ok: true, items: rows });
}
async function challengeSave(ctx, { id }) {
  await requireAdmin(ctx);
  const db = DB(ctx);
  const b = await readJson(ctx.request);
  if (id === 'new') {
    const title = clip(b.title, 60);
    if (!title) return fail('title_required');
    await db.prepare('INSERT INTO challenges (slug, title, summary, how, days, points, emoji, color, status, sort) VALUES (?,?,?,?,?,?,?,?,?,?)')
      .bind('c' + Date.now().toString(36), title, clip(b.summary, 200), clip(b.how, 300), int(b.days, 7, 1, 100), int(b.points, 100, 0, 5000), clip(b.emoji, 8) || '✨', clip(b.color, 10) || 'mint', 'open', int(b.sort, 99)).run();
    return json({ ok: true });
  }
  const sets = [], vals = [];
  for (const f of ['title', 'summary', 'how', 'emoji', 'color']) if (b[f] != null) { sets.push(`${f} = ?`); vals.push(clip(String(b[f]), 300)); }
  if (b.days != null) { sets.push('days = ?'); vals.push(int(b.days, 7, 1, 100)); }
  if (b.points != null) { sets.push('points = ?'); vals.push(int(b.points, 0, 0, 5000)); }
  if (['open', 'closed'].includes(b.status)) { sets.push('status = ?'); vals.push(b.status); }
  if (sets.length) await db.prepare(`UPDATE challenges SET ${sets.join(', ')} WHERE id = ?`).bind(...vals, int(id)).run();
  return json({ ok: true });
}

// ───────── 설정 ─────────
const mask = (s) => (s ? s.slice(0, 4) + '•'.repeat(Math.max(0, Math.min(12, s.length - 4))) : '');
async function settingsGet(ctx) {
  const db = DB(ctx);
  const saved = (await getSetting(db, 'oauth', {})) || {};
  const eff = await oauthConfig(ctx.env);
  const origin = new URL(ctx.request.url).origin;
  const counts = await db.batch([
    db.prepare('SELECT COUNT(*) AS n, MIN(day) AS first FROM events'),
    db.prepare("SELECT COUNT(*) AS n FROM users WHERE provider != 'system'"),
  ]);
  return json({
    ok: true, origin,
    oauth: {
      google: { clientId: eff.google.clientId, secretSet: !!eff.google.clientSecret, secretMask: mask(saved.google && saved.google.clientSecret), fromEnv: !!ctx.env.GOOGLE_CLIENT_ID, redirect: origin + '/api/auth/google/callback' },
      kakao: { restKey: eff.kakao.restKey, secretSet: !!eff.kakao.clientSecret, secretMask: mask(saved.kakao && saved.kakao.clientSecret), fromEnv: !!ctx.env.KAKAO_REST_KEY, redirect: origin + '/api/auth/kakao/callback' },
    },
    retention: (await getSetting(db, 'retention_days', 400)) || 400,
    data: { events: counts[0].results[0].n, firstDay: counts[0].results[0].first, users: counts[1].results[0].n },
    passwordSet: !!ctx.env.ADMIN_PASSWORD,
  });
}
async function settingsOauth(ctx) {
  await requireAdmin(ctx, ['admin']);
  const db = DB(ctx);
  const b = await readJson(ctx.request);
  const cur = (await getSetting(db, 'oauth', {})) || {};
  const g = cur.google || {}, k = cur.kakao || {};
  if (b.google) {
    if (b.google.clientId != null) g.clientId = clip(b.google.clientId, 200) || '';
    if (b.google.clientSecret) g.clientSecret = clip(b.google.clientSecret, 200);
    if (b.google.clear) { g.clientId = ''; g.clientSecret = ''; }
  }
  if (b.kakao) {
    if (b.kakao.restKey != null) k.restKey = clip(b.kakao.restKey, 200) || '';
    if (b.kakao.clientSecret) k.clientSecret = clip(b.kakao.clientSecret, 200);
    if (b.kakao.clearSecret) k.clientSecret = '';
    if (b.kakao.clear) { k.restKey = ''; k.clientSecret = ''; }
  }
  await setSetting(db, 'oauth', { google: g, kakao: k });
  return json({ ok: true });
}
async function settingsRetention(ctx) {
  await requireAdmin(ctx, ['admin']);
  const b = await readJson(ctx.request);
  const d = int(b.days, 400, 30, 1000);
  await setSetting(DB(ctx), 'retention_days', d);
  const cut = addDays(kst().day, -d);
  const r = await DB(ctx).prepare('DELETE FROM events WHERE day < ?').bind(cut).run();
  await DB(ctx).prepare('DELETE FROM pairs WHERE created_at < ?').bind(Date.now() - 365 * 864e5).run();
  return json({ ok: true, deleted: r.meta.changes || 0 });
}

// ───────── 검색 노출 ─────────
async function seoGet(ctx) {
  const s = await seoSettings(ctx.env, true);
  const host = new URL(ctx.request.url).hostname;
  return json({ ok: true, settings: { google: s.google || '', naver: s.naver || '', bing: s.bing || '', daum: s.daum || '', yandex: s.yandex || '', events: !!s.events }, site: SITE, live: await apexLive(), host, lastPing: s.lastPing || null, indexNowKey: INDEXNOW_KEY });
}
// 확인 코드는 meta 태그 전체를 붙여 넣어도 content 값만 골라 저장한다
const metaVal = (v) => { const t = clip(String(v || ''), 400) || ''; const m = t.match(/content=["']([^"']+)["']/i); return (m ? m[1] : t).replace(/[^A-Za-z0-9_\-:.=+/]/g, '').slice(0, 120); };
async function seoSave(ctx) {
  await requireAdmin(ctx, ['admin']);
  const db = DB(ctx);
  const b = await readJson(ctx.request);
  const cur = (await getSetting(db, 'seo', {})) || {};
  for (const k of ['google', 'naver', 'bing', 'yandex']) if (b[k] != null) cur[k] = metaVal(b[k]);
  if (typeof b.events === 'boolean') cur.events = b.events;
  if (b.daum != null) { const t = String(b.daum).replace(/#?DaumWebMasterTool:/i, ''); cur.daum = (t.match(/[A-Za-z0-9:_\-+/=]+/) || [''])[0].slice(0, 160); }
  await setSetting(db, 'seo', cur);
  clearSeoCache();
  return json({ ok: true });
}
async function seoPing(ctx) {
  await requireAdmin(ctx, ['admin', 'staff']);
  const db = DB(ctx);
  const origin = new URL(ctx.request.url).origin;
  let urls = [];
  try {
    const sm = await (await ctx.env.ASSETS.fetch(new Request(origin + '/sitemap.xml'))).text();
    urls = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  } catch { urls = []; }
  const posts = (await db.prepare("SELECT id FROM posts WHERE status = 'visible' AND anon = 0 AND board IN ('notice','tip','review','meet','qna') ORDER BY id DESC LIMIT 500").all()).results;
  const classes = (await db.prepare("SELECT id FROM classes WHERE status IN ('open','soon')").all()).results;
  urls.push(...classes.map((c) => `${SITE}/classes/view/?id=${c.id}`), ...posts.map((p) => `${SITE}/community/post/?id=${p.id}`));
  const r = await indexNow(urls);
  const cur = (await getSetting(db, 'seo', {})) || {};
  cur.lastPing = { at: Date.now(), count: r.count, ok: !!r.ok, status: r.status || null, skipped: !!r.skipped };
  await setSetting(db, 'seo', cur);
  clearSeoCache();
  return json({ ok: true, result: r });
}

// ───────── 명상·전시관 ─────────
async function loungeKpi(ctx) {
  const db = DB(ctx), R = range(ctx);
  const [a, b] = R.ts;
  const r = await db.batch([
    db.prepare("SELECT day, COUNT(*) AS v FROM activities WHERE type = 'meditate' AND day BETWEEN ? AND ? GROUP BY day").bind(R.from, R.to),
    db.prepare(`SELECT ${SQL_DAY('created_at')} AS day, COUNT(*) AS v FROM letters WHERE created_at >= ? AND created_at < ? GROUP BY day`).bind(a, b),
    db.prepare(`SELECT ${SQL_DAY('created_at')} AS day, COUNT(*) AS v FROM pairs WHERE created_at >= ? AND created_at < ? GROUP BY day`).bind(a, b),
    db.prepare("SELECT substr(value, 1, instr(value,'|')-1) AS k, COUNT(*) AS n, COUNT(DISTINCT user_id) AS u, COALESCE(SUM(CAST(substr(value, instr(value,'|')+1) AS INTEGER)),0) AS s FROM activities WHERE type = 'meditate' AND day BETWEEN ? AND ? GROUP BY k ORDER BY n DESC").bind(R.from, R.to),
    db.prepare("SELECT label AS k, COUNT(*) AS n FROM events WHERE type = 'med_start' AND day BETWEEN ? AND ? GROUP BY label").bind(R.from, R.to),
    db.prepare("SELECT label AS k, COUNT(*) AS n FROM events WHERE type = 'med_done' AND day BETWEEN ? AND ? GROUP BY label").bind(R.from, R.to),
    db.prepare('SELECT COUNT(*) AS n, SUM(first_open IS NOT NULL) AS opened, COALESCE(SUM(opens),0) AS opens FROM letters WHERE created_at >= ? AND created_at < ?').bind(a, b),
    db.prepare('SELECT COUNT(*) AS n, SUM(done_at IS NOT NULL) AS done, SUM(user_id IS NULL) AS guest, SUM(b_user_id IS NOT NULL) AS bjoin FROM pairs WHERE created_at >= ? AND created_at < ?').bind(a, b),
    db.prepare('SELECT COUNT(*) AS n, COUNT(DISTINCT user_id) AS u, COALESCE(SUM(hearts),0) AS h FROM postits WHERE created_at >= ? AND created_at < ?').bind(a, b),
    db.prepare('SELECT COUNT(*) AS n, COUNT(DISTINCT user_id) AS u, SUM(dup) AS d FROM capsule_pulls WHERE created_at >= ? AND created_at < ?').bind(a, b),
    db.prepare('SELECT COUNT(*) AS n, COALESCE(SUM(hearts),0) AS h FROM arts WHERE created_at >= ? AND created_at < ?').bind(a, b),
    db.prepare("SELECT COUNT(*) AS n, COUNT(DISTINCT vid) AS v FROM events WHERE type = 'pageview' AND path = '/lounge/letter/view/' AND day BETWEEN ? AND ?").bind(R.from, R.to),
    db.prepare("SELECT COUNT(DISTINCT vid) AS n FROM events WHERE type = 'pageview' AND path LIKE '/lounge/%' AND day BETWEEN ? AND ?").bind(R.from, R.to),
    db.prepare("SELECT path AS k, COUNT(DISTINCT vid) AS n FROM events WHERE type = 'pageview' AND path LIKE '/lounge/%' AND day BETWEEN ? AND ? GROUP BY path ORDER BY n DESC").bind(R.from, R.to),
    db.prepare("SELECT rel AS k, COUNT(*) AS n FROM pairs WHERE created_at >= ? AND created_at < ? GROUP BY rel").bind(a, b),
    db.prepare("SELECT COUNT(*) AS n FROM posts WHERE board = 'diary' AND created_at >= ? AND created_at < ?").bind(a, b),
    db.prepare("SELECT COUNT(*) AS n FROM posts WHERE anon = 1 AND created_at >= ? AND created_at < ?").bind(a, b),
  ]);
  const f = (i, k = 'n') => r[i].results[0][k] || 0;
  return json({
    ok: true, range: R,
    series: { days: days(R.from, R.to), meditates: series(r[0].results, R.from, R.to), letters: series(r[1].results, R.from, R.to), pairs: series(r[2].results, R.from, R.to) },
    meditations: r[3].results, medStarts: r[4].results, medDones: r[5].results,
    letters: { n: f(6), opened: f(6, 'opened'), opens: f(6, 'opens'), viewers: f(11, 'v') },
    pairs: { n: f(7), done: f(7, 'done'), guest: f(7, 'guest'), bjoin: f(7, 'bjoin'), rels: r[14].results },
    postits: { n: f(8), u: f(8, 'u'), hearts: f(8, 'h') }, capsules: { n: f(9), u: f(9, 'u'), dup: f(9, 'd') }, arts: { n: f(10), hearts: f(10, 'h') },
    loungeVisitors: f(12), rooms: r[13].results, diary: f(15), anonPosts: f(16),
  });
}
async function loungeGet(ctx) {
  const db = DB(ctx);
  const p = new URL(ctx.request.url).searchParams;
  const kind = p.get('kind') || 'postits';
  const st = ['visible', 'review', 'hidden', 'deleted'].includes(p.get('status')) ? p.get('status') : null;
  const wall = await getSetting(db, 'wall');
  if (kind === 'postits') {
    const rows = await all(db, `SELECT p.*, u.nickname, (SELECT COUNT(*) FROM reports r WHERE r.target_type = 'postit' AND r.target_id = p.id AND r.status = 'open') AS reports FROM postits p JOIN users u ON u.id = p.user_id ${st ? 'WHERE p.status = ?' : ''} ORDER BY p.status = 'review' DESC, p.id DESC LIMIT 200`, ...(st ? [st] : []));
    return json({ ok: true, wall, items: rows });
  }
  if (kind === 'arts') return json({ ok: true, items: await all(db, `SELECT a.*, u.nickname FROM arts a JOIN users u ON u.id = a.user_id ${st ? 'WHERE a.status = ?' : ''} ORDER BY a.id DESC LIMIT 200`, ...(st ? [st] : [])) });
  if (kind === 'letters') return json({ ok: true, items: await all(db, `SELECT l.id, l.code, l.to_name, l.from_name, l.flowers, l.opens, l.first_open, l.status, l.created_at, substr(l.message,1,200) AS message, u.nickname,
    (SELECT COUNT(*) FROM reports r WHERE r.target_type = 'letter' AND r.target_id = l.id) AS reports FROM letters l JOIN users u ON u.id = l.user_id ${st ? 'WHERE l.status = ?' : ''} ORDER BY reports DESC, l.id DESC LIMIT 200`, ...(st ? [st] : [])) });
  return fail('bad_request');
}
async function loungeUpdate(ctx, { kind, id }) {
  const db = DB(ctx);
  const b = await readJson(ctx.request);
  const table = { postits: 'postits', arts: 'arts', letters: 'letters' }[kind];
  if (!table || !['visible', 'hidden', 'review', 'deleted'].includes(b.status)) return fail('bad_request');
  await db.prepare(`UPDATE ${table} SET status = ? WHERE id = ?`).bind(b.status, int(id)).run();
  return json({ ok: true });
}
async function wallSave(ctx) {
  const db = DB(ctx);
  const b = await readJson(ctx.request);
  const title = clip(b.title, 40), desc = clip(b.desc, 160);
  if (!title) return fail('title_required');
  const cur = (await getSetting(db, 'wall')) || {};
  const id = b.newTheme ? kst().day + '-' + randomCode(4).toLowerCase() : (cur.id || kst().day);
  await setSetting(db, 'wall', { id, title, desc: desc || '' });
  return json({ ok: true, wall: { id, title, desc } });
}

const guard = (fn, roles) => async (ctx, p) => { await ready(ctx.env); await requireAdmin(ctx, roles); return fn(ctx, p); };
const open = (fn) => async (ctx, p) => { await ready(ctx.env); return fn(ctx, p); };

export const onRequest = (ctx) => route(ctx, [
  ['GET', 'status', open(status)],
  ['POST', 'login', open(login)],
  ['POST', 'logout', open(logout)],
  ['GET', 'kpi/overview', guard(overview)],
  ['GET', 'kpi/traffic', guard(traffic)],
  ['GET', 'kpi/pages', guard(pages)],
  ['GET', 'kpi/sources', guard(sources)],
  ['GET', 'kpi/members', guard(members)],
  ['GET', 'kpi/bookings', guard(bookingsKpi)],
  ['GET', 'kpi/engagement', guard(engagement)],
  ['GET', 'kpi/community', guard(communityKpi)],
  ['GET', 'kpi/lounge', guard(loungeKpi)],
  ['GET', 'lounge', guard(loungeGet)],
  ['POST', 'lounge/wall', guard(wallSave)],
  ['POST', 'lounge/:kind/:id', guard(loungeUpdate)],
  ['GET', 'goals', guard(goals)],
  ['POST', 'goals', guard(saveGoals)],
  ['GET', 'bookings', guard((c) => bookingList(c))],
  ['GET', 'bookings.csv', guard((c) => bookingList(c, true))],
  ['POST', 'bookings/:id', guard(bookingUpdate)],
  ['GET', 'classes', guard(classList)],
  ['GET', 'classes/:id', guard(classDetail)],
  ['POST', 'classes/:id', guard(classSave)],
  ['POST', 'classes/:id/sessions', guard(sessionAdd)],
  ['POST', 'sessions/:id', guard(sessionUpdate)],
  ['GET', 'members', guard(memberList)],
  ['GET', 'members/:id', guard(memberDetail)],
  ['POST', 'members/:id', guard(memberUpdate)],
  ['POST', 'members/:id/points', guard(memberPoints, ['admin'])],
  ['POST', 'members/:id/reset-password', guard(memberResetPw, ['admin'])],
  ['GET', 'posts', guard(postList)],
  ['POST', 'posts/:id', guard(postUpdate)],
  ['POST', 'notice', guard(noticeCreate)],
  ['GET', 'comments', guard(commentList)],
  ['POST', 'comments/:id', guard(commentUpdate)],
  ['GET', 'reports', guard(reportList)],
  ['POST', 'reports/:id', guard(reportUpdate)],
  ['GET', 'forms', guard((c) => formList(c))],
  ['GET', 'forms.csv', guard((c) => formList(c, true))],
  ['POST', 'forms/:id', guard(formUpdate)],
  ['GET', 'challenges', guard(challengeList)],
  ['POST', 'challenges/:id', guard(challengeSave)],
  ['GET', 'settings', guard(settingsGet)],
  ['POST', 'settings/oauth', guard(settingsOauth, ['admin'])],
  ['POST', 'settings/retention', guard(settingsRetention, ['admin'])],
  ['GET', 'seo', guard(seoGet)],
  ['POST', 'seo', guard(seoSave, ['admin'])],
  ['POST', 'seo/ping', guard(seoPing, ['admin', 'staff'])],
]);
