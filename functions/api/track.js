// 방문·행동 기록 수집 (쿠키·IP를 저장하지 않음)
import { json, kst, clip, isBot, deviceOf, sameOrigin, getCookie, sha256 } from '../../server/util.js';
import { ready } from '../../server/schema.js';

const TYPES = ['pageview', 'ping', 'leave', 'click', 'booking_open', 'signup_open', 'form_open', 'share', 'test_start', 'test_done',
  'breath_start', 'breath_done', 'sound_play', 'card_draw', 'checkin_open', 'search', 'outbound'];

export function channelOf(refHost, utmSource, utmMedium) {
  const s = (utmSource || '').toLowerCase(), m = (utmMedium || '').toLowerCase();
  if (s) {
    if (/kakao/.test(s)) return 'kakao';
    if (/insta|ig/.test(s)) return 'instagram';
    if (/naver/.test(s)) return m.includes('cpc') ? 'paid' : 'naver';
    if (/google/.test(s)) return m.includes('cpc') ? 'paid' : 'google';
    if (/mail|newsletter/.test(s + m)) return 'email';
    if (/cpc|paid|ad/.test(m)) return 'paid';
    return 'campaign';
  }
  if (!refHost) return 'direct';
  const h = refHost.toLowerCase();
  if (/google\./.test(h)) return 'google';
  if (/naver\.|search\.naver/.test(h)) return 'naver';
  if (/daum\.|kakao/.test(h)) return 'kakao';
  if (/instagram/.test(h)) return 'instagram';
  if (/facebook|fb\.|threads|x\.com|twitter|t\.co|youtube|tiktok/.test(h)) return 'social';
  if (/bing|yahoo|duckduckgo/.test(h)) return 'search_other';
  return 'referral';
}

export async function onRequestPost(ctx) {
  const { request, env } = ctx;
  if (!env.DB || !sameOrigin(request)) return new Response(null, { status: 204 });
  const ua = request.headers.get('user-agent') || '';
  if (isBot(ua)) return new Response(null, { status: 204 });
  let b;
  try {
    const t = await request.text();
    if (t.length > 4000) return new Response(null, { status: 413 });
    b = JSON.parse(t);
  } catch { return new Response(null, { status: 400 }); }
  const path = clip(b.path, 200);
  if (!TYPES.includes(b.type) || !path || !path.startsWith('/') || path.startsWith('/admin')) return new Response(null, { status: 204 });
  const vid = clip(b.vid, 40), sid = clip(b.sid, 40);
  if (!vid || !sid) return new Response(null, { status: 204 });
  await ready(env);
  const ts = Date.now();
  const { day, hour, dow } = kst(ts);
  const host = new URL(request.url).host;
  let refHost = null;
  if (b.ref) { try { refHost = new URL(b.ref).host.replace(/^www\./, ''); } catch {} }
  if (refHost === host) refHost = null;
  const landing = b.landing ? 1 : 0;
  const utmS = landing ? clip(b.utm_source, 60) : null, utmM = landing ? clip(b.utm_medium, 60) : null, utmC = landing ? clip(b.utm_campaign, 80) : null;
  let userId = null;
  if (b.type === 'pageview') {
    const tok = getCookie(request, 'tm_s');
    if (tok && tok.length > 20) {
      const s = await env.DB.prepare("SELECT user_id FROM sessions WHERE token_hash = ? AND kind = 'user' AND expires_at > ?").bind(await sha256(tok), ts).first();
      if (s) userId = s.user_id;
    }
  }
  const label = typeof b.label === 'string' && /^[\w\-:\/.#가-힣 ]{1,80}$/.test(b.label) ? b.label : null;
  const value = Number.isFinite(+b.value) ? Math.max(0, Math.min(7200, Math.round(+b.value))) : null;
  const scroll = Number.isFinite(+b.scroll) ? Math.max(0, Math.min(100, Math.round(+b.scroll))) : null;
  await env.DB.prepare(`INSERT INTO events (ts, day, hour, dow, vid, sid, user_id, type, path, label, ref_host, channel, utm_source, utm_medium, utm_campaign, device, lang, country, value, scroll, landing, new_visitor)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(
    ts, day, hour, dow, vid, sid, userId, b.type, path, label, landing ? refHost : null, landing ? channelOf(refHost, utmS, utmM) : null,
    utmS, utmM, utmC, deviceOf(ua), clip(b.lang, 10), (request.cf && request.cf.country) || null, value, scroll, landing, b.newVisitor ? 1 : 0).run();
  return new Response(null, { status: 204 });
}
