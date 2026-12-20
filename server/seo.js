// 검색 노출: 대표 주소, 사이트 소유 확인 값, IndexNow(빙·네이버 등 새 글 알림)
import { getSetting } from './schema.js';

export const SITE_HOST = 'todaymind.life';
export const SITE = 'https://' + SITE_HOST;
export const INDEXNOW_KEY = '66638fc84d51cbbc4b8a30602dac130a';

// 검색에 내보내는 게시판 (개인 감정이 담기는 쉼터·한 줄·명상 일기와 익명 글은 제외)
export const INDEX_BOARDS = ['notice', 'tip', 'review', 'meet', 'qna'];
export const BOARD_NAME = { free: '쉼터', line: '오늘의 한 줄', diary: '명상 일기', review: '클래스 후기', tip: '쉼 노하우', meet: '함께해요', qna: '궁금해요', notice: '공지' };
export const KIND_NAME = { duo: '둘이 함께', oneday: '원데이 클래스', program: '4주 프로그램', open: '오픈 나이트', meetup: '모임', online: '온라인 클래스', retreat: '리트릿' };

export const postIndexable = (p) => !!p && INDEX_BOARDS.includes(p.board) && !p.anon;

let cache = { at: 0, v: null };
export async function seoSettings(env, fresh = false) {
  if (!fresh && cache.v && Date.now() - cache.at < 60000) return cache.v;
  let v = {};
  try { v = (await getSetting(env.DB, 'seo', {})) || {}; } catch { v = {}; }
  cache = { at: Date.now(), v };
  return v;
}
export function clearSeoCache() { cache = { at: 0, v: null }; }

// 대표 도메인이 실제로 이 사이트를 내보내고 있는지 (연결 전에는 pages.dev 를 그대로 둔다)
let live = { at: 0, ok: false };
export async function apexLive() {
  if (Date.now() - live.at < 600000) return live.ok;
  let ok = false;
  try {
    const r = await fetch(SITE + '/healthz.txt', { cf: { cacheTtl: 0 } });
    ok = r.ok && (await r.text()).includes('todaymind-ok');
  } catch { ok = false; }
  live = { at: Date.now(), ok };
  return ok;
}

// IndexNow: 빙, 네이버, 얀덱스 등 참여 검색엔진에 바뀐 주소를 바로 알린다
export async function indexNow(urls) {
  const list = [...new Set(urls.filter(Boolean).map((u) => (u.startsWith('http') ? u : SITE + u)))].slice(0, 10000);
  if (!list.length || !(await apexLive())) return { ok: false, skipped: true, count: 0 };
  try {
    const r = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: SITE_HOST, key: INDEXNOW_KEY, keyLocation: `${SITE}/${INDEXNOW_KEY}.txt`, urlList: list }),
    });
    return { ok: r.status === 200 || r.status === 202, status: r.status, count: list.length };
  } catch (e) {
    return { ok: false, error: String(e), count: list.length };
  }
}

export const escHtml = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const ldJson = (o) => JSON.stringify({ '@context': 'https://schema.org', ...o }).replace(/</g, '\\u003c');
