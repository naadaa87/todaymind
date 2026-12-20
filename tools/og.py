#!/usr/bin/env python3
"""공유 미리보기 이미지(og)와 아이콘 생성: python3 tools/og.py"""
import json, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'assets', 'img')
B = '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
R = '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
EMO = '/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf'
F = lambda p, s: ImageFont.truetype(p, s, index=1)  # KR
BRAND, INK, MUTED = (116, 100, 238), (35, 33, 58), (120, 116, 145)
TINT = {'lilac': (236, 231, 255), 'mint': (220, 245, 235), 'sky': (221, 235, 255), 'peach': (255, 230, 218), 'sun': (255, 242, 194), 'sage': (227, 241, 220), 'rose': (255, 226, 234)}
MONG = {'lilac': ((246, 243, 255), (195, 182, 255)), 'mint': ((241, 255, 249), (164, 230, 203)), 'peach': ((255, 246, 240), (255, 194, 166)), 'sky': ((241, 247, 255), (172, 203, 255)), 'sun': ((255, 252, 236), (255, 220, 133)), 'rose': ((255, 244, 247), (255, 182, 201)), 'sage': ((245, 251, 241), (190, 226, 172))}

def emoji(ch, size):
    f = ImageFont.truetype(EMO, 109)
    im = Image.new('RGBA', (160, 160), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((80, 80), ch, font=f, embedded_color=True, anchor='mm')
    im = im.crop(im.getbbox())
    return im.resize((size, int(size * im.height / im.width)), Image.LANCZOS)

def mong(size, color='lilac', mood='smile'):
    """오늘마음 마스코트 몽글이를 그림 (웹 SVG와 같은 모양)"""
    S = 4; W = 120 * S
    im = Image.new('RGBA', (W, W), (0, 0, 0, 0))
    light, dark = MONG[color]
    # 몸통: 위가 밝고 아래가 진한 그라데이션
    body = Image.new('RGBA', (W, W), (0, 0, 0, 0))
    bd = ImageDraw.Draw(body)
    for i in range(90 * S):
        t = i / (90 * S)
        c = tuple(int(light[k] + (dark[k] - light[k]) * t) for k in range(3)) + (255,)
        bd.line([(0, 22 * S + i), (W, 22 * S + i)], fill=c)
    mask = Image.new('L', (W, W), 0)
    ImageDraw.Draw(mask).ellipse((15 * S, 24 * S, 105 * S, 108 * S), fill=255)
    im.paste(body, (0, 0), mask)
    d = ImageDraw.Draw(im)
    d.line([(60 * S, 25 * S), (61 * S, 14 * S), (68 * S, 9 * S)], fill=(109, 200, 155), width=3 * S)
    d.ellipse((66 * S, 4 * S, 82 * S, 13 * S), fill=(143, 220, 178))
    d.ellipse((47 * S, 17 * S, 60 * S, 25 * S), fill=(167, 230, 196))
    hi = Image.new('RGBA', (W, W), (0, 0, 0, 0))
    ImageDraw.Draw(hi).ellipse((31 * S, 36 * S, 53 * S, 48 * S), fill=(255, 255, 255, 150))
    im = Image.alpha_composite(im, hi.rotate(28, center=(42 * S, 42 * S)))
    d = ImageDraw.Draw(im)
    ink = (43, 39, 66)
    if mood == 'calm':
        d.arc((40 * S, 61 * S, 52 * S, 71 * S), 20, 160, fill=ink, width=3 * S)
        d.arc((68 * S, 61 * S, 80 * S, 71 * S), 20, 160, fill=ink, width=3 * S)
    else:
        for cx in (46, 74):
            d.ellipse(((cx - 4.3) * S, 60 * S, (cx + 4.3) * S, 70.4 * S), fill=ink)
            d.ellipse(((cx + 0.3) * S, 61.6 * S, (cx + 2.9) * S, 64.4 * S), fill='white')
    blush = Image.new('RGBA', (W, W), (0, 0, 0, 0))
    bdr = ImageDraw.Draw(blush)
    for cx in (34, 86):
        bdr.ellipse(((cx - 6.4) * S, 72.2 * S, (cx + 6.4) * S, 79.8 * S), fill=(255, 143, 167, 110))
    im = Image.alpha_composite(im, blush)
    d = ImageDraw.Draw(im)
    d.arc((54 * S, 70 * S, 66 * S, 81 * S), 20, 160, fill=ink, width=3 * S)
    return im.resize((size, size), Image.LANCZOS)

def blobs(im, spots):
    bg = im.convert('RGB').getpixel((0, 0))
    layer = Image.new('RGB', im.size, bg)
    d = ImageDraw.Draw(layer)
    for (x, y, r, c) in spots:
        d.ellipse((x - r, y - r, x + r, y + r), fill=c)
    layer = layer.filter(ImageFilter.GaussianBlur(80))
    return Image.blend(Image.new('RGB', im.size, bg), layer, 0.75).convert('RGBA')

def logo(im, x, y, s):
    m = mong(s, 'lilac')
    im.paste(m, (x, y), m)

def base(bg=(255, 255, 255), spots=None):
    im = Image.new('RGBA', (1200, 630), bg + (255,))
    im = blobs(im, spots or [(1050, 80, 220, (230, 223, 255)), (820, 600, 200, (215, 244, 232)), (80, 620, 180, (255, 227, 214))])
    logo(im, 64, 54, 64)
    d = ImageDraw.Draw(im)
    d.text((140, 88), '오늘마음', font=F(B, 34), fill=INK, anchor='lm')
    return im, d

def save(im, name):
    im.convert('RGB').save(os.path.join(OUT, name), optimize=True)

# 기본
im, d = base()
m = mong(330, 'lilac'); im.paste(m, (800, 150), m)
d.text((70, 220), '오늘 마음,', font=F(B, 78), fill=INK)
d.text((70, 318), '잠깐 쉬어 가요', font=F(B, 78), fill=BRAND)
d.text((70, 460), '3분 명상 · 마음 기록 · 마음 편지 · 우리 사이 테스트 · 클래스', font=F(R, 29), fill=MUTED)
save(im, 'og.png')

# 마음 편지
im, d = base((255, 248, 250), [(1000, 120, 240, (255, 214, 226)), (700, 640, 220, (255, 236, 204)), (120, 600, 180, (236, 231, 255))])
x = 820
for i, ch in enumerate(['🌷', '🌻', '🌸']):
    e = emoji(ch, 120); im.paste(e, (x + i * 95, 160 + (0 if i == 1 else 30)), e)
r = emoji('🎀', 90); im.paste(r, (900, 330), r)
m = mong(150, 'peach'); im.paste(m, (1010, 420), m)
d = ImageDraw.Draw(im)
d.text((70, 220), '마음 꽃다발 편지가', font=F(B, 68), fill=INK)
d.text((70, 310), '도착했어요', font=F(B, 68), fill=(238, 102, 128))
d.text((70, 440), '누군가 당신의 좋은 점을 꽃으로 엮어 보냈어요.', font=F(R, 32), fill=MUTED)
save(im, 'og-letter.png')

# 우리 사이 테스트
im, d = base((246, 253, 250), [(1000, 120, 240, (214, 244, 232)), (760, 640, 220, (221, 235, 255)), (100, 600, 160, (236, 231, 255))])
a = mong(220, 'lilac'); b = mong(220, 'mint')
im.paste(a, (760, 220), a); im.paste(b, (930, 200), b)
h = emoji('💗', 70); im.paste(h, (920, 150), h)
d = ImageDraw.Draw(im)
d.text((70, 220), '우리는 서로를', font=F(B, 72), fill=INK)
d.text((70, 314), '얼마나 알까?', font=F(B, 72), fill=(47, 165, 126))
d.text((70, 450), '10개 질문으로 알아보는 둘의 앎 지수와 닮음 지수', font=F(R, 30), fill=MUTED)
save(im, 'og-pair.png')

# 쉼 유형 결과
types = json.load(open(os.path.join(ROOT, 'public', 'assets', 'data', 'types.json'), encoding='utf-8'))
for k, t in types.items():
    tint = TINT.get(t['color'], (236, 231, 255))
    im, d = base(tint, [(1050, 100, 220, (255, 255, 255)), (700, 640, 200, (255, 255, 255))])
    e = emoji(t['emoji'], 210); im.paste(e, (900, 200), e)
    d = ImageDraw.Draw(im)
    d.text((70, 220), '나의 쉼 유형은', font=F(R, 40), fill=MUTED)
    d.text((70, 280), t['name'], font=F(B, 92), fill=INK)
    d.text((70, 420), t['short'], font=F(R, 34), fill=INK)
    d.text((70, 520), '나에게 맞는 쉼 찾기 · 오늘마음 쉼 유형 테스트', font=F(B, 28), fill=BRAND)
    save(im, f'og-{k}.png')

# 아이콘
ic = Image.new('RGBA', (180, 180), (255, 255, 255, 255))
m = mong(156, 'lilac'); ic.paste(m, (12, 14), m)
save(ic, 'icon-180.png')
for sz in (192, 512):
    ic = Image.new('RGBA', (sz, sz), (255, 255, 255, 255))
    m = mong(int(sz * 0.86), 'lilac'); ic.paste(m, (int(sz * 0.07), int(sz * 0.08)), m)
    save(ic, f'icon-{sz}.png')

# 마음 매거진 글·명상 스크립트 공유 이미지
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import content_lib as CL
os.makedirs(os.path.join(OUT, 'og'), exist_ok=True)

def wrap(d, text, font, width):
    lines, cur = [], ''
    for word in text.split(' '):
        t = (cur + ' ' + word).strip()
        if d.textlength(t, font=font) <= width:
            cur = t
        else:
            if cur: lines.append(cur)
            cur = word
    if cur: lines.append(cur)
    return lines

CAT_COLOR = {'명상 기초': 'lilac', '호흡': 'sky', '잠과 휴식': 'lilac', '불안과 스트레스': 'mint', '일상의 쉼': 'sun', '나 돌보기': 'peach', '관계': 'rose', '클래스와 체험': 'sage', '기업과 팀': 'sky'}
for a in CL.load_articles():
    col = CAT_COLOR.get(a['category'], 'lilac')
    tint = TINT.get(col, (236, 231, 255))
    im, d = base((255, 255, 255), [(1080, 90, 260, tint), (760, 660, 230, tint), (60, 640, 160, (236, 231, 255))])
    m = mong(250, col if col in MONG else 'lilac'); im.paste(m, (900, 300), m)
    d = ImageDraw.Draw(im)
    d.text((70, 170), '마음 매거진 · ' + a['category'], font=F(B, 28), fill=BRAND)
    font = F(B, 62)
    lines = wrap(d, a['title'], font, 800)
    if len(lines) > 3:
        font = F(B, 52); lines = wrap(d, a['title'], font, 820)[:3]
    y = 225
    for ln in lines:
        d.text((70, y), ln, font=font, fill=INK); y += int(font.size * 1.3)
    d.text((70, 560), 'todaymind.life', font=F(R, 26), fill=MUTED)
    save(im, f"og/a-{a['slug']}.png")

meds = json.load(open(os.path.join(ROOT, 'public', 'assets', 'data', 'meditations.json'), encoding='utf-8'))['items']
for md in meds:
    col = md['color'] if md['color'] in MONG else 'lilac'
    tint = TINT.get(col, (236, 231, 255))
    im, d = base((255, 255, 255), [(1050, 100, 260, tint), (700, 650, 230, tint), (80, 620, 170, (236, 231, 255))])
    e = emoji(md['emoji'], 150); im.paste(e, (960, 120), e)
    m = mong(220, col, 'calm'); im.paste(m, (880, 330), m)
    d = ImageDraw.Draw(im)
    d.text((70, 175), f"{md['min']}분 가이드 명상 · " + ' · '.join(md['themes']), font=F(B, 28), fill=BRAND)
    font = F(B, 66); y = 230
    for ln in wrap(d, md['title'], font, 780)[:2]:
        d.text((70, y), ln, font=font, fill=INK); y += 86
    for ln in wrap(d, md['desc'], F(R, 30), 760)[:2]:
        d.text((70, y + 20), ln, font=F(R, 30), fill=MUTED); y += 42
    d.text((70, 560), '무료 · 자막과 음성 안내 · todaymind.life', font=F(R, 26), fill=MUTED)
    save(im, f"og/m-{md['id']}.png")
print('og images done')
