"""오늘마음 콘텐츠(마음 매거진 글, 자주 묻는 질문) 읽기와 마크다운 변환."""
import os, re, json, html

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONTENT = os.path.join(ROOT, 'tools', 'content')

CATEGORIES = ['명상 기초', '호흡', '잠과 휴식', '불안과 스트레스', '일상의 쉼', '나 돌보기', '관계', '클래스와 체험', '기업과 팀']


def parse_front(text):
    m = re.match(r'^---\n(.*?)\n---\n(.*)$', text, re.S)
    meta, body = {}, text
    if m:
        body = m.group(2)
        key = None
        for line in m.group(1).split('\n'):
            if line.startswith('- ') and key == 'faq':
                q, a = line[2:].split(' | ', 1)
                meta['faq'].append((q.strip(), a.strip()))
                continue
            k, _, v = line.partition(':')
            key = k.strip()
            v = v.strip()
            if key == 'faq':
                meta['faq'] = []
            elif key in ('keywords', 'med'):
                meta[key] = [x.strip() for x in v.split(',') if x.strip()]
            elif key == 'cta':
                u, _, t = v.partition(' | ')
                meta['cta'] = (u.strip(), t.strip())
            else:
                meta[key] = v
    meta.setdefault('faq', [])
    meta.setdefault('med', [])
    meta['body'] = body.strip()
    return meta


def load_articles():
    d = os.path.join(CONTENT, 'guide')
    arts = []
    for f in sorted(os.listdir(d)):
        if f.endswith('.md'):
            a = parse_front(open(os.path.join(d, f), encoding='utf-8').read())
            a['file'] = f
            a['date'] = a.get('date') or '2026-12-20'
            a['url'] = f"/magazine/{a['slug']}/"
            a['text'] = plain(a['body'])
            a['minutes'] = max(2, -(-len(a['text']) // 400))
            arts.append(a)
    return arts


def load_faq():
    return json.load(open(os.path.join(CONTENT, 'faq.json'), encoding='utf-8'))


def inline(s):
    s = html.escape(s, quote=False)
    s = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', s)
    s = re.sub(r'\[([^\]]+)\]\(([^)\s]+)\)', lambda m: f'<a href="{html.escape(m.group(2))}">{m.group(1)}</a>', s)
    return s


def plain(md):
    t = re.sub(r'\[([^\]]+)\]\([^)]+\)', r'\1', md)
    t = re.sub(r'\*\*(.+?)\*\*', r'\1', t)
    t = re.sub(r'^(#{1,3} |> |- |\d+\. )', '', t, flags=re.M)
    t = t.replace('|', ' ')
    return re.sub(r'\s+', ' ', t).strip()


def md_html(md):
    out, para, lst, quote, table = [], [], None, [], []

    def flush():
        nonlocal para, lst, quote, table
        if para:
            out.append('<p>' + ' '.join(inline(x) for x in para) + '</p>'); para = []
        if lst:
            tag, items = lst
            out.append(f'<{tag}>' + ''.join(f'<li>{inline(i)}</li>' for i in items) + f'</{tag}>'); lst = None
        if quote:
            out.append('<blockquote>' + ''.join(f'<p>{inline(q)}</p>' for q in quote) + '</blockquote>'); quote = []
        if table:
            rows = [[c.strip() for c in r.strip('|').split('|')] for r in table if not re.match(r'^\|\s*-', r)]
            h = rows[0]
            out.append('<div class="tbl"><table><thead><tr>' + ''.join(f'<th>{inline(c)}</th>' for c in h) + '</tr></thead><tbody>' +
                       ''.join('<tr>' + ''.join(f'<td>{inline(c)}</td>' for c in r) + '</tr>' for r in rows[1:]) + '</tbody></table></div>')
            table = []

    for line in md.split('\n'):
        s = line.rstrip()
        if not s.strip():
            flush(); continue
        if s.startswith('## '):
            flush(); out.append(f'<h2>{inline(s[3:])}</h2>'); continue
        if s.startswith('### '):
            flush(); out.append(f'<h3>{inline(s[4:])}</h3>'); continue
        if s.startswith('> '):
            if not quote: flush()
            quote.append(s[2:]); continue
        if s.startswith('|'):
            if not table: flush()
            table.append(s); continue
        m = re.match(r'^(\d+)\. (.*)', s)
        if m or s.startswith('- '):
            tag = 'ol' if m else 'ul'
            item = m.group(2) if m else s[2:]
            if not lst or lst[0] != tag:
                flush(); lst = (tag, [])
            lst[1].append(item); continue
        if lst or quote or table:
            flush()
        para.append(s.strip())
    flush()
    return '\n'.join(out)
