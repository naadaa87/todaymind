// 모든 요청 앞단: 대표 주소로 모으기, 검색 등록 확인 태그, 검색엔진용 본문 미리 채우기(글·클래스)
import { kst, addDays } from '../server/util.js';
import { SITE, SITE_HOST, apexLive, seoSettings, postIndexable, BOARD_NAME, KIND_NAME, escHtml as E, ldJson } from '../server/seo.js';

const SKIP = /^\/(api|assets|admin)\//;

async function canonicalHost(ctx, url) {
  const host = url.hostname;
  if (host === 'www.' + SITE_HOST) return Response.redirect(SITE + url.pathname + url.search, 301);
  if (host === 'todaymind.pages.dev' && !url.pathname.startsWith('/api/') && (await apexLive())) {
    return Response.redirect(SITE + url.pathname + url.search, 301);
  }
  return null;
}

function fmtDay(ts) {
  const d = kst(ts).day.split('-');
  return `${+d[0]}년 ${+d[1]}월 ${+d[2]}일`;
}

class SetAttr {
  constructor(attr, val) { this.attr = attr; this.val = val; }
  element(el) { el.setAttribute(this.attr, this.val); }
}
class SetText {
  constructor(t) { this.t = t; }
  element(el) { el.setInnerContent(this.t); }
}
class SetHtml {
  constructor(h) { this.h = h; }
  element(el) { el.setInnerContent(this.h, { html: true }); }
}
class Append {
  constructor(h) { this.h = h; }
  element(el) { el.append(this.h, { html: true }); }
}

// 공통: 제목·설명·주소·검색 허용 여부·구조화 데이터 바꾸기
function rewriteMeta(rw, { title, desc, url, index, ld, ogType }) {
  if (title) rw.on('title', new SetText(title)).on('meta[property="og:title"]', new SetAttr('content', title)).on('meta[name="twitter:title"]', new SetAttr('content', title));
  if (desc) rw.on('meta[name="description"]', new SetAttr('content', desc)).on('meta[property="og:description"]', new SetAttr('content', desc)).on('meta[name="twitter:description"]', new SetAttr('content', desc));
  if (url) rw.on('link[rel="canonical"]', new SetAttr('href', url)).on('meta[property="og:url"]', new SetAttr('content', url));
  if (ogType) rw.on('meta[property="og:type"]', new SetAttr('content', ogType));
  rw.on('meta[name="robots"]', new SetAttr('content', index ? 'index,follow,max-image-preview:large,max-snippet:-1' : 'noindex,follow'));
  if (ld) rw.on('head', new Append(ld.map((o) => `<script type="application/ld+json">${ldJson(o)}</script>`).join('')));
  return rw;
}

const clipText = (s, n) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
const crumbs = (items) => ({ '@type': 'BreadcrumbList', itemListElement: items.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: SITE + u })) });

async function ssrPost(ctx, url, rw) {
  const id = parseInt(url.searchParams.get('id'), 10);
  const db = ctx.env.DB;
  const p = id ? await db.prepare("SELECT p.id, p.board, p.title, p.body, p.anon, p.created_at, p.updated_at, p.comment_count, p.todak_count, u.nickname FROM posts p JOIN users u ON u.id = p.user_id WHERE p.id = ? AND p.status = 'visible'").bind(id).first() : null;
  if (!p) return rewriteMeta(rw, { index: false });
  const index = postIndexable(p);
  const head = p.title || clipText(p.body, 30);
  const author = p.anon ? '익명' : p.nickname || '오늘마음 회원';
  const canonical = `${SITE}/community/post/?id=${p.id}`;
  const board = BOARD_NAME[p.board] || '커뮤니티';
  const html = `<div class="card pad-l"><span class="tag brand">${E(board)}</span><h1 style="font-size:26px;font-weight:800;margin:12px 0 6px">${E(head)}</h1><p class="ssr-note">${E(author)} · ${fmtDay(p.created_at)} · 댓글 ${p.comment_count || 0}</p><div class="prose" style="margin-top:18px">${E(p.body)}</div></div>`;
  rw.on('#post', new SetHtml(html));
  const ld = index ? [{
    '@type': 'DiscussionForumPosting', headline: head, text: clipText(p.body, 2000), url: canonical,
    datePublished: new Date(p.created_at).toISOString(), dateModified: new Date(p.updated_at || p.created_at).toISOString(),
    author: { '@type': 'Person', name: author }, inLanguage: 'ko-KR', commentCount: p.comment_count || 0,
    interactionStatistic: { '@type': 'InteractionCounter', interactionType: 'https://schema.org/LikeAction', userInteractionCount: p.todak_count || 0 },
    isPartOf: { '@type': 'WebPage', name: '오늘마음 커뮤니티 ' + board, url: SITE + '/community/' },
  }, crumbs([['홈', '/'], ['커뮤니티', '/community/'], [head, '/community/post/?id=' + p.id]])] : null;
  return rewriteMeta(rw, { title: `${head} | ${board} | 오늘마음 커뮤니티`, desc: clipText(p.body, 140), url: canonical, index, ld, ogType: 'article' });
}

function sessionLd(c, s, url) {
  const start = s.starts_at + ':00+09:00';
  const end = new Date(Date.parse(start) + (c.duration || 90) * 60000).toISOString();
  const online = c.kind === 'online' || c.area === '온라인';
  return {
    '@type': 'Event', name: c.title, description: clipText(c.summary || c.description, 300), startDate: start, endDate: end,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: online ? 'https://schema.org/OnlineEventAttendanceMode' : 'https://schema.org/OfflineEventAttendanceMode',
    location: online ? { '@type': 'VirtualLocation', url } : { '@type': 'Place', name: c.place || c.area, address: { '@type': 'PostalAddress', streetAddress: c.address || c.place || c.area, addressLocality: c.area, addressRegion: c.area === '경기 근교' ? '경기도' : '서울특별시', addressCountry: 'KR' } },
    image: [SITE + '/assets/img/og.png'], url,
    organizer: { '@type': 'Organization', name: '오늘마음', url: SITE },
    ...(c.leader ? { performer: { '@type': 'Person', name: c.leader } } : {}),
    offers: { '@type': 'Offer', price: c.price || 0, priceCurrency: 'KRW', availability: s.left > 0 ? 'https://schema.org/InStock' : 'https://schema.org/SoldOut', url, validFrom: new Date(c.created_at || Date.now()).toISOString() },
  };
}

const TAKEN = "COALESCE((SELECT SUM(b.people) FROM bookings b WHERE b.session_id = s.id AND b.status IN ('requested','confirmed','attended')),0)";

async function ssrClass(ctx, url, rw) {
  const id = parseInt(url.searchParams.get('id'), 10);
  const db = ctx.env.DB;
  const c = id ? await db.prepare("SELECT * FROM classes WHERE id = ? AND status IN ('open','soon','closed')").bind(id).first() : null;
  if (!c) return rewriteMeta(rw, { index: false });
  const until = addDays(kst().day, 63) + 'T23:59';
  const ss = (await db.prepare(`SELECT s.starts_at, COALESCE(s.capacity, ${c.capacity}) - ${TAKEN} AS left FROM class_sessions s WHERE s.class_id = ? AND s.status = 'open' AND s.starts_at > ? AND s.starts_at <= ? ORDER BY s.starts_at LIMIT 6`).bind(c.id, kst().iso, until).all()).results;
  const canonical = `${SITE}/classes/view/?id=${c.id}`;
  const kind = KIND_NAME[c.kind] || '클래스';
  const price = c.price ? c.price.toLocaleString('ko-KR') + '원' + (c.unit === 'team' ? ` (${c.team_size || 2}인 1팀)` : '') : '무료';
  const when = ss.map((s) => `<li>${E(s.starts_at.replace('T', ' '))}</li>`).join('');
  const html = `<div><span class="tag brand">${E(kind)}</span><h1 style="font-size:28px;font-weight:800;margin:12px 0 8px">${E(c.emoji || '')} ${E(c.title)}</h1><p style="font-size:17px">${E(c.summary || '')}</p>
<div class="prose" style="margin-top:16px">${E(c.description || '')}</div>
<p class="ssr-note" style="margin-top:14px">📍 ${E(c.area || '')} ${E(c.place || '')} · ⏱ ${c.duration}분 · ${E(price)}${c.leader ? ' · 진행 ' + E(c.leader) : ''}</p></div>
<div>${when ? `<h2 style="font-size:18px;font-weight:800">다가오는 일정</h2><ul>${when}</ul>` : '<p class="ssr-note">다음 일정을 준비하고 있어요.</p>'}</div>`;
  rw.on('#detail', new SetHtml(html));
  const events = !!(await seoSettings(ctx.env)).events;
  const ld = [...(events ? ss.map((s) => sessionLd(c, s, canonical)) : []), crumbs([['홈', '/'], ['클래스', '/classes/'], [c.title, '/classes/view/?id=' + c.id]])];
  const desc = clipText(`${c.area || ''} ${kind} · ${c.summary || ''} ${c.duration}분 · ${price}.`, 150);
  return rewriteMeta(rw, { title: `${c.title} · ${c.area || ''} ${kind} | 오늘마음`, desc, url: canonical, index: c.status !== 'closed', ld });
}

async function ssrClassList(ctx, rw) {
  const db = ctx.env.DB;
  const until = addDays(kst().day, 35) + 'T23:59';
  const rows = (await db.prepare(`SELECT c.id, c.title, c.summary, c.area, c.price, c.unit, c.kind, c.emoji, c.color, MIN(s.starts_at) AS next
    FROM classes c JOIN class_sessions s ON s.class_id = c.id AND s.status = 'open' AND s.starts_at > ? AND s.starts_at <= ?
    WHERE c.status = 'open' GROUP BY c.id ORDER BY next LIMIT 30`).bind(kst().iso, until).all()).results;
  if (!rows.length) return rw;
  const html = rows.map((c) => `<a class="card pad" href="/classes/view/?id=${c.id}" style="display:block"><span class="tag">${E(KIND_NAME[c.kind] || '')}</span><h3 style="font-size:18px;font-weight:800;margin:10px 0 6px">${E(c.emoji || '')} ${E(c.title)}</h3><p class="ssr-note">${E(c.summary || '')}</p><p class="ssr-note" style="margin-top:8px">📍 ${E(c.area)} · ${c.price ? c.price.toLocaleString('ko-KR') + '원' : '무료'} · 다음 일정 ${E(c.next.replace('T', ' '))}</p></a>`).join('');
  rw.on('#list', new SetHtml(html));
  rw.on('head', new Append(`<script type="application/ld+json">${ldJson({ '@type': 'ItemList', name: '오늘마음 클래스·모임', itemListElement: rows.map((c, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/classes/view/?id=${c.id}`, name: c.title })) })}</script>`));
  return rw;
}

export async function onRequest(ctx) {
  const url = new URL(ctx.request.url);
  const redirect = await canonicalHost(ctx, url);
  if (redirect) return redirect;

  const res = await ctx.next();
  const preview = url.hostname.endsWith('.todaymind.pages.dev');
  if (ctx.request.method !== 'GET' || SKIP.test(url.pathname) || !(res.headers.get('content-type') || '').includes('text/html')) {
    if (preview) { const r = new Response(res.body, res); r.headers.set('X-Robots-Tag', 'noindex'); return r; }
    return res;
  }

  let rw = new HTMLRewriter();
  // 검색엔진 사이트 소유 확인 태그 (관리자 → 검색 노출에서 입력)
  try {
    const s = await seoSettings(ctx.env);
    const tags = [['google-site-verification', s.google], ['naver-site-verification', s.naver], ['msvalidate.01', s.bing], ['yandex-verification', s.yandex]]
      .filter(([, v]) => v).map(([n, v]) => `<meta name="${n}" content="${E(v)}">`).join('');
    if (tags) rw.on('head', new Append(tags));
  } catch { /* 설정을 못 읽어도 페이지는 그대로 */ }

  try {
    const p = url.pathname;
    if (p === '/community/post/' || p === '/community/post') rw = await ssrPost(ctx, url, rw);
    else if (p === '/classes/view/' || p === '/classes/view') rw = await ssrClass(ctx, url, rw);
    else if (p === '/classes/' && !url.search) rw = await ssrClassList(ctx, rw);
  } catch (e) { console.log("ssr_fail", String(e && e.stack || e)); /* 미리 채우기에 실패해도 화면은 스크립트가 그린다 */ }

  const out = rw.transform(res);
  if (preview) { const r = new Response(out.body, out); r.headers.set('X-Robots-Tag', 'noindex'); return r; }
  return out;
}
