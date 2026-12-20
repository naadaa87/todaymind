// robots.txt: 모든 검색엔진과 AI 답변 서비스에 공개 페이지를 허용하고, 사이트맵을 알린다
import { SITE, seoSettings } from '../server/seo.js';

const RULES = ['Allow: /', 'Disallow: /admin/', 'Disallow: /api/', 'Disallow: /my/', 'Disallow: /community/write/', 'Disallow: /signup/complete/', 'Disallow: /lounge/letter/view/'];
// 검색·AI 답변 서비스 크롤러 (이름을 밝혀 두면 각 서비스가 허용 여부를 분명히 알 수 있다)
const BOTS = ['Googlebot', 'Bingbot', 'Yeti', 'Daumoa', 'Google-Extended', 'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'Applebot', 'Applebot-Extended', 'CCBot', 'Meta-ExternalAgent', 'cohere-ai', 'DuckDuckBot', 'YandexBot'];

export async function onRequestGet(ctx) {
  let pin = '';
  try { pin = ((await seoSettings(ctx.env)).daum || '').trim(); } catch { pin = ''; }
  const groups = ['User-agent: *', ...RULES, ''];
  for (const b of BOTS) groups.push(`User-agent: ${b}`, ...RULES, '');
  const body = [
    '# 오늘마음 todaymind.life',
    ...groups,
    `Sitemap: ${SITE}/sitemap.xml`,
    `Sitemap: ${SITE}/sitemap-community.xml`,
    pin ? `\n#DaumWebMasterTool:${pin}` : '',
  ].join('\n') + '\n';
  return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=600' } });
}
