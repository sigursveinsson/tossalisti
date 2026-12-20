from PIL import Image, ImageDraw, ImageFont
NAVY=(21,49,94); GOLD=(245,166,35); WHITE=(255,255,255)
F="/usr/share/fonts/truetype/google-fonts/"; L="/usr/share/fonts/truetype/lato/"
def check(d,cx,cy,s,w):
    pts=[(160,264),(232,336),(360,192)]
    pts=[(cx+(x-256)*s,cy+(y-256)*s) for x,y in pts]
    d.line(pts,fill=GOLD,width=w,joint="curve")
    for p in (pts[0],pts[2]):
        r=w/2; d.ellipse([p[0]-r,p[1]-r,p[0]+r,p[1]+r],fill=GOLD)
# Prófílmynd 800x800 (YouTube sker í hring)
im=Image.new("RGB",(800,800),NAVY); d=ImageDraw.Draw(im)
check(d,400,400,1.45,70); im.save("profilmynd.png")
# Borði 2560x1440, öruggt svæði 1546x423 í miðju
W,H=2560,1440; im=Image.new("RGB",(W,H),NAVY); d=ImageDraw.Draw(im)
for i in range(H):  # mildur halli
    t=i/H; d.line([(0,i),(W,i)],fill=(int(21+10*t),int(49+12*t),int(94+20*t)))
cx,cy=W//2,H//2
# lógó + nafn
box=170; bx=cx-560; by=cy-box//2-20
d.rounded_rectangle([bx,by,bx+box,by+box],radius=44,fill=(15,36,72))
check(d,bx+box/2,by+box/2,0.42,17)
ft=ImageFont.truetype(F+"Poppins-Bold.ttf",130)
d.text((bx+box+45,cy-20),"Tossalisti",font=ft,fill=WHITE,anchor="lm")
fs=ImageFont.truetype(L+"Lato-Medium.ttf",50)
d.text((cx,cy+120),"Innkaupalistar  ·  Kvittanir  ·  Skilafrestir  ·  Heimilisbókhald",font=fs,fill=GOLD,anchor="mm")
fu=ImageFont.truetype(L+"Lato-Regular.ttf",40)
d.text((cx,cy+185),"tossalisti.is  —  ókeypis",font=fu,fill=(200,212,235),anchor="mm")
im.save("bordi.png")
# Forskoðun öryggissvæðis
p=im.copy(); dp=ImageDraw.Draw(p)
dp.rectangle([cx-773,cy-211,cx+773,cy+211],outline=(255,0,0),width=4)
p.resize((1280,720)).save("/tmp/bordi_preview.png")
