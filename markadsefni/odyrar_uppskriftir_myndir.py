# Auglýsing: Ódýrar uppskriftir (jan. 2027). Keyrt úr markadsefni/: python3 odyrar_uppskriftir_myndir.py
# Úttak: tossalisti-odyrt-feed.png (1080x1350), tossalisti-odyrt-story.png (1080x1920), tossalisti-odyrt-ferningur.png (1080x1080)
from make import C, F, logo, phone, footer_cta, NAVY, GOLD, BG, LINE, MUTED, WHITE, INK

GREEN = (20, 121, 79); GREEN_BG = (233, 247, 240)
DISHES = [  # (nafn, verðbil, litur á tákni)
    ("Spaghetti aglio e olio", "undir 1.000 kr.", (232, 149, 74)),
    ("Steikt hrísgrjón með eggjum", "undir 1.000 kr.", (217, 164, 0)),
    ("Linsubaunadahl", "1.000–1.500 kr.", (224, 123, 57)),
    ("Pasta carbonara", "1.000–1.500 kr.", (31, 138, 192)),
    ("Kartöflu- og blaðlaukssúpa", "1.000–1.500 kr.", (20, 163, 122)),
    ("Shakshuka", "1.500–2.000 kr.", (178, 40, 48)),
    ("Pylsur og kartöflumús", "1.500–2.000 kr.", (168, 59, 102)),
]

def card(c, x, y, w, name, band, col, h=112):
    c.rr(x, y, w, h, 20, fill=WHITE, outline=LINE, width=2)
    c.rr(x + 18, y + 18, 76, 76, 18, fill=col)
    c.t(x + 56, y + 57, name[0], F("pb", 38), WHITE, "mm")
    c.t(x + 112, y + 30, name if c.tw(name, F("pb", 24)) < w - 250 else name[:24] + "…", F("pb", 24), NAVY)
    f = F("lb", 18); lab = "ca. " + band + " fyrir 4"; lw = c.tw(lab, f)
    c.rr(x + 112, y + 66, lw + 26, 32, 16, fill=GREEN_BG); c.t(x + 125, y + 82, lab, f, GREEN, "lm")
    bf = F("pb", 20); bt = "+ Á lista"; bw = c.tw(bt, bf)
    c.rr(x + w - bw - 50, y + h / 2 - 24, bw + 32, 48, 24, fill=NAVY); c.t(x + w - bw / 2 - 34, y + h / 2, bt, bf, WHITE, "mm")

def screen_list(c, sx, sy, sw, n):
    c.rect(sx, sy, sw, 120, NAVY)
    c.t(sx + 36, sy + 78, "Ódýrar uppskriftir", F("pb", 30), WHITE, "lm")
    f = F("lb", 18); chip = "Raðað eftir verði"; cw = c.tw(chip, f)
    c.rr(sx + 36, sy + 140, cw + 28, 38, 19, fill=GREEN_BG); c.t(sx + 50, sy + 159, chip, f, GREEN, "lm")
    y = sy + 200
    for name, band, col in DISHES[:n]:
        card(c, sx + 22, y, sw - 44, name, band, col); y += 126

def feed(path):
    c = C(1080, 1350, NAVY); logo(c, 72, 64)
    y = c.wrap(72, 160, "Yfir 50 ódýrar máltíðir fyrir fjóra", F("pb", 72), WHITE, 940, 88)
    c.wrap(72, y + 22, "Flestar undir 2.500 kr. Hráefnin fara beint á innkaupalistann.", F("lr", 36), (205, 217, 238), 920, 48)
    sx, sy, sw, sh = phone(c, 230, 500, 620, 980)
    screen_list(c, sx, sy, sw, 6)
    footer_cta(c, 1210, 140)
    c.save(path)

def story(path):
    c = C(1080, 1920, NAVY); logo(c, 72, 120)
    y = c.wrap(72, 250, "Yfir 50 ódýrar máltíðir fyrir fjóra", F("pb", 84), WHITE, 940, 100)
    y = c.wrap(72, y + 28, "Flestar undir 2.500 kr.", F("pb", 44), GOLD, 940, 56)
    c.wrap(72, y + 16, "Veldu rétt og hráefnin fara beint á innkaupalistann.", F("lr", 38), (205, 217, 238), 900, 50)
    sx, sy, sw, sh = phone(c, 200, 760, 680, 1080)
    screen_list(c, sx, sy, sw, 7)
    footer_cta(c, 1730, 190)
    c.save(path)

def square(path):
    c = C(1080, 1080, BG); logo(c, 64, 56, dark_bg=False)
    c.wrap(64, 140, "Ódýrar uppskriftir", F("pb", 66), NAVY, 960, 80)
    c.t(64, 250, "Flestar undir 2.500 kr. fyrir fjóra", F("pb", 34), GREEN)
    y = 320
    for name, band, col in DISHES[:5]:
        card(c, 64, y, 952, name, band, col, h=112); y += 128
    c.t(540, 1012, "Frítt á tossalisti.is", F("pb", 30), NAVY, "mm")
    c.save(path)

feed("tossalisti-odyrt-feed.png")
story("tossalisti-odyrt-story.png")
square("tossalisti-odyrt-ferningur.png")
print("ok")
