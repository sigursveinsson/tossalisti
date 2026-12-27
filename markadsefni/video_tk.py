# DRÖG (26.12.2026): Te & Kaffi × Tossalisti — „Frír bolli“. ~14 sek. Teiknaður poki og bolli, EKKERT merki T&K (bíður leyfis og mynda frá þeim).
# Tónlist frá byrjun; söngurinn (~7,9 sek) kemur inn á „3. Sæktu bollann“. Engin rödd enn.
# Keyrt: FMT=916|11 python3 video_tk.py út.mp4 [tónlist]   ·   FMT=916 python3 video_tk.py --stills
import subprocess, sys, math, os
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(HERE, 'make.py'), encoding='utf-8').read().split("# ---------- Slide 1")[0])
FMT = os.environ.get("FMT", "916")
W, H = (1080, 1920) if FMT == "916" else (1080, 1080)
FPS = 30; TALL = H > W
def ease(t): t = max(0.0, min(1.0, t)); return 1 - (1 - t) ** 3
def prog(t, s, d): return ease((t - s) / d)
def mix(a, b, p): p = max(0.0, min(1.0, p)); return tuple(int(a[i] + (b[i] - a[i]) * p) for i in range(3))
BROWN = (74, 44, 26); CREAM = (245, 236, 220); GREEN = (20, 121, 79); GREEN_BG = (233, 247, 240); COFFEE = (120, 72, 40)
CY = H/2 + (120 if TALL else 90)      # miðja myndefnis
K = 1.0 if TALL else 0.72             # stærð myndefnis

# Raunverulegar myndir af teogkaffi.is (tk-efni/, aðeins innri drög): kassi á dökkbláum grunni, merki á kremlituðum
_BOX = Image.open(os.path.join(HERE, 'tk-efni', 'kassi-espresso101.png')).convert('RGB').crop((120, 10, 890, 855))
_LOGO = Image.open(os.path.join(HERE, 'tk-efni', 'merki.png')).convert('RGB').crop((130, 120, 850, 730))
_cache = {}
def pic(c, im, cx, cy, h, key):
    k = (key, int(h*S))
    if k not in _cache: _cache[k] = im.resize((int(im.size[0]*h*S/im.size[1]), int(h*S)), Image.LANCZOS)
    r = _cache[k]; c.im.paste(r, (int(cx*S - r.size[0]/2), int(cy*S - r.size[1]/2)))
def tk_logo(c, cx, cy, h, pad=26):
    w = h*_LOGO.size[0]/_LOGO.size[1]
    c.rr(cx - w/2 - pad, cy - h/2 - pad, w + 2*pad, h + 2*pad, 28, fill=CREAM); pic(c, _LOGO, cx, cy, h, 'logo')
def poly(c, pts, fill=None, outline=None, width=1): c.d.polygon([(x*S, y*S) for x, y in pts], fill=fill, outline=outline, width=int(width*S))
def logo_corner(c):
    x, y, s = 56, 56 if TALL else 44, 52
    c.rr(x, y, s, s, 14, fill=WHITE); k = s/64
    c.line([(x+20*k, y+33*k), (x+29*k, y+42*k), (x+45*k, y+24*k)], GOLD, 5.5*k)
    c.t(x+s+14, y+s/2, "Tossalisti", F("pb", 30), WHITE, "lm")
    c.t(W-56, y+s/2, "DRÖG", F("pb", 22), (90, 110, 150), "rm")
def caption(c, lines, t, y0=None):
    y0 = y0 if y0 is not None else (330 if TALL else 150)
    for i, (tx, col, size) in enumerate(lines):
        if not TALL: size = int(size*0.8)
        p = prog(t, i*0.15, 0.4)
        c.t(W/2, y0 + i*size*1.22 + (1-p)*30, tx, F("pb", size), mix(NAVY, col, p), "mm")

def cup(c, cx, cy, k=1.0, t=0.0, steam=True):
    w, h = 260*k, 210*k
    c.circ(cx + w/2 + 18*k, cy + 10*k, 62*k, outline=WHITE, width=22*k)            # hald
    c.rr(cx - w/2, cy - h/2, w, h, 44*k, fill=WHITE); c.rect(cx - w/2, cy - h/2, w, 50*k, WHITE)
    c.d.ellipse([(cx-w/2+16*k)*S, (cy-h/2-22*k)*S, (cx+w/2-16*k)*S, (cy-h/2+22*k)*S], fill=COFFEE)
    c.rr(cx - w/2 - 50*k, cy + h/2 + 8*k, w + 100*k, 22*k, 11*k, fill=CREAM)        # undirskál
    if steam:
        for j in (-1, 0, 1):
            pts = [(cx + j*62*k + math.sin((yy/26.0) + t*3 + j)*14*k, cy - h/2 - 46*k - yy*k) for yy in range(0, 130, 8)]
            c.line(pts, (150, 168, 200), 7*k)
def bag(c, cx, cy, k=1.0):
    w, h = 250*k, 360*k; x, y = cx - w/2, cy - h/2
    poly(c, [(x+26*k, y), (x+w-26*k, y), (x+w, y+46*k), (x, y+46*k)], fill=(54, 30, 16))     # brot efst
    c.rr(x, y+40*k, w, h-40*k, 22*k, fill=BROWN)
    c.rr(x+30*k, y+120*k, w-60*k, 150*k, 14*k, fill=CREAM)
    c.t(cx, y+170*k, "KAFFI", F("pb", 40*k), BROWN, "mm"); c.t(cx, y+226*k, "Te & Kaffi", F("lb", 24*k), COFFEE, "mm")
    c.circ(cx, y+82*k, 16*k, fill=GOLD)
def basket(c, cx, cy, k=1.0, front=True):
    w, h = 420*k, 230*k
    if not front:
        poly(c, [(cx-w/2, cy), (cx+w/2, cy), (cx+w/2-46*k, cy+h), (cx-w/2+46*k, cy+h)], fill=(30, 62, 112)); return
    poly(c, [(cx-w/2, cy+40*k), (cx+w/2, cy+40*k), (cx+w/2-46*k, cy+h), (cx-w/2+46*k, cy+h)], fill=(36, 74, 132))
    for i in range(1, 6):
        xx = cx - w/2 + i*w/6; c.line([(xx, cy+50*k), (cx + (xx-cx)*0.8, cy+h-8*k)], (70, 108, 168), 5*k)
    c.rr(cx-w/2-14*k, cy+26*k, w+28*k, 26*k, 13*k, fill=GOLD)

# 1) Krókurinn (0–2,0)
def scene_q(t, d):
    c = C(W, H, NAVY); logo_corner(c)
    size = 132 if TALL else 100; y0 = (430 if TALL else 190)
    for i, (tx, col) in enumerate([("Frír bolli", WHITE), ("á Te & Kaffi?", GOLD)]):
        p = prog(t, 0.05 + i*0.18, 0.4)
        c.t(W/2, y0 + i*size*1.18 + (1-p)*40, tx, F("pb", size if i == 0 else size*0.78), mix(NAVY, col, p), "mm")
    p = prog(t, 0.3, 0.5)
    cup(c, W/2 - 20, CY + (300 if TALL else 190) + (1-p)*120, K*1.25, t)
    return c
# 2) Pokinn í körfuna (2,0–4,9)
def scene_bag(t, d):
    c = C(W, H, NAVY); logo_corner(c)
    caption(c, [("1. Kauptu poka", WHITE, 84), ("í búðinni", GOLD, 84)], t)
    by = CY + 250*K
    p = prog(t, 0.35, 0.75); bounce = math.sin(min(1, max(0, (t-1.1)/0.35))*math.pi)*-26*K
    pic(c, _BOX, W/2, by - 235*K - 700*K*(1-p) + bounce, 520*K, 'box')
    basket(c, W/2, by, K*1.25, front=True)
    return c
# 3) Kvittunin skönnuð (4,9–7,9)
LINES = [("Mjólk 1 l", "219"), ("Heimilisbrauð", "489"), ("Te & Kaffi 400 g", "1.599"), ("Bananar", "312"), ("Egg 10 stk", "799")]
def scene_scan(t, d):
    c = C(W, H, NAVY); logo_corner(c)
    caption(c, [("2. Taktu mynd", WHITE, 84), ("af kvittuninni", GOLD, 84)], t)
    w, lh = 560*K, 86*K; h = 150*K + lh*len(LINES) + 90*K; x = W/2 - w/2; y = CY - h/2 + 130*K
    p0 = prog(t, 0.1, 0.5); y += (1-p0)*200
    c.shadow(x, y, w, h, 14); c.rr(x, y, w, h, 14, fill=(252, 252, 249))
    c.t(W/2, y+56*K, "MATVÖRUBÚÐIN", F("monob", 34*K), (40, 44, 52), "mm"); c.t(W/2, y+100*K, "Sýnidæmi", F("mono", 22*K), MUTED, "mm")
    hit = prog(t, 1.5, 0.35)
    for i, (n, pr) in enumerate(LINES):
        yy = y + 150*K + i*lh
        if i == 2 and hit > 0:
            c.rr(x+14*K, yy-6*K, w-28*K, lh-14*K, 12*K, fill=mix((252, 252, 249), GREEN_BG, hit), outline=mix((252, 252, 249), GREEN, hit), width=3)
        c.t(x+34*K, yy+lh/2-8*K, n, F("mono", 28*K), (40, 44, 52), "lm"); c.t(x+w-34*K, yy+lh/2-8*K, pr, F("mono", 28*K), (40, 44, 52), "rm")
    # skannlína
    ps = (t-0.5)/1.0
    if 0 < ps < 1: sy = y + ps*h; c.rect(x-20*K, sy, w+40*K, 6, GOLD)
    # hak
    pc = prog(t, 1.8, 0.35)
    if pc > 0:
        cx, cy, r = x + w + 34*K, y + 150*K + 2*lh + lh/2 - 8*K, 40*K*pc
        c.circ(cx, cy, r, fill=GREEN); kk = r/40
        if pc > 0.5: c.line([(cx-16*kk, cy+1*kk), (cx-4*kk, cy+13*kk), (cx+17*kk, cy-11*kk)], WHITE, 7*kk)
    return c
# 4) Miðinn — á slaginu (7,9–10,6)
def scene_cup(t, d):
    c = C(W, H, NAVY); logo_corner(c)
    caption(c, [("3. Sæktu bollann", WHITE, 84), ("á næsta kaffihúsi", GOLD, 70)], t)
    p = prog(t, 0.0, 0.35); sc = 0.85 + 0.15*p
    w, h = 720*K*sc, 380*K*sc; x, y = W/2 - w/2, CY + 150*K - h/2
    c.shadow(x, y, w, h, 34); c.rr(x, y, w, h, 34*K, fill=CREAM)
    c.circ(x, y+h/2, 26*K, fill=NAVY); c.circ(x+w, y+h/2, 26*K, fill=NAVY)                    # miðagöt
    sx = x + w*0.60
    for yy in range(int(y+26*K), int(y+h-26*K), int(26*K)): c.rect(sx, yy, 4, 13*K, (200, 186, 160))
    c.t(x+48*K*sc, y+92*K*sc, "FRÍR BOLLI", F("pb", 58*K*sc), BROWN, "lm")
    c.t(x+48*K*sc, y+160*K*sc, "Te & Kaffi · gegn kvittun", F("lb", 27*K*sc), COFFEE, "lm")
    c.rr(x+48*K*sc, y+222*K*sc, 300*K*sc, 84*K*sc, 16*K, fill=WHITE, outline=(200, 186, 160), width=3)
    c.t(x+48*K*sc+150*K*sc, y+264*K*sc, "TK-4F7K", F("monob", 40*K*sc), BROWN, "mm")
    cup(c, sx + (w*0.40)/2 - 26*K, y + h/2 + 34*K, K*0.62*sc, t, steam=True) if False else None
    # bolli á miðanum (dökkur á kremlituðu)
    cx, cy, kk = sx + (w*0.40)/2 - 14*K, y + h/2 + 26*K, K*0.6*sc
    c.circ(cx + 96*kk, cy + 6*kk, 46*kk, outline=BROWN, width=16*kk)
    c.rr(cx - 100*kk, cy - 80*kk, 200*kk, 160*kk, 34*kk, fill=BROWN); c.rect(cx-100*kk, cy-80*kk, 200*kk, 40*kk, BROWN)
    for j in (-1, 0, 1):
        c.line([(cx + j*48*kk + math.sin(yy/22.0 + t*3 + j)*10*kk, cy - 104*kk - yy*kk) for yy in range(0, 90, 8)], COFFEE, 6*kk)
    return c
# 5) Lokaskjár (10,6–14,1)
def scene_end(t, d):
    c = C(W, H, NAVY)
    c.t(W-56, 80 if TALL else 66, "DRÖG", F("pb", 22), (90, 110, 150), "rm")
    p = prog(t, 0.0, 0.3); big = 104 if TALL else 78; y0 = 520 if TALL else 210
    c.t(W/2, y0 + (1-p)*30, "Frír bolli", F("pb", big), mix(NAVY, WHITE, p), "mm")
    c.t(W/2, y0 + big*1.15 + (1-p)*30, "þegar þú kaupir poka", F("pb", big*0.56), mix(NAVY, GOLD, p), "mm")
    ly = 1050 if TALL else 560; sz = (150 if TALL else 110)*(0.7 + 0.3*p)
    # „Te & Kaffi“ (texti, ekki merki þeirra) × Tossalisti
    f = F("pb", 64 if TALL else 48); a = "Te & Kaffi"; b = "Tossalisti"; gap = 34
    wa, wb = c.tw(a, f), c.tw(b, f); tot = wa + gap + 40 + gap + sz*0.62 + 16 + wb; x = W/2 - tot/2
    col = mix(NAVY, WHITE, p)
    lh_ = 150 if TALL else 110; wa = lh_*_LOGO.size[0]/_LOGO.size[1] + 52
    tot = wa + gap + 40 + gap + sz*0.62 + 16 + wb; x = W/2 - tot/2
    if p > 0.5: tk_logo(c, x + wa/2, ly, lh_)
    x += wa + gap
    c.t(x + 20, ly, "×", F("pr", 52 if TALL else 40), mix(NAVY, (150, 168, 200), p), "mm"); x += 40 + gap
    s2 = sz*0.62; c.rr(x, ly - s2/2, s2, s2, s2*0.27, fill=col); k = s2/64
    if t > 0.6:
        q = ease((t-0.6)/0.35); pts = [(x+20*k, ly-s2/2+33*k), (x+29*k, ly-s2/2+42*k), (x+45*k, ly-s2/2+24*k)]
        c.line(pts[:2] if q < 0.45 else pts, GOLD, 5.5*k)
    c.t(x + s2 + 16, ly, b, f, col, "lm")
    p3 = prog(t, 0.15, 0.3); f = F("pb", 46 if TALL else 36); tx = "Tossalisti.is – Ókeypis"; wd = c.tw(tx, f); cy = ly + (210 if TALL else 150)
    c.rr(W/2-(wd+90)/2, cy-50, wd+90, 100, 50, fill=mix(NAVY, GOLD, p3)); c.t(W/2, cy+2, tx, f, mix(NAVY, INK, p3), "mm")
    c.t(W/2, cy + (130 if TALL else 96), "Taktu mynd af kvittuninni í Tossalista", F("lm", 34 if TALL else 28), mix(NAVY, (205, 217, 238), p3), "mm")
    return c

SCENES = [(scene_q, 2.0), (scene_bag, 2.9), (scene_scan, 3.0), (scene_cup, 2.7), (scene_end, 3.5)]
XF = 0.2
def render(fn, t, d): return fn(t, d).im.reduce(S)

if __name__ == '__main__':
    if sys.argv[1] == '--stills':
        for i, (fn, d) in enumerate(SCENES):
            render(fn, d*0.9, d).save(os.path.join(HERE, f'_tk_{FMT}_{i}.jpg'), quality=85)
        sys.exit()
    out = sys.argv[1]; music = sys.argv[2] if len(sys.argv) > 2 else None
    total = sum(d for _, d in SCENES); tmp = out + '.v.mp4' if music else out
    ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                           "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "19", "-preset", "medium", "-movflags", "+faststart", tmp], stdin=subprocess.PIPE)
    for si, (fn, dur) in enumerate(SCENES):
        nxt = render(SCENES[si+1][0], 0.0, SCENES[si+1][1]) if si+1 < len(SCENES) else None
        for i in range(int(round(dur*FPS))):
            t = i/FPS; fr = render(fn, t, dur); rem = dur - t
            if nxt is not None and rem < XF: fr = Image.blend(fr, nxt, 1 - rem/XF)
            ff.stdin.write(fr.tobytes())
    ff.stdin.close(); ff.wait()
    if music:
        r = subprocess.run(["ffmpeg", "-v", "info", "-t", str(total), "-i", music, "-af", "volumedetect", "-f", "null", "-"], capture_output=True, text=True)
        mx = float([l for l in r.stderr.splitlines() if "max_volume" in l][0].split("max_volume:")[1].split("dB")[0])
        fc = f"[1:a]atrim=0:{total},volume={-1.5-mx:.2f}dB,afade=t=in:d=0.05,afade=t=out:st={total-0.9:.2f}:d=0.9[mus]"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp, "-i", music, "-filter_complex", fc,
                        "-map", "0:v", "-map", "[mus]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-t", str(total), out], check=True)
        os.remove(tmp)
