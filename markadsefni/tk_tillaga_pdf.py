# Tillaga að samstarfi Tossalista og Te & Kaffi → PDF í Tossalista-útliti (navy + gull, Poppins/Lato).
# Texti = Claude Docs skjalið (https://claude.ai/artifact/9VfXR7bNCf8jacKAv6WWr5), útgáfa 13.12.2026.
# Keyrt: python3 tk_tillaga_pdf.py út.pdf
import sys
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.units import mm
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer, Table, TableStyle,
                                KeepTogether, ListFlowable, ListItem, NextPageTemplate, PageBreak)

GF = "/usr/share/fonts/truetype/google-fonts/"; LF = "/usr/share/fonts/truetype/lato/"
for n, p in [("PB", GF + "Poppins-Bold.ttf"), ("PM", GF + "Poppins-Medium.ttf"), ("PR", GF + "Poppins-Regular.ttf"),
             ("LR", LF + "Lato-Regular.ttf"), ("LB", LF + "Lato-Bold.ttf"), ("LI", LF + "Lato-Italic.ttf")]:
    pdfmetrics.registerFont(TTFont(n, p))
pdfmetrics.registerFontFamily("LR", normal="LR", bold="LB", italic="LI", boldItalic="LB")

NAVY = colors.Color(21/255, 49/255, 94/255); GOLD = colors.Color(245/255, 166/255, 35/255)
INK = colors.Color(32/255, 40/255, 56/255); MUTED = colors.Color(107/255, 122/255, 147/255)
LINE = colors.Color(227/255, 232/255, 240/255); BG = colors.Color(245/255, 247/255, 251/255)
GOLDSOFT = colors.Color(254/255, 243/255, 222/255)
W, H = A4; M = 20 * mm

body = ParagraphStyle("b", fontName="LR", fontSize=10.5, leading=15.5, textColor=INK, spaceAfter=7)
lead = ParagraphStyle("l", parent=body, fontSize=12, leading=18, textColor=NAVY)
h2 = ParagraphStyle("h2", fontName="PB", fontSize=15, leading=20, textColor=NAVY, spaceBefore=11, spaceAfter=6)
h3 = ParagraphStyle("h3", fontName="PM", fontSize=11.5, leading=15, textColor=NAVY, spaceBefore=9, spaceAfter=4)
cell = ParagraphStyle("c", parent=body, fontSize=9.3, leading=12.8, spaceAfter=0)
cellh = ParagraphStyle("ch", parent=cell, fontName="PM", textColor=colors.white, fontSize=9.3)
note = ParagraphStyle("n", parent=body, fontSize=9, leading=13, textColor=MUTED)

def logo(c, x, y, s, box=colors.white, tick=GOLD):
    c.setFillColor(box); c.roundRect(x, y, s, s, s * 0.24, stroke=0, fill=1)
    k = s / 64.0
    c.setStrokeColor(tick); c.setLineWidth(5.5 * k); c.setLineCap(1); c.setLineJoin(1)
    p = c.beginPath(); p.moveTo(x + 20*k, y + s - 33*k); p.lineTo(x + 29*k, y + s - 42*k); p.lineTo(x + 45*k, y + s - 24*k)
    c.drawPath(p, stroke=1, fill=0)

def cover(c, doc):
    c.saveState()
    c.setFillColor(NAVY); c.rect(0, 0, W, H, stroke=0, fill=1)
    c.setFillColor(GOLD); c.rect(0, 0, W, 6*mm, stroke=0, fill=1)
    logo(c, M, H - M - 14*mm, 14*mm)
    c.setFillColor(colors.white); c.setFont("PB", 20); c.drawString(M + 18*mm, H - M - 9.5*mm, "Tossalisti")
    c.setFillColor(GOLD); c.setFont("PM", 11); c.drawString(M, H * 0.58, "TILLAGA AÐ SAMSTARFI")
    c.setFillColor(colors.white); c.setFont("PB", 34)
    c.drawString(M, H * 0.58 - 16*mm, "Tossalisti"); c.drawString(M, H * 0.58 - 30*mm, "og Te & Kaffi")
    c.setFillColor(colors.Color(205/255, 217/255, 238/255)); c.setFont("LR", 13)
    c.drawString(M, H * 0.58 - 44*mm, "Herferð sem umbunar kaupendum Te & Kaffi,")
    c.drawString(M, H * 0.58 - 51*mm, "staðfest með kassakvittun.")
    c.setFont("LR", 10); c.setFillColor(colors.Color(205/255, 217/255, 238/255))
    c.drawString(M, 16*mm, "13. desember 2026  ·  Sverrir  ·  tossalisti.is")
    c.restoreState()

def page(c, doc):
    c.saveState()
    c.setFillColor(NAVY); c.rect(0, H - 14*mm, W, 14*mm, stroke=0, fill=1)
    logo(c, M, H - 11*mm, 8*mm)
    c.setFillColor(colors.white); c.setFont("PB", 11); c.drawString(M + 10.5*mm, H - 8.4*mm, "Tossalisti")
    c.setFont("LR", 9); c.setFillColor(colors.Color(205/255, 217/255, 238/255))
    c.drawRightString(W - M, H - 8.4*mm, "Tillaga að samstarfi · Te & Kaffi")
    c.setStrokeColor(LINE); c.setLineWidth(0.6); c.line(M, 14*mm, W - M, 14*mm)
    c.setFont("LR", 8.5); c.setFillColor(MUTED)
    c.drawString(M, 9*mm, "Trúnaðarmál · tossalisti.is")
    c.drawRightString(W - M, 9*mm, str(doc.page))
    c.restoreState()

def P(t, s=body): return Paragraph(t, s)
li = ParagraphStyle("li", parent=body, spaceAfter=3)
def bullets(items, style=li):
    return ListFlowable([ListItem(P(i, style), leftIndent=12) for i in items],
                        bulletType="bullet", start="•", bulletColor=GOLD, bulletFontName="PB", leftIndent=12, bulletFontSize=10)
def numbered(items):
    return ListFlowable([ListItem(P(i, li), leftIndent=16) for i in items], bulletType="1", bulletFontName="PB",
                        bulletColor=NAVY, leftIndent=16, bulletFontSize=10)
def table(rows, widths, head=True):
    data = [[P(x, cellh if (head and r == 0) else cell) for x in row] for r, row in enumerate(rows)]
    t = Table(data, colWidths=widths, repeatRows=1 if head else 0)
    st = [("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 7), ("RIGHTPADDING", (0, 0), (-1, -1), 7),
          ("TOPPADDING", (0, 0), (-1, -1), 4.5), ("BOTTOMPADDING", (0, 0), (-1, -1), 4.5),
          ("LINEBELOW", (0, 0), (-1, -1), 0.5, LINE)]
    if head: st += [("BACKGROUND", (0, 0), (-1, 0), NAVY)]
    for r in range(1 if head else 0, len(rows)):
        if (r % 2 == 0) == head: st.append(("BACKGROUND", (0, r), (-1, r), BG))
    t.setStyle(TableStyle(st)); return t
def callout(text):
    t = Table([[P(text, ParagraphStyle("co", parent=body, textColor=NAVY, spaceAfter=0))]], colWidths=[W - 2*M])
    t.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), GOLDSOFT), ("LINEBEFORE", (0, 0), (0, -1), 3, GOLD),
                           ("LEFTPADDING", (0, 0), (-1, -1), 10), ("TOPPADDING", (0, 0), (-1, -1), 8), ("BOTTOMPADDING", (0, 0), (-1, -1), 8)]))
    return t

CW = W - 2*M
s = []
s += [NextPageTemplate("main"), PageBreak()]

s += [P("Samantekt", h2),
      callout("Te &amp; Kaffi greiðir <b>75.000 kr. á mánuði í 6 mánuði</b> og fær í staðinn eigin herferð í Tossalista, sérsniðna að sínum markmiðum. "
              "Öll greiðslan fer í markaðsstarf sem kynnir samstarf Tossalista og Te &amp; Kaffi. Að 6 mánuðum liðnum er samstarfið endurskoðað út frá árangri."),
      Spacer(1, 8),
      P("Tossalisti les kassakvittanir úr öllum helstu verslunum og kaffihúsum. Appið sér því þegar viðskiptavinur kaupir Te &amp; Kaffi, hvort sem það er poki í Bónus, "
        "hylki í Krónunni eða bolli á kaffihúsi, og getur umbunað honum fyrir það."),
      P("Stefnt er að því að hefja samstarf við tvo aðra aðila í janúar. Samstarfið fer fram undir nafni Tossalista. Þegar fleiri samstarfsaðilar hafa bæst við fer "
        "sérstakur vettvangur, Gríptu (griptu.is), í loftið."),
      P("Tossalisti er í mjúkri opnun með um hundrað notendum, og áherslan hefur verið á að kvittanaskönnun virki á kvittunum úr öllum verslunum. "
        "Formleg opnun er í janúar 2027, með app í App Store og fyrstu samstarfsaðilunum. Te &amp; Kaffi yrði samstarfsaðili frá upphafi.")]

s += [P("Hvað Te &amp; Kaffi fær", h2), bullets([
    "<b>Eigin herferð í appinu í 6 mánuði.</b> Te &amp; Kaffi ákveður hvað kallar á umbun og hver umbunin er. Hægt er að breyta herferðinni á samningstímanum.",
    "<b>Efsta sæti í leit.</b> Þegar notandi skrifar „kaffi“, „espresso“, „púðar“ eða „hylki“ á innkaupalistann birtast vörur Te &amp; Kaffi efst, merktar „Kostað · Te &amp; Kaffi“.",
    "<b>Raddstýring.</b> Ef notandi segir „kaffi“ stingur appið upp á Te &amp; Kaffi-vöru. Notandinn getur alltaf valið almennt kaffi í staðinn.",
    "<b>Einkaréttur í kaffiflokki.</b> Á samningstímanum er ekkert annað kaffimerki kostað í Tossalista. Ef samstarfið er framlengt eftir 6 mánuði hefur Te &amp; Kaffi forgang á kaffiflokkinn.",
    "<b>Auglýsingar á samfélagsmiðlum</b> sem kynna samstarfið, fjármagnaðar með allri greiðslunni.",
    "<b>Mánaðarleg skýrsla:</b> birtingar og smellir í auglýsingum, kvittanir með Te &amp; Kaffi-vörum, fjöldi kaupenda (nýir og endurteknir) og innleystar inneignir. "
    "Öll gögn eru samantekin. Engin persónugreinanleg gögn eru afhent og hópar undir 5 notendum eru ekki sýndir.",
    "<b>Forgangur að Gríptu</b> þegar sá vettvangur fer í loftið."])]

s += [KeepTogether([P("Herferðin: Te &amp; Kaffi ræður reglunum", h2),
      P("Te &amp; Kaffi setur reglurnar: hvað viðskiptavinur þarf að kaupa, hvar og hve oft, og hver umbunin er. Kvittunin er sönnun á kaupunum, svo umbunin fer aðeins "
        "til þeirra sem raunverulega keyptu. Dæmi um herferðir:"),
      table([["Herferð", "Regla", "Umbun", "Markmið"],
             ["<b>Fyrsti pokinn</b><br/><font color='#F5A623'>Mælt með fyrst</font>", "Fyrstu kaup á Te &amp; Kaffi-kaffi í verslun", "Kaffibolli á kaffihúsi Te &amp; Kaffi", "Ná nýjum kaupendum og fá þá á kaffihúsið"],
             ["<b>Tryggð í verslun</b>", "Te &amp; Kaffi keypt 3 sinnum á 2 mánuðum", "Kaffibolli", "Endurtekin kaup"],
             ["<b>Upphæð</b>", "Te &amp; Kaffi-vörur fyrir 5.000 kr. samtals", "Kaffibolli eða bakkelsi", "Stærri innkaupakarfa"],
             ["<b>Árstíð</b>", "Jólakaffi eða sumarkaffi keypt á tímabilinu", "Kaffibolli", "Styðja árstíðavörur"],
             ["<b>Kaffihúsakortið</b><br/>(síðari áfangi)", "5. heimsókn á kaffihús, staðfest með kvittun", "Frír bolli", "Stimpilkort án korts"]],
            [CW*0.2, CW*0.32, CW*0.24, CW*0.24])]),
      Spacer(1, 7),
      P("Umbunin birtist í appinu og er innleyst á kaffihúsinu. Te &amp; Kaffi setur hámark á fjölda inneigna á mánuði svo kostnaðurinn sé fyrirsjáanlegur. "
        "Herferðum má breyta eða skipta út á samningstímanum."),
      P("Herferðir sem byggja á kvittunum úr verslunum virka strax, því þær kvittanir skannar fólk nú þegar. Kaffihúsakvittanir eru sjaldnar teknar og "
        "skannaðar, svo Kaffihúsakortið hentar betur sem síðari áfangi."),
      KeepTogether([P("Óháð keðjunum, tilbúin fyrir þær", h2),
      P("Herferðin hefst án aðkomu verslanakeðjanna. Viðskiptavinur kaupir Te &amp; Kaffi á fullu verði hvar sem er, og kvittunin staðfestir kaupin. "
        "Keðjurnar fá fullt verð og þurfa ekkert að gera."),
      P("Síðar getur afsláttur á Te &amp; Kaffi-vörum farið beint á kassann í verslun, ef keðjurnar vilja vera með. Kassakerfi stærstu keðjanna styðja "
        "afsláttarmiða frá birgjum, og uppgjörið yrði eins og við hvert annað birgjatilboð. Sá möguleiki er í skoðun.")])]

s += [P("Markaðsstarfið: öll greiðslan fer í auglýsingar", h2),
      P("Öllum 75.000 kr. á mánuði er varið í auglýsingar á samfélagsmiðlum sem kynna samstarf Tossalista og Te &amp; Kaffi. Te &amp; Kaffi verður áberandi í "
        "auglýsingunum: vörurnar, merkið og umbunin, til dæmis „Skannaðu kvittunina og fáðu kaffibolla á Te &amp; Kaffi“. Þannig nær Te &amp; Kaffi til fólks sem er ekki enn "
        "í appinu. Auglýsingaefni er borið undir Te &amp; Kaffi til samþykktar áður en það fer í loftið."),
      P("Auk keyptra auglýsinga kynnir Tossalisti samstarfið á eigin miðlum án aukakostnaðar: í appinu, á Facebook-síðu Tossalista og í pósti til notenda sem hafa þegið fréttir.")]

s += [P("Hvað Te &amp; Kaffi leggur til", h2), bullets([
    "<b>Umbunina sjálfa:</b> kaffibolla eða aðra umbun á kaffihúsum Te &amp; Kaffi. Kostnaður við innleystar inneignir er utan mánaðargjaldsins. Te &amp; Kaffi setur hámark á fjölda á mánuði.",
    "<b>Vörulista</b> með strikamerkjum og vöruheitum eins og þau birtast á kassastrimlum hverrar keðju, svo appið þekki allar vörurnar.",
    "<b>Vörumyndir og merki</b> til nota í appinu og auglýsingum.",
    "<b>Leiðbeiningar til starfsfólks</b> um hvernig inneign úr appinu er innleyst á kaffihúsunum.",
    "<b>Tengilið</b> sem samþykkir herferðir og auglýsingaefni."])]

s += [KeepTogether([P("Tæknileg útfærsla: hugleiðingar til umræðu", h2),
      P("Herferðina má útfæra án breytinga á kassakerfi Te &amp; Kaffi. Leiðina veljum við saman, út frá því hvað hentar starfsfólki og kassakerfinu best."),
      P("Innlausn á kaffihúsi", h3),
      table([["Leið", "Hvernig hún virkar", "Hentar ef"],
             ["<b>1. Strokið til að innleysa</b>", "Viðskiptavinur velur kaffihúsið úr lista (appið man síðasta val) og strýkur á „Innleysa“ fyrir framan starfsmann. "
              "Skjárinn sýnir hreyfimynd, klukku og nafn kaffihússins, svo skjáskot dugar ekki.", "Te &amp; Kaffi vill einföldustu leiðina, án tækja og tenginga"],
             ["<b>2. QR-kóði frá Tossalista</b>", "Hver inneign fær einkvæman QR-kóða. Starfsmaður skannar hann með síma eða spjaldtölvu kaffihússins, sér „Gilt: 1 kaffibolli“ "
              "og merkir inneignina innleysta með PIN-númeri kaffihússins. Hver kóði gildir einu sinni.", "Te &amp; Kaffi vill örugga og rekjanlega innlausn án tengingar við kassakerfi"],
             ["<b>3. Kóðar frá Te &amp; Kaffi</b>", "Te &amp; Kaffi býr til inneignar- eða afsláttarkóða í eigin kassakerfi og sendir okkur safn af þeim. Tossalisti úthlutar einum kóða "
              "á hverja inneign og sýnir hann sem QR-kóða eða strikamerki. Kassinn les hann eins og hvern annan afsláttarkóða.", "Kassakerfið tekur nú þegar við afsláttarkóðum"]],
            [CW*0.22, CW*0.53, CW*0.25])]),
      Spacer(1, 6),
      P("Ef Te &amp; Kaffi er með tryggðarkerfi í eigin appi má síðar skoða hvort inneignin geti færst þangað. Það krefst tengingar við kerfi Te &amp; Kaffi.")]

def sect(title, items): return KeepTogether([P(title, h3), bullets(items)])
s += [sect("Skráning á kassa og uppgjör", [
        "Ákveða þarf hvernig bollinn er sleginn inn, til dæmis sem vara á 0 kr. eða með afsláttarhnappi merktum „Tossalisti“.",
        "Te &amp; Kaffi fær mánaðarlegan lista yfir innleysingar eftir kaffihúsi og degi, til að bera saman við kassann."]),
      sect("Varnir gegn misnotkun", [
        "Kvittunin staðfestir kaupin. Sama kvittun gildir aðeins einu sinni, þekkt á kvittananúmeri, upphæð og dagsetningu.",
        "Mynd af kvittun er skilyrði og aðeins nýlegar kvittanir gilda, til dæmis innan 14 daga.",
        "Hámark á hvern notanda og á allar inneignir í mánuði. Notendur staðfesta netfang.",
        "Kaffihúsakvittanir eru viðkvæmastar, því þær geta verið skildar eftir á borðum. Þar má krefjast þess að kvittunin sé skönnuð samdægurs."]),
      sect("Reglur herferðar", [
        "Hvaða drykkir og stærðir gilda, og hvort má stækka gegn mismuninum.",
        "Gildistími inneignar, til dæmis 60 dagar. Inneign er ekki framseljanleg.",
        "Þegar hámarki mánaðarins er náð birtist „Herferðinni er lokið í þessum mánuði“ í appinu.",
        "Hvaða kaffihús taka þátt."]),
      sect("Vöruþekking", [
        "Appið þekkir þegar Te &amp; Kaffi-vörur á kvittunum frá Bónus, Krónunni, Hagkaupum, Nettó og kaffihúsum Te &amp; Kaffi. Hver keðja skráir vörurnar á sinn hátt.",
        "Vörulisti með strikamerkjum og kassaheitum frá Te &amp; Kaffi tryggir að allar vörur þekkist.",
        "Ef viðskiptavinur telur kvittun ranglega metna getur hann sent hana til yfirferðar og hún er skoðuð handvirkt."]),
      sect("Starfsfólk", [
        "Ein blaðsíða með leiðbeiningum og svari við spurningunni „hvað er Tossalisti?“.",
        "Starfsfólk sér aldrei nafn eða netfang viðskiptavinar, aðeins hvort inneignin er gild."])]

s += [KeepTogether([P("Tímalína", h2), numbered([
        "<b>Desember 2026:</b> samkomulag um kjör og fyrstu herferð.",
        "<b>Fyrri hluti janúar 2027:</b> Te &amp; Kaffi skilar vörulista, myndum og reglum herferðar. Tossalisti setur herferðina upp og framleiðir auglýsingaefni.",
        "<b>Janúar 2027:</b> herferð og auglýsingar fara í loftið. Fyrsta mánaðargreiðsla.",
        "<b>Mánaðarlega:</b> skýrsla til Te &amp; Kaffi og stuttur fundur ef þarf.",
        "<b>Júlí 2027:</b> endurskoðun eftir 6 mánuði. Ákveðið hvort samstarfið haldi áfram, og þá með hvaða kjörum."])])]

s += [KeepTogether([P("Kjör og skilmálar", h2),
      table([["Atriði", "Tillaga"],
             ["<b>Verð</b>", "75.000 kr. á mánuði auk vsk."],
             ["<b>Samningstími</b>", "6 mánuðir frá því að herferð fer í loftið"],
             ["<b>Greiðslur</b>", "Mánaðarlega gegn reikningi, fyrsta greiðsla þegar herferð hefst"],
             ["<b>Umbun til notenda</b>", "Fjármögnuð af Te &amp; Kaffi utan mánaðargjalds, með hámarki sem Te &amp; Kaffi setur"],
             ["<b>Einkaréttur</b>", "Ekkert annað kaffimerki kostað í Tossalista á samningstímanum. Forgangur á kaffiflokkinn við framlengingu."],
             ["<b>Persónuvernd</b>", "Te &amp; Kaffi fær aðeins samantekin gögn, aldrei úr hópum undir 5 notendum. Engin persónugreinanleg gögn eru afhent."],
             ["<b>Endurskoðun</b>", "Að 6 mánuðum liðnum, út frá mánaðarskýrslum"]],
            [CW*0.28, CW*0.72]),
      Spacer(1, 5), P("Nánari skilmálar verða settir fram í samningi.", note)])]

s += [KeepTogether([P("Næstu skref", h2), bullets([
        "Te &amp; Kaffi velur fyrstu herferðina og umbunina.",
        "Te &amp; Kaffi ákveður hámark á inneignum á mánuði.",
        "Te &amp; Kaffi sendir vörulista með strikamerkjum og vörumyndir.",
        "Tossalisti sendir drög að samningi.",
        "Tossalisti setur upp herferðina og sýnir auglýsingaefni til samþykktar fyrir upphaf."])])]

out = sys.argv[1] if len(sys.argv) > 1 else "tillaga.pdf"
doc = BaseDocTemplate(out, pagesize=A4, title="Tillaga að samstarfi: Tossalisti og Te & Kaffi", author="Tossalisti",
                      leftMargin=M, rightMargin=M, topMargin=24*mm, bottomMargin=18*mm)
doc.addPageTemplates([PageTemplate("cover", [Frame(0, 0, W, H, id="c")], onPage=cover),
                      PageTemplate("main", [Frame(M, 17*mm, W - 2*M, H - 40*mm, id="m")], onPage=page)])
doc.build(s)
print("ok", out)
