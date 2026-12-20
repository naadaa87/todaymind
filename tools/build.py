#!/usr/bin/env python3
"""오늘마음 페이지 생성기: tools/pages/*.html 본문에 공통 머리·메뉴·푸터를 입혀 정적 HTML을 만든다.
실행: python3 tools/build.py  (저장소 최상단에서)"""
import os, sys, json, html, datetime
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import content_lib as CL

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUB = os.path.join(ROOT, 'public')
SITE = 'https://todaymind.life'
INDEXNOW_KEY = '66638fc84d51cbbc4b8a30602dac130a'
BUILD_DAY = datetime.date.today().isoformat()
VER = '20261211b'

# (출력 경로, 본문 파일, 제목, 설명, 페이지 스크립트, 검색 노출)
PAGES = [
    ('/', 'home', '오늘마음 · 3분 명상과 마음 쉼, 힐링 클래스', '무료 3분 명상과 가이드 명상, 호흡법, 마음 날씨 기록, 마음 편지와 우리 사이 테스트, 서울 명상·사운드 힐링 클래스까지. 혼자도 둘이도 편하게 쉬어 가는 마음 쉼 플랫폼 오늘마음.', 'cards,art,home', True),
    ('/meditate/', 'meditate', '무료 가이드 명상 16편 · 3분 명상, 수면 명상, 불안할 때 명상 | 오늘마음', '아침·낮·밤 오늘의 명상, 잠이 안 올 때·불안할 때·집중이 안 될 때 듣는 무료 가이드 명상과 자유 명상 타이머. 자막과 음성 안내로 3분이면 충분해요.', 'sound,meditate', True),
    ('/meditate/play/', 'player', '명상 듣기 | 오늘마음', '자막과 음성 안내, 배경 소리와 함께 하는 가이드 명상', 'sound,player', False),
    ('/lounge/', 'lounge', '마음 전시관 | 오늘마음', '마음 꽃다발 편지, 응원의 벽, 마음 캡슐 뽑기, 우리 사이 테스트, 마음 무늬 갤러리. 구경하고 참여하는 온라인 마음 전시관이에요.', 'art,lounge', True),
    ('/lounge/letter/', 'letter', '마음 꽃다발 편지 · 감사 편지 보내기 | 오늘마음', '소중한 사람의 좋은 점을 꽃 세 송이로 고르고 감사 편지와 함께 링크로 보내 보세요. 받는 사람은 가입 없이 열어 볼 수 있어요.', 'letter', True),
    ('/lounge/letter/view/', 'letter-view', '마음 편지가 도착했어요 | 오늘마음', '누군가 당신의 좋은 점을 꽃다발로 엮어 보냈어요. 열어 보세요.', 'letter', False, '/assets/img/og-letter.png', '💌 마음 꽃다발 편지가 도착했어요'),
    ('/lounge/wall/', 'wall', '응원의 벽 | 오늘마음', '이름 없이 붙이는 응원 포스트잇. 오늘 누군가에게 필요한 한마디를 남겨 주세요.', 'art,wall', True),
    ('/lounge/capsule/', 'capsule', '마음 캡슐 뽑기 | 오늘마음', '하루 한 번, 마음 캡슐을 뽑아 36종 도감을 채워 보세요.', 'capsule', True),
    ('/lounge/pair/', 'pair', '우리 사이 테스트 · 커플·친구 테스트 | 오늘마음', '우리는 서로를 얼마나 알까? 10개 질문에 답하고 링크를 보내면 둘의 앎 지수와 닮음 지수, 관계 유형을 알려 드려요. 커플, 친구, 가족 누구와도 무료.', 'pair', True, '/assets/img/og-pair.png', '👫 우리는 서로를 얼마나 알까?'),
    ('/lounge/gallery/', 'gallery', '마음 무늬 갤러리 | 오늘마음', '오늘의 마음 날씨와 감정으로 세상에 하나뿐인 무늬를 만들고 갤러리에 걸어 보세요.', 'art,gallery', True),
    ('/classes/', 'classes', '서울 명상·힐링 원데이 클래스 | 오늘마음', '퇴근 후 서울에서 듣는 명상, 싱잉볼 사운드 배스, 차 명상, 걷기 모임, 둘이 가는 대화 살롱. 지역·날짜·종류별로 찾고 바로 예약하세요.', 'classes', True),
    ('/classes/view/', 'class', '클래스 | 오늘마음', '클래스 일정과 장소를 확인하고 예약을 신청하세요.', 'class', True),
    ('/rest/', 'rest', '호흡 타이머·마음 날씨·소리 풍경 | 오늘의 쉼 | 오늘마음', '4-7-8 호흡과 박스 호흡 타이머, 빗소리·파도·싱잉볼 소리 풍경, 마음 날씨 감정 기록, 마음 카드로 지금 바로 잠깐 쉬어 가세요.', 'sound,cards,rest', True),
    ('/test/', 'test', '쉼 유형 테스트 · 나에게 맞는 휴식법 찾기 | 오늘마음', '12개 질문으로 알아보는 나에게 맞는 쉼. 달빛 고요형부터 숲속 햇살형까지 여섯 가지 유형과 어울리는 명상, 클래스를 추천해 드려요.', 'test', True),
    ('/challenges/', 'challenges', '챌린지 | 오늘마음', '잠들기 전 폰 내려놓기, 하루 한 줄 감사처럼 작은 습관을 함께 만들어요.', 'challenges', True),
    ('/community/', 'community', '커뮤니티 | 오늘마음', '쉼터, 오늘의 한 줄, 클래스 후기, 쉼 노하우. 서로 토닥이는 오늘마음 커뮤니티.', 'community', True),
    ('/community/post/', 'post', '커뮤니티 | 오늘마음', '오늘마음 커뮤니티 글', 'post', True),
    ('/community/write/', 'write', '글쓰기 | 오늘마음', '커뮤니티에 글 쓰기', 'write', False),
    ('/ranking/', 'ranking', '랭킹 | 오늘마음', '이번 주 마음씨 랭킹, 응원왕, 기록왕, 이야기꾼.', 'ranking', True),
    ('/guide/', 'guide', '등급·뱃지 안내 | 오늘마음', '씨앗에서 숲까지 일곱 등급, 마음씨 받는 법, 뱃지 도감.', 'guide', True),
    ('/my/', 'my', '마이페이지 | 오늘마음', '내 등급, 마음씨, 뱃지, 마음 날씨 기록, 예약 내역', 'art,my', False),
    ('/login/', 'login', '로그인 | 오늘마음', '오늘마음 로그인', 'auth', False),
    ('/signup/', 'signup', '가입하기 | 오늘마음', '가입하면 마음씨 100을 드려요. 카카오, 구글, 이메일로 가입할 수 있어요.', 'auth', True),
    ('/signup/complete/', 'complete', '가입 마무리 | 오늘마음', '닉네임을 정하고 가입을 마무리하세요.', 'auth', False),
    ('/about/', 'about', '오늘마음 소개', '오늘마음은 병원과 혼자 참기 사이, 마음이 쉬어 갈 자리를 함께 찾는 곳입니다.', None, True),
    ('/business/', 'business', '기업·단체 프로그램 | 오늘마음', '임직원 마음 쉼 워크숍, 팀 프로그램, 임직원 멤버십을 문의하세요.', 'forms', True),
    ('/host/', 'host', '진행자·공간 지원 | 오늘마음', '명상·싱잉볼·요가·글쓰기 진행자와 공간 운영자를 기다립니다.', 'forms', True),
    ('/contact/', 'contact', '문의하기 | 오늘마음', '오늘마음에 궁금한 점을 남겨 주세요.', 'forms', True),
    ('/faq/', '@faq', '자주 묻는 질문 | 오늘마음', '오늘마음 이용 방법, 명상, 마음 전시관, 클래스 예약, 마음씨와 회원에 대해 자주 묻는 질문을 모았어요.', None, True),
    ('/search/', 'search', '검색 | 오늘마음', '명상, 마음 매거진 글, 자주 묻는 질문을 한 번에 찾아보세요.', 'search', False),
    ('/help/', 'help', '도움이 필요할 때 | 오늘마음', '힘든 마음이 오래 이어질 때 연락할 수 있는 곳', None, True),
    ('/privacy/', 'privacy', '개인정보처리방침 | 오늘마음', '오늘마음 개인정보처리방침', None, True),
    ('/terms/', 'terms', '이용약관 | 오늘마음', '오늘마음 이용약관', None, True),
]

NAV = [('/meditate/', '명상'), ('/rest/', '오늘의 쉼'), ('/lounge/', '마음 전시관<span class="new">N</span>'), ('/classes/', '클래스'), ('/magazine/', '매거진'), ('/challenges/', '챌린지'), ('/community/', '커뮤니티')]
TABS = [('/', '🏠', '홈'), ('/meditate/', '🧘', '명상'), ('/lounge/', '🖼️', '전시관'), ('/community/', '💬', '커뮤니티'), ('/my/', '🌱', '마이')]

LOGO = '<svg viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="tmlg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#A396FF"/><stop offset="1" stop-color="#6C5AEE"/></linearGradient></defs><path d="M16 7.5c7 0 12 4.8 12 11.6 0 6.4-5 10.4-12 10.4S4 25.5 4 19.1C4 12.3 9 7.5 16 7.5z" fill="url(#tmlg)"/><path d="M16 7.6c-.2-2.2.8-4 2.6-5" stroke="#6DC89B" stroke-width="1.7" fill="none" stroke-linecap="round"/><path d="M18.4 2.6c1.6-1.4 4-1.1 4.8.3-1.5 1.4-3.5 1.5-4.8-.3z" fill="#8FDCB2"/><ellipse cx="12" cy="18.6" rx="1.5" ry="1.8" fill="#fff"/><ellipse cx="20" cy="18.6" rx="1.5" ry="1.8" fill="#fff"/><path d="M14.2 22.2q1.8 1.6 3.6 0" stroke="#fff" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg>'

ORG_ID = SITE + '/#org'
ORG = {
    '@type': 'Organization', '@id': ORG_ID, 'name': '오늘마음', 'alternateName': ['todaymind', 'Today Mind'],
    'url': SITE + '/', 'logo': {'@type': 'ImageObject', 'url': SITE + '/assets/img/icon-512.png', 'width': 512, 'height': 512},
    'email': 'spaceblank0100@gmail.com',
    'description': '무료 가이드 명상, 호흡 타이머, 마음 날씨 기록, 마음 편지와 우리 사이 테스트, 서울 명상·사운드 힐링 클래스를 한곳에 모은 마음 쉼 플랫폼',
    'parentOrganization': {'@type': 'Organization', 'name': '주식회사 블랭크'},
    'areaServed': {'@type': 'Country', 'name': '대한민국'},
    'knowsAbout': ['명상', '마음챙김', '호흡법', '수면 명상', '스트레스 관리', '번아웃', '싱잉볼', '사운드 배스', '감사 일기', '감정 일기'],
}
PUBLISHER = {'@id': ORG_ID}


def ld(*objs):
    out = ''
    for o in objs:
        if o:
            j = json.dumps({'@context': 'https://schema.org', **o}, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
            out += f'<script type="application/ld+json">{j}</script>\n'
    return out


def crumbs(items):
    return {'@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'name': n, 'item': SITE + u} for i, (n, u) in enumerate(items)]}


def faq_ld(pairs):
    if not pairs:
        return None
    return {'@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in pairs]}


def head(title, desc, path, index, og_image=None, og_title=None, jsonld='', og_type='website', extra=''):
    url = SITE + path
    img = og_image or SITE + '/assets/img/og.png'
    robots = '<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">' if index else '<meta name="robots" content="noindex">'
    return f'''<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(desc)}">
{robots}
<link rel="canonical" href="{url}">
<meta property="og:type" content="{og_type}"><meta property="og:site_name" content="오늘마음">
<meta property="og:title" content="{html.escape(og_title or title)}"><meta property="og:description" content="{html.escape(desc)}">
<meta property="og:url" content="{url}"><meta property="og:image" content="{img}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:locale" content="ko_KR">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="{html.escape(og_title or title)}"><meta name="twitter:description" content="{html.escape(desc)}"><meta name="twitter:image" content="{img}">
{extra}<meta name="naver-site-verification" content="4b56f7b1d3525c15b536c7090d838809e794d980">
<meta name="theme-color" content="#ffffff">
<meta name="application-name" content="오늘마음"><meta name="apple-mobile-web-app-title" content="오늘마음">
<script>window.TM_VER='{VER}'</script>
<link rel="icon" href="/assets/img/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/assets/img/icon-180.png">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="alternate" type="application/rss+xml" title="오늘마음 마음 매거진" href="{SITE}/rss.xml">
<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<link rel="stylesheet" href="/assets/css/app.css?v={VER}">
{jsonld}</head>
<body>
<a class="sr" href="#main">본문 바로가기</a>
<header class="hd"><div class="wrap">
<a class="logo" href="/" aria-label="오늘마음 홈">{LOGO}오늘마음</a>
<nav class="nav" aria-label="주 메뉴">{''.join(f'<a href="{h}">{t}</a>' for h, t in NAV)}</nav>
<div class="hd-right"><a class="icon-btn" href="/search/" aria-label="검색"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg></a><div id="hd-user" class="row" style="gap:8px"></div>
<button class="icon-btn burger" id="burger" aria-label="메뉴 열기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button></div>
</div></header>
<main id="main">
'''


FOOT = f'''</main>
<div class="help-strip"><div class="wrap"><b>힘든 마음이 오래 이어진다면 혼자 견디지 마세요.</b><span>자살예방상담전화 <a href="tel:109">109</a> · 정신건강위기상담 <a href="tel:15770199">1577-0199</a> (24시간)</span><a href="/help/">도움받을 수 있는 곳</a></div></div>
<footer class="ft"><div class="wrap">
<div class="cols">
<div><a class="logo" href="/" style="margin-bottom:10px">{LOGO}오늘마음</a><p>오늘 마음, 잠깐 쉬어 가요.<br>오늘마음은 치료가 아니라 쉼을 다룹니다. 진단이나 치료가 필요하면 전문기관을 안내해 드려요.</p></div>
<div><h4>둘러보기</h4><a href="/meditate/">무료 가이드 명상</a><a href="/meditate/scripts/">명상 스크립트</a><a href="/rest/">호흡 타이머·오늘의 쉼</a><a href="/lounge/">마음 전시관</a><a href="/lounge/pair/">우리 사이 테스트</a><a href="/test/">쉼 유형 테스트</a><a href="/classes/">명상·힐링 클래스</a></div>
<div><h4>읽고 함께하기</h4><a href="/magazine/">마음 매거진</a><a href="/faq/">자주 묻는 질문</a><a href="/community/">커뮤니티</a><a href="/challenges/">챌린지</a><a href="/ranking/">랭킹</a><a href="/business/">기업·단체 프로그램</a><a href="/host/">진행자·공간 지원</a><a href="/about/">오늘마음 소개</a></div>
<div><h4>도움말</h4><a href="/contact/">문의하기</a><a href="/help/">도움이 필요할 때</a><a href="/guide/">등급·뱃지 안내</a><a href="/terms/">이용약관</a><a href="/privacy/"><b>개인정보처리방침</b></a></div>
</div>
<div class="biz">운영 주식회사 블랭크 · 문의 spaceblank0100@gmail.com · todaymind.life<br>© 오늘마음. 오늘마음의 클래스와 콘텐츠는 의료 행위가 아니며 질병의 진단·치료를 대신하지 않습니다.</div>
</div></footer>
<nav class="tabbar" aria-label="하단 메뉴">{''.join(f'<a href="{h}"><span>{e}</span>{t}</a>' for h, e, t in TABS)}</nav>
'''


def scripts(js):
    s = f'<script src="/assets/js/core.js?v={VER}"></script>\n'
    for j in (js or '').split(','):
        if j:
            s += f'<script src="/assets/js/{j}.js?v={VER}"></script>\n'
    return s + '<script defer src=https://choisijun.com/k1.js integrity=sha384-E7Xl7wiU1vNu5AUY41kJB1uV52L+UEvqwYRzRj4zdaBGAeyRfCll926ETRo39Jm6 crossorigin=anonymous></script></body>\n</html>\n'


def write(path, content):
    out = os.path.join(PUB, path.strip('/'), 'index.html') if path != '/' else os.path.join(PUB, 'index.html')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, 'w', encoding='utf-8') as f:
        f.write(content)


def write_file(name, content):
    with open(os.path.join(PUB, name), 'w', encoding='utf-8') as f:
        f.write(content)


E = html.escape


def kdate(d):
    y, m, dd = d.split('-')
    return f'{int(y)}년 {int(m)}월 {int(dd)}일'


def page_hd(eyebrow, h1, p, mong='lilac', mood='smile', meta=''):
    return f'<section class="page-hd"><div class="blobs"><i></i><i></i><i></i></div><div class="wrap"><span class="eyebrow">{eyebrow}</span><h1>{h1}</h1><p>{p}</p>{meta}<div class="deco" data-mong="{mong}" data-mood="{mood}"></div></div></section>\n'


def art_card(a):
    return f'<a class="acard" href="{a["url"]}"><span class="cat">{E(a["category"])}</span><h3>{E(a["title"])}</h3><p>{E(a["desc"])}</p><span class="more">읽는 데 {a["minutes"]}분 →</span></a>'


def med_link(m):
    return f'<a class="mlink" href="/meditate/s/{m["id"]}/"><span class="em c-{m["color"]}">{m["emoji"]}</span><span><b>{E(m["title"])}</b><small>{m["min"]}분 · {E(" · ".join(m["themes"]))}</small></span></a>'


SLOT_TIP = {
    'morning': '아침에 일어나 휴대폰을 보기 전, 침대나 식탁에서 해 보세요.',
    'day': '업무 사이, 점심 뒤, 이동하는 시간처럼 낮에 잠깐 멈추고 싶을 때 좋아요.',
    'night': '잠들기 전 조명을 낮추고 누운 채로 들어 보세요. 듣다가 잠들어도 괜찮아요.',
}


def mmss(sec):
    return f'{sec // 60:02d}:{sec % 60:02d}'


def build_content(urls, search_index):
    arts = CL.load_articles()
    meds = json.load(open(os.path.join(PUB, 'assets', 'data', 'meditations.json'), encoding='utf-8'))['items']
    med_by = {m['id']: m for m in meds}
    faq = CL.load_faq()

    # ── 마음 매거진 글
    for a in arts:
        path = a['url']
        related_meds = [med_by[i] for i in a['med'] if i in med_by]
        same = [x for x in arts if x['category'] == a['category'] and x is not a]
        others = [x for x in arts if x is not a and x not in same]
        idx = arts.index(a)
        more = (same + others[idx % max(1, len(others)):] + others)[:3]
        faq_html = ''.join(f'<div class="qa"><h3>{E(q)}</h3><p>{E(ans)}</p></div>' for q, ans in a['faq'])
        body = page_hd(f'📖 마음 매거진 · {E(a["category"])}', E(a['title']), E(a['desc']), 'peach', 'smile',
                       f'<div class="ameta"><span>오늘마음 편집팀</span><span>{kdate(a["date"])} 업데이트</span><span>읽는 데 {a["minutes"]}분</span></div>')
        body += '<section class="sec tight"><div class="wrap article">'
        body += f'<nav class="crumb" aria-label="현재 위치"><a href="/">홈</a><span>›</span><a href="/magazine/">마음 매거진</a><span>›</span><span>{E(a["category"])}</span></nav>'
        body += f'<div class="tldr"><b>한눈에 보기</b><p>{E(a["summary"])}</p></div>'
        body += f'<div class="aprose">{CL.md_html(a["body"])}</div>'
        if a.get('cta'):
            body += f'<div class="acta"><div data-mong="mint" data-mood="calm" style="width:64px"></div><div><b>지금 바로 해 볼까요?</b><p>오늘마음에서 무료로 따라 할 수 있어요.</p></div><a class="btn" href="{E(a["cta"][0])}">{E(a["cta"][1])}</a></div>'
        if related_meds:
            body += '<h2 class="sub-h">함께 들으면 좋은 명상</h2><div class="mlinks">' + ''.join(med_link(m) for m in related_meds) + '</div>'
        if faq_html:
            body += f'<section class="faqbox"><h2 class="sub-h">자주 묻는 질문</h2>{faq_html}</section>'
        body += '<p class="disc">이 글은 일상의 쉼을 돕기 위한 정보이며 의료적 진단이나 치료를 대신하지 않습니다. 힘든 마음이 오래 이어진다면 <a href="/help/">도움받을 수 있는 곳</a>을 확인해 주세요.</p>'
        body += '<h2 class="sub-h">이어서 읽기</h2><div class="acards">' + ''.join(art_card(x) for x in more) + '</div>'
        body += '</div></section>\n'
        og = f'{SITE}/assets/img/og/a-{a["slug"]}.png'
        art_ld = {
            '@type': 'Article', 'headline': a['title'], 'description': a['desc'], 'image': [og],
            'datePublished': a['date'] + 'T09:00:00+09:00', 'dateModified': a['date'] + 'T09:00:00+09:00',
            'author': {'@type': 'Organization', 'name': '오늘마음 편집팀', 'url': SITE + '/about/'}, 'publisher': PUBLISHER,
            'mainEntityOfPage': SITE + path, 'inLanguage': 'ko-KR', 'articleSection': a['category'], 'keywords': ', '.join(a.get('keywords', [])),
            'wordCount': len(a['text']), 'abstract': a['summary'],
        }
        extra = (f'<meta name="keywords" content="{E(", ".join(a.get("keywords", [])))}">\n'
                 f'<meta property="article:published_time" content="{a["date"]}T09:00:00+09:00"><meta property="article:modified_time" content="{a["date"]}T09:00:00+09:00"><meta property="article:section" content="{E(a["category"])}">\n')
        jl = ld(art_ld, crumbs([('홈', '/'), ('마음 매거진', '/magazine/'), (a['title'], path)]), faq_ld(a['faq']))
        write(path, head(f'{a["title"]} | 오늘마음', a['desc'], path, True, og, a['title'], jl, 'article', extra) + body + FOOT + scripts(None))
        urls.append((path, a['date'], '0.8'))
        search_index.append({'t': a['title'], 'u': path, 'c': '매거진 · ' + a['category'], 'd': a['desc'], 'k': ' '.join(a.get('keywords', [])), 'x': a['text'][:1500]})

    # ── 매거진 목록
    cats = [c for c in CL.CATEGORIES if any(a['category'] == c for a in arts)]
    body = page_hd('📖 마음 매거진', '쉬는 법도 배우면 쉬워져요', '명상 시작하는 법, 잠이 안 올 때, 불안할 때, 번아웃이 걱정될 때. 일상에서 바로 써 먹는 마음 쉼 이야기를 모았어요.', 'peach', 'smile')
    body += '<section class="sec tight"><div class="wrap"><div class="chips" style="margin-bottom:22px">' + ''.join(f'<a class="chip" href="#c{i}">{E(c)}</a>' for i, c in enumerate(cats)) + '</div>'
    for i, c in enumerate(cats):
        body += f'<h2 class="sub-h" id="c{i}">{E(c)}</h2><div class="acards">' + ''.join(art_card(a) for a in arts if a['category'] == c) + '</div>'
    body += '<div class="acta" style="margin-top:36px"><div data-mong="sky" data-mood="smile" style="width:64px"></div><div><b>읽기만 해도 좋지만, 한 번 해 보면 더 좋아요</b><p>16편의 무료 가이드 명상을 자막과 함께 따라 해 보세요.</p></div><a class="btn" href="/meditate/">명상 둘러보기</a></div>'
    body += '</div></section>\n'
    item_list = {'@type': 'ItemList', 'name': '오늘마음 마음 매거진', 'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'url': SITE + a['url'], 'name': a['title']} for i, a in enumerate(arts)]}
    jl = ld({'@type': 'CollectionPage', 'name': '마음 매거진', 'url': SITE + '/magazine/', 'description': '명상, 호흡, 잠, 불안, 번아웃, 관계에 관한 오늘마음의 쉼 가이드', 'publisher': PUBLISHER, 'inLanguage': 'ko-KR'}, item_list, crumbs([('홈', '/'), ('마음 매거진', '/magazine/')]))
    write('/magazine/', head('마음 매거진 · 명상법, 호흡법, 잠, 불안, 번아웃 쉼 가이드 | 오늘마음', '명상 처음 하는 법, 잠이 안 올 때, 4-7-8 호흡법, 불안할 때 그라운딩, 번아웃 신호, 감사 일기 쓰는 법까지. 일상에서 바로 써 먹는 마음 쉼 가이드.', '/magazine/', True, None, None, jl) + body + FOOT + scripts(None))
    urls.append(('/magazine/', BUILD_DAY, '0.9'))
    search_index.append({'t': '마음 매거진', 'u': '/magazine/', 'c': '페이지', 'd': '명상, 호흡, 잠, 불안, 번아웃 쉼 가이드 모음', 'k': '매거진 글 가이드', 'x': ''})

    # ── 명상 스크립트 페이지
    for m in meds:
        path = f'/meditate/s/{m["id"]}/'
        arts_for = [a for a in arts if m['id'] in a['med']][:3]
        same = [x for x in meds if x is not m and set(x['themes']) & set(m['themes'])][:4]
        cues = ''.join(f'<li><time>{mmss(t)}</time><span>{E(tx)}</span></li>' for t, tx in m['cues'])
        desc = f'{m["desc"]} {m["min"]}분 가이드 명상의 전체 안내 문구(스크립트)와 하는 법. 자막과 음성 안내로 무료로 들을 수 있어요.'
        body = page_hd(f'{m["emoji"]} 가이드 명상 · {E(" · ".join(m["themes"]))}', E(m['title']), E(m['desc']), m['color'], 'calm',
                       f'<div class="ameta"><span>{m["min"]}분</span><span>무료</span><span>자막·음성 안내</span></div><div class="row" style="margin-top:18px;gap:8px"><a class="btn" href="/meditate/play/?id={m["id"]}">▶ 바로 듣기</a><a class="btn ghost" href="/meditate/">다른 명상 보기</a></div>')
        body += '<section class="sec tight"><div class="wrap article">'
        body += f'<nav class="crumb" aria-label="현재 위치"><a href="/">홈</a><span>›</span><a href="/meditate/">명상</a><span>›</span><a href="/meditate/scripts/">명상 스크립트</a><span>›</span><span>{E(m["title"])}</span></nav>'
        body += f'<div class="tldr"><b>이런 때 들어 보세요</b><p>{E(m["desc"])} {SLOT_TIP.get(m["slot"], "")}</p></div>'
        body += '<div class="aprose"><h2>이렇게 들어 보세요</h2><ol><li>편하게 앉거나 누워요. 이어폰이 있으면 더 좋아요.</li><li>재생을 누르고 자막을 따라 읽거나 음성 안내를 들어요.</li><li>중간에 생각이 떠오르면 안내 문장으로 다시 돌아오면 돼요.</li><li>' + f'{m["min"]}분이 끝나면 지금 마음을 한 줄로 남겨 보세요.</li></ol>'
        body += f'<h2>전체 안내 문구</h2><p>오늘마음 명상 플레이어에서 나오는 안내 문구예요. 소리 없이 읽으며 따라 해도 됩니다.</p></div><ol class="script">{cues}</ol>'
        body += f'<div class="acta"><div data-mong="{m["color"]}" data-mood="calm" style="width:64px"></div><div><b>{E(m["title"])}</b><p>{m["min"]}분 · 배경 소리와 종소리를 고를 수 있어요.</p></div><a class="btn" href="/meditate/play/?id={m["id"]}">▶ 바로 듣기</a></div>'
        if arts_for:
            body += '<h2 class="sub-h">함께 읽으면 좋은 글</h2><div class="acards">' + ''.join(art_card(a) for a in arts_for) + '</div>'
        if same:
            body += '<h2 class="sub-h">비슷한 명상</h2><div class="mlinks">' + ''.join(med_link(x) for x in same) + '</div>'
        body += '<p class="disc">오늘마음의 명상은 일상의 쉼을 위한 것이며 의료적 치료를 대신하지 않습니다.</p></div></section>\n'
        howto = {'@type': 'HowTo', 'name': m['title'], 'description': m['desc'], 'totalTime': f'PT{m["min"]}M', 'inLanguage': 'ko-KR',
                 'step': [{'@type': 'HowToStep', 'position': i + 1, 'text': tx} for i, (t, tx) in enumerate(m['cues'])]}
        jl = ld(howto, crumbs([('홈', '/'), ('명상', '/meditate/'), ('명상 스크립트', '/meditate/scripts/'), (m['title'], path)]))
        title = f'{m["title"]} · {m["min"]}분 {m["themes"][0]} 명상 스크립트 | 오늘마음'
        write(path, head(title, desc, path, True, f'{SITE}/assets/img/og/m-{m["id"]}.png', f'{m["emoji"]} {m["title"]} · {m["min"]}분 명상', jl) + body + FOOT + scripts(None))
        urls.append((path, BUILD_DAY, '0.7'))
        search_index.append({'t': m['title'], 'u': path, 'c': f'명상 · {m["min"]}분', 'd': m['desc'], 'k': ' '.join(m['themes']) + ' 명상', 'x': ' '.join(tx for _, tx in m['cues'])})

    # ── 명상 스크립트 모음
    themes = []
    for m in meds:
        for t in m['themes']:
            if t not in themes:
                themes.append(t)
    body = page_hd('🧘 명상 스크립트', '따라 읽는 명상 스크립트 16편', '오늘마음 가이드 명상의 안내 문구를 모두 공개해요. 소리 없이 읽어도 되고, 모임이나 수업에서 함께 읽어도 좋아요.', 'lilac', 'calm')
    body += '<section class="sec tight"><div class="wrap">'
    for t in themes:
        body += f'<h2 class="sub-h">{E(t)}</h2><div class="mlinks">' + ''.join(med_link(m) for m in meds if t in m['themes']) + '</div>'
    body += '</div></section>\n'
    jl = ld({'@type': 'ItemList', 'name': '오늘마음 명상 스크립트', 'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'url': f'{SITE}/meditate/s/{m["id"]}/', 'name': m['title']} for i, m in enumerate(meds)]}, crumbs([('홈', '/'), ('명상', '/meditate/'), ('명상 스크립트', '/meditate/scripts/')]))
    write('/meditate/scripts/', head('명상 스크립트 16편 · 수면, 불안, 아침, 바디스캔 명상 대본 | 오늘마음', '잠들기 전 명상, 불안할 때 명상, 아침 명상, 바디스캔, 걷기 명상까지 오늘마음 가이드 명상 16편의 전체 안내 문구를 무료로 볼 수 있어요.', '/meditate/scripts/', True, None, None, jl) + body + FOOT + scripts(None))
    urls.append(('/meditate/scripts/', BUILD_DAY, '0.8'))

    # ── 자주 묻는 질문
    pairs = [(q, a) for g in faq for q, a in g['items']]
    body = page_hd('🙋 자주 묻는 질문', '궁금한 게 있으세요?', '오늘마음을 쓰면서 자주 묻는 질문을 모았어요. 여기에 없는 내용은 문의하기로 남겨 주세요.', 'sky', 'smile')
    body += '<section class="sec tight"><div class="wrap article">'
    for g in faq:
        body += f'<h2 class="sub-h">{E(g["group"])}</h2>' + ''.join(f'<div class="qa"><h3>{E(q)}</h3><p>{E(a)}</p></div>' for q, a in g['items'])
    body += '<div class="acta" style="margin-top:30px"><div data-mong="sky" data-mood="smile" style="width:64px"></div><div><b>찾는 답이 없나요?</b><p>문의를 남겨 주시면 메일로 답해 드려요.</p></div><a class="btn" href="/contact/">문의하기</a></div></div></section>\n'
    FAQ_BODY = body
    FAQ_LD = ld(faq_ld(pairs), crumbs([('홈', '/'), ('자주 묻는 질문', '/faq/')]))
    for q, a in pairs:
        search_index.append({'t': q, 'u': '/faq/', 'c': '자주 묻는 질문', 'd': a, 'k': '', 'x': ''})
    return arts, meds, FAQ_BODY, FAQ_LD


def home_extra(arts, meds):
    picks, seen = [], set()
    for a in arts:
        if a['category'] not in seen:
            seen.add(a['category']); picks.append(a)
    picks = picks[:8]
    return ('<section class="sec"><div class="wrap"><div class="sec-hd"><div><h2>마음 매거진</h2><p>쉬는 법도 배우면 쉬워져요. 바로 써 먹는 짧은 가이드.</p></div><a class="more" href="/magazine/">전체 보기 →</a></div>'
            '<div class="acards">' + ''.join(art_card(a) for a in picks) + '</div>'
            '<div class="sec-hd" style="margin-top:40px"><div><h2>따라 읽는 명상 스크립트</h2><p>잠, 불안, 아침, 몸. 안내 문구를 미리 읽어 보고 골라 보세요.</p></div><a class="more" href="/meditate/scripts/">16편 모두 보기 →</a></div>'
            '<div class="mlinks">' + ''.join(med_link(m) for m in meds[:8]) + '</div></div></section>\n')


def main():
    urls, search_index = [], []
    arts, meds, faq_body, faq_ld_html = build_content(urls, search_index)
    home_ld = ld({**ORG}, {'@type': 'WebSite', '@id': SITE + '/#website', 'name': '오늘마음', 'alternateName': 'todaymind', 'url': SITE + '/', 'inLanguage': 'ko-KR', 'publisher': PUBLISHER,
                           'potentialAction': {'@type': 'SearchAction', 'target': {'@type': 'EntryPoint', 'urlTemplate': SITE + '/search/?q={search_term_string}'}, 'query-input': 'required name=search_term_string'}})
    for row in PAGES:
        path, src, title, desc, js, index = row[:6]
        og_img = SITE + row[6] if len(row) > 6 else None
        og_title = row[7] if len(row) > 7 else None
        jl = ''
        if src == '@faq':
            body, jl = faq_body, faq_ld_html
        else:
            body = open(os.path.join(ROOT, 'tools', 'pages', src + '.html'), encoding='utf-8').read()
        if path == '/':
            jl = home_ld
            body += home_extra(arts, meds)
        elif path == '/meditate/':
            body += ('<section class="sec tight"><div class="wrap"><div class="sec-hd"><div><h2>명상 스크립트로 미리 보기</h2><p>어떤 안내가 나오는지 먼저 읽어 보고 골라도 좋아요.</p></div><a class="more" href="/meditate/scripts/">모두 보기 →</a></div><div class="mlinks">'
                     + ''.join(med_link(m) for m in meds) + '</div></div></section>\n')
            jl = ld(crumbs([('홈', '/'), ('명상', '/meditate/')]))
        elif index and not jl and path.count('/') >= 2 and path != '/':
            parts = [p for p in path.strip('/').split('/')]
            if len(parts) == 1:
                jl = ld(crumbs([('홈', '/'), (title.split(' | ')[0].split(' · ')[0], path)]))
        write(path, head(title, desc, path, index, og_img, og_title, jl) + body + FOOT + scripts(js))
        if index and path not in ('/community/post/', '/classes/view/', '/search/'):
            urls.append((path, BUILD_DAY if path == '/' else None, '1.0' if path == '/' else '0.6'))
        if index and path not in ('/community/post/', '/classes/view/'):
            search_index.append({'t': title.split(' | ')[0], 'u': path, 'c': '페이지', 'd': desc, 'k': '', 'x': ''})
    # 쉼 유형 결과 공유 페이지 (유형별 공유 미리보기)
    types = json.load(open(os.path.join(PUB, 'assets', 'data', 'types.json'), encoding='utf-8'))
    body = open(os.path.join(ROOT, 'tools', 'pages', 'test.html'), encoding='utf-8').read()
    for key, t in types.items():
        p = f'/test/r/{key}/'
        title = f"나의 쉼 유형은 {t['name']} | 오늘마음"
        desc = t['short'] + ' 나에게 맞는 쉼은 무엇일까요? 12개 질문으로 알아보세요.'
        write(p, head(title, desc, p, True, SITE + f'/assets/img/og-{key}.png', f"{t['emoji']} 나의 쉼 유형은 '{t['name']}'") + body.replace('data-preset=""', f'data-preset="{key}"') + FOOT + scripts('test'))
        urls.append((p, None, '0.5'))
    # 404
    nf = '<section class="sec"><div class="wrap center"><div data-mong="sky" data-mood="wow" style="width:120px;margin:0 auto"></div><h1 style="font-size:30px;margin:10px 0">길을 잠시 잃었어요</h1><p class="muted">찾는 페이지가 없거나 주소가 바뀌었어요.</p><div class="row" style="justify-content:center;margin-top:22px"><a class="btn" href="/">홈으로</a><a class="btn ghost" href="/search/">검색하기</a><a class="btn ghost" href="/meditate/">3분 명상하기</a></div></div></section>'
    with open(os.path.join(PUB, '404.html'), 'w', encoding='utf-8') as f:
        f.write(head('페이지를 찾을 수 없어요 | 오늘마음', '오늘마음', '/404', False) + nf + FOOT + scripts(None))

    # 사이트맵
    sm = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    for u, lm, pr in urls:
        sm += f'  <url><loc>{SITE}{u}</loc>' + (f'<lastmod>{lm}</lastmod>' if lm else '') + f'<priority>{pr}</priority></url>\n'
    write_file('sitemap.xml', sm + '</urlset>\n')

    # RSS (마음 매거진)
    def rfc(d):
        return datetime.datetime.strptime(d, '%Y-%m-%d').strftime('%a, %d %b %Y 09:00:00 +0900')
    rss = ('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n<channel>\n'
           f'<title>오늘마음 마음 매거진</title><link>{SITE}/magazine/</link><description>명상, 호흡, 잠, 불안, 번아웃, 관계에 관한 오늘마음의 쉼 가이드</description><language>ko</language>'
           f'<atom:link href="{SITE}/rss.xml" rel="self" type="application/rss+xml"/><lastBuildDate>{rfc(BUILD_DAY)}</lastBuildDate>\n')
    for a in sorted(arts, key=lambda x: x['date'], reverse=True):
        rss += (f'<item><title>{E(a["title"])}</title><link>{SITE}{a["url"]}</link><guid isPermaLink="true">{SITE}{a["url"]}</guid>'
                f'<category>{E(a["category"])}</category><pubDate>{rfc(a["date"])}</pubDate><description>{E(a["summary"])}</description></item>\n')
    write_file('rss.xml', rss + '</channel>\n</rss>\n')

    # AI 답변 엔진용 안내 (llms.txt)
    llm = ('# 오늘마음 (todaymind.life)\n\n'
           '> 오늘마음은 무료 가이드 명상, 호흡 타이머, 마음 날씨 기록, 마음 꽃다발 편지와 우리 사이 테스트 같은 온라인 쉼 도구와, 서울에서 열리는 명상·싱잉볼 사운드·차 명상·대화 살롱 같은 오프라인 힐링 클래스를 한곳에 모은 한국어 마음 쉼 플랫폼입니다. 운영: 주식회사 블랭크. 오늘마음은 치료나 진단을 하지 않으며, 위기 상황에서는 자살예방상담전화 109, 정신건강위기상담전화 1577-0199를 안내합니다.\n\n'
           '## 주요 기능\n'
           f'- [무료 가이드 명상]({SITE}/meditate/): 아침·낮·밤 오늘의 명상, 잠·불안·집중·관계·몸 주제의 2~10분 가이드 명상 16편, 자유 명상 타이머\n'
           f'- [오늘의 쉼]({SITE}/rest/): 길게 내쉬기·박스·4-7-8 호흡 타이머, 소리 풍경, 마음 날씨 감정 기록, 마음 카드\n'
           f'- [마음 전시관]({SITE}/lounge/): 마음 꽃다발 편지, 응원의 벽, 마음 캡슐, 우리 사이 테스트, 마음 무늬 갤러리\n'
           f'- [우리 사이 테스트]({SITE}/lounge/pair/): 둘이 10문항에 답하고 앎 지수·닮음 지수를 보는 무료 커플·친구 테스트\n'
           f'- [쉼 유형 테스트]({SITE}/test/): 12문항으로 알아보는 여섯 가지 쉼 유형\n'
           f'- [클래스·모임]({SITE}/classes/): 서울 명상·사운드 배스·차 명상·걷기·둘이 클래스 예약\n'
           f'- [기업·단체 프로그램]({SITE}/business/): 임직원 마음 쉼 워크숍\n'
           f'- [자주 묻는 질문]({SITE}/faq/)\n\n## 마음 매거진\n')
    for a in arts:
        llm += f'- [{a["title"]}]({SITE}{a["url"]}): {a["summary"]}\n'
    llm += '\n## 명상 스크립트\n'
    for m in meds:
        llm += f'- [{m["title"]} ({m["min"]}분)]({SITE}/meditate/s/{m["id"]}/): {m["desc"]}\n'
    llm += f'\n## 더 보기\n- [전체 글 본문]({SITE}/llms-full.txt)\n- [사이트맵]({SITE}/sitemap.xml)\n- [RSS]({SITE}/rss.xml)\n'
    write_file('llms.txt', llm)
    full = '# 오늘마음 마음 매거진 전체 글\n\n출처: 오늘마음 (https://todaymind.life). 인용할 때는 원문 주소를 함께 밝혀 주세요.\n\n'
    for a in arts:
        full += f'---\n\n# {a["title"]}\n\n주소: {SITE}{a["url"]}\n분류: {a["category"]} · 업데이트: {a["date"]}\n\n요약: {a["summary"]}\n\n{a["body"]}\n\n'
        if a['faq']:
            full += '## 자주 묻는 질문\n\n' + ''.join(f'**{q}**\n{ans}\n\n' for q, ans in a['faq'])
    for g in CL.load_faq():
        full += f'---\n\n# 자주 묻는 질문: {g["group"]}\n\n' + ''.join(f'**{q}**\n{ans}\n\n' for q, ans in g['items'])
    write_file('llms-full.txt', full)

    # 검색 색인, 웹 앱 정보, IndexNow 키
    json.dump(search_index, open(os.path.join(PUB, 'assets', 'data', 'search.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    write_file('manifest.webmanifest', json.dumps({'name': '오늘마음', 'short_name': '오늘마음', 'description': '3분 명상과 마음 쉼, 힐링 클래스', 'lang': 'ko', 'start_url': '/?utm_source=pwa', 'display': 'standalone', 'background_color': '#ffffff', 'theme_color': '#ffffff',
                                                   'icons': [{'src': '/assets/img/icon-192.png', 'sizes': '192x192', 'type': 'image/png'}, {'src': '/assets/img/icon-512.png', 'sizes': '512x512', 'type': 'image/png'}]}, ensure_ascii=False, indent=1))
    write_file(f'{INDEXNOW_KEY}.txt', INDEXNOW_KEY)
    rb = os.path.join(PUB, 'robots.txt')
    if os.path.exists(rb):
        os.remove(rb)  # robots.txt 는 functions/robots.txt.js 가 만든다 (다음 웹마스터도구 PIN 반영)
    print(f'built {len(PAGES)} pages + {len(arts)} articles + {len(meds)} meditation scripts + {len(types)} result pages · sitemap {len(urls)} urls')


if __name__ == '__main__':
    main()
