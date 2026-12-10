// 문의·신청 접수: 기업·단체, 진행자·공간, 프로그램 대기, 일반 문의
import { json, fail, readJson, clip, sameOrigin, HttpError } from '../../server/util.js';
import { ready } from '../../server/schema.js';
import { currentUser } from '../../server/auth.js';

const KINDS = {
  business: { label: '기업·단체 문의', fields: ['size', 'type', 'when', 'budget', 'message'] },
  host: { label: '진행자·공간 지원', fields: ['role', 'field', 'career', 'area', 'link', 'message'] },
  contact: { label: '일반 문의', fields: ['topic', 'message'] },
};

export async function onRequestPost(ctx) {
  try {
    if (!sameOrigin(ctx.request)) return fail('bad_origin', 403);
    await ready(ctx.env);
    const db = ctx.env.DB;
    const b = await readJson(ctx.request);
    if (b.hp) return json({ ok: true });
    if (b.t && Date.now() - Number(b.t) < 3000) return fail('too_fast');
    const kind = KINDS[b.kind] ? b.kind : null;
    if (!kind) return fail('bad_kind');
    const name = clip(b.name, 40), phone = clip(b.phone, 20), email = clip(b.email, 120);
    if (!name) return fail('name_required');
    if (!phone && !email) return fail('contact_required');
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('email_invalid');
    if (!b.agree) return fail('agree_required');
    const payload = {};
    for (const f of KINDS[kind].fields) { const v = clip(b[f], f === 'message' ? 2000 : 200); if (v) payload[f] = v; }
    const u = await currentUser(ctx);
    const recent = await db.prepare('SELECT COUNT(*) AS n FROM forms WHERE created_at > ? AND (email = ? OR phone = ?)').bind(Date.now() - 3600e3, email || '-', phone || '-').first();
    if (recent.n >= 5) return fail('too_many');
    await db.prepare('INSERT INTO forms (kind, user_id, name, org, phone, email, payload, channel, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)')
      .bind(kind, u ? u.id : null, name, clip(b.org, 80), phone, email, JSON.stringify(payload), clip(b.channel, 30), Date.now(), Date.now()).run();
    return json({ ok: true });
  } catch (e) {
    if (e instanceof HttpError) return fail(e.code, e.status);
    console.error(e); return fail('server_error', 500);
  }
}
