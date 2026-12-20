#!/usr/bin/env python3
"""사운드ON — PWA 아이콘 8종 생성 (밤하늘 다크 네이비 + 초승달 + 빗방울 + 파도결)."""
import os, math
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = os.path.join(ROOT, 'icons')
os.makedirs(OUT, exist_ok=True)
SS = 4  # supersampling


def lerp(a, b, t):
    return int(round(a + (b - a) * t))


def bg_color(t, top=(18, 30, 74), bot=(6, 10, 28)):
    return (lerp(top[0], bot[0], t), lerp(top[1], bot[1], t), lerp(top[2], bot[2], t), 255)


def draw_icon(size, maskable=False, rounded=True):
    S = size * SS
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # ── 배경: 위 → 아래 밤하늘 그라데이션 ──
    bg = Image.new('RGBA', (S, S), (0, 0, 0, 255))
    bd = ImageDraw.Draw(bg)
    for y in range(S):
        bd.line([(0, y), (S, y)], fill=bg_color(y / max(1, S - 1)))
    # 달빛 번짐
    glow = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    cx, cy = S * 0.63, S * 0.35
    gd.ellipse([cx - S * 0.40, cy - S * 0.40, cx + S * 0.40, cy + S * 0.40], fill=(150, 175, 255, 46))
    gd.ellipse([cx - S * 0.27, cy - S * 0.27, cx + S * 0.27, cy + S * 0.27], fill=(170, 192, 255, 64))
    glow = glow.filter(ImageFilter.GaussianBlur(S * 0.045))
    bg.alpha_composite(glow)

    if maskable:
        # 마스커블: 꽉 찬 정사각형(런처가 모양을 자름)
        out = bg
    elif rounded:
        r = int(S * 0.225)
        mask = Image.new('L', (S, S), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=r, fill=255)
        out = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        out.paste(bg, (0, 0), mask)
    else:
        out = bg
    d = ImageDraw.Draw(out)

    pad = S * (0.20 if maskable else 0.0)
    def X(f): return pad + (S - 2 * pad) * f
    def Y(f): return pad + (S - 2 * pad) * f
    W = S - 2 * pad

    # ── 초승달 ──
    mx, my, mr = X(0.64), Y(0.36), W * 0.165
    moon = (232, 239, 255, 255)
    d.ellipse([mx - mr, my - mr, mx + mr, my + mr], fill=moon)
    # 초승달 모양: 오른쪽 위를 배경색으로 덮어 깎기
    cut_x, cut_y, cut_r = mx + mr * 0.42, my - mr * 0.26, mr * 0.90
    cut = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    cd = ImageDraw.Draw(cut)
    # 깎는 원에는 배경과 같은 세로 그라데이션을 넣는다
    for yy in range(int(cut_y - cut_r), int(cut_y + cut_r) + 1):
        if 0 <= yy < S:
            t = yy / max(1, S - 1)
            cd.line([(0, yy), (S, yy)], fill=bg_color(t))
    cmask = Image.new('L', (S, S), 0)
    ImageDraw.Draw(cmask).ellipse([cut_x - cut_r, cut_y - cut_r, cut_x + cut_r, cut_y + cut_r], fill=255)
    if maskable or not rounded:
        out.paste(cut, (0, 0), cmask)
    else:
        # 둥근 모서리는 이미 알파 마스크가 있으므로 cut을 out의 알파에 맞춰 합성
        cut.putalpha(Image.composite(cmask, Image.new('L', (S, S), 0), out.getchannel('A')))
        out.alpha_composite(cut)

    # ── 별 3개 ──
    for (fx, fy, fr, a) in [(0.24, 0.20, 0.016, 210), (0.42, 0.12, 0.011, 180), (0.80, 0.16, 0.013, 200),
                            (0.16, 0.38, 0.010, 140)]:
        sx, sy, sr = X(fx), Y(fy), W * fr
        d.ellipse([sx - sr, sy - sr, sx + sr, sy + sr], fill=(255, 255, 255, a))

    # ── 빗방울 3개 (기울어진 물방울) ──
    drops = [(0.245, 0.445, 0.070, (158, 184, 255, 255)),
             (0.385, 0.560, 0.086, (255, 198, 109, 255)),
             (0.220, 0.650, 0.060, (158, 184, 255, 235))]
    for (fx, fy, fr, col) in drops:
        dx, dy, dr = X(fx), Y(fy), W * fr
        # 물방울: 위는 뾰족, 아래는 둥근 방울
        tip = (dx + dr * 0.42, dy - dr * 1.05)
        d.polygon([tip, (dx - dr * 0.86, dy + dr * 0.30), (dx + dr * 0.86, dy + dr * 0.30)], fill=col)
        d.ellipse([dx - dr * 0.86, dy - dr * 0.34, dx + dr * 0.86, dy + dr * 0.98], fill=col)

    # ── 아래 파도결 2줄 ──
    def wave(fy, amp, phase, col, width):
        pts = []
        x0, x1 = X(0.10), X(0.90)
        n = 48
        for i in range(n + 1):
            t = i / n
            x = x0 + (x1 - x0) * t
            y = Y(fy) + math.sin(phase + t * math.pi * 4.0) * W * amp
            pts.append((x, y))
        d.line(pts, fill=col, width=max(2, int(W * width)), joint='curve')
    wave(0.835, 0.030, 0.4, (158, 184, 255, 220), 0.030)
    wave(0.900, 0.022, 2.3, (255, 198, 109, 170), 0.024)

    # ── 외곽 링(비마스커블) ──
    if not maskable and rounded:
        inset = S * 0.045
        d.rounded_rectangle([inset, inset, S - inset, S - inset], radius=int(S * 0.19),
                            outline=(170, 192, 255, 70), width=max(2, int(S * 0.008)))

    return out.resize((size, size), Image.LANCZOS)


def main():
    specs = [
        ('icon-16.png', 16, False, True),
        ('favicon-32.png', 32, False, True),
        ('favicon.png', 64, False, True),
        ('apple-touch-icon.png', 180, False, False),  # iOS가 알아서 둥글게 마스킹 → 꽉 찬 사각형
        ('icon-192.png', 192, False, True),
        ('icon-512.png', 512, False, True),
        ('icon-192-maskable.png', 192, True, False),
        ('icon-512-maskable.png', 512, True, False),
    ]
    for name, size, maskable, rounded in specs:
        ic = draw_icon(size, maskable=maskable, rounded=rounded)
        ic.save(os.path.join(OUT, name))
        print('wrote', name, size)
    # apple-touch-icon은 투명 모서리 없이 꽉 찬 배경 + 둥글지 않은 상태 유지
    print('done ->', OUT)


if __name__ == '__main__':
    main()
