# Jólaauglýsing (/jol): „Jólagjöf sem passar ekki? Hvar er kvittunin?“ 1080×1920, ~13 sek.
# Byggt á video_kvittun_rodd.py. Texti á skjá fyrir hljóðlaust áhorf; röddin (upptaka Sverris) sett undir síðar
# og SCENES-lengdir stilltar eftir henni.
# Línur: 1 „Jólagjöf sem passar ekki? Hvar er kvittunin?“ 2 „Taktu mynd af henni í Tossalista.“
#        3 „Appið man skilafrestinn og ábyrgðina, og minnir þig á.“ 4 „Tossalisti. Ókeypis.“
# Keyrt: python3 video_jol.py út.mp4 [rödd] [tónlist]   ·   python3 video_jol.py --stills (eitt skjáskot úr hverri senu)
import subprocess, sys, math, os
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'make.py'), encoding='utf-8').read().split("# ---------- Slide 1")[0]
exec(src)
W, H, FPS = 1080, 1920, 30
def ease(t): t = max(0.0, min(1.0, t)); return 1 - (1 - t) ** 3
def prog(t, start, dur): return ease((t - start) / dur)
def mix(a, b, p): p = max(0.0, min(1.0, p)); return tuple(int(a[i] + (b[i] - a[i]) * p) for i in range(3))
def smooth(t): t = max(0.0, min(1.0, t)); return t*t*(3 - 2*t)
LIGHT = (205, 217, 238)
RED = (178, 40, 48); GREEN = (46, 158, 91); PAPER = (252, 250, 244)
PX, PY, PW, PH = 220, 250, 640, 1290
SX, SY, SW, SH = PX + 12, PY + 12, PW - 24, PH - 24

STORE = 'Raftækja- og gjafabúðin'
ITEMS = [('Þráðlaus heyrnartól', 34990, 2), ('Kaffivél m. flóara', 59990, 2), ('LEGO kubbasett', 12990, 0), ('Ullarpeysa, M', 14990, 0)]
TOTAL = sum(p for _, p, _ in ITEMS)

# Snjókorn (föst slembiröð svo allar keyrslur verði eins)
import random
_r = random.Random(7)
FLAKES = [(_r.uniform(0, W), _r.uniform(0, H), _r.uniform(2.5, 6), _r.uniform(30, 80)) for _ in range(70)]
def snow(c, t, alpha=0.35):
    for x, y, r, v in FLAKES:
        yy = (y + v*t) % H; xx = x + 12*math.sin((yy/140) + x)
        c.circ(xx, yy, r, fill=mix(NAVY, WHITE, alpha))

def logo_top(c):
    f = F("pb", 34); wd = c.tw("Tossalisti", f); x = W/2 - (56 + 16 + wd)/2
    c.rr(x, 84, 56, 56, 15, fill=WHITE); k = 56/64
    c.line([(x+20*k, 84+33*k), (x+29*k, 84+42*k), (x+45*k, 84+24*k)], GOLD, 5.5*k)
    c.t(x+72, 112, "Tossalisti", f, WHITE, "lm")
def base(t):
    c = C(W, H, NAVY); snow(c, t); logo_top(c); return c
def caption(c, t, main, sub=None, gold=False):
    p = prog(t, 0.15, 0.5); dy = (1-p)*24
    c.t(W/2, 1640+dy, main, F("pb", 58), mix(NAVY, GOLD if gold else WHITE, p), "mm")
    if sub: c.t(W/2, 1716+dy, sub, F("lr", 38), mix(NAVY, LIGHT, prog(t, 0.3, 0.5)), "mm")
def phone_frame(c, screen):
    c.shadow(PX, PY, PW, PH, 64, blur=44, alpha=110)
    c.rr(PX, PY, PW, PH, 64, fill=(10, 18, 34)); c.rr(SX, SY, SW, SH, 54, fill=screen)
def notch(c): c.rr(PX+PW/2-66, PY+28, 132, 32, 16, fill=(10, 18, 34))
def app_header(c, title):
    c.rr(SX, SY, SW, 140, 54, fill=NAVY); c.rect(SX, SY+70, SW, 70, NAVY)
    c.t(SX+34, SY+98, title, F("pb", 34), WHITE, "lm")

def gift(c, cx, cy, s, p=1.0, bow=RED, box=GOLD):
    # Gjafapakki: kassi, lok, borði og slaufa
    s = s*p
    if s < 2: return
    c.rr(cx-s/2, cy-s*0.30, s, s*0.80, s*0.06, fill=box)
    c.rr(cx-s*0.56, cy-s*0.48, s*1.12, s*0.24, s*0.05, fill=mix(box, WHITE, 0.15))
    c.rect(cx-s*0.08, cy-s*0.48, s*0.16, s*0.98, bow)
    c.circ(cx-s*0.16, cy-s*0.56, s*0.14, fill=bow); c.circ(cx+s*0.16, cy-s*0.56, s*0.14, fill=bow)
    c.circ(cx, cy-s*0.52, s*0.07, fill=mix(bow, NAVY, 0.3))

def receipt(c, x, y, w):
    # Kvittunin teiknuð (sama og á /jol)
    h = 640
    c.shadow(x, y, w, h, 10, blur=26, alpha=80, dy=10)
    c.rr(x, y, w, h, 10, fill=PAPER)
    ink = (40, 40, 44); mut = (120, 120, 128)
    c.t(x+w/2, y+52, STORE, F("pb", 30), ink, "mm")
    c.t(x+w/2, y+92, "Smáralind · 18.12.2026 · kl. 16:42", F("lr", 22), mut, "mm")
    yy = y+150
    for n, p_, _ in ITEMS:
        c.t(x+34, yy, n, F("lr", 26), ink, "lm"); c.t(x+w-34, yy, kr(p_), F("lr", 26), ink, "rm"); yy += 58
    for i in range(int((w-68)/14)): c.rect(x+34+i*14, yy-6, 7, 2, mut)
    yy += 34
    c.t(x+34, yy, "Samtals", F("pb", 30), ink, "lm"); c.t(x+w-34, yy, kr(TOTAL), F("pb", 30), ink, "rm")
    c.t(x+w/2, yy+80, "Skilafrestur á jólagjöfum til 15. janúar.", F("lr", 21), mut, "mm")
    c.t(x+w/2, yy+112, "Geymið kvittunina.", F("lr", 21), mut, "mm")
    return h

# A) Spurningin: gjöf sem passar ekki, hvar er kvittunin?
def scene_a(t):
    c = base(t)
    pg = prog(t, 0.0, 0.5)
    wob = math.sin(t*9) * 4 * max(0.0, 1 - t/1.2)
    gift(c, W/2 + wob, 560, 300, 0.6 + 0.4*pg)
    l1, l2 = HOOK
    lines = [(l1, WHITE, 78, 0.15), (l2, WHITE, 78, 0.35), ("Hvar er kvittunin?", GOLD, 96, GOLD_AT)]  # gula línan kemur þegar röddin segir hana
    for i, (tx, col, sz, st) in enumerate(lines):
        p = prog(t, st, 0.55)
        c.t(W/2, 960 + i*125 + (i == 2)*40 + (1-p)*40, tx, F("pb", sz), mix(NAVY, col, p), "mm")
    return c

# B) Myndavélin: jólakvittunin í rammanum
def scene_b(t):
    c = base(t); phone_frame(c, (24, 28, 36)); notch(c)
    top = SY + 190; rx = SX + 40; rw = SW - 80
    rh = receipt(c, rx, top, rw)
    for (x, y, dx, dy) in [(rx-18, top-18, 1, 1), (rx+rw+18, top-18, -1, 1), (rx-18, top+rh+18, 1, -1), (rx+rw+18, top+rh+18, -1, -1)]:
        c.line([(x, y+dy*60), (x, y), (x+dx*60, y)], GOLD, 8)
    if 0.5 < t < 2.2:
        y = top + rh * prog(t, 0.5, 1.7); c.rect(rx-18, y-3, rw+36, 6, GOLD)
    p = prog(t, 2.2, 0.3)
    c.circ(SX+SW/2, SY+SH-90, 52, fill=mix((24, 28, 36), WHITE, 0.9))
    c.circ(SX+SW/2, SY+SH-90, 40, fill=mix(WHITE, GOLD, p))
    if t > 2.3:
        cx0, cy0 = SX+SW/2, top+rh/2
        c.rr(cx0-140, cy0-40, 280, 80, 40, fill=GREEN)
        c.line([(cx0-92, cy0+2), (cx0-78, cy0+16), (cx0-54, cy0-12)], WHITE, 7)
        c.t(cx0+20, cy0, "Lesin", F("pb", 38), WHITE, "mm")
    caption(c, t, "Taktu mynd af kvittuninni")
    return c

# C) Niðurstaðan: skilafrestur + ábyrgð á hverri gjöf, svo áminning
def tag(c, x, y, txt, col, p):
    f = F("pb", 22); w = c.tw(txt, f) + 28
    c.rr(x, y, w, 40, 20, fill=mix(BG, mix(col, WHITE, 0.85), p))
    c.t(x+14, y+20, txt, f, mix(BG, col, p), "lm"); return w
def scene_c(t):
    c = base(t); phone_frame(c, BG); app_header(c, "Kvittun geymd"); notch(c)
    y = SY + 180
    c.t(SX+40, y+20, STORE, F("pb", 32), NAVY, "lm")
    c.t(SX+40, y+62, f"4 gjafir · {kr(TOTAL)}", F("lr", 26), MUTED, "lm")
    y += 112
    for i, (n, p_, w_) in enumerate(ITEMS):
        p = prog(t, 0.15 + i*0.2, 0.45)
        if p <= 0: continue
        c.rr(SX+24, y, SW-48, 118, 20, fill=mix(BG, WHITE, p), outline=mix(BG, LINE, p), width=1.5)
        c.t(SX+50, y+34, n, F("pb", 29), mix(WHITE, NAVY, p), "lm")
        c.t(SX+SW-50, y+34, kr(p_), F("lr", 26), mix(WHITE, MUTED, p), "rm")
        pt = prog(t, 0.35 + i*0.2, 0.4)
        wd = tag(c, SX+50, y+62, "Skila fyrir 15.1.", RED, pt)
        if w_: tag(c, SX+50+wd+12, y+62, f"Ábyrgð til {2026+w_}", GREEN, pt)
        y += 134
    # Tilkynning rennur inn ofan frá
    pn = prog(t, 1.9, 0.5)
    if pn > 0:
        ny = SY + 30 - 220*(1-pn) + 40
        c.shadow(SX+20, ny, SW-40, 150, 28, blur=30, alpha=int(120*pn), dy=12)
        c.rr(SX+20, ny, SW-40, 150, 28, fill=WHITE)
        c.rr(SX+44, ny+28, 52, 52, 13, fill=NAVY); k = 52/64
        c.line([(SX+44+20*k, ny+28+33*k), (SX+44+29*k, ny+28+42*k), (SX+44+45*k, ny+28+24*k)], GOLD, 5.5*k)
        c.t(SX+112, ny+44, "Tossalisti · áminning", F("lr", 22), MUTED, "lm")
        c.t(SX+112, ny+80, "3 dagar eftir af skilafresti", F("pb", 28), NAVY, "lm")
        c.t(SX+112, ny+116, "Ullarpeysa, M · skila fyrir 15.1.", F("lr", 24), MUTED, "lm")
    caption(c, t, "Skilafrestur og ábyrgð geymd", "og við minnum þig á í tæka tíð")
    return c

# D) Lógó + kall til aðgerða
def scene_d(t):
    c = C(W, H, NAVY); snow(c, t + 8, 0.25)
    pb = prog(t, 0.1, 0.45)
    pop = 1 + 0.08*math.sin(math.pi*min(1.0, max(0.0, (t-0.1)/0.45)))
    sz = 190*(0.6 + 0.4*pb)*pop; x = W/2 - sz/2; y = 655 - sz/2
    c.rr(x, y, sz, sz, sz*0.27, fill=mix(NAVY, WHITE, pb)); k = sz/64
    pts = [(x+20*k, y+33*k), (x+29*k, y+42*k), (x+45*k, y+24*k)]
    seg = [math.dist(pts[0], pts[1]), math.dist(pts[1], pts[2])]
    q = smooth((t - 0.6) / 0.55) * (seg[0] + seg[1])
    if q > 0:
        if q <= seg[0]:
            f_ = q/seg[0]; c.line([pts[0], (pts[0][0]+(pts[1][0]-pts[0][0])*f_, pts[0][1]+(pts[1][1]-pts[0][1])*f_)], GOLD, 5.5*k)
        else:
            f_ = (q-seg[0])/seg[1]
            c.line([pts[0], pts[1], (pts[1][0]+(pts[2][0]-pts[1][0])*f_, pts[1][1]+(pts[2][1]-pts[1][1])*f_)], GOLD, 5.5*k)
    c.t(W/2, 870, "Tossalisti", F("pb", 116), mix(NAVY, WHITE, prog(t, 1.15, 0.5)), "mm")
    c.t(W/2, 1000, "Kvittanir, skilafrestir og ábyrgðir á einum stað", F("lr", 40), mix(NAVY, LIGHT, prog(t, 1.35, 0.5)), "mm")
    p3 = prog(t, 1.65, 0.5); f = F("pb", 58); tx = "Ókeypis · tossalisti.is"; wd = c.tw(tx, f); sc = 0.9 + 0.1*p3
    w_ = (wd+110)*sc; h_ = 124*sc
    c.rr(W/2-w_/2, 1250-h_/2, w_, h_, h_/2, fill=mix(NAVY, GOLD, p3)); c.t(W/2, 1252, tx, f, mix(NAVY, INK, p3), "mm")
    p4 = prog(t, 2.05, 0.5)
    c.t(W/2, 1420 + (1-p4)*18, "Skannaðu kvittanir", F("pb", 62), mix(NAVY, WHITE, p4), "mm")
    c.t(W/2, 1500 + (1-p4)*18, "fyrir gjöfunum", F("pb", 62), mix(NAVY, WHITE, p4), "mm")
    return c

# BRÁÐABIRGÐATÍMASETNING (engin rödd enn): stillt eftir upptöku Sverris þegar hún kemur
# 13.12 (Sverrir): ein útgáfa sem virkar bæði fyrir og eftir jól.
HOOK = ("Þarf kannski að skipta", "jólagjöfinni?")
# Stillt eftir upptöku 13.12 (rodd-jol-261213.m4a). Tal í skránni (sek): L1 3,23–5,44 + 6,18–6,92 („Hvar er kvittunin?“)
# · L2 7,54–9,10 · L3 10,16–11,97 + 12,41–13,04 · L4 13,94–15,36. Röddin hraðað TEMPO; tími í myndbandi = (s − OFFSET)/TEMPO:
# L1 0,30–2,31 / 2,98–3,65 · L2 4,22–5,64 · L3 6,60–9,22 · L4 10,04–11,33.
# 13.12 (Sverrir: „las frekar hægt“): TEMPO 1,2. Tímar í myndbandi: L1 0,30–2,14 / 2,76–3,38 · L2 3,89–5,19 · L3 6,08–8,48 · L4 9,23–10,41.
TEMPO = 1.2
VOICE_OFFSET = 2.87
VOICE_END_SRC = 15.36
# 13.12 „dósahljóð“: borið saman við upptöku 30.11 (A, skýrust) er þessi +6 dB um 1 kHz, +3 dB um 320 Hz og daufari á 4–8 kHz.
# Lækkað 1,1 kHz −7 dB og 320 Hz −2,5 dB, lyft 4,2 kHz +3 dB og 8 kHz+ +2 dB.
# 13.12 „sss á nokkrum stöðum“: lyftingin á 4,2 kHz (+3) og 8 kHz (+2) ýtti undir s-hljóðin → tekin út; mild lyfting á 3 kHz
# fyrir skýrleika í staðinn, og kvikur s-dempari (deess.py). s-toppar (p99,95 miðað við talstyrk): −11,6 dB → −14,6 dB.
VOICE_EQ = "equalizer=f=320:t=o:w=0.8:g=-2.5,equalizer=f=1100:t=o:w=0.7:g=-7,equalizer=f=3000:t=o:w=1:g=2,"
DEESS_THR, DEESS_MAX = -10, 9
# 13.12 (Sverrir valdi): SEINNI upptakan, fyrsta takan af fjórum (rodd-jol-261213-b.m4a, 2–14 sek, toppur −1,3 dB).
# Hún er lesin hraðar en sú fyrri, svo í stað þess að hraða röddinni (1,2× → ~9 atkvæði/sek í línu 1) eru þagnir styttar
# og röddin höfð á eðlilegum hraða. Bútar (sek í skránni): L1a „Þarf kannski að skipta jólagjöfinni?“ · L1b „Hvar er
# kvittunin?“ · L2 · L3 (með innri þögn) · L4 „Tossalisti. Ókeypis.“
VOICE_SEGMENTS = [(1.98, 3.53), (4.26, 5.28), (6.20, 7.87), (8.58, 11.67), (12.46, 14.15)]
VOICE_GAPS = [0.55, 0.45, 0.45, 0.55]
VOICE_LEAD = 0.24
# Tímar í myndbandi: L1a 0,30–1,73 · L1b 2,34–3,30 · L2 3,81–5,42 · L3 5,93–8,96 · L4 9,57–11,20
VOICE_END_OUT = 11.20
GOLD_AT = 3.1
if VOICE_SEGMENTS:
    # 13.12 (Sverrir: „prufum 1,3“). Röddin hraðað 1,3× (þagnir líka). Tímar í myndbandi:
    # L1a 0,35–1,45 · L1b 1,92–2,65 · L2 3,05–4,28 · L3 4,68–7,01 · L4 7,48–8,73. TEMPO_SEG=1.0 → eldri útgáfan (14,15 sek).
    TEMPO = float(os.environ.get("TEMPO_SEG", "1.3"))
    if TEMPO == 1.0:
        VOICE_END_OUT, GOLD_AT = 11.20, 2.25
        SCENES_SEG = [3.55, 2.25, 3.35, 5.0]
    else:
        VOICE_LEAD = 0.39; VOICE_END_OUT = 8.73; GOLD_AT = 2.4
        SCENES_SEG = [2.85, 1.85, 2.65, 4.45]
SCENES = list(zip([scene_a, scene_b, scene_c, scene_d], SCENES_SEG)) if VOICE_SEGMENTS else \
         [(scene_a, 3.7), (scene_b, 2.15), (scene_c, 2.75), (scene_d, 5.0)]
XF = 0.3
def render(fn, t): return fn(t).im.reduce(S)

if __name__ == '__main__':
    if sys.argv[1] == '--stills':
        for i, (fn, d) in enumerate(SCENES): render(fn, d - 0.4).save(os.path.join(HERE, f'_jol_{i}.jpg'), quality=85)
        sys.exit()
    out = sys.argv[1]
    voice = sys.argv[2] if len(sys.argv) > 2 and sys.argv[2] != '-' else None
    music = sys.argv[3] if len(sys.argv) > 3 else None
    total = sum(d for _, d in SCENES)
    tmp = out + '.video.mp4' if (voice or music) else out
    ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                           "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-preset", "medium", "-movflags", "+faststart", tmp], stdin=subprocess.PIPE)
    n = 0
    for si, (fn, dur) in enumerate(SCENES):
        nxt = render(SCENES[si+1][0], 0.0) if si+1 < len(SCENES) else None
        for i in range(int(dur*FPS)):
            t = i / FPS; fr = render(fn, t * TEMPO); rem = dur - t
            if nxt is not None and rem < XF: fr = Image.blend(fr, nxt, 1 - rem/XF)
            ff.stdin.write(fr.tobytes()); n += 1
        print("scene", si, "done", n, flush=True)
    ff.stdin.close(); ff.wait()
    if music and not voice:
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp, "-i", music, "-filter_complex",
                        f"[1:a]atrim=0:{total},volume=0.6,afade=t=in:d=0.3,afade=t=out:st={total-1.2:.2f}:d=1.2[a]",
                        "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-t", str(total), out], check=True)
        os.remove(tmp)
    elif voice:
        # 13.12 „sss“: hreinsun í tveimur skrefum. 1) ffmpeg: klipping, suðdeyfing, EQ. 2) deess.py: kvikur s-dempari
        # (lækkar 4,5–11 kHz aðeins á s-toppum, mest 9 dB). Svo hraði + hljóðstyrkur í lokablöndun.
        pre1, pre2 = out + '.v1.wav', out + '.v2.wav'
        if VOICE_SEGMENTS:
            # Bútar úr upptökunni raðaðir saman með föstum þögnum (stuttar fade-brúnir), eftir suðdeyfingu og EQ
            import numpy as np
            raw = subprocess.run(["ffmpeg", "-v", "error", "-i", voice, "-af", f"highpass=f=80,afftdn=nr=8:nf=-35,{VOICE_EQ.rstrip(',')}",
                                  "-ac", "1", "-ar", "48000", "-f", "f32le", "-"], capture_output=True, check=True).stdout
            x = np.frombuffer(raw, np.float32); sr = 48000; fl = int(0.015*sr); parts = [np.zeros(int(VOICE_LEAD*sr), np.float32)]
            for i, (a, b) in enumerate(VOICE_SEGMENTS):
                seg = x[int(a*sr):int(b*sr)].copy(); r = np.linspace(0, 1, fl, dtype=np.float32)
                seg[:fl] *= r; seg[-fl:] *= r[::-1]; parts.append(seg)
                if i < len(VOICE_GAPS): parts.append(np.zeros(int(VOICE_GAPS[i]*sr), np.float32))
            y = np.concatenate(parts)
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", "48000", "-ac", "1", "-i", "-", pre1], input=y.tobytes(), check=True)
        else:
            vlen = VOICE_END_SRC - VOICE_OFFSET + 0.30
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(VOICE_OFFSET), "-i", voice, "-af",
                            f"atrim=0:{vlen:.2f},afade=t=out:st={vlen-0.12:.2f}:d=0.12,highpass=f=80,afftdn=nr=8:nf=-35,{VOICE_EQ.rstrip(',')}",
                            "-ar", "48000", "-ac", "1", pre1], check=True)
        subprocess.run([sys.executable, os.path.join(HERE, 'deess.py'), pre1, pre2, str(DEESS_THR), str(DEESS_MAX)], check=True)
        voice = pre2; VOICE_OFFSET = 0
        vchain = f"atempo={TEMPO},loudnorm=I=-16:TP=-1.5,afade=t=in:d=0.04,apad"
        vend = VOICE_END_OUT if VOICE_SEGMENTS else (VOICE_END_SRC - VOICE_OFFSET) / TEMPO
        if music:
            # 13.12: sama lag og í raddauglýsingunni (Smart_Cart_Anthem). Intróið (0–8 sek) er lágt í laginu og fær háan styrk;
            # við 7,9 sek kemur söngurinn (~14 dB hærra) → lækkað undir röddina; eftir síðasta orðið lyftist lagið.
            # 13.12 (Sverrir: „tónlistin smá há meðan röddin talar, má taka við með krafti“). Mælt: intró −24,1 LUFS,
            # eftir 7,9 sek −13,0 LUFS; röddin −16 LUFS. Undir röddinni nú ~15 dB lægri (−31 LUFS) bæði í intrói og söng;
            # eftir síðasta orðið fullur styrkur (≈ −13 LUFS, hærra en röddin var).
            IV, BV, TV, LA = 0.45, 0.126, 1.0, 7.9
            vol = (f"if(lt(t,{LA}),{IV},if(lt(t,{LA+0.15}),{IV}-(t-{LA})/0.15*{IV-BV:.3f},"
                   f"if(lt(t,{vend:.2f}),{BV},if(lt(t,{vend+0.5:.2f}),{BV}+(t-{vend:.2f})/0.5*{TV-BV:.3f},{TV}))))")
            fc = (f"[1:a]{vchain}[v];[2:a]atrim=0:{total},volume='{vol}':eval=frame,afade=t=in:d=0.2,afade=t=out:st={total-1.2:.2f}:d=1.2[m];"
                  f"[v][m]amix=inputs=2:duration=longest:normalize=0,alimiter=limit=0.79:level=disabled[a]")
            cmd = ["ffmpeg", "-v", "error", "-y", "-i", tmp, "-ss", str(VOICE_OFFSET), "-i", voice, "-i", music, "-filter_complex", fc,
                   "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-t", str(total), out]
        else:
            cmd = ["ffmpeg", "-v", "error", "-y", "-i", tmp, "-ss", str(VOICE_OFFSET), "-i", voice, "-c:v", "copy", "-c:a", "aac", "-af", vchain, "-t", str(total), out]
        subprocess.run(cmd, check=True); os.remove(tmp); os.remove(pre1); os.remove(pre2)
