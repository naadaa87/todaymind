#!/usr/bin/env python3
"""공유 미리보기 이미지(og) 생성: python3 tools/og.py"""
import json, os
from PIL import Image, ImageDraw, ImageFont
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'assets', 'img')
B = '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
R = '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
EMO = '/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf'
F = lambda p, s: ImageFont.truetype(p, s, index=1)  # KR
GREEN, INK, MUTED = (46, 125, 107), (29, 35, 33), (110, 118, 114)
TINT = {'lilac': (236, 229, 250), 'mint': (221, 242, 234), 'sky': (225, 236, 250), 'peach': (252, 230, 218), 'sun': (255, 243, 204), 'sage': (229, 238, 225)}

def emoji(ch, size):
    f = ImageFont.truetype(EMO, 109)
    im = Image.new('RGBA', (160, 160), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((80, 80), ch, font=f, embedded_color=True, anchor='mm')
    im = im.crop(im.getbbox())
    return im.resize((size, int(size * im.height / im.width)), Image.LANCZOS)

def logo(d, x, y, s):
    d.ellipse((x, y, x + s, y + s), fill=GREEN)
    k = s / 32
    d.arc((x + 8.5 * k, y + 12 * k, x + 23.5 * k, y + 27 * k), 180, 360, fill='white', width=max(2, int(2.6 * k)))
    d.ellipse((x + 13.4 * k, y + 16.9 * k, x + 18.6 * k, y + 22.1 * k), fill=(246, 199, 107))

def base(bg=(255, 255, 255)):
    im = Image.new('RGB', (1200, 630), bg)
    d = ImageDraw.Draw(im)
    logo(d, 70, 64, 56)
    d.text((140, 92), '오늘마음', font=F(B, 34), fill=INK, anchor='lm')
    return im, d

im, d = base()
d.ellipse((760, 120, 1120, 480), fill=(221, 242, 234))
d.ellipse((820, 180, 1060, 420), fill=(169, 216, 200))
d.text((70, 250), '퇴근 후 90분,', font=F(B, 72), fill=INK)
d.text((70, 340), '마음이 쉬는 자리', font=F(B, 72), fill=GREEN)
d.text((70, 460), '싱잉볼 · 호흡 · 글쓰기 · 차 명상 클래스와 함께하는 쉼', font=F(R, 30), fill=MUTED)
im.save(os.path.join(OUT, 'og.png'), optimize=True)

types = json.load(open(os.path.join(ROOT, 'public', 'assets', 'data', 'types.json'), encoding='utf-8'))
for k, t in types.items():
    im, d = base(TINT[t['color']])
    e = emoji(t['emoji'], 220)
    im.paste(e, (900, 200), e)
    d.text((70, 220), '나의 쉼 유형은', font=F(R, 40), fill=MUTED)
    d.text((70, 280), t['name'], font=F(B, 92), fill=INK)
    d.text((70, 420), t['short'], font=F(R, 34), fill=INK)
    d.text((70, 520), '나에게 맞는 쉼 찾기 · 오늘마음 쉼 유형 테스트', font=F(B, 28), fill=GREEN)
    im.save(os.path.join(OUT, f'og-{k}.png'), optimize=True)

ic = Image.new('RGB', (180, 180), 'white'); dd = ImageDraw.Draw(ic); logo(dd, 10, 10, 160); ic.save(os.path.join(OUT, 'icon-180.png'))
print('og images done')
