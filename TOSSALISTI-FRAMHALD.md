# Tossalisti — framhald úr spjalli 25.–28.11.2026

Límdu þetta í nýjan þráð (eða segðu „lestu TOSSALISTI-FRAMHALD.md og TOSSALISTI-STADA.md"). Ítarlegri saga er í `TOSSALISTI-STADA.md`.

## Grunnur

- Tossalisti (tossalisti.is): íslenskt PWA fyrir innkaupalista, kvittanaskönnun og heimilisbókhald. Rekið af Wonder ehf.
- React/Vite, Supabase-verkefni `butgofssgsmlfxtwylgf`, Netlify byggir úr GitHub.
- Sverrir setur sjálfur í loftið:
  `cd C:\Users\sigur\Documents\korfan; npm run build; git add -A; git commit -m "..."; git push`
- Claude getur ekki byggt appið í sínu umhverfi. Athuganir í staðinn: `node scripts-undef-check.cjs` og Babel-parse. Edge-föll og gagnagrunnsbreytingar fara beint í loftið frá Claude.

## Fastar reglur

- Aldrei krefjast innskráningar; allir fara beint inn í appið sem gestir.
- Claude meðhöndlar aldrei lykilorð, API-lykla eða tóka. Sverrir (og Eva) slá þá inn sjálf.
- Krónan: lokuð prófun, aðeins stjórnandi og Eva. Appið gengur aldrei frá pöntun. Loforðið við Hörð stendur.
- Markaðspóstur aðeins til þeirra sem hafa samþykkt póst.
- Vörumerki sjá aðeins samanteknar tölur (k≥5). Engar IP-tölur vistaðar.
- Ads Manager: engar breytingar né útgjöld án skýrs samþykkis Sverris.
- Engin lögfræði- eða fjármálaráðgjöf.

## Staðan núna (28.11. um kl. 17:15)

**Netlify-inneignin kláraðist**, svo þrjár síðustu útgáfur (16:51, 16:55, 17:05) fóru ekki í loftið. Sverrir er búinn að kaupa inneign. Næsta skref: athuga Deploys á Netlify og ýta á „Trigger deploy" ef efsta færslan er Failed/Skipped. Staðfesta svo að nýja útgáfan sé komin (skráin `assets/index-Bc5k0hT0.js` fannst ekki á síðunni kl. 17:11).

**Óútgefið hjá Sverri (ekki commit-að):** textar á Heim, „Nýtt á sameiginlegum listum" í stað „Hjá fjölskyldunni" (`HomeView.jsx`).

## Það sem bíður staðfestingar eftir deploy (allt óprófað í vafra)

1. **Bókhald eftir skönnun.** Villa: eftir „Vista kvittun" sat notandinn eftir á sama skjá í stað þess að lenda í Bókhaldi. Lagað í `lib/backstack.js` og `App.jsx`. Prófa: skanna kvittun og sjá að maður lendi í Bókhaldi.
2. **Til baka-hnappur** lokar nú „Stofna aðgang", listavalmynd og smágluggum.
3. **Boð á lista í tölvupósti.** Nýtt edge-fall `invite-email` (komið í loftið). Hnappurinn á að heita „Senda boð". Engin köll hafa borist á fallið enn. Prófa: senda boð á kontakt-netfang Sverris og skoða loggana.
4. **Tilkynning í appinu** þegar lista er deilt með skráðum notanda (komið í loftið í gagnagrunni).
5. **Appið uppfærir sig sjálft** eftir deploy (`main.jsx`, `sw.js` v5). Áður sátu notendur á gömlum útgáfum.
6. **Krónan með eigin lykli.** Eva er á aðgangslistanum. Hún á að sjá „Tengja Krónuna (prófun)" neðst í hnapparöðinni í Listarnir mínir og líma lykilinn sinn þar. Edge-fallið `kronan` v7 var endurskrifað; fylgjast með að Krónu-hlutinn virki áfram hjá Sverri.
7. **Myndaval úr myndasafni** fyrir krakka og verk.
8. **Íslenskt snið** á tölum og dagsetningum þar sem vafrinn kann ekki `is-IS`.

## Opnar ákvarðanir

- **Heimili eða deildur listi.** Kvittanir sem eru skannaðar út frá sameiginlegum lista sjást hjá öllum meðlimum (verslun, upphæð, vörur, mynd). Það á ekki við um vini. Tillaga: kvittanir alltaf einkamál nema eigandi merki listann sem „heimilislista". Snertir í dag 5 kvittanir á einum lista. Sverrir á eftir að svara, og eftir að segja á hvaða skjá Eva sá „tillögur" frá honum.
- **Einnota boðshlekkir** í póstboðum (núna margnota í 30 daga).
- **Dreifimiði (A6), drög 2.12:** `markadsefni/dreifimidi/` (A6 PDF, 4 á A4 PDF, forskoðun PNG, HTML-frumrit). QR → `https://tossalisti.is/kvittun?utm_source=midi&utm_medium=prent&utm_campaign=dreifimidi`. Mæling: pageviews.utm_campaign = `dreifimidi` (source verður `other`; utm_source er ekki vistað í pageviews). Engin prufukvittun á miðanum, svo hún mengar ekki gögn. Bíður yfirlestrar Sverris.
- **Póstur til 7 óvirkra** sem samþykktu póst en hafa aldrei skannað. Drög ekki skrifuð.
- **Ólagað úr UX-yfirferð:** dæmakvittunin er blindgata (42 opnuðu, 2 fóru í alvöru skönnun); „Kaupa seinna" og „Óskalisti" taka pláss efst á Heim en eru nánast ónotuð; listinn lendir undir „Fleiri algengar vörur".

## Auglýsingar og umferð

- Black Friday-auglýsing á Facebook: 2.000 kr/dag til mánudags 30.11. kl. 23:59. Skilar um 30 gestum á dag, um 65–70 kr á gest. Yfirfara á mánudag.
- Ákveðið að bíða með meira auglýsingafé fram að mánaðamótum. Þá raddauglýsing um kvittanaskönnun; Sverrir tekur upp röddina með nýjum hljóðnema. Myndhlutinn er til: `markadsefni/tossalisti-kvittun-rodd-an-hljods.mp4`, og röddin er sett á með `python3 markadsefni/video_kvittun_rodd.py out.mp4 voice.m4a`.
- Meta-staðfesting (skilríki) fyrir 4. desember: Sverrir gerir hana sjálfur.

## Tölur (28.11.)

- 75 skráðir notendur; 45 virkir síðustu 14 daga, 17 virkir þrjá daga eða fleiri.
- 20 skönnuðu kvittun (173 kvittanir); 22 bættu vörum á lista.
- 22 notendur hafa búið til boðshlekk; 11 listar eru með öðrum meðlimi en eigandanum.
- 46 hafa ekki opnað appið í viku; 35 þeirra hafa aldrei skannað kvittun.

## Áframsendar kvittanir (í bið)

Allt smíðað en ekki sett í gang að ósk Sverris. Þegar þar að kemur: Resend-undirlén `kvittun.tossalisti.is` með móttöku og MX, webhook á `inbound-receipt`, `RESEND_WEBHOOK_SECRET` (Sverrir setur), og `inbound_domain` í `app_settings`.

## Athugað 28.11. kl. 18:30 (nýr þráður)
- Nýja útgáfan er í loftinu: sw.js á tossalisti.is er `tossalisti-v5`. Allt er commit-að og ýtt (`0855b88`, main = origin/main).
- `invite-email`: 3 boð send (16:46, 16:49, 17:27), síðasta kallið skilaði 200. Óstaðfest hvort pósturinn barst og hvort viðtakandi gekk í listann.
- Krónan: Eva er á aðgangslistanum og búin að vista eigin lykil í Vault. 74 köll á `kronan` í dag, öll 200 (engin 428/villa).
- Skannanir eftir kl. 17: 5, allar „ok“. Hvort notandi lendir í Bókhaldi sést ekki í gögnum; þarf að prófa í síma.
