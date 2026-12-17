#!/usr/bin/env python3
"""오늘마음 페이지 생성기: tools/pages/*.html 본문에 공통 머리·메뉴·푸터를 입혀 정적 HTML을 만든다.
실행: python3 tools/build.py  (저장소 최상단에서)"""
import os, json, html

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUB = os.path.join(ROOT, 'public')
SITE = 'https://todaymind.pages.dev'
VER = '20261211b'

# (출력 경로, 본문 파일, 제목, 설명, 페이지 스크립트, 검색 노출)
PAGES = [
    ('/', 'home', '오늘마음 · 오늘 마음, 잠깐 쉬어 가요', '3분 명상, 마음 날씨 기록, 마음 편지와 우리 사이 테스트, 퇴근 후 사운드 클래스까지. 혼자도 둘이도 편하게 쉬어 가는 오늘마음.', 'cards,art,home', True),
    ('/meditate/', 'meditate', '명상 | 오늘마음', '아침·낮·밤 오늘의 명상, 불안·잠·집중·관계 주제별 가이드 명상, 자유 명상 타이머까지. 3분이면 충분해요.', 'sound,meditate', True),
    ('/meditate/play/', 'player', '명상 듣기 | 오늘마음', '자막과 음성 안내, 배경 소리와 함께 하는 가이드 명상', 'sound,player', False),
    ('/lounge/', 'lounge', '마음 전시관 | 오늘마음', '마음 꽃다발 편지, 응원의 벽, 마음 캡슐 뽑기, 우리 사이 테스트, 마음 무늬 갤러리. 구경하고 참여하는 온라인 마음 전시관이에요.', 'art,lounge', True),
    ('/lounge/letter/', 'letter', '마음 꽃다발 편지 | 오늘마음', '소중한 사람의 좋은 점을 꽃 세 송이로 고르고, 편지와 함께 링크로 보내 보세요.', 'letter', True),
    ('/lounge/letter/view/', 'letter-view', '마음 편지가 도착했어요 | 오늘마음', '누군가 당신의 좋은 점을 꽃다발로 엮어 보냈어요. 열어 보세요.', 'letter', False, '/assets/img/og-letter.png', '💌 마음 꽃다발 편지가 도착했어요'),
    ('/lounge/wall/', 'wall', '응원의 벽 | 오늘마음', '이름 없이 붙이는 응원 포스트잇. 오늘 누군가에게 필요한 한마디를 남겨 주세요.', 'art,wall', True),
    ('/lounge/capsule/', 'capsule', '마음 캡슐 뽑기 | 오늘마음', '하루 한 번, 마음 캡슐을 뽑아 36종 도감을 채워 보세요.', 'capsule', True),
    ('/lounge/pair/', 'pair', '우리 사이 테스트 | 오늘마음', '우리는 서로를 얼마나 알까? 10개 질문에 답하고 링크를 보내면, 둘의 앎 지수와 닮음 지수를 알려 드려요.', 'pair', True, '/assets/img/og-pair.png', '👫 우리는 서로를 얼마나 알까?'),
    ('/lounge/gallery/', 'gallery', '마음 무늬 갤러리 | 오늘마음', '오늘의 마음 날씨와 감정으로 세상에 하나뿐인 무늬를 만들고 갤러리에 걸어 보세요.', 'art,gallery', True),
    ('/classes/', 'classes', '클래스·모임 | 오늘마음', '이번 주 마음 클래스와 모임을 지역, 날짜, 종류별로 찾아보세요.', 'classes', True),
    ('/classes/view/', 'class', '클래스 | 오늘마음', '클래스 일정과 장소를 확인하고 예약을 신청하세요.', 'class', True),
    ('/rest/', 'rest', '오늘의 쉼 | 오늘마음', '마음 날씨 기록, 호흡 타이머, 소리 풍경, 마음 카드로 지금 바로 잠깐 쉬어 가세요.', 'sound,cards,rest', True),
    ('/test/', 'test', '쉼 유형 테스트 | 오늘마음', '12개 질문으로 알아보는 나에게 맞는 쉼. 달빛 고요형부터 숲속 햇살형까지 여섯 가지 유형.', 'test', True),
    ('/challenges/', 'challenges', '챌린지 | 오늘마음', '잠들기 전 폰 내려놓기, 하루 한 줄 감사처럼 작은 습관을 함께 만들어요.', 'challenges', True),
    ('/community/', 'community', '커뮤니티 | 오늘마음', '쉼터, 오늘의 한 줄, 클래스 후기, 쉼 노하우. 서로 토닥이는 오늘마음 커뮤니티.', 'community', True),
    ('/community/post/', 'post', '커뮤니티 | 오늘마음', '오늘마음 커뮤니티 글', 'post', False),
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
    ('/help/', 'help', '도움이 필요할 때 | 오늘마음', '힘든 마음이 오래 이어질 때 연락할 수 있는 곳', None, True),
    ('/privacy/', 'privacy', '개인정보처리방침 | 오늘마음', '오늘마음 개인정보처리방침', None, True),
    ('/terms/', 'terms', '이용약관 | 오늘마음', '오늘마음 이용약관', None, True),
]

NAV = [('/meditate/', '명상'), ('/rest/', '오늘의 쉼'), ('/lounge/', '마음 전시관<span class="new">N</span>'), ('/classes/', '클래스'), ('/challenges/', '챌린지'), ('/community/', '커뮤니티'), ('/ranking/', '랭킹')]
TABS = [('/', '🏠', '홈'), ('/meditate/', '🧘', '명상'), ('/lounge/', '🖼️', '전시관'), ('/community/', '💬', '커뮤니티'), ('/my/', '🌱', '마이')]

LOGO = '<svg viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="tmlg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#A396FF"/><stop offset="1" stop-color="#6C5AEE"/></linearGradient></defs><path d="M16 7.5c7 0 12 4.8 12 11.6 0 6.4-5 10.4-12 10.4S4 25.5 4 19.1C4 12.3 9 7.5 16 7.5z" fill="url(#tmlg)"/><path d="M16 7.6c-.2-2.2.8-4 2.6-5" stroke="#6DC89B" stroke-width="1.7" fill="none" stroke-linecap="round"/><path d="M18.4 2.6c1.6-1.4 4-1.1 4.8.3-1.5 1.4-3.5 1.5-4.8-.3z" fill="#8FDCB2"/><ellipse cx="12" cy="18.6" rx="1.5" ry="1.8" fill="#fff"/><ellipse cx="20" cy="18.6" rx="1.5" ry="1.8" fill="#fff"/><path d="M14.2 22.2q1.8 1.6 3.6 0" stroke="#fff" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg>'

def head(title, desc, path, index, og_image=None, og_title=None):
    url = SITE + path
    img = og_image or SITE + '/assets/img/og.png'
    robots = '' if index else '<meta name="robots" content="noindex">'
    return f'''<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(desc)}">
{robots}
<link rel="canonical" href="{url}">
<meta property="og:type" content="website"><meta property="og:site_name" content="오늘마음">
<meta property="og:title" content="{html.escape(og_title or title)}"><meta property="og:description" content="{html.escape(desc)}">
<meta property="og:url" content="{url}"><meta property="og:image" content="{img}"><meta property="og:locale" content="ko_KR">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#ffffff">
<script>window.TM_VER='{VER}'</script>
<link rel="icon" href="/assets/img/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/assets/img/icon-180.png">
<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<link rel="stylesheet" href="/assets/css/app.css?v={VER}">
</head>
<body>
<a class="sr" href="#main">본문 바로가기</a>
<header class="hd"><div class="wrap">
<a class="logo" href="/" aria-label="오늘마음 홈">{LOGO}오늘마음</a>
<nav class="nav" aria-label="주 메뉴">{''.join(f'<a href="{h}">{t}</a>' for h, t in NAV)}</nav>
<div class="hd-right"><div id="hd-user" class="row" style="gap:8px"></div>
<button class="icon-btn burger" id="burger" aria-label="메뉴 열기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button></div>
</div></header>
<main id="main">
'''

FOOT = f'''</main>
<div class="help-strip"><div class="wrap"><b>힘든 마음이 오래 이어진다면 혼자 견디지 마세요.</b><span>자살예방상담전화 <a href="tel:109">109</a> · 정신건강위기상담 <a href="tel:15770199">1577-0199</a> (24시간)</span><a href="/help/">도움받을 수 있는 곳</a></div></div>
<footer class="ft"><div class="wrap">
<div class="cols">
<div><a class="logo" href="/" style="margin-bottom:10px">{LOGO}오늘마음</a><p>오늘 마음, 잠깐 쉬어 가요.<br>오늘마음은 치료가 아니라 쉼을 다룹니다. 진단이나 치료가 필요하면 전문기관을 안내해 드려요.</p></div>
<div><h4>둘러보기</h4><a href="/meditate/">명상</a><a href="/rest/">오늘의 쉼</a><a href="/lounge/">마음 전시관</a><a href="/lounge/pair/">우리 사이 테스트</a><a href="/test/">쉼 유형 테스트</a><a href="/classes/">클래스·모임</a></div>
<div><h4>함께하기</h4><a href="/community/">커뮤니티</a><a href="/challenges/">챌린지</a><a href="/guide/">등급·뱃지 안내</a><a href="/ranking/">랭킹</a><a href="/business/">기업·단체 프로그램</a><a href="/host/">진행자·공간 지원</a><a href="/about/">오늘마음 소개</a></div>
<div><h4>도움말</h4><a href="/contact/">문의하기</a><a href="/help/">도움이 필요할 때</a><a href="/terms/">이용약관</a><a href="/privacy/"><b>개인정보처리방침</b></a></div>
</div>
<div class="biz">운영 주식회사 블랭크 · 문의 spaceblank0100@gmail.com<br>© 오늘마음. 오늘마음의 클래스와 콘텐츠는 의료 행위가 아니며 질병의 진단·치료를 대신하지 않습니다.</div>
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

def main():
    urls = []
    for row in PAGES:
        path, src, title, desc, js, index = row[:6]
        og_img = SITE + row[6] if len(row) > 6 else None
        og_title = row[7] if len(row) > 7 else None
        body = open(os.path.join(ROOT, 'tools', 'pages', src + '.html'), encoding='utf-8').read()
        write(path, head(title, desc, path, index, og_img, og_title) + body + FOOT + scripts(js))
        if index:
            urls.append(path)
    # 쉼 유형 결과 공유 페이지 (유형별 공유 미리보기)
    types = json.load(open(os.path.join(PUB, 'assets', 'data', 'types.json'), encoding='utf-8'))
    body = open(os.path.join(ROOT, 'tools', 'pages', 'test.html'), encoding='utf-8').read()
    for key, t in types.items():
        p = f'/test/r/{key}/'
        title = f"나의 쉼 유형은 {t['name']} | 오늘마음"
        desc = t['short'] + ' 나에게 맞는 쉼은 무엇일까요? 12개 질문으로 알아보세요.'
        write(p, head(title, desc, p, True, SITE + f'/assets/img/og-{key}.png', f"{t['emoji']} 나의 쉼 유형은 '{t['name']}'") + body.replace('data-preset=""', f'data-preset="{key}"') + FOOT + scripts('test'))
        urls.append(p)
    # 404
    nf = '<section class="sec"><div class="wrap center"><div data-mong="sky" data-mood="wow" style="width:120px;margin:0 auto"></div><h1 style="font-size:30px;margin:10px 0">길을 잠시 잃었어요</h1><p class="muted">찾는 페이지가 없거나 주소가 바뀌었어요.</p><div class="row" style="justify-content:center;margin-top:22px"><a class="btn" href="/">홈으로</a><a class="btn ghost" href="/meditate/">3분 명상하기</a></div></div></section>'
    with open(os.path.join(PUB, '404.html'), 'w', encoding='utf-8') as f:
        f.write(head('페이지를 찾을 수 없어요 | 오늘마음', '오늘마음', '/404', False) + nf + FOOT + scripts(None))
    sm = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'  <url><loc>{SITE}{u}</loc></url>\n' for u in urls) + '</urlset>\n'
    open(os.path.join(PUB, 'sitemap.xml'), 'w').write(sm)
    open(os.path.join(PUB, 'robots.txt'), 'w').write(f'User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\nDisallow: /my/\nSitemap: {SITE}/sitemap.xml\n')
    print(f'built {len(PAGES)} pages + {len(types)} result pages')

if __name__ == '__main__':
    main()
