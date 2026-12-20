# YouTube-auglýsing (16:9, 1920×1080): heimilisbókhald. 16.12 (Sverrir): skilaréttur er ekki krókurinn, heimilisbókhaldið er það.
# Útgáfur: VAR=A „Hvað kostuðu jólin?“ (26.12–15.1) · VAR=B „Hvert fara peningarnir?“ (eftir 15.1)
# Lengdir: LEN=6 (bumper, ekki hægt að sleppa) · LEN=15 (skippable — fyrstu 5 sek standa einar: spurning + skönnun + nafn sýnilegt)
# Keyrt: VAR=A LEN=6 python3 video_yt_bokhald.py út.mp4 [tónlist]   ·   --stills
import subprocess, sys, math, os
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(HERE, 'make.py'), encoding='utf-8').read().split("# ---------- Slide 1")[0])
W, H, FPS = 1920, 1080, 30
VAR = os.environ.get("VAR", "A"); LEN = int(os.environ.get("LEN", "6"))
def ease(t): t = max(0.0, min(1.0, t)); return 1 - (1 - t) ** 3
def prog(t, s, d): return ease((t - s) / d)
def mix(a, b, p): p = max(0.0, min(1.0, p)); return tuple(int(a[i] + (b[i] - a[i]) * p) for i in range(3))
LIGHT = (205, 217, 238); PAPER = (252, 250, 244)

if VAR == "A":
    Q = ("Hvað kostuðu", "jólin?"); L1 = "Skannaðu kvittanirnar."; L2 = ("Tossalisti reiknar", "restina."); MONTH = "Desember"
    CATS = [("Gjafir", 126000, (178, 40, 48)), ("Matur", 84300, (232, 149, 74)), ("Heimili", 18600, (168, 59, 102)), ("Veitingar", 13000, (31, 138, 192))]
else:
    Q = ("Hvert fara", "peningarnir?"); L1 = "Skannaðu kvittunina."; L2 = ("Heimilisbókhaldið", "fyllir sig sjálft."); MONTH = "Janúar"
    CATS = [("Matur", 96400, (232, 149, 74)), ("Heimili", 31200, (168, 59, 102)), ("Samgöngur", 24800, (90, 158, 90)), ("Veitingar", 15900, (31, 138, 192))]
TOTAL = sum(v for _, v, _ in CATS)
RECEIPT = [("Mjólk 1 l ×2", 398), ("Heimilisbrauð", 559), ("Kjúklingabringur", 2489), ("Bananar 1 kg", 349), ("Kaffi 400 g", 1599)]

def logo_corner(c, a=1.0):
    x, y, s = 64, 52, 56
    c.rr(x, y, s, s, 15, fill=mix(NAVY, WHITE, a)); k = s/64
    c.line([(x+20*k, y+33*k), (x+29*k, y+42*k), (x+45*k, y+24*k)], mix(NAVY, GOLD, a), 5.5*k)
    c.t(x+s+16, y+s/2, "Tossalisti", F("pb", 34), mix(NAVY, WHITE, a), "lm")
    c.t(W-64, H-52, "tossalisti.is", F("pb", 30), mix(NAVY, LIGHT, a), "rm")

# 1) Spurningin
def scene_q(t, d):
    c = C(W, H, NAVY); logo_corner(c)
    for i, (tx, col) in enumerate([(Q[0], WHITE), (Q[1], GOLD)]):
        p = prog(t, 0.05 + i*0.22, 0.45)
        c.t(W/2, 470 + i*150 + (1-p)*40, tx, F("pb", 132), mix(NAVY, col, p), "mm")
    return c

# 2) Skönnun → flokkar. Vinstri: texti; hægri: sími
PX, PY, PW, PH = 1170, 70, 500, 950
def scene_s(t, d):
    c = C(W, H, NAVY); logo_corner(c)
    scan_end = min(1.3, d*0.38)                      # skönnun fyrst, svo bókhaldið byggist upp
    p1 = prog(t, 0.05, 0.4); p2 = prog(t, scan_end + 0.1, 0.45)
    c.t(120, 430 + (1-p1)*30, L1, F("pb", 76), mix(NAVY, WHITE, p1), "lm")
    for j, ln in enumerate(L2):
        c.t(120, 560 + j*96 + (1-p2)*30, ln, F("pb", 76), mix(NAVY, GOLD, p2), "lm")
    sx, sy, sw, sh = phone(c, PX, PY, PW, PH, screen=(24, 28, 36) if t < scan_end else BG)
    if t < scan_end:
        # Kvittun í myndavélinni + skannlína
        rx, ry, rw, rh = sx+50, sy+130, sw-100, 560
        c.rr(rx, ry, rw, rh, 8, fill=PAPER); ink = (40, 40, 44)
        c.t(rx+rw/2, ry+44, "Bónus", F("pb", 30), ink, "mm")
        yy = ry+110
        for n, p_ in RECEIPT:
            c.t(rx+24, yy, n, F("lr", 22), ink, "lm"); c.t(rx+rw-24, yy, kr(p_), F("lr", 22), ink, "rm"); yy += 52
        c.t(rx+24, yy+30, "Samtals", F("pb", 26), ink, "lm"); c.t(rx+rw-24, yy+30, kr(sum(p for _, p in RECEIPT)), F("pb", 26), ink, "rm")
        for (x, y, dx, dy) in [(rx-14, ry-14, 1, 1), (rx+rw+14, ry-14, -1, 1), (rx-14, ry+rh+14, 1, -1), (rx+rw+14, ry+rh+14, -1, -1)]:
            c.line([(x, y+dy*50), (x, y), (x+dx*50, y)], GOLD, 7)
        y = ry + rh*prog(t, 0.1, scan_end*0.85); c.rect(rx-14, y-3, rw+28, 6, GOLD)
        c.circ(sx+sw/2, sy+sh-80, 44, fill=(230, 230, 235)); c.circ(sx+sw/2, sy+sh-80, 34, fill=WHITE)
    else:
        tt = t - scan_end
        c.rr(sx, sy, sw, 150, 46, fill=NAVY); c.rect(sx, sy+80, sw, 70, NAVY)
        c.t(sx+36, sy+100, f"Heimilisbókhald · {MONTH}", F("pb", 28), WHITE, "lm")
        pc = prog(tt, 0.1, max(0.9, (d-scan_end)*0.55))
        c.t(sx+36, sy+200, "Samtals", F("lr", 26), MUTED, "lm")
        c.t(sx+36, sy+250, kr(int(TOTAL*pc/100)*100 if pc < 1 else TOTAL), F("pb", 52), NAVY, "lm")
        y = sy+330; mx = max(v for _, v, _ in CATS)
        for i, (n, v, col) in enumerate(CATS):
            p = prog(tt, 0.1 + i*0.13, 0.6)
            c.t(sx+36, y, n, F("pb", 26), mix(BG, NAVY, p), "lm"); c.t(sx+sw-36, y, kr(v), F("lr", 24), mix(BG, MUTED, p), "rm")
            c.rr(sx+36, y+26, sw-72, 18, 9, fill=LINE)
            bw = (sw-72) * v/mx * p
            if bw > 18: c.rr(sx+36, y+26, bw, 18, 9, fill=col)
            y += 104
        pk = prog(tt, 0.7, 0.4)
        if pk > 0:
            c.rr(sx+36, sy+sh-140, sw-72, 76, 38, fill=mix(BG, (225, 244, 233), pk))
            gc = mix(BG, (46, 158, 91), pk); f_ = F("pb", 24); tx = "Engar tölur slegnar inn"; tw_ = c.tw(tx, f_)
            x0 = sx+sw/2 - (tw_+34)/2; yc = sy+sh-102
            c.line([(x0, yc), (x0+8, yc+8), (x0+22, yc-8)], gc, 4); c.t(x0+34, yc, tx, f_, gc, "lm")
    return c

# 3) Nafnið
def scene_l(t, d):
    # Tómur kassi fyrst, svo texti og „Ókeypis“; hakið teiknast SÍÐAST þegar allt er komið (eins og í hinum auglýsingunum)
    c = C(W, H, NAVY); s_ = 1.0 if d < 2 else 2.0
    pb = prog(t, 0.0, 0.3*s_); pop = 1 + 0.06*math.sin(math.pi*min(1.0, max(0.0, t/(0.3*s_))))
    sz = 170*(0.7 + 0.3*pb)*pop; x = W/2 - sz/2; y = 330 - sz/2
    c.rr(x, y, sz, sz, sz*0.27, fill=mix(NAVY, WHITE, pb)); k = sz/64
    pts = [(x+20*k, y+33*k), (x+29*k, y+42*k), (x+45*k, y+24*k)]
    seg = [math.dist(pts[0], pts[1]), math.dist(pts[1], pts[2])]
    q = ease((t - 0.72*s_) / (0.33*s_)) * (seg[0] + seg[1]) if t > 0.72*s_ else 0
    if q > 0:
        if q <= seg[0]:
            f_ = q/seg[0]; c.line([pts[0], (pts[0][0]+(pts[1][0]-pts[0][0])*f_, pts[0][1]+(pts[1][1]-pts[0][1])*f_)], GOLD, 5.5*k)
        else:
            f_ = (q-seg[0])/seg[1]
            c.line([pts[0], pts[1], (pts[1][0]+(pts[2][0]-pts[1][0])*f_, pts[1][1]+(pts[2][1]-pts[1][1])*f_)], GOLD, 5.5*k)
    c.t(W/2, 530, "Tossalisti", F("pb", 120), mix(NAVY, WHITE, prog(t, 0.1*s_, 0.3*s_)), "mm")
    c.t(W/2, 630, "Heimilisbókhald sem fyllir sig sjálft", F("lr", 44), mix(NAVY, LIGHT, prog(t, 0.22*s_, 0.3*s_)), "mm")
    p3 = prog(t, 0.36*s_, 0.3*s_); f = F("pb", 56); tx = "Ókeypis · tossalisti.is"; wd = c.tw(tx, f)
    c.rr(W/2-(wd+110)/2, 790-60, wd+110, 120, 60, fill=mix(NAVY, GOLD, p3)); c.t(W/2, 792, tx, f, mix(NAVY, INK, p3), "mm")
    return c

SCENES = [(scene_q, 1.7), (scene_s, 2.95), (scene_l, 1.35)] if LEN == 6 else [(scene_q, 2.6), (scene_s, 7.4), (scene_l, 5.0)]
XF = 0.2
def render(fn, t, d): return fn(t, d).im.reduce(S)

if __name__ == '__main__':
    if sys.argv[1] == '--stills':
        for i, (fn, d) in enumerate(SCENES):
            for j, f_ in enumerate([0.3, 0.95]):
                render(fn, d*f_, d).save(os.path.join(HERE, f'_yt_{VAR}{LEN}_{i}{j}.jpg'), quality=85)
        sys.exit()
    out = sys.argv[1]; music = sys.argv[2] if len(sys.argv) > 2 else None
    total = sum(d for _, d in SCENES); tmp = out + '.v.mp4' if music else out
    ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                           "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-preset", "medium", "-movflags", "+faststart", tmp], stdin=subprocess.PIPE)
    for si, (fn, dur) in enumerate(SCENES):
        nxt = render(SCENES[si+1][0], 0.0, SCENES[si+1][1]) if si+1 < len(SCENES) else None
        for i in range(int(round(dur*FPS))):
            t = i/FPS; fr = render(fn, t, dur); rem = dur - t
            if nxt is not None and rem < XF: fr = Image.blend(fr, nxt, 1 - rem/XF)
            ff.stdin.write(fr.tobytes())
    ff.stdin.close(); ff.wait()
    if music:
        # 16.12 (Sverrir): aðeins INTRÓIÐ (0–7,85 sek, enginn söngur). 15 sek útgáfan: intróið tvisvar með krossfade.
        # Intróið er lágt í laginu (−24 LUFS) → loudnorm í −16.
        intro = "[1:a]atrim=0:7.85,asetpts=PTS-STARTPTS"
        chain = (f"{intro},asplit[i1][i2];[i1][i2]acrossfade=d=0.7[m0];[m0]" if total > 7.8 else f"{intro}[m0];[m0]")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp, "-i", music, "-filter_complex",
                        f"{chain}atrim=0:{total},loudnorm=I=-16:TP=-1.5,afade=t=in:d=0.1,afade=t=out:st={total-0.8:.2f}:d=0.8[a]",
                        "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-t", str(total), out], check=True)
        os.remove(tmp)
