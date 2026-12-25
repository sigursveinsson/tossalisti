# Auglýsing: Ódýrar uppskriftir (jan. 2027), ~12,4 sek. Tónlist: „Smart Cart Anthem“ frá byrjun — intró (0–7,9 sek) undir
# spurningu, lista og „+ Á lista“; söngurinn kemur inn af krafti á ~7,9 sek og þá klippt beint á aðalskilaboðin (25.12, Sverrir).
# Keyrt: FMT=916|11 python3 video_odyrt.py út.mp4 [tónlist]   ·   FMT=916 python3 video_odyrt.py --stills
import subprocess, sys, math, os
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(HERE, 'make.py'), encoding='utf-8').read().split("# ---------- Slide 1")[0])
FMT = os.environ.get("FMT", "916")
W, H = (1080, 1920) if FMT == "916" else (1080, 1080)
FPS = 30
def ease(t): t = max(0.0, min(1.0, t)); return 1 - (1 - t) ** 3
def prog(t, s, d): return ease((t - s) / d)
def mix(a, b, p): p = max(0.0, min(1.0, p)); return tuple(int(a[i] + (b[i] - a[i]) * p) for i in range(3))
LIGHT = (205, 217, 238); GREEN = (20, 121, 79); GREEN_BG = (233, 247, 240)
TALL = H > W
DISHES = [("Spaghetti aglio e olio", "undir 1.000 kr.", (232, 149, 74)), ("Steikt hrísgrjón með eggjum", "undir 1.000 kr.", (217, 164, 0)),
          ("Linsubaunadahl", "1.000–1.500 kr.", (224, 123, 57)), ("Pasta carbonara", "1.000–1.500 kr.", (31, 138, 192)),
          ("Kartöflu- og blaðlaukssúpa", "1.000–1.500 kr.", (20, 163, 122)), ("Shakshuka", "1.500–2.000 kr.", (178, 40, 48)),
          ("Pylsur og kartöflumús", "1.500–2.000 kr.", (168, 59, 102)), ("Kjötsúpa", "2.500–3.000 kr.", (90, 158, 90))]
CARB = [("spaghetti", "500 g"), ("beikon", "150 g"), ("egg", "3 stk"), ("rifinn ostur", "100 g"), ("hvítlaukur", "1 rif")]
T_BEAT = 10.04   # söngurinn kemur inn (intróið lengt um einn takt, 2 sek, svo röddin komist fyrir)

def logo_corner(c):
    x, y, s = 56, 56 if TALL else 44, 52
    c.rr(x, y, s, s, 14, fill=WHITE); k = s/64
    c.line([(x+20*k, y+33*k), (x+29*k, y+42*k), (x+45*k, y+24*k)], GOLD, 5.5*k)
    c.t(x+s+14, y+s/2, "Tossalisti", F("pb", 30), WHITE, "lm")

def card(c, x, y, w, name, band, col, h=108, btn_p=0.0):
    c.rr(x, y, w, h, 20, fill=WHITE, outline=LINE, width=2)
    c.rr(x+16, y+16, h-32, h-32, 18, fill=col); c.t(x+16+(h-32)/2, y+h/2, name[0], F("pb", 36), WHITE, "mm")
    nf = F("pb", 23); nm = name; mw = w - h - 170
    while c.tw(nm, nf) > mw and len(nm) > 4: nm = nm[:-2].rstrip() + "…" if not nm.endswith("…") else nm[:-2] + "…"
    c.t(x+h+4, y+30, nm, nf, NAVY)
    f = F("lb", 17); lab = "ca. " + band + " fyrir 4"; lw = c.tw(lab, f)
    c.rr(x+h+4, y+60, lw+24, 30, 15, fill=GREEN_BG); c.t(x+h+16, y+75, lab, f, GREEN, "lm")
    bf = F("pb", 19); bt = "+ Á lista"; bw = c.tw(bt, bf); bx = x+w-bw-48; by = y+h/2-23
    sc = 1 + 0.12*math.sin(math.pi*btn_p) if 0 < btn_p < 1 else 1
    c.rr(bx-(sc-1)*30, by-(sc-1)*12, (bw+30)*sc, 46*sc, 23*sc, fill=mix(NAVY, GREEN, 1 if btn_p >= 0.5 else 0))
    c.t(bx+(bw+30)/2, y+h/2, "Komið!" if btn_p >= 0.5 else bt, bf, WHITE, "mm")

PHONE = (170, 520, 740, 1300) if TALL else (250, 200, 580, 860)
def caption(c, lines, p, y0):
    for i, (tx, col, size) in enumerate(lines):
        pp = prog(p, i*0.15, 0.45)
        c.t(W/2, y0 + i*size*1.25 + (1-pp)*30, tx, F("pb", size), mix(NAVY, col, pp), "mm")

# 1) Spurningin (0–2,2)
def scene_q(t, d):
    c = C(W, H, NAVY); logo_corner(c)
    L = [("Á að spara", WHITE), ("í janúar?", GOLD)]
    size = 128 if TALL else 110; y0 = H/2 - size*0.6
    for i, (tx, col) in enumerate(L):
        p = prog(t, 0.05 + i*0.2, 0.45)
        c.t(W/2, y0 + i*size*1.2 + (1-p)*40, tx, F("pb", size), mix(NAVY, col, p), "mm")
    return c

def phone_list(c, scroll, btn_idx=None, btn_p=0.0):
    px, py, pw, ph = PHONE
    sx, sy, sw, sh = phone(c, px, py, pw, ph)
    y = sy + 150 - scroll
    for k, (n, b, col) in enumerate(DISHES):
        if sy + 120 < y + 108 and y < sy + sh:
            card(c, sx+20, y, sw-40, n, b, col, btn_p=btn_p if k == btn_idx else 0)
        y += 122
    # haus teiknaður SÍÐAST svo spjöld renni undir hann
    c.rr(sx, sy, sw, 120, 46, fill=NAVY); c.rect(sx, sy+60, sw, 60, NAVY)
    c.t(sx+30, sy+82, "Ódýrar uppskriftir", F("pb", 28), WHITE, "lm")
    return sx, sy, sw, sh

# 2) Listinn skrollar (2,2–5,3)
def scene_list(t, d):
    c = C(W, H, NAVY); logo_corner(c)
    caption(c, [("Ódýrar uppskriftir", GOLD, 64 if TALL else 52)], t, 300 if TALL else 120)
    phone_list(c, scroll=260*ease(t/d))
    # neðri brún skjás hulin svo spjöld renni ekki út fyrir símann
    px, py, pw, ph = PHONE; c.rect(0, py+ph, W, H-(py+ph), NAVY)
    return c

# 3) „+ Á lista“ → hráefnin fljúga á listann (5,3–7,9)
def scene_add(t, d):
    c = C(W, H, NAVY); logo_corner(c)
    caption(c, [("Einn smellur –", WHITE, 60 if TALL else 48), ("allt á listann", GOLD, 60 if TALL else 48)], t, 250 if TALL else 90)
    px, py, pw, ph = PHONE
    tap = prog(t, 0.25, 0.5)
    sx, sy, sw, sh = phone_list(c, scroll=260, btn_idx=3, btn_p=tap)
    c.rect(0, py+ph, W, H-(py+ph), NAVY)
    # Innkaupalistinn rennur upp neðst í símanum
    pl = prog(t, 0.75, 0.45)
    if pl > 0:
        lh = 90 + 62*len(CARB); ly = sy + sh - lh*pl
        c.rr(sx+10, ly, sw-20, max(40, sy+sh-ly), 30, fill=WHITE, outline=LINE, width=2)
        c.t(sx+40, ly+46, "Innkaupalisti", F("pb", 28), NAVY, "lm")
        for k, (n, q) in enumerate(CARB):
            pk = prog(t, 1.0 + k*0.12, 0.35)
            yy = ly + 100 + k*62 + (1-pk)*-60
            if yy > sy + sh - 20: continue
            col = mix(WHITE, NAVY, pk)
            c.circ(sx+52, yy, 14, outline=mix(WHITE, MUTED, pk), width=3)
            c.t(sx+80, yy, n, F("lm", 26), col, "lm"); c.t(sx+sw-40, yy, q, F("lr", 22), mix(WHITE, MUTED, pk), "rm")
    return c

# 4) Aðalskilaboðin á slaginu (7,9–12,4): tómur kassi → texti → pilla → hakið SÍÐAST
def scene_end(t, d):
    c = C(W, H, NAVY)
    big = 104 if TALL else 84
    y0 = 560 if TALL else 250
    B = T_BEAT - 7.9   # slagið (söngurinn) innan senunnar
    pA = prog(t, 0.0, 0.25)   # 26.12: allur texti inn strax
    c.t(W/2, y0 + (1-pA)*30, "Yfir 50 ódýrar", F("pb", big), mix(NAVY, WHITE, pA), "mm")
    c.t(W/2, y0 + big*1.15 + (1-pA)*30, "máltíðir", F("pb", big), mix(NAVY, WHITE, pA), "mm")
    pB = prog(t, 0.05, 0.25)
    c.t(W/2, y0 + big*2.45, "Flestar undir 2.500 kr.", F("pb", 60 if TALL else 50), mix(NAVY, GOLD, pB), "mm")
    # merki
    pb = prog(t, 0.05, 0.25); sz = 150*(0.7 + 0.3*pb) if TALL else 120*(0.7+0.3*pb)
    ly = (1150 if TALL else 650); x = W/2 - sz/2; y = ly - sz/2
    c.rr(x, y, sz, sz, sz*0.27, fill=mix(NAVY, WHITE, pb)); k = sz/64
    c.t(W/2, ly + sz/2 + 80, "Tossalisti", F("pb", 92 if TALL else 72), mix(NAVY, WHITE, prog(t, 0.05, 0.25)), "mm")
    p3 = prog(t, 0.1, 0.25); f = F("pb", 46 if TALL else 38); tx = "Tossalisti.is – Ókeypis"; wd = c.tw(tx, f)
    cy = ly + sz/2 + (230 if TALL else 180)
    c.rr(W/2-(wd+90)/2, cy-50, wd+90, 100, 50, fill=mix(NAVY, GOLD, p3)); c.t(W/2, cy+2, tx, f, mix(NAVY, INK, p3), "mm")
    pts = [(x+20*k, y+33*k), (x+29*k, y+42*k), (x+45*k, y+24*k)]
    seg = [math.dist(pts[0], pts[1]), math.dist(pts[1], pts[2])]
    T_OK = 8.3 + (48.20 - 47.18) - 7.9   # hakið teiknast á orðinu „ókeypis“ (röddin)
    q = ease((t - T_OK) / 0.35) * (seg[0] + seg[1]) if t > T_OK else 0
    if q > 0:
        if q <= seg[0]:
            f_ = q/seg[0]; c.line([pts[0], (pts[0][0]+(pts[1][0]-pts[0][0])*f_, pts[0][1]+(pts[1][1]-pts[0][1])*f_)], GOLD, 5.5*k)
        else:
            f_ = (q-seg[0])/seg[1]
            c.line([pts[0], pts[1], (pts[1][0]+(pts[2][0]-pts[1][0])*f_, pts[1][1]+(pts[2][1]-pts[1][1])*f_)], GOLD, 5.5*k)
    return c

# 3b) „Tossalisti – ókeypis“ (röddin), tómur kassi; hakið kemur SÍÐAST í lokasenunni
def scene_tag(t, d):
    c = C(W, H, NAVY)
    ly = H/2 - (90 if TALL else 60)
    pb = prog(t, 0.0, 0.3); sz = (170 if TALL else 130)*(0.7 + 0.3*pb)
    c.rr(W/2 - sz/2, ly - sz/2, sz, sz, sz*0.27, fill=mix(NAVY, WHITE, pb))
    c.t(W/2, ly + sz/2 + 90, "Tossalisti", F("pb", 110 if TALL else 84), mix(NAVY, WHITE, prog(t, 0.35, 0.3)), "mm")
    p3 = prog(t, 1.3, 0.3); f = F("pb", 56 if TALL else 44); tx = "Ókeypis"; wd = c.tw(tx, f)
    cy = ly + sz/2 + (250 if TALL else 190)
    c.rr(W/2-(wd+100)/2, cy-55, wd+100, 110, 55, fill=mix(NAVY, GOLD, p3)); c.t(W/2, cy+2, tx, f, mix(NAVY, INK, p3), "mm")
    return c

SCENES = [(scene_q, 2.2), (scene_list, 3.0), (scene_add, 2.7), (scene_end, T_BEAT - 7.9 + 4.0)]   # 26.12: ein lokasena (engin aukaskjámynd)
VO = os.environ.get("VO")   # upptaka Sverris; bútar (upphaf, endir í skránni) → hvar þeir lenda í myndbandinu
VO_CLIPS = [(39.55, 41.00, 0.35), (41.60, 44.00, 2.40), (44.42, 46.70, 5.30), (47.18, 48.97, 8.30)]
XF = 0.2
def render(fn, t, d): return fn(t, d).im.reduce(S)

if __name__ == '__main__':
    if sys.argv[1] == '--stills':
        for i, (fn, d) in enumerate(SCENES):
            for j, f_ in enumerate([0.35, 0.97]):
                render(fn, d*f_, d).save(os.path.join(HERE, f'_odyrt_{FMT}_{i}{j}.jpg'), quality=85)
        sys.exit()
    out = sys.argv[1]; music = sys.argv[2] if len(sys.argv) > 2 else None
    total = sum(d for _, d in SCENES); tmp = out + '.v.mp4' if music else out
    ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                           "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-preset", "medium", "-movflags", "+faststart", tmp], stdin=subprocess.PIPE)
    for si, (fn, dur) in enumerate(SCENES):
        nxt = render(SCENES[si+1][0], 0.0, SCENES[si+1][1]) if si+1 < len(SCENES) else None
        cut = False
        for i in range(int(round(dur*FPS))):
            t = i/FPS; fr = render(fn, t, dur); rem = dur - t
            if nxt is not None and not cut and rem < XF: fr = Image.blend(fr, nxt, 1 - rem/XF)
            ff.stdin.write(fr.tobytes())
    ff.stdin.close(); ff.wait()
    if music:
        # Lagið frá byrjun; fastur hækkun (ekki loudnorm) svo söngurinn komi inn af krafti á ~7,9 sek. Toppur stilltur á −1,5 dB.
        r = subprocess.run(["ffmpeg", "-v", "info", "-t", str(total), "-i", music, "-af", "volumedetect", "-f", "null", "-"], capture_output=True, text=True)
        mx = float([l for l in r.stderr.splitlines() if "max_volume" in l][0].split("max_volume:")[1].split("dB")[0])
        gain = -1.5 - mx
        # Intró lengt um einn takt (120 slög/mín → taktur = 2 sek): [0–6,04] + [4,04–6,04] + [6,04– …]
        mus = ("[1:a]atrim=0:6.04,asetpts=PTS-STARTPTS[m0];[1:a]atrim=4.04:6.04,asetpts=PTS-STARTPTS[m1];"
               "[1:a]atrim=6.04:40,asetpts=PTS-STARTPTS[m2];[m0][m1][m2]concat=n=3:v=0:a=1,"
               f"atrim=0:{total},volume={gain:.2f}dB,afade=t=in:d=0.05,afade=t=out:st={total-0.9:.2f}:d=0.9[mus]")
        inputs = ["-i", tmp, "-i", music]; fc = mus; outl = "[mus]"
        if VO:
            inputs += ["-i", VO]; parts = []
            for k, (a, b, at) in enumerate(VO_CLIPS):
                fc += f";[2:a]atrim={a}:{b},asetpts=PTS-STARTPTS,afade=t=in:d=0.03,afade=t=out:st={b-a-0.05:.2f}:d=0.05,adelay={int(at*1000)}|{int(at*1000)}[v{k}]"
                parts.append(f"[v{k}]")
            fc += f";{''.join(parts)}amix=inputs={len(parts)}:normalize=0,highpass=f=80,acompressor=threshold=-20dB:ratio=3:attack=5:release=80,loudnorm=I=-15:TP=-2[vo]"
            fc += ";[mus][vo]amix=inputs=2:normalize=0,alimiter=limit=0.89[mix]"; outl = "[mix]"
        subprocess.run(["ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex", fc,
                        "-map", "0:v", "-map", outl, "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-t", str(total), out], check=True)
        os.remove(tmp)
