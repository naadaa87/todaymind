// 사이트맵(동적): 검색에 내보내는 커뮤니티 글과 열려 있는 클래스
import { SITE, INDEX_BOARDS } from '../server/seo.js';
import { kst } from '../server/util.js';

export async function onRequestGet(ctx) {
  const db = ctx.env.DB;
  let posts = [], classes = [];
  try {
    posts = (await db.prepare(`SELECT id, COALESCE(updated_at, created_at) AS t FROM posts WHERE status = 'visible' AND anon = 0 AND board IN (${INDEX_BOARDS.map(() => '?').join(',')}) ORDER BY id DESC LIMIT 5000`).bind(...INDEX_BOARDS).all()).results;
    classes = (await db.prepare("SELECT c.id, c.created_at AS t FROM classes c WHERE c.status IN ('open','soon') AND EXISTS (SELECT 1 FROM class_sessions s WHERE s.class_id = c.id AND s.status = 'open' AND s.starts_at > ?) ORDER BY c.sort, c.id").bind(kst().iso).all()).results;
  } catch { /* 데이터베이스 준비 전에는 빈 사이트맵 */ }
  const day = (t) => (t ? new Date(t).toISOString().slice(0, 10) : kst().day);
  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';
  for (const c of classes) xml += `  <url><loc>${SITE}/classes/view/?id=${c.id}</loc><lastmod>${kst().day}</lastmod><priority>0.7</priority></url>\n`;
  for (const p of posts) xml += `  <url><loc>${SITE}/community/post/?id=${p.id}</loc><lastmod>${day(p.t)}</lastmod><priority>0.4</priority></url>\n`;
  xml += '</urlset>\n';
  return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=1800' } });
}
