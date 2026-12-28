# Tossalisti — staða og samantekt

_Uppfært: 10. júní 2026. Þetta skjal er til að opna nýja Cowork-lotu með fullt samhengi — límdu efstu hlutana inn eða vísaðu í skrána._

## ERLENDAR KVITTANIR Í KRÓNUR (24. des 2026) — GAGNAGRUNNUR Í LOFTINU, FRAMENDI BÍÐUR PUSH
- Tilefni (Sverrir): litháískar kvittanir í evrum vistuðust sem krónur. Spyrja á notandann þegar hann skannar.
- **Edge-fall `parse-receipt`:** skilar `country`, `currency`, `foreign` og `fx` (gengi kaupdags frá Frankfurter, enginn lykill). Erlendar upphæðir halda aurum. `{fx:{currency,date}}` skilar aðeins gengi. Heimild: `supabase/functions/parse-receipt/index.ts`.
- **Framendi:** `CurrencyAsk.jsx` spyr „Er þessi kvittun í evrum?“ áður en erlend kvittun vistast (líka fyrsta kvittun, engin sjálfvirk vistun). `lib/currency.js` geymir gjaldmiðlana. Náist gengið ekki má slá það inn. „Er kvittunin í erlendum gjaldmiðli?“ er í ritlinum ef appið þekkti hana ekki. Kvittanir úr tölvupósti í erlendri mynt bíða staðfestingar (`mailAuto.js`).
- **Gagnagrunnur (migration `purchases_foreign_currency`):** `purchases.currency`, `total_orig`, `fx_rate`, `fx_date`. `total` og `purchase_items.price` eru alltaf í krónum. `receipt_scans` geymir upphæðirnar eins og þær standa á kvittuninni.
- Prófað: vite-bygging, undef-check, skjárinn með fölsuðum svörum, og fallið í loftinu með tilbúnum texta-kvittunum (litháísk → EUR, dönsk → DKK, Bónus → ISK). Virkaði á fyrstu alvöru kvittuninni 26.12.
- **Ártal (26.12, í loftinu):** líkanið skilaði 2025 þótt það læsi strenginn „2026-12-25“. `yearFromRaw` lætur nú ártalið í strengnum ráða. Fjórar litháískar kvittanir sem voru vistaðar rangt voru leiðréttar í gagnagrunni.

## VÖRUMYND — MYND AF MÖRGUM VÖRUM (14. des 2026) — GAGNAGRUNNUR OG EDGE-FALL Í LOFTINU, FRAMENDI BÍÐUR PUSH
- Tilefni (Sverrir): taka eina mynd af mörgum vörum og fá þær á listann (innblástur: „hópmyndaskanni“).
- **AÐEINS STJÓRNANDI til að byrja með (ósk Sverris 14.12):** takkinn sést bara ef isAdmin; app_settings photo_scan_monthly_limit = 0 fyrir aðra. Opna fyrir alla: fjarlægja `isAdmin &&` við takkann í ListView og setja þakið á 30.
- **Framendi:** myndavélartakki (IconCamera) í innsláttarröð innkaupalista, vinstra megin við strikamerkið, sést þegar reiturinn er tómur. Opnar `PhotoScan.jsx`: leiðbeiningar → „Taka mynd“ / „Úr safni“ → „Finn vörurnar…“ → yfirferð: hak, heiti og magn má laga, „óviss“-merki (sjálfgefið af-hakað), „á lista“ (af-hakað), „+ Bæta við vöru sem vantar“, „Ný mynd“ → „Bæta X við“. Ekkert fer á listann án yfirferðar. „Afturkalla“-borðinn birtist eftir á (sami og fyrir rödd). `src/lib/photoScan.js` minnkar myndina í 1600 px JPEG (~150–300 KB). Myndin er aldrei vistuð.
- **Edge-fall `parse-photo` v1** (verify_jwt, krefst role=authenticated; gestir eru nafnlaust innskráðir og mega nota). Líkan: Claude Opus 5.5 ef leyndarmálið `ANTHROPIC_API_KEY` er sett í Supabase, annars Gemini (`GEMINI_API_KEY`, 3.5-flash → 2.5-flash). Bregðist Claude er Gemini reynt.
- **Kvóti (migration `photo_scan_monthly_quota`):** tafla `ai_usage(user_id, kind, month, count)`, `take_photo_scan()` (authenticated), `refund_photo_scan(uuid)` (aðeins service_role), `photo_scan_status()`. Sjálfgefið 30 myndir á mánuði (`app_settings.photo_scan_monthly_limit`), stjórnandi án þaks. Kvóta skilað ef greining mistekst eða engar vörur finnast. SQL-prófað (rúllað til baka): 2 af 2 → þriðja hafnað.
- **Atburðir:** `photo_btn`, `photo_open`, `photo_camera`, `photo_gallery`, `photo_ok`, `photo_empty`, `photo_err_*`, `photo_commit`, `photo_nofile`.
- Prófað: vite-bygging, undef-check, Playwright á PhotoScan með fölsuðum svörum (yfirferð, breyting, tvítekning, ný lína). ÓPRÓFAÐ: raunveruleg greining með líkani (prófunarfall var ekki leyft) og á síma.

## „PRÓFA APPIÐ STRAX“ Á LENDINGARSÍÐUNNI (5. des 2026) — FRAMENDI BÍÐUR PUSH
- Tilefni (Sverrir): gestir af Facebook sáu enga áberandi leið beint inn í appið; héldu að þeir þyrftu að skrá sig.
- `ScanLanding.jsx`: gulur takki „Prófa appið strax — án skráningar“ undir „Taka mynd / Velja úr safni“ á upphafsskjá og niðurstöðusíðu. Flæðið að öðru leyti ÓBREYTT. (Fyrsta útgáfan 2344eb5 var föst stika neðst sem huldi hnappana; Sverrir: „of miklu breytt“ → færð í venjulegan takka.)
- Smellur: `window.__tossaGuest = true` → `onEnterApp()` án endurhleðslu → `shouldAutoGuest()` (`lib/landing.js`) stofnar nafnlausan gestaaðgang → velkomuskjár gesta (Skanna kvittun / Segðu hvað vantar / Búa til innkaupalista). Virkar eins í Facebook-vafranum (engin síðuskipti, ekkert Google).
- Atburðir: `lp_go` + `lp_go_start` / `lp_go_result` (hvar ýtt var). Bera saman við `lp_scan`, `lp_try_guest*`, `lp_pick*`, `auto_guest_ok`.
- Innskráningarsíðan (`Auth.jsx`) var þegar með „Prófa strax — án skráningar“ efst; óbreytt.
- Prófað: vite-bygging, undef-check, Playwright með Android-FB-auðkenni (falsaður Supabase): stikan sést á báðum skjám, hverfur við innslátt, einn smellur → gestaaðgangur → velkomuskjár. ÓPRÓFAÐ á raunverulegum síma.

## SKÖNNUN Í FACEBOOK-VAFRANUM (2. des 2026) — FRAMENDI BÍÐUR PUSH, GAGNAGRUNNUR OG EDGE-FALL Í LOFTINU
- Tilefni (mælingar 1.–2.12.): Android í FB-vafra: „Taka mynd“ (input capture) skilaði engri mynd hjá 4 af 5 (`lp_cam_nofile`). iPhone í FB-vafra: innbyggða myndavélin (getUserMedia) fékk höfnun hjá 2 af 3 (`lp_live_denied`). Sýnidæmið: aðeins 3 alls fóru þaðan í alvöru skönnun. `scan_reminders` var tóm: enginn hafði notað „Minntu mig á“.
- **Lendingarsíðan (`ScanLanding.jsx`):** tveir hnappar fyrir eigin kvittun, „Taka mynd“ og „Velja úr safni“ (skráarval án capture, ekkert leyfi), bæði á upphafsskjá (undir prufuhnappnum) og á niðurstöðusíðunni. Innbyggða myndavélin er ekki lengur sjálfgefin á iPhone í FB-vafra (`liveFirst = false`).
- **Gula „Myndavélin opnaðist ekki“-boxið:** 1) Velja úr safni, 2) Opna í Chrome (Android) / ••• + Afrita hlekk (iPhone), 3) „Sendu mér hlekk“ (netfang → póstur strax), 4) Reyna aftur.
- **„Sendu mér hlekk“:** `request_scan_reminder(p_when => 'nu')` (migration `scan_reminder_send_link_now`): ný röð í scan_reminders + kall á `scan-reminders` strax (net.http_post). Hámark: 1 hlekkur á netfang á klst., 60 á klst. samtals. Edge-fall `scan-reminders` v2 sendir „Hlekkurinn þinn á Tossalista“ (þekkir send_at ≈ created_at). Eftirfylgni viku síðar eins og áður. Á niðurstöðusíðunni: valkosturinn „Núna“ bætist við Í kvöld / Á morgun / Um helgina. Prófað í SQL (rúllað til baka) sem anon: röð + kall í biðröð. Póstur ekki sendur í prófun.
- **Skanninn í appinu (`ReceiptScanner.jsx`):** sjálfgefin myndataka = myndavél símans líka á iPhone í FB-vafra (áður innbyggð). Lok sýnidæmisins: „Taka mynd af minni kvittun“ + „Velja mynd úr myndasafni“.
- **Nýir atburðir:** `lp_pick_start`, `lp_pick` (Velja úr safni á upphafs-/niðurstöðusíðu), `lp_gal_open`, `lp_gal_photo`, `lp_gal_nofile`, `lp_camfail_gal`, `lp_link_focus`, `lp_link_click`, `lp_link_ok`, `lp_link_err`, `lp_remind_nu`, `scan_demo_to_gallery`. Óbreytt til samanburðar: `lp_try_guest_start`/`lp_try_guest` (= Taka mynd), `lp_cam_*`, `lp_live_*`, `lp_esc_click`, `scan_demo_to_real`, `escape_*`.
- **Android → Chrome:** einn smellur er þegar til („Opna í Chrome“ í borðanum og í gula boxinu, intent:// með fallback). Sjálfvirki flutningurinn (`escape_android_auto`, 6 tilvik 16.11.) var tekinn út 16.11. síðdegis því hann missti 3 af 5 gestum. Ekki endurvakinn.
- Ekki gert: fela röddina í FB-vafra (voice_err_denied ~16 af 29), Safari-hlekkur á iPhone (ekki til leið sem opnar Safari beint úr FB-vafra).
- Prófað: vite-bygging (í hreinu umhverfi), undef-check, skjámyndir í Playwright með Android-FB-auðkenni. ÓPRÓFAÐ á raunverulegum síma.

## HEIMILI v1 (1. des 2026) — GAGNAGRUNNUR Í LOFTINU, FRAMENDI BÍÐUR PUSH, ÓPRÓFAÐ Í VAFRA
- **Líkan:** heimili = sameiginlegur listi með `lists.is_household`. Nýtt: `list_members.share_receipts` (sjálfgefið false). Hver og einn samþykkir SJÁLFUR að deila; þá sjá aðrir á heimilislistanum ALLAR kvittanir hans (ekki bara þær sem tengdust lista — aðeins 12 af 363 kvittunum höfðu list_id, svo gamla reglan deildi nánast engu).
- **DB (migration `heimili_deila_kvittunum_med_samthykki`):** `shares_receipts_with_me(uid)`; RLS á purchases / purchase_items / storage receipts_read víkkað; `set_share_receipts`, `create_household`, `my_household()` (nöfn fyrir „hver keypti“), `set_household` (kveikt → eigandi deilir; slökkt → enginn deilir), `invite_preview` skilar `household`, `accept_invite(p_token, p_share default false)`. Eldri heimilislistar: enginn deilir sjálfkrafa (allt sett á false).
- **SQL-prófað (rúllað til baka):** B sér A þegar A deilir; A sér ekki B fyrr en B samþykkir; utanaðkomandi sér ekkert; A getur ekki breytt kvittun B; brottför af lista og „slökkva á heimili“ loka aðganginum.
- **Framendi:** Heim-spjald „Stofnaðu heimili / Bjóddu í heimilið / Heimilið: nöfn“ (`startHousehold`), Deila-gluggi („Þetta er heimilið mitt“, „Deila mínum kvittunum með heimilinu“, staða hvers meðlims), spurning eftir að boð í heimili er þegið („Já, deila / Ekki núna“), bókhald fær nöfn heimilisfólks (`budgetPeople`) → „hver keypti“ og sía sem voru til virka nú yfir allt heimilið.
- **Þarf að prófa eftir deploy (tveir aðgangar):** stofna heimili, bjóða, samþykkja, sjá kvittanir hins í Bókhaldi og Kvittunum; breyta/eyða hnappar á kvittun annars (RLS hafnar, viðmót gæti sýnt hnappinn); sjálfvirk vistun fyrstu kvittunar hjá þeim sem gengur í heimili (purchases.length telur nú kvittanir heimilisins); boðspóstur segir enn „á listann“.
- **Kvittanir í tölvupósti:** allt smíðað 23.–25.11 (inbound-receipt, receipt_mail, viðmót), slökkt því `app_settings.inbound_domain` vantar. BÍÐUR SVERRIS: (1) Resend → Receiving á `kvittun.tossalisti.is` + MX-færsla í DNS, (2) webhook `email.received` á inbound-receipt, (3) leyndarmálið RESEND_WEBHOOK_SECRET í Supabase (Sverrir setur sjálfur). Þá kveikir Claude með `inbound_domain` og prófar enda á milli.
- **Kvittanapóstur, uppsetning 2.12:** GERT af Claude í vafra Sverris: (1) Resend: lénið `kvittun.tossalisti.is` (Írland) + Enable receiving; (2) Netlify DNS, 4 færslur: `MX kvittun → receive-euw1.forge.rmta.net (10)`, `TXT resend._domainkey.kvittun` (DKIM), `CNAME rsend.kvittun → rsend-euw1.forge.rmta.net`, `CNAME send.kvittun → send.forge.rmta.net`; (3) Resend webhook `…/functions/v1/inbound-receipt`, atburður `email.received`. EKKI snert: MX á rótinni `tossalisti.is` (Google, `smtp.google.com`) — ALDREI kveikja á „Enable receiving“ á `tossalisti.is` í Resend. BÍÐUR SVERRIS: Supabase → Edge Functions → Secrets: `RESEND_WEBHOOK_SECRET` (Signing Secret af webhook-síðunni) og `INBOUND_DOMAIN=kvittun.tossalisti.is`. SVO Claude: `app_settings.inbound_domain` + prófun enda á milli. ATH: eldri webhook í sama Resend-aðgangi (annað Supabase-verkefni, `receive-email`) fær líklega líka atburði fyrir kvittun-lénið ef hann hlustar á `email.received`.
- **Kvittanapóstur Í LOFTINU (2.12 kl. 11:28):** prófað enda á milli — ELKO-reikningur (PDF) áframsendur á `sverrir-xyl@kvittun.tossalisti.is` → vistaður í `receipts/<uid>/mail/` + `mail_receipts` (status new) + tilkynning „Kvittun barst í tölvupósti“. `app_settings.inbound_domain = kvittun.tossalisti.is` sett → eiginleikinn sýnilegur öllum skráðum notendum. inbound-receipt v4 notar `RESEND_INBOUND_KEY` (Full access; `RESEND_API_KEY` er sendilykill og fékk 401 við lestur móttekins pósts). Prófið skilaði tveimur eins færslum (tvö skeyti, sama PDF) — tvítekningarvörn kvittana grípur þegar staðfest er. Óprófað: lestur PDF og staðfesting í appinu.
- **Sjálfvirkur innlestur + margar kvittanir (2.12):** DB Í LOFTINU: `receipt_mail.auto_read` (sjálfgefið false), `mail_auto_get()`/`mail_auto_set(bool)` (SQL-prófað). inbound-receipt v6 Í LOFTINU: allt að 10 viðhengi á póst (áður 3), dagshámark 30 á skrá, myndir með content_id teknar með (iPhone Mail setur myndir inline), tilkynning segir hve mörgum var sleppt og hvort kvittanir fari sjálfkrafa inn. FRAMENDI BÍÐUR PUSH: `src/lib/mailAuto.js` (`runMailAuto`) les biðkvittanir við opnun appsins og þegar það kemur í forgrunn (mest á 2 mín fresti), vistar aðeins lestur sem stenst sjálfvirku-vistunarkröfur (≥2 línur, verslun, dagsetning innan 120 daga, samtala, check.ok), tvítekningar merktar 'dismissed', aðrar bíða „Lesa inn“; hver kvittun reynd EINU SINNI á tæki (localStorage `tossa.mailAutoTried`). Rofi „Setja kvittanir sjálfkrafa í bókhaldið“ í MailReceipts (Kvittanir & ábyrgðir). TAKMÖRK: innlestur gerist í appinu, ekki á netþjóni → kvittun fer inn þegar appið er opnað, ekki um leið og pósturinn berst; ein PDF með mörgum kvittunum er lesin sem ein (styðst ekki).
- **Tilkynning um kvittanir í pósti SEND 2.12 ~kl. 13:** tölvupóstur til 26 á póstlista (edge-fall `send-news`, lykill `kvittanir-postur-2026-12`, skráð í `news_sends`, hnappur með `utm_campaign=kvittanir-postur`) + melding í innhólf til 80 skráðra (kind 'news', titill „Nýtt: kvittanir í tölvupósti“). send-news ræsist aðeins með einnota lykli í `app_settings.news_send_token` (eytt eftir sendingu) — ræst með `net.http_post` úr SQL. Mæla: smellir (landing_events/pageviews source=email), `receipt_mail` (sóttu netfang), `mail_receipts`, `receipt_mail.auto_read`.
- **Skilaboð til stjórnanda (2.12):** DB Í LOFTINU: `user_messages` + `send_user_message(text)` (5/dag) → `notify_queue` kind 'user_message'; notify-admin v9 sendir hvert skilaboð sér í pósti til stjórnanda með reply_to = netfang notandans (keyrt af pg_cron á klst fresti). FRAMENDI BÍÐUR PUSH: „Senda okkur skilaboð“ neðst í Tilkynningum (Inbox.jsx).
- **Langar kvittanir (2.12) — BÍÐUR PUSH:** greining 30 d: 20+ lína kvittanir stóðust sannprófun í 8 af 13 (62%) á móti 97% almennt; „Taka í hlutum“ notað 1 sinni á 30 dögum; miðgildi kvittana 5.667 kr / 6 línur. ReceiptScanner: ef ein mynd og lesturinn stóðst ekki (check.ok false eða blurry) og kvittunin er löng (mynd hæð ≥ 2,2× breidd, eða ≥ 12 línur) birtist appelsínugulur kassi „Þetta er löng kvittun“ með aðalhnappi „Taka kvittunina í hlutum“. Mælingar: `scan_long_suggest`, `scan_long_multi`.
- **parse-receipt v33 (2.12, Í LOFTINU):** leiðbeining um heiti verslunar (vörumerki + útibú, ekki „Hagar verslanir ehf.“). Prófað fyrir og eftir á dæmakvittuninni úr vafra (anon-lykill): 11 línur, 6.121 kr, verified í báðum; verslun „Bónus“ → „Bónus Fiskislóð“. Skráin í git = v33. Óprófað á kvittun þar sem aðeins lögaðilinn sést. Eldri kvittanir (19 með félagsformi í nafni) óbreyttar.
- **Prófunaraðferð fyrir edge-föll:** sandkassinn nær ekki út á netið; prófa úr Chrome-flipa á tossalisti.is með fetch og anon-lyklinum (`/postur/demo-kvittun.jpg`).

## (eldri minnispunktur) HEIMILI — DEILA KVITTUNUM, EKKI BARA LISTA (30. nóv 2026)
Hugmynd Sverris: notandi stofnar **heimili** og býður maka/fjölskyldu. Þá deilist ekki aðeins innkaupalistinn heldur líka kvittanirnar, og heimilið fær **heildaryfirsýn** yfir útgjöldin (bókhald allra saman).
Grunnur til: `lists.is_household`, `is_household_member`, `set_household` og kvittanir sýnilegar um heimilislista (migration 28.11). Vantar: viðmót til að stofna heimili, boð „í heimilið“ (ekki bara á lista), sameinað bókhald með „hver keypti“, og orðalag (vinir á lista ≠ heimili).

## Á MINNISLISTA: BANKAHREYFINGAR + KVITTANIR SEM FYLGISKJÖL (1. des 2026) — ÓGERT
Hugmynd Sverris: „fullkomið heimilisbókhald“. Notandi les hreyfingar af bankareikningi inn í Tossalista og kvittanir tengjast færslunum sem fylgiskjöl. Sverrir: sambærilegt við það sem Landsbankinn býður fyrirtækjum (ÓSTAÐFEST af Claude, ekki kannað); mjög einfalt að taka Excel/CSV út úr netbanka.
- **Leið 1 (byrja hér):** notandi hleður upp yfirliti (CSV/Excel) úr netbanka. Ekkert leyfi, enginn aðgangur að banka. Þarf: lesari fyrir snið bankanna (Landsbankinn, Íslandsbanki, Arion, Indó — snið ókönnuð), sjálfvirk pörun kvittunar við færslu (upphæð + dagsetning + verslun), listi „færslur án kvittunar“ → áminning „áttu kvittunina?“, flokkun færslna án kvittunar (leiga, áskriftir, lán).
- **Leið 2 (seinna):** bein bankatenging (opið bankakerfi). Krefst leyfis eða samnings við leyfishafa — ÓKANNAÐ, þarf lögfræðiyfirferð.
- Athuga: bankagögn eru viðkvæmari en kvittanir → persónuverndarstefna, geymsla, eyðing. Eiginleiki fyrir virka notendur, lagar ekki fyrsta þröskuldinn. Passar við heimilishugmyndina (sameiginlegar kvittanir + yfirlit).

## LÆRDÓMUR 1. DES 2026: FÓLK SÉR AUGLÝSINGUNA OG SKRÁIR SIG SEINNA (kenning Sverris, studd gögnum en ÓSÖNNUÐ)
- Dagur 1 af „Kvittun rödd des“: 5 nýskráningar (besti dagur síðan 22.11), ENGIN merkt Facebook: 4 „beint“, 1 úr Google-leit. 4 af 5 notuðu appið sama dag (einn skannaði 5 kvittanir, annar setti 19 vörur á lista).
- Á lendingarsíðunni í Facebook-vafranum ýta ~10% á eitthvað, óháð því hvað blái hnappurinn gerir (40 gestir fyrir / 38 eftir breytingu 1.12: 4 og 4 skönnuðu prufukvittun). Engin mynd af eigin kvittun hefur skilað sér úr Facebook-vafranum.
- Fylgni: 16.–22.11 (~107 FB-gestir/dag) komu ~6/dag frá Google og ~15/dag beint á forsíðu; 26.–30.11 (~37 FB/dag) ~2 og ~8. Search Console: aðeins ~10 smellir á „tossalisti“-leitir 13.–29.11.
- **3.12: Fyrirsögn á /kvittun var MISTÖK — fjarlægð.** Fyrirsögn „Hvert fóru peningarnir?“ + minni kvittunarmynd (í loftinu 2.12. kl. 9): prufukvittun 13% → 7%, eigin kvittun 7% → 2%, áfram í skráningu 4 → 1 (151 vs 203 gestir). Nýskráningar 6 → 2 → 0. Lærdómur: stór kvittun + einn blár hnappur, ekkert annað; ekki endurtaka spurningu auglýsingarinnar á síðunni. Breyta einu í einu og mæla í sólarhring.
- **Mælikvarði á herferð = heildarskráningar á dag (allar leiðir), ekki smellir á lendingarsíðu.** Lendingarsíðan er eitt „skipti sem fólk sér Tossalista“: á að segja nafn og virði á 2 sek.
- Sverrir: auglýsingin sjálf skiptir máli — rödd, tónlist, grípur augað, gefur notandanum virði. Raddauglýsingar hafa skilað ódýrustu umferðinni.
- Prófa kenninguna: skráningar/dag á móti tíðni (frequency) í Ads Manager; fylgjast með hvort „beint“/Google-skráningar falla eftir 7.12.
- 1.12: Stjórnborð lagað (nýskráðir taldir úr auth, lendingarsíðan talin með í „Prófuðu eitthvað“). Bíður push: merki í gestalista, kaflinn „Lendingarsíðan /kvittun“ í Tölfræði, fyrirsögn á upphafsskjá /kvittun.

## STEFNUPUNKTUR 1. DES 2026: AI KENNIR FÓLKI AÐ GERA „HITT“ SJÁLFT → GRÍPTU ER VÖRNIN (mat Sverris)
ChatGPT sendi notendum póst um gjafalista, verðvakt („láttu vita þegar verðið lækkar“), tilboðaspæjara og Gmail-tengingu. Sverrir: til lengri tíma getur fólk gert lista, verðvakt og gjafahugmyndir sjálft með AI ef það nennir. Það sem AI-spjall getur EKKI: staðfest kaup með kvittun og greitt út verðlaun frá vörumerkjum (Gríptu) — það krefst samninga við heildsala, kvittanagagna og notendahóps. Forgangur til lengri tíma: kvittanir (gögnin) → heimili/bókhald → Gríptu. Verðvakt og óskalisti eru aukaeiginleikar, ekki sérstaðan.

## HUGMYND 1. DES 2026: KOSTUÐ HERFERÐ MEÐ ÖLGERÐINNI — SKARPT Í STUTTAN TÍMA KRINGUM MÁNAÐAMÓT (ÓÁKVEÐIÐ)
Sverrir: ef Ölgerðin (stofnaðild/kostun) fjármagnar alvöru herferð þarf ekki mikið fé til að ná til allra á Íslandi; frekar keyra mjög skarpt í nokkra daga kringum mánaðamót en dreifa jafnt. Gróf áætlun Claude (ÓSTAÐFEST, birtingarverð ekki sótt): markhópur ~220–260 þús. á Facebook, ~3 birtingar á mann ≈ 450–900 þús. kr. Hættur: auglýsingaþreyta (þarf 3–4 útgáfur), appið verður að halda fólki (heimili/bókhald fyrst), lestrarkostnaður og myndavél í Facebook-vafra. Besti glugginn: áramót/janúar („hvert fóru jólapeningarnir?“, áramótaheit), næst 1. feb. Undirbúa: tölur úr des-herferðinni (kr/skráningu, virkni dag 1 og dag 7) í yfirlit fyrir Óla 7.12.

## HERFERÐ Í LOFTINU: „Kvittun rödd des 2026“ (30. nóv 2026)
Facebook eingöngu, Ísland, 3.000 kr/dag, 30.11 kl. 22:41 → 7.12 kl. 22:41 (~21.000 kr). Myndband `markadsefni/tossalisti-kvittun-rodd-lokadrog.mp4`. Slóð `/kvittun?utm_source=facebook&utm_campaign=kvittun-rodd-des`. AI-breytingar Meta og Call-hnappur slökkt. Skoða tölur eftir ~300 gesti miðað við ~5% skráningu.

## GREINING: „KOMA OG FARA STRAX“ (21. nóv 2026, 365 auglýsingagestir á 3 dögum)
Tími á síðu: <3 sek 37% · 3–10 sek 18% · 10–30 sek 28% · 30+ sek 17%. Nær allir sem prófa eitthvað eru í 30+ hópnum.
iPhone (Facebook-vafri): ~53% fara innan 3 sek ÓHÁÐ auglýsingu (Android: 8% á kvittanaauglýsingu, 31% á raddauglýsingu). Tilgáta: forhleðsla/óvart-smellir á iPhone — ÓSTAÐFEST.
Mæling bætt við (bíður deploy): load_hidden, became_visible, first_touch → sýnir hvort síðan var nokkurn tíma sýnileg og hvort gesturinn snerti hana.
Auglýsingar (Android, hreinasti samanburðurinn): Kvittun (14. nóv) 62 gestir: 23% fara <10 sek, 19% prófa, 4 nýskráðir. Rödd: 99 gestir: 55% fara <10 sek, 5% prófa, 0 nýskráðir.
→ Kvittanaauglýsingin skilar mun betri gestum. Tillaga til Sverris: færa fjárhæð af raddauglýsingu yfir á kvittanaauglýsingu (hans ákvörðun).

## LOK INNKAUPAFERÐAR (21. nóv 2026) — KÓÐI Í SKRÁNUM, BÍÐUR DEPLOY-S
Hugsun: listinn er varanlegur („Vikuinnkaup“), ekki einnota. Keypt hverfur, ókeypt stendur eftir fyrir næstu ferð.
- Þegar eitthvað er hakað: hnappur „Hreinsa N keyptar vörur af listanum“ (clearChecked í App.jsx, ein endurhleðsla).
- Þegar ALLT er hakað: grænt spjald „Allt komið í körfuna!“ + „Skanna kvittun“ (aðalhnappur) + „Hreinsa…“. Sama í verslunarham.
- Kvittun skönnuð úr lista (receiptListId) → hakaðar vörur þess lista hreinsast sjálfkrafa eftir vistun; notandi lendir í bókhaldinu.
- Atvik: list_done_scan, list_clear_checked.
ÓGERT (hugmyndir): hakaðar vörur hreinsist sjálfar daginn eftir; kvittunin haki við samsvarandi vörur (savePurchase/matchListItems er til en ótengt); „Síðasta búðarferð“ til að setja aftur á lista.

## BOÐSFLÆÐI LAGAÐ (21. nóv 2026) — RPC invite_preview Í LOFTINU, framendi BÍÐUR DEPLOY-S
Tilefni: havardur… skráði sig 21. nóv í gegnum boð frá helgrun… (fyrsta heimilið úr auglýsingalotunni sem dró annan með sér). ~10 boðstenglar búnir til í lotunni, aðeins 1 þeginn.
Gallar sem fundust: (1) boðsgestur á nýju tæki lenti á almennri skráningarsíðu sem nefndi boðið ekki; (2) ?invite týndist við Google-innskráningu og staðfestingarpóst; (3) eftir að boð var þegið endaði fólk á heimaskjá, ekki á listanum; (4) gestur gat fengið velkomuskjáinn ofan á.
Lagað: lib/invite.js geymir táknið (14 dagar) og hreinsar eftir notkun; nýtt tæki + boðshlekkur → beint inn sem gestur (shouldAutoGuest) og beint á listann með grænum borða („Þú ert á listanum „X“ sem Y deildi með þér“ + persónuvernd fyrir gesti); þekkt tæki → spjald efst á skráningarsíðu („Y bauð þér á listann „X“ · Opna listann án skráningar“).
Ný atvik: invite_open, invite_joined, invite_fail. EKKI prófað í vafra.
Ógert: tilkynning til þess sem bauð þegar einhver gengur í listann.

## KVITTANALESTUR: „ÓLÆSILEGT“ GREINT (21. nóv 2026) — gagnagrunnur Í LOFTINU, framendi BÍÐUR DEPLOY-S
Síðustu 24 klst: 19 lestrar tókust, 5 „unreadable“ (21%). Tvær tegundir:
(a) legible=false, engin samtala (2 gestir): myndin sýndi ekki læsilega kvittun → nú „Taka nýja mynd“ sem aðalhnappur + skýrari texti.
(b) legible=true, samtala lesin en 0 vörulínur (posakvittun; bjarticr reyndi Útgerðina 3×) → appið sagði ranglega „myndin er ekki nógu skýr“.
    Lagað: failed='nolines' → skilaboð „Engar vörulínur á þessari kvittun“, verslun/dagsetning/upphæð forskráð, „Vista kvittun“.
Villa í mælingu: scan_events CHECK leyfði ekki 'blurry'/'ai_down'/'ocr_fallback' → misheppnaðar skannanir fengu 400 og sáust ALDREI í Stjórnborð → Skönnun. Constraint víkkað (+ 'nolines').
Ný atvik: scan_read_nolines.
Líka: afsláttur (discount_total) birtist nú sem lína „Afsláttur −X“ svo línur stemmi (Hagkaup „Eldgrill+Coke −449“, prófað á tölum).
YFIRFERÐ: tafla scan_reviews + einkageymsla scan-review (RLS: aðeins am_admin). Þegar STJÓRNANDI skannar og lestur mistekst/stemmir ekki vistast mynd + lestur → Stjórnborð → flipinn „Yfirferð“ (ScanReview.jsx). Aðrir notendur: ekkert vistað (samþykkishnappur er á hugmyndalista).

## ★★★ NIÐURSTAÐA (21. nóv 2026): KVITTANIRNAR ERU KRÓKURINN
Gögn 19.–20. nóv: notendur sem festast skanna kvittanir (margar á dag, úr alls konar búðum) og koma aftur ótilkvaddir; listinn og röddin eru lítið notuð (1 vara á lista 20. nóv, 19 kvittanir frá 8 notendum, 142 þús. kr.).
Afleiðingar: (1) auglýsingar og færslur snúast um kvittanir/bókhald („Kvittanir beint í heimilisbókhaldið“, Sigga og Jón); (2) „Skanna kvittun“ er áfram aðalhnappurinn á velkomuskjá — röddin EKKI færð efst; (3) listinn á að verða til úr kvittunum („Oft keypt“, „Mætt í búð“) frekar en að fólk skipuleggi; (4) sama saga sögð bönkum, Samkaupum og Krónunni.

## ★★★ GRUNNREGLA (18. nóv 2026): BEINT Í AÐ PRÓFA — ENGIN TRUFLUN
Nýr gestur á að geta prófað strax: engir aukasmellir, engir sprettigluggar, engin skráning, ekkert sem truflar.
Ef honum líkar það sem hann sér kemur hann aftur eða stofnar aðgang sjálfur.
- Lendingarsíða (WelcomeGuest): 3 valkostir — Skanna kvittun (+ „Fáðu lánaða“ kvittun), Segðu hvað vantar (upptaka hefst strax), Búa til lista.
- Hver nýr eiginleiki fyrir gesti: telja smellina að fyrstu niðurstöðu og fækka þeim. Ekki bæta við skrefum, borðum eða spurningum fyrir framan.
- Skráningarhvatning aðeins EFTIR að gestur hefur fengið eitthvað út úr appinu.

## NOTENDAGREINING – PAKKI 1 (19. nóv 2026) — KÓÐI Í SKRÁNUM, BÍÐUR DEPLOY-S
Greining: https://claude.ai/artifact/NgA8zG6VoZZbMr3w7Mnrfj (pakkar 2 og 3 ógerðir: opna á síðasta lista, optimistic updates, lok innkaupaferðar, föst leiðsögn neðst).
Gert: kvittun → beint í bókhald (engin BudgetIntro ef útgjöld til); skráningarhvatning er lína í gestastiku (enginn gluggi);
skanni opnar myndavél strax (leiðbeiningaskjár = varaleið); yfirferð = samantekt + „Breyta“; smellur utan glugga lokar ekki í lestri/yfirferð;
biðstika hreyfist; gestastika ein lína (persónuvernd bara á velkomuskjá; „Opna í Chrome“ fyrst eftir að gestur gerir eitthvað);
fyrsti listi hreinn á meðan „Hvað vantar?“ sést; „Búa til lista“ af Heim opnar „Hvað vantar?“; Veski/boð falin hjá nýjum;
rödd án yfirferðar skiptir EKKI í kostaða vöru; bókhald opnast á „Mánuður“ ef eitthvað er í mánuðinum.
Ný atvik: scan_open, scan_open_demo, scan_photo, scan_read_ok/fail, scan_edit, scan_saved, scan_saved_demo, voice_* (villugreining).

## BÓKHALDSYFIRSÝN MEÐ MYNDRITUM (20. nóv 2026) — KÓÐI Í SKRÁNUM, BÍÐUR DEPLOY-S
BudgetView.jsx endurskrifað að ofan + nýtt BudgetCharts.jsx (hrein SVG, engin söfn).
Tímabil Vika/Mánuður/Ár/Allt með ‹ › flettingu; súlurit yfir tíma (smellur = sía á dag/mánuð); línurit uppsafnað m. fyrra tímabil;
kleinuhringur eftir flokki/verslun (smellur = sía); leit að vöru/verslun; sía á greiðanda; síuflögur; „Mest keypt“; hvati (vikur í röð).
Prófað: þáttun + keyrt í Node (react-dom/server) með sýnigögnum, tölur stemma. EKKI prófað: útlit í vafra og smellir.
Líka 20. nóv: sýnikvittun vistast ekki (sýnir flokkun + „Skanna mína kvittun“); hljóðnema hafnað → skrifa í staðinn.

## SÝNING: tossalisti.is/siggaogjon (líka /syning) (20. nóv 2026) — KÓÐI Í SKRÁNUM, BÍÐUR DEPLOY-S
Bókhald með tilbúnu heimili og heilu ári af kvittunum (um 460 kvittanir, 2.100 vörulínur, ~2,5 m.kr.). Enginn aðgangur, ekkert úr gagnagrunni, ekkert vistast.
Skrár: src/data/demoBudget.js (gagnasmiður með föstu sæði, miðast við daginn í dag), src/components/DemoBudget.jsx, main.jsx (slóð /syning eða #syning).
Líka nýtt í bókhaldi: „Vörur“-sýn með hökum og fjöldabreytingu á flokkum (setItemsCat í App.jsx).
Prófað í Node (react-dom/server): gögn og birting án villna. EKKI prófað í vafra.

## KRÓNAN SVARAÐI (20. nóv 2026) — Hörður Már Jónsson, forstöðumaður stafrænnar þróunar
1. Notendum er heimilt að afrita sína eigin lykla og nota þá „þar sem við á“ → hver notandi má tengja SINN Krónulykil við Tossalista.
2. OAuth er EKKI á teikniborðinu.
3. Kaupgögn ná aðeins til Snjallverslunar, Skannað og skundað, og kvittana sem skráðar eru í Snjallverslun úr nýju sjálfsafgreiðslukössunum.
4. Fyrirtækjaaðgangur að API (myndir, verð, vöruupplýsingar) er í undirbúningi; þau halda tengiliðaupplýsingum og láta vita.
Ályktun: Krónuvörur/verð fyrir ALLA notendur bíða fyrirtækjaaðgangsins (lykill Sverris er persónulegur → áfram aðeins stjórnandi).
Mögulegt strax: „Tengdu Krónuna“ þar sem notandi límir inn eigin lykil (geymdur dulkóðaður á netþjóni, aldrei í vafra) → karfa, innkaupamiði, kaupsaga hans. Ekki byrjað; ákvörðun Sverris.
Ósvarað: skilmálar um notkun/myndarétt (kemur líklega með fyrirtækjaaðgangi).
SVAR SENT 20. nóv (kvöld): þakkir + hrós fyrir API, lýsing á rödd→körfu/uppskriftum/verði (aðeins opið hjá Sverri, „fer ekki lengra án ykkar samþykkis“), beðið um að vera á lista fyrir fyrirtækjaaðgang, Fetch-hugmyndin (Gríptu) nefnd án þess að nafngreina heildsala, boðið upp á hálftíma sýningu. BÍÐUM SVARS.
ATH: loforðið „fer ekki lengra án ykkar samþykkis“ → ekki opna Krónuvirkni fyrir aðra notendur (né „tengdu eigin lykil“) fyrr en rætt við Hörð.

## STJÓRNBORÐ „Í BEINNI“ (20. nóv 2026) — bakendi Í LOFTINU, framendi BÍÐUR DEPLOY-S
RPC admin_live() (am_admin) → _admin_live_data() (aðeins postgres). Nýr sjálfgefinn flipi í AdminView: AdminLive.jsx.
Flísar m. samanburði við gærdaginn á sama tíma, gestir eftir klst., trekt dagsins, kvittanir/gestir í 14 daga, skráðir notendur í dag, einn gestur = ein lína með atvikum. Uppfærist á 20 sek.

## Verkefnið
- **Tossalisti** — íslenskt innkaupa- og heimilisapp. Í loftinu á **tossalisti.is**.
- Mappa: `C:\Users\sigur\Documents\korfan` (Vite + React + Supabase + Netlify).
- **Deploy:** `npm run build` + `git add -A` + `git commit` + `git push` (Netlify byggir sjálft).
- **Supabase project id:** `butgofssgsmlfxtwylgf`. Admin-netfang: sigursveinsson@gmail.com.
- Annað verkefni: **Vaktin** (veður/ferða-app) í `C:\Users\sigur\Documents\vaktin` — halda aðskildu.

## HÖNNUNARKERFI (samþykkt 8. okt 2026) — áfangi 1 = innkaupalisti + haus (BÍÐUR DEPLOY-S)
- **3 litir með merkingu:** navy = strúktúr/texti · gull = aðeins aðalaðgerð · grænt = lokið/cashback. Rautt aðeins villur/eyða. Allt annað grátt. Engir regnbogalitir á deildum.
- **Ein íkonafjölskylda:** `@tabler/icons-react`, stroke ~1.6–2, litur erfist. Engin emoji í viðmóti (aðeins sem efni: verk-íkon barna, uppskriftir). Gæsin er lukkudýrið.
- **Tvö merki:** cashback (græn útlína + gjöf) og kostað („Kostað · Nathan", mjúkt gull) á vörunni sjálfri. Kostunarræma/-merki í flokkahaus fjarlægð.
- **Innkaupalisti:** magn/eining-reitir faldir (+/− á línu), leitartákn í reit, strikamerki/mic/+ sem línutákn, hringlaga hak, ljós vörutákn (44px), flokkahaus = grátt tákn + grátt heiti + fjöldi, „Versla" navy, Vöruhilla/Myndir draugahnappar, „X vörur eftir" fjarlægt (er í haus).
- **Haus:** 🏠🔔📊☰⤴ → Tabler-tákn, gegnsæir hnappar; emoji fjarlægt úr titli.
- Skrár: `ListView.jsx`, `App.jsx`, `data/icons.jsx` (DeptIcon), `data/sponsors.js` (sponsorFor), CSS-blokk neðst í `index.css`.
- **Áfangar 2–4 (8. okt, BÍÐA DEPLOY-S):** sama kerfi á öll önnur skjá:
  - Heim: gráir línutáknareitir, útgjaldakort hvítt (ekki blár hallandi litur), cashback-kort navy með grænni upphæð, avatarar í einum hlutlausum tón.
  - Bókhald: `ExpIcon` (Tabler) fyrir innbyggða útgjaldaflokka; súlur gráar/navy í stað regnbogalita; litaval fjarlægt úr „Nýr flokkur" (eigin flokkar halda emoji sem notandi velur).
  - Gríptu/cashback, Vöruhilla (síur navy, „Kostað" mjúkt gull), Verslunarhamur, Kvittun, Uppskriftir, Listapanell, Áminningar, Deila, Stjórnborð, Verðlaunakerfi, Mælaborð, Innskráning, Onboarding, Samþykki.
  - Öll × lokunarhnappar → IconX. Emoji fjarlægt úr tilkynningum (flash).
  - **Haldið viljandi:** gæsin 🪿, barna-/verk-emoji og uppskrifta-emoji (efni), stjörnur ★, og „🧪 SÝNIDÆMI — Ekki raunveruleg sala" merkið.
  - CSS: blokkir „Hönnunarkerfi 2/3/4" neðst í `index.css`.
- Staðfest: babel-parse á öllum skrám + keyrslupróf (react-dom/server) á 26 íhlutum, allir rendera. Forskoðun: `honnun-skjair-forskodun.html` (Heim, Bókhald, Listapanell).

## ★ ÁKVÖRÐUN 18. OKT: FORPRÓFUN FYRST, SVO 10–20 FRÁ NATHAN, SVO 50–100
_Æfingin fann 6 villur á einum degi með 2 notendum. Kerfið um morguninn hefði ekki þolað 100 manns._
- **Áfangi 1½ Forprófun:** 5–8 vinir/fjölskylda, dreifð tæki (iPhone, Android Chrome, Samsung Internet, einn eldri sími), eigin kvittanir úr eigin búðum í viku með boðskóða. Hlið: ≥90% skannana tekst á hverju tæki; Bónus/Krónan/Nettó/Hagkaup lesast; nýskráning frá grunni án aðstoðar; ein útleysing enda á milli í viðmóti; engin villa í Stjórnborði; prufugögn hreinsuð.
- **Nathan:** tala við þau aftur — fyrsti hópur 10–20, stækkar eftir fyrstu viku. Körfur 3–5 fyrir þann hóp.
- **Vinnubragð Claude:** eftir hvert deploy renna sjálfur í gegnum skjáina í Chrome með innskráningu Sverris áður en sagt er „tilbúið“. 3 af 6 villum dagsins voru viðmótsvillur sem hefðu sést í vafra á 5 mín.
- **Óprófað enn (forgangur):** nýskráning frá grunni eftir SMTP-breytingu; kvittanir úr Bónus/Nettó/Hagkaup/Costco (aðeins Krónan prófuð); útleysing í viðmóti; Samsung Internet; Gemini-kvóti við 100 samtímis; qty-lestur (2× sama vara); hreinsun prufugagna; aðgangseyðing; villuviðvörun.

## PILOT-ÁÆTLUN: ÁFANGAR, KRÖFUR OG GILDRUR (17. okt 2026)
_Docs-skjal: https://claude.ai/code/artifact/6d82a675-587e-4223-b247-29a4ee436088 — lifandi, haka við þegar klárast._
- 7 áfangar með 4 hliðum: 0 Tillaga/samningur → 1 Kerfið tilbúið → [Nathan segir já, prófað enda á milli] → 2 Uppsetningarfundur → 3 Þátttakendur → [≥50 skráðir] → 4 Átak (4–6 v) → [fyrsta 800] → 5 Útleysing → 6 Lokaskýrsla.
- ✅ **Útleysingin smíðuð 17. okt** (migrations `griptu_redemptions_and_admin_review`, `points_available_pending_only`, `exclude_redeemed_from_brand_totals`; sjá `supabase/server_rewards.sql`): tafla `griptu_redemptions` (⚠️ `reward_redemptions` er heimilis-verðlaunatafla leikjavæðingar, ósnert). Notandi: „Leysa út“ við þröskuld → nafn/sími/sækja eða heimsending → „Beiðnirnar mínar“. Stjórnandi: Verðlaunakerfi → Útleysingar (`RedemptionsAdmin.jsx`): kvittanir notandans 60 daga með myndum, línum, stigum og rauðu flaggi ef sama fingrafar hjá öðrum; Samþykkja = öll pending stig notandans → approved + 800 dregin frá; Hafna með skýringu. Nathan: flipi Útleysingar (`BrandRedemptions.jsx`) með nafni/síma/afhendingu og „Merkja afhent“, rautt eftir 10 daga. Stjórnandi má nú lesa allar kvittanamyndir (storage policy). Prófað enda á milli: kóði → 2 kvittanir (930+60) → beiðni (990→190 tiltæk) → admin sér 2 kv/6 pend → samþykkt → 0 pend, 190 eftir → Nathan sér approved → afhent → notandi sér delivered ✓. Galli fundinn og lagaður: „redeemed“-færslur töldust sem veitt stig í mælaborði og talningu.
- ✅ **Kvittanaskönnun klikkaði í síma** (18. okt, „ekkert gerist / lítið minni“): loggar sýndu að aðeins 1 af mörgum skönnunum náði netþjóninum (og tókst á 3,7 s) — hinar dóu í símanum. Orsakir og lagfæringar í `receipt.js`: (1) Tesseract-varaleiðin (málgangur + pixlavinnsla) keyrði þegar AI svaraði tómu/ekki → nú AÐEINS ef AI náðist ekki, aldrei á tækjum með `deviceMemory < 4`; (2) hrá mynd allt að 9 MB send ef afkóðun klikkaði → nú `<img>`-varaleið fyrir HEIC o.fl., hrá mynd aðeins ≤4 MB; (3) AI-kall endurtekið einu sinni við nethikst; (4) **galli frá 17. okt**: `visionInvoke` skilaði ekki receipt_no/register/time/vat_total → auðkennin hefðu aldrei vistast. ReceiptScanner sýnir nú ástæðu (`failed`: network/decode/empty) og „Skanna aftur“-hnapp í stað tóms forms.
- ✅ **Strikamerkjaskanni á iPhone** (18. okt, `BarcodeScanner.jsx`): Safari hefur ekki BarcodeDetector → zxing las ALLAN rammann í 720p og náði engu (taka mynd virkaði). Nú: 1080p straumur, aðdráttur ×2 ef myndavél styður (iOS 17+), og aðeins miðja rammans (80%×40%, skalað í ~1000 px) afkóðuð með `decodeBitmap` á 120 ms fresti. Android með BarcodeDetector óbreytt. **Staðfest á iPhone hjá Evu 18. okt.**
- ✅ **Gat fundið í æfingu: sama kvittun gaf sama notanda stig þrisvar** (18. okt, migration `dup_receipt_no_same_user`): fingrafarið (búð+dags+upphæð) brotnaði af því að OCR las búðina á þrjá vegu („Krónan“/„KRONAN“/„Krónan Skeifunni“). Kvittananúmerið var notað aðeins MILLI notenda. Nú: sama receipt_no hjá sama notanda (±3 d) sem þegar gaf stig → 'duplicate', flagg `dup_receipt_no_same_user`. Prófað ✓. Stjórinn á 1020 stig þar af 600 úr gatinu — látin standa til að prófa útleysingu, hreinsast fyrir pilot. Eva prófaði sem **evadis92@gmail.com** (ekki evah23@ru.is): sama kvittun og stjórinn → 0 (rétt, other_user).
- ✅ **Gildra fundin í æfingu: herferð byrjar í dag, kvittun frá í gær** (18. okt): Cheerios paraðist í öllum 5 skönnunum en herferðin (starts_on = stofndagur) náði ekki yfir kaupdaginn → engin vörustig, bara 20 kvittanastig, og kerfið sagði ekkert. Lagað: `award_purchase` skilar `reason: 'outside_campaign'` (+ `outside` fjöldi), appið útskýrir það; herferðarformið segir að kaup þurfi að vera **dagsett** innan tímabils. Herferð stjórans færð til 15. okt og fyrsta skönnun endurreiknuð → 300+100+20 = 420. **Fyrir uppsetningarfund:** Nathan á að setja „Frá“ nokkra daga aftur í tímann ef eldri kvittanir eiga að telja, eða segja þátttakendum skýrt að átakið byrji daginn X.
- ✅ **Lifandi myndataka** (18. okt, `CameraCapture.jsx`): skönnun klikkaði ÁFRAM á Android (vafri OG heimaskjár, „Lítið minni…“, stundum) þrátt fyrir lagfæringar — orsökin er 12–48 MP mynd úr myndavélarforritinu sem síminn verður að afkóða alla (100–200 MB) áður en hún er minnkuð. Nú opnar appið myndavélina sjálft (getUserMedia 1920×1080) og tekur rammann í **1600 px, 200–400 KB JPEG** → stór mynd verður aldrei til. Ljós-hnappur ef tækið styður. Myndavélarforrit/myndasafn áfram varaleið („Velja mynd úr myndasafni“ og í myndavélarskjánum). „Skanna aftur“ opnar lifandi myndavélina. Ef mælingin sýnir enn villur eftir þetta er það eitthvað annað en myndastærð.
- ✅ **Mæling á skönnun** (18. okt, migration `scan_events_telemetry`): hver skönnunartilraun í símanum skráist í `scan_events` (outcome ok/empty/network/decode/crash, stage, ms, stærð+tegund myndar, decoded, items, deviceMemory, UA, villa). RLS: notandi skrifar eigin, admin les. `scan_stats(days)` → Stjórnborð → Tölfræði → **Kvittanaskönnun**: hlutfall sem tekst (rautt undir 85%), ástæður, eftir tæki (iPhone/Android/tölva), síðustu 25 villur með tæki og villuboðum. Þetta er leiðin til að sjá vandann hjá 50–100 notendum áður en þeir kvarta.
- ⚠️ Séð í loggum: `brand-insights` er kallað 3–4× samtímis við hverja opnun mælaborðs (StrictMode/dataKey) — sóun á Gemini-köllum, laga síðar.
- **Æfing á uppsetningarfundi** (18. okt): borðið hreinsað — allar 11 dæmavörurnar og 2 gamlar stigafærslur eyddar, prófunarhamur slökktur (`test_users = []`). Eftir standa: vörumerkin, Gjafakarfa frá Nathan (800), stjorinn88 sem ritstjóri Nathan. Stjórinn skráir Cheerios sjálfur með 800 grunnstigum → Sverrir samþykkir → ein skönnun = 920 → útleysing. Eva (evah23@ru.is) prófar sem venjulegur notandi með boðskóða.
- ✅ **Merki sýndu grunnstig, ekki herferðarstig** (18. okt): Coke Zero skráð með 0 grunnstigum + 100 í herferð → merkið á kvittanalínunni sagði „+0“ þótt netþjónninn gæfi 100. Nú `withLiveCampaigns()` í store.js (sama regla og award_purchase: herferð í gangi í dag yfirskrifar; á herferðir en engin í gangi → 0) notað í getRewardMatchList (kvittanaskanni) og getRewardCatalog (innkaupalisti, Gríptu stig — vörur með 0 faldar). Merkið segir „+100 stig á einingu“ eða „engin herferð í gangi“.
- ✅ **Magn á kvittunum** (18. okt, parse-receipt **v21**): Krónan prentar magn í sér línu („Coke Zero dós 330ml" / „  2 stk@126   252"). Lesarinn var aldrei beðinn um `qty` → magnlínan varð sér-vara og verðin hliðruðust um línu. Nú: `qty` í skema + skýr regla í prompti; öryggisnet sameinar magnlínu („N stk@X", „N x X", „0,834 kg x 1.299", „N stk á X") við vöruna fyrir ofan og reiknar samtölu úr textanum (magn × einingarverð), hreinsar „stk/st/kg" aftast í nöfnum. Framendi: `qty` alla leið (receipt.js → ReceiptScanner → purchase_items), magnreitur fremst í hverri línu í yfirferð. Stig: Coke Zero ×2 gefur nú 2 × 100.
- **Prófunarhamur v2** (18. okt, migration `test_mode_normal_points`): prófunarnotandi fær nú VENJULEG stig (vörur, herferð, bónus, kvittanastig) en sleppur við tvítekningar-, aldurs- og dagsreglur; bónus og kvittanastig í hverri skönnun. ⚠️ `test_users = ["stjorinn88@gmail.com"]` NÚNA — tæma fyrir forprófun. Prófað: sama kvittun → 820, aftur → 220.
- **Skýringar á 0 stigum sjást nú**: voru til en hurfu eftir 2,4 s. Nú gulur kassi í 8 s (smella til að loka), orðalag „Kvittun skráð, en engin stig: …“.
- **Prófunarhamur v1** (migration `test_users_mode`): `app_settings.test_users` (netföng) fá **300 stig per skönnun, engar reglur** (sama kvittun má skanna aftur og aftur), merkt „Prófunarkvittun“, telur ekki hjá Nathan. **TÆMA áður en boðskóði fer út** — rauð viðvörun í Verðlaunakerfi með hnappi. Prófað: 3 skannanir sömu kvittunar = 900 stig, útleysing möguleg.
- ✅ **Svikavörn lag 3** (17. okt, parse-receipt **v19** + migration `receipt_identity_and_flags`): gervigreindin les kvittananúmer, kassa, tíma og VSK; `purchases.receipt_no/register/receipt_time/vat_total/flags`. `receipt_flags()` flaggar: ekkert númer, engin mynd, sama númer+búð hjá öðrum notanda (±3 d) → **engin stig ('duplicate')**, VSK utan 8–21% af heild, enginn VSK á ≥2000 kr, línur víkja >15% frá heild. RedemptionsAdmin sýnir auðkenni og flögg (rautt/gult). Prófað: ekta kvittun 0 flögg; sama nr hjá öðrum → duplicate; fölsuð (ekkert nr, 2% VSK, línur 899 vs 5000) → 4 flögg.
- ✅ **Tillagan til Nathan uppfærð** (Docs `cc1fa829…`, 17. okt): lokaður boðshópur, hversdagsvara sem kjölfesta + nýjar vörur með prufubónus, þrenns konar stig (20/kvittun, 50/einingu, 100 bónus), þröskuldur 800, Nathan skráir vörur sjálft, Gríptu fer yfir útleysingar með myndum, svikavarnarmálsgrein, Anna-dæmið endurreiknað (7 einingar + 8 kvittanir → 810 á 4 vikum), ~140 einingar fyrir 20 körfur.
- ✅ **Ástæða fyrir 0 stigum** sýnd eftir skönnun (utan hóps / of gömul / dagshámark / tvítekin). ✅ **Kvittanamynd alltaf geymd hjá boðshóp** (`requireImage` í ReceiptScanner, ekki hægt að afhaka). `SpendingView.jsx` er ónotað (BudgetView tók við).
- **Fölsuð kvittun** (Sverrir benti á): kerfið gefur stig fyrir heimagerða kvittun. Vörn í 4 lögum: (1) stig pending þar til útleysing er skoðuð með mynd — *samþykktarferð vantar*; (2) kvittanamynd skylda fyrir boðshóp — *vantar*; (3) parse-receipt lesi kvittananúmer/kassa/tíma/VSK og flaggi tvítekningar milli notenda — *vantar*; (4) verðlaun lítil og lokuð. Ásættanlegt fyrir pilot; ekki fyrir skala → rafrænar kvittanir frá keðjum síðar.
- Verkefnalisti 1–12 í skjalinu; 1–7 (~3 dagar smíði) fyrir uppsetningarfund og kóðasendingu.

## CASHBACK-KJARNI, ÁFANGI 1 (16. okt 2026) — bakendi Í LOFTINU, framendi BÍÐUR DEPLOY-S
_Röðin sem ákveðin var: tillaga til Nathan fyrst → smíða á meðan → uppsetningarfundur þar sem Nathan skráir vörurnar sjálf → 50–100 þátttakendur → 6–8 vikna tilraun. Sverrir vill sjá þetta virka áður en farið er af stað._
- ✅ **Stig reiknuð á netþjóni** (migration `server_side_rewards_and_brand_products`): `award_purchase(purchase_id)` SECURITY DEFINER. Notendur hafa aðeins SELECT á `reward_earnings` — öryggisgatið (⚠️ hér fyrir neðan) er lokað. Svikavörn innbyggð: einu sinni á kvittun, sama fingrafar gefur ekki aftur, kvittun 0–14 daga, hámark 3 kvittanir/dag, 5 stk. af vöru á kvittun, aðeins samþykktar vörur. Herferðir með þaki/ramma læstar með FOR UPDATE. `store.addPurchase` kallar á RPC og skilar `{earned, rewardNote}`.
- ✅ **Vörur-flipi fyrir heildsala** (`BrandProducts.jsx`): heildsali skráir vöru (strikamerki → Open Food Facts, mynd í eigin möppu, leitarorð með skýringu, grunnstig). Ný/breytt vara fer sjálfkrafa í **bið** (trigger) og birtist hvorki notendum né á griptu.is fyrr en stjórnandi samþykkir. Heildsali getur ekki samþykkt sjálfur. **RewardsAdmin** fékk „Bíða samþykkis“-lista með Samþykkja/Hafna (+ athugasemd sem heildsalinn sér).
- ✅ **Leitarorð — ný regla:** hvert leitarorð er valkostur (eitt dugar); orð með bili þurfa öll að koma fyrir. `kw_match()` í SQL = `rewardForName()` í JS. Breytt í gögnum: `mild,salsa` → `mild salsa`, `lucky,saint` → `lucky saint`. brand_dashboard notar sömu reglu.
- ✅ **Snemmbúin talning** (`brand_live_counts`): grænn borði efst í Yfirliti — „12 kvittanir með ykkar vörum · 20 einingar · 980 stig · 3 í dag · síðast fyrir 5 mín“. Engin sundurliðun → engin k-regla þarf → Nathan sér frá fyrsta degi að eitthvað gerist.
- Prófað með hermdu JWT (allt rúllað til baka): vörumerki-insert → pending ✓, sjálfssamþykkt hunsuð ✓, insert á annað vörumerki blokkað ✓, notandi sér ekki pending ✓, award 2×Cheerios=120 ✓, aftur → 'already' ✓, beint insert í earnings blokkað ✓, update 0 raðir ✓, tvítekið fingrafar → 'duplicate' ✓, 30 daga gömul → 'too_old' ✓, live_counts rétt ✓.
- Skjölun: `supabase/server_rewards.sql`.
- **Næst í kjarnanum:** útleysing gjafakörfu (800 stig → beiðni → samþykkt → afhent), Gríptu-skjár notanda með framvindu, boðskóði fyrir pilot-hóp (`pilot_invites`), PDF-skýrsla úr mælaborði.
- **Fyrir uppsetningarfund með Nathan:** skrá netföng þeirra í Aðgangur-flipann sem `editor`, kveikja `rewards_enabled` þegar herferðin á að byrja (er slökkt núna).
- ✅ **Boðshópur** (17. okt, migration `pilot_invites`): stig (kvittana- OG vörustig) aðeins fyrir þá sem slá inn gildan boðskóða meðan `pilot_only` er kveikt (sjálfgefið). Notandi: Gríptu stig-skjár → gult spjald „Gríptu er í lokaðri prufu“ → kóði → „Taka þátt“. Heimaskjár utan hóps: „Ertu með boðskóða?“ í stað loforðs um stig. Stjórnandi: Verðlaunakerfi → Boðshópur: rofi + stofna kóða (KÓÐI, lýsing, hámark) + fjöldi þátttakenda. Starfsfólk heildsala (brand_members) og stjórnandi teljast alltaf með. Prófað: utan hóps → 'not_in_pilot' ✓, rangur kóði ✓, „nathan26 “ normaliserað ✓, aftur → already ✓, eftir inngöngu 180 stig ✓, beinn insert blokkaður ✓. **Enginn kóði stofnaður enn** — stofna t.d. NATHAN26 með hámarki 100 fyrir uppsetningarfundinn.
- ✅ **Grunnstig** (17. okt, migration `receipt_points_and_trial_bonus`): **20 stig fyrir hverja skannaða kvittun** (ein á dag, úr hvaða búð sem er — brand_id null, telur ekki hjá vörumerkjum) og **100 stiga prufubónus** í fyrsta sinn sem notandi kaupir hverja vöru (telur hjá vörumerkinu). Bæði stillanleg í Verðlaunakerfi → Grunnstig; 0 = slökkt. Hugsun: fólk er ekki þvingað til að kaupa neitt til að safna; vörustig bætast ofan á. Gríptu stig-skjárinn útskýrir „Svona safnarðu“.
  - **Raunhæf stigasöfnun** (ákveðið 17. okt): 50 stig/einingu er of lágt fyrir 4–6 vikna átak nema á hversdagsvöru. Valkostur B valinn: 50/einingu + 20/kvittun + 100 prufubónus → venjulegt heimili (3 kvittanir + 2 Nathan-einingar á viku) nær 800 á 3–4 vikum. Markmið: 25–35% þátttakenda nái körfunni.
  - **Vöruval fyrir Nathan**: kjölfestan á að vera **hversdagsvara sem fólk kaupir hvort eð er** (Cheerios, Knorr, Nutella), nýju vörurnar (Sproud, Oddbird) með sem prufukaup með bónus. Gefur bæði fjölda í gögnin og prufukaup. Setja í uppfærða tillögu.
- ✅ **Stig, ekki krónur** (17. okt): allt yfirborð segir nú „stig“ (listi, tilboð, kvittun, heimaskjár, Gríptu-skjár, herferðir, vörur, mælaborð „Stig veitt“). Gagnagrunnur óbreyttur — `reward_value`/`budget_kr`/`spent_kr` þýða stig. `percent` helst sem „% af verði í stigum“. Fyrsta útleysing skráð: **Gjafakarfa frá Nathan, 800 stig** (`reward_offers`, kind `basket`). RewardsView sýnir framvindustiku að næstu útleysingu.
- ✅ **Heildsalanotandi getur opnað appið** (17. okt): lendir í mælaborði, hnappur „Opna Tossalista“ efst → prófíl → samþykki → appið eins og hver annar notandi. Gult mælaborðstákn í haus appsins leiðir til baka. Val geymt í `korfan.brandview`. Áður var hann læstur í mælaborðinu og gat ekki séð hvað hann var að kaupa. ⚠️ Kaup starfsfólks Nathan telja í mælaborðið; draga frá í lokaskýrslu pilotsins (netföng úr `brand_members`).
- ✅ **„Gleymt lykilorð?“ + íslenskur póstur** (17. okt): Auth.jsx `forgot`-hamur + `ResetPassword`-skjár; App hlustar á `PASSWORD_RECOVERY`/`?reset`. Resend: `tossalisti.is` staðfest (DNS hjá **Netlify**, ekki ISNIC — nafnaþjónar nsone.net). Supabase SMTP: smtp.resend.com:465, sendandi `tossalisti@tossalisti.is`, lykill `tossalisti-auth` (Sending access). Eldri Resend-lyklar `Supabase SMTP`/`v2`/`KontaktVDR` tilheyra öðrum verkefnum — ekki snerta. Fimm sniðmát á íslensku (`supabase/email/`). Site URL var gömul netlify-slóð → nú `https://tossalisti.is`; redirect: `tossalisti.is/**`, `www.`, `localhost:5174/**`. Prófað: póstur barst, nýtt lykilorð virkaði (stjorinn88).

## ★★★ NATHAN SAGÐI JÁ (13. okt 2026) — PILOT Í UNDIRBÚNINGI
_Fundurinn gekk mjög vel. Nathan er til í samstarf. Þetta opnar cashback-kjarnann (⛔ áður gated á þessu samtali)._
- **Form:** styttra átak (4–6 vikur) með völdum vörum sem Nathan vill prófa. Notendur fá **stig** fyrir að kaupa vörurnar og skanna kvittun. **Útleysing: gjafakarfa** með Nathan-vörum þegar stigaþröskuldi er náð. → Lokað kerfi (vara, ekki peningar): engin rafeyris-regla, Nathan á útleysinguna sjálft, svik hrynja (karfa er ekki reiðufé).
- **Fjármögnun:** Nathan leggur til körfurnar + **þjónustugjald ~50 þ.kr** til Gríptu (skönnun/AI, gagnageymsla, mælaborð, uppgjör). Ekki rætt í smáatriðum — setja í tilboð.
- **Notendur:** Sverrir var hógvær: **50–100 manns í pilot-hóp**, slípa kerfið áður en farið er í loftið í alvöru. Nathan tók því vel.
- **Keðjur/verð:** lítil áhyggja hjá Nathan. Bentu á að verð eru þegar opinber í vefverslunum → verðbirting minna „issue" en við reiknuðum með. **Regla heldur samt í pilot** (engin verðbirting) — endurskoða eftir pilot, ekki fyrr.
- **Hugmynd Sverris (13. okt):** láta pilotinn líka ná yfir **borða (banner) + kostaðar vörur** — Nathan vill örugglega sjá hvernig það kemur út. Tillaga: EKKI sem „krafa" heldur einn **pilot-pakki** á einu verði (t.d. ~75 þ.kr): stigaátak + 2–3 kostaðar vörur (leit/rödd/uppskriftir, alltaf merktar) + borði + mælaborð + lokaskýrsla með samanburði á rásunum. Eftir pilot: verðskrá per rás. Varúð: með 50–100 notendum verða tölur um kostun/borða þunnar — segja það fyrirfram.
- **Næsta skref:** setja upp plan + tilboð/pilot-lýsingu til Nathan. Tengiliður: óstaðfest (Hildur markaður / Arnar sala).
- **Hönnunarákvarðanir sem fylgja (cashback-kjarni, útgáfa 1 = pilot):**
  1. Stig reiknuð á NETÞJÓNI (ekki í síma) — öryggi; notandi má aðeins LESA `reward_earnings`.
  2. Herferð = tilboð Nathan (til í kerfinu): vörur, stig per eining, tímabil, þak. Pilot-hópur = boðskóði (`pilot_invites`), aðeins þeir safna.
  3. Gríptu-skjár notanda: „X stig af Y → gjafakarfa", framvinda, hvað gefur stig, saga. Við þröskuld: „Leysa út" → beiðni (nafn + afhending: sækja hjá Nathan / heimsending) → stjórnandi/Nathan samþykkir → afhent → merkt.
  4. Svikavörn lágmark: fingrafar kvittana (til), sama kvittun hjá tveimur notendum → flagga, hámark kvittana/dag, dagsetning innan átaks, handsamþykkt áður en karfa fer út (með kvittanamynd — kvittanageymslan nýtist).
  5. Mæling: 50–100 manns er of fátt fyrir samanburðarhóp → mæla í staðinn: kvittanir skannaðar, einingar staðfestar, hlutfall sem keypti tvisvar+, á lista → keypt, nýir kaupendur (fyrsta kaup í gögnum), fyrir/eftir samanburður hjá sömu notendum. Vera heiðarleg um takmörk.
  6. Skýrsla til Nathan í lok: PDF úr mælaborði (útflutningur vantar enn).
- **Gríptu-flipi fyrir neytendur** þarf að verða sýnilegri (nú hnappur á heimaskjá) — pilot-fólk þarf að finna stigin strax.

## GRIPTU.IS — FRAMDYR VÖRUMERKJA (11. okt 2026) — AÐEINS LOCAL ENN, ekki í loftinu
- **Ákvörðun:** EITT app, einn notendahópur, tvær framdyr. Gríptu er (a) nafn umbunarhlutans inni í Tossalista fyrir neytendur og (b) sjálfstætt B2B-vörumerki á griptu.is fyrir heildsala (okkar business.fetch.com). EKKI sérstakt neytendaapp — markaðurinn of lítill til að skipta, listinn er það sem heldur fólki, og „á lista → keypt" er aðeins til af því að listi og kvittun eru í sama appi.
- **Neytandinn fyrst** (ákvörðun Sverris): griptu.is er þar sem fólk skoðar Gríptu-tilboðin — eins og Discover hjá Fetch. `GriptuOffers.jsx`: LIFANDI úr gagnagrunni (reward_products virkar + reward_campaigns í gangi ráða upphæð), flokkað eftir vörumerki, mynd, „+60 kr"/„15% til baka", gildir til, leit, og **„Á listann"** → `tossalisti.is/?add=Vöruheiti` → appið setur vöruna á fyrsta innkaupalistann (App.jsx `pendingAdd`). Opið öllum, engin innskráning.
- `GriptuLanding.jsx`: hero (gæsin, „Fáðu til baka af vörunum sem þú kaupir hvort eð er"), tilboðin, 3 skref fyrir neytendur, svo B2B-hluti neðar: 4 stoðir, mælaborðs-mock, 3 skref fyrir vörumerki, pilot-kassi, innskráning samstarfsaðila (→ mælaborð) og „Bóka kynningu". Myndir í `public/griptu/`.
- **Kveikja:** birtist þegar lénið inniheldur „griptu." EÐA slóðin hefur `?griptu`. tossalisti.is breytist ekkert. `?griptu=dash` opnar mælaborðið beint (stjórnandi).
- **Keyra local:** `npm run dev` → http://localhost:5173/?griptu . Innskráning með eigin netfangi (stjórnandi) → „Mælaborð"-hnappur. Vörumerkjanotandi fer sjálfkrafa í mælaborðið eftir innskráningu.
- **Þegar sett í loftið:** benda griptu.is (DNS) á sama Netlify-vef + bæta léninu við í Netlify → kveikjan á hostname sér um afganginn. Fetch-fyrirmynd: eitt neytendaapp, sér vefur fyrir vörumerki.

## VÖRUMERKJA-GÁTT (11. okt 2026) — bakendi Í LOFTINU, framendi BÍÐUR DEPLOY-S
_Þrjú atriði sem vantaði til að heildsali gæti gert eitthvað SJÁLFUR (ekki bara horft á demo hjá Sverri)._
- **1. Innskráning vörumerkja.** `brand_members(email, brand_id, role viewer|editor)`. Stjórnandi skráir netfang í Stjórnborði → Verðlaunakerfi → „Aðgangur vörumerkja". Þegar viðkomandi skráir sig inn í Gríptu (Google/magic link) með því netfangi fer hann BEINT í mælaborð síns vörumerkis — sér hvorki lista, kvittanir né annað (RLS prófað: 0 kvittanir, 0 listar). Vörumerkjanotandi sér EKKI skiptingu eftir keðjum (aðeins stjórnandi) — í samræmi við „gögn aðeins samanlögð".
  - SQL: `is_admin()`, `my_brand()`, `is_brand_member(brand, editor)`. `brand_dashboard` v2 opið fyrir vörumerkjanotendur. Afrit: `supabase/brand_portal.sql`.
  - **Fyrir fundinn:** skrá netföng Mikaels/Arnars/Hildar sem editor á Nathan → „Þið fáið aðgang í dag."
- **2. Herferðir.** `reward_campaigns(brand, product|allar, reward_type/value, starts_on, ends_on, max_redemptions, budget_kr, active)`. Vörumerki (editor) stofnar sjálft í mælaborðinu („Herferðir"-kort: staða Í gangi/Væntanleg/Lokið/Þak náð/Í bið, framvindustika, innlausnir, greitt). `brand_campaigns()` skilar samanlagðri stöðu. **Cashback-reikningur:** vara MEÐ herferðir gefur aðeins verðlaun meðan herferð er í gangi og undir þaki/ramma (stöðvast sjálfkrafa); vara ÁN herferða heldur eigin verðlaunum (afturábak-samhæft). `reward_earnings.campaign_id`.
- **3. „Á lista → keypt".** Nýtt svið `listed` í `brand_dashboard`: vörur vörumerkisins settar á innkaupalista á tímabilinu (leitarorð), og hvort HEIMILIÐ (eigandi/meðlimir listans) keypti vöruna innan 14 daga (staðfest af kvittun). k-nafnleysi á heimilum. Sýnt sem sér kort efst: Sett á lista / Keypt eftir lista / Ekki keypt (= tækifæri). Líka í sýnidæmi (brandDemo) og gervigreindin þekkir sviðið (brand-insights v5).
- Skrár: `BrandDashboard.jsx` (brandUser-hamur), `BrandCampaigns.jsx` (nýtt), `RewardsAdmin.jsx` (aðgangur), `App.jsx` (vörumerkjanotandi → beint í mælaborð), `store.js` (myBrand, brandCampaigns, add/update/deleteCampaign, brand members, herferðir í addPurchase), `brandDemo.js`.
- **Næst:** útflutningur í PDF/skýrslu með merki vörumerkis (fyrir General Mills o.fl.); staðfesting innlausna (samþykkja/hafna með kvittanamynd) áður en pilot borgar út; cashback-útreikning á netþjón (öryggi, sjá að neðan).

## KVITTANA- OG ÁBYRGÐAGEYMSLA (11. okt 2026) — bakendi Í LOFTINU, framendi BÍÐUR DEPLOY-S
- **Hugmynd:** eins og Kivra/Slip — kvittanir, ábyrgðir og skilafrestir á einum stað. Eykur notkun (ástæða til að skanna ALLAR kvittanir, ekki bara matvöru) og er áhættulaust gagnvart keðjunum.
- **Gagnagrunnur** (migration `receipt_archive_warranties`, afrit í `supabase/receipt_archive.sql`): `purchases.receipt_path`, `return_until`, `return_reminded_at`; `purchase_items.warranty_until`, `warranty_reminded_at`. Einkageymsla `receipts` (ekki opinber, 10 MB, `<user_id>/<purchase_id>.jpg`). RLS: eigandi les/skrifar eigin möppu; meðlimir sameiginlegs lista mega LESA kvittanir sem tengjast listanum.
- **parse-receipt v18:** gervigreindin merkir hverja línu `w` = 0/2/5 ár (neytendakaupalög: 2 ár almennt, 5 fyrir langlífa hluti). Netþjónn leyfir aðeins 0/2/5. Afturábak-samhæft.
- **send-reminders v6:** daglega kl. 10 — skilafrestur 3 dögum fyrr, ábyrgð 30 dögum fyrr (aðeins notendur með push virkt, virðir hljóðlátan tíma, einu sinni per færslu).
- **Framendi:** `ReceiptScanner` geymir minnkaða mynd (1100px JPEG; hrá skrá ≤9MB ef afkóðun bregst), skjöldur á hverri línu (engin → 2 ár → 5 ár), skilafrestur (enginn/14/30 dagar), „Geyma mynd" hak. Nýr skjár `ReceiptsView` (Listapanell → „Kvittanir & ábyrgðir", Bókhald → skjaldartákn): leit, ábyrgðir í gildi, skilafrestir, allar kvittanir, smáatriði með mynd (signed URL 10 mín), Deila/Opna/Bæta við mynd/Eyða mynd, breyta ábyrgð/skilafresti. Heimaskjár sýnir kort ef ábyrgð (≤30 d) eða skilafrestur (≤7 d) er að renna út. Bókhald heldur ábyrgð við breytingu á færslu; eyðing færslu eyðir myndinni.
- **Persónuvernd:** kvittanamyndir fara ALDREI til vörumerkja, ekki einu sinni samanteknar.
- **Seinna:** rafrænar kvittanir beint frá verslunum (krefst samninga), PDF-kvittanir úr tölvupósti, ábyrgðarskírteini sem sér skjal.
- ✅ **Öryggi lagað 11. okt** (migration `reward_products_storage_admin_only`): geymslusvæðið `reward-products` leyfði insert/update/delete án innskráningar → nú aðeins stjórnandi (lesa áfram opið).
- ✅ **Öryggi lagað 16. okt** (sjá „Cashback-kjarni, áfangi 1“): `reward_earnings` er nú aðeins lesanleg fyrir notanda; stig reiknuð í `award_purchase()` á netþjóni.
- `.gitignore`: `research_notes/` og `reports/` (rannsóknarvinna fer ekki í repo).

## HUGMYNDIR TIL AÐ BÆTA TOSSALISTA/GÆSINA (11. okt 2026) — forgangur: HEILDSALAR FYRST
_Stefna Sverris: ná heildsölunum um borð fyrst; notendavöxtur kemur í kjölfarið. Röðin hér miðar við það._

**A. Það sem styrkir samtalið við heildsala (gera fyrst):**
1. **Gæsin sem fer á milli heimila (viral deiling).** Boð á lista = „Jón bauð þér á innkaupalistann — gæsin er þegar með 3 vörur" + fyrsta skönnun gefur strax eitthvað. Svarar stærstu spurningu heildsala: „hvað eruð þið með marga notendur?" Byggir á deilingu sem er þegar til. **Mest verðmæti fyrir næstu viku.**
2. **Vikuplan úr listanum.** Gæsin setur saman matseðil vikunnar úr því sem er á listanum + bætir við því sem vantar. Tengir uppskriftir + lista + rödd. Eðlilegt pláss fyrir vörumerki („Knorr í pottréttinum á þriðjudegi") — alltaf merkt kostað.
3. **Hringrásin sala → cashback → gott málefni, sýnileg.** „Heimilin í Gríptu hafa gefið X kr. til góðra málefna." Jákvæð tenging sem vörumerki vilja vera hluti af; sérstaða gagnvart Fetch.
4. **Rafrænar kvittanir beint úr keðju (seinna, en sterkasta rökin við Krónuna/Samkaup):** kvittun kemur sjálfkrafa → engin skönnun → gögn án fyrirhafnar. Krefst samnings við keðju.

**B. Það sem fjölgar notendum (eftir að heildsali er kominn):**
5. **Gæsin sem persóna, ekki bara lógó.** Rödd í appinu: stingur upp á („bananar á lista — muffins um helgina?"), fagnar við skönnun, nefnir tilboðsvöru þegar vara fer á lista. Persónuleiki = fólk talar um appið. Fetch er ópersónulegt, Takk er afsláttarmiði.
6. **Kvittanaþjónustan sem sjálfstæður aðgöngumiði.** Lendingarsíða + ein setning: „Týndu aldrei kvittun aftur." Fólk kemur fyrir kvittunina á þvottavélinni, uppgötvar listann og cashback.
7. **Verðvitund án verðbirtingar.** Persónuleg gögn aðeins: „Þú borgaðir 15% meira fyrir þessa körfu en í síðasta mánuði", „þessi vara hefur hækkað hjá þér þrisvar í röð". Engin birting á verðum eftir búðum (regla). Gefur tilfinningu fyrir að skönnun skili einhverju.

## Raddstýring — ranghljóð (8. okt, parse-voice v12, KOMIÐ Í LOFTIÐ)
- „nautaforð" í stað „nautahakk". Lagað á tvo vegu: (1) líkanið fær orðaforða ~480 algengra vöruheita (úr `products.js`) og reglu um að búa aldrei til orð heldur velja næstu raunverulegu vöru; (2) `FIX`-tafla á netþjóni sem leiðréttir þekkt ranghljóð. Bæta nýjum ranghljóðum í `FIX` þegar þau sjást.

## Komið og virkt (fyrir þessa lotu)
Listar (innkaup/verk/skema), uppskriftir, rauntíma-deiling. Strikamerkjaskanni + vörumyndir (Open Food Facts). Sjálfbyggjandi vörubanki + deildaflokkun. Vöruhilla, Verslunarhamur, magn +/-. Kvittanaskönnun gegnum sjónlíkan (Edge Function `parse-receipt`, Gemini). Útgjöld (áður „Eyðsla"). Flokka-kostun (Ölgerðin á drykki) + auglýsingabanner. Stigatafla/afrek á verk- og skemalistum. Stjórnborð (admin). Onboarding.

## Gert í þessari lotu (KÓÐI ER Í SKRÁNUM, BÍÐUR DEPLOY-S)
1. **Krakka-prófílar** — foreldri „stofnar krakka" án netfangs/innskráningar (nafn, litur, mynd). Verk má úthluta á krakka og þeir fá stig + birtast með andlitsmynd í stigatöflu. Umsjón í nýjum `KidsManager.jsx`.
2. **Mynd/tákn á verk** fyrir þá sem ekki lesa — tákn-veljari + „taka mynd", sjálfvirk táknatillaga úr heiti (t.d. „hundur" → 🐕).
3. **Útgjöld eftir verslun** — sundurliðun mánaðarins í Útgjöld-flipanum (`SpendingView`).
4. **Kvittun úr listavalmynd** — „🧾 Skrá kvittun" í `ListsPanel` (fyrir kaup án lista / gamlar kvittanir).
5. **„Eyðsla" → „Útgjöld"** alls staðar í viðmótinu.
6. **Mynda-toggle** á innkaupalista (fela/sýna vörumyndir, vistast í localStorage).
7. **Lagaði „Búa til"-takkann** í nýr-listi glugga (fór út úr rammanum).

Breyttar skrár: `src/lib/store.js`, `src/App.jsx`, `src/components/ListView.jsx`, `ScheduleForm.jsx`, `SpendingView.jsx`, `ListsPanel.jsx`, `Onboarding.jsx`, `AdminView.jsx`, `src/data/chores.js`, `src/index.css`, `supabase/schema.sql`. Nýjar: `src/lib/img.js`, `src/components/KidsManager.jsx`.

**Supabase-migration `add_managed_kids_profiles` ER ÞEGAR KOMIN Í LOFTIÐ** (örugg, additíf — ný `kids`-tafla + nullable dálkar). **Ekki keyra hana aftur.**

Markaðsefni búið til (í möppunni): `tossalisti-kvittun.mp4` (9:16 kynningarmyndband), `tossalisti-kvittun-demo.html`, `tossalisti-instagram-profil.png` (prófílmynd).

## Gert í lotu 2 (10. júní 2026) — GAME-VÆÐING, BÍÐUR DEPLOY-S
Bætti heilu spilunarlagi ofan á krakka-prófílana:
1. **Level/borð** — stig → þrep með nöfnum (Byrjandi → Hjálparhella → Dugnaðarforkur → Heimilishetja → Súperstjarna → Goðsögn) + framvindustika. `src/lib/gamify.js`.
2. **Raðir 🔥** — samfelldir dagar með afreki (núverandi + lengsta sögunnar fyrir merki).
3. **Merki/afrek 🏅** — 9 merki (fyrsta verk, 10/50 verk, 100/500 stig, 3-/7-daga röð, morgunhani, kvöldhetja). Birtast í prófíl, læst grá þar til unnin.
4. **Konfetti + hljóð** þegar verk klárast (`src/lib/celebrate.js`, WebAudio + canvas, hljóð má slökkva á). Auka-fögnuður við level-up.
5. **Verðlaunabúð 🎁** — foreldri býr til umbun sem kostar stig; krakki leysir út úr „buddu" (aflað − eytt). Aflað stig á stigatöflu haldast óbreytt. Ný Supabase-tafla.
6. **Fjölskyldu-áskorun** — vikulegt sameiginlegt stigamarkmið með framvindustiku (markmið vistast í localStorage per lista).
7. **Ný stigatafla (`GamePanel`)** — smellanlegar raðir með level, röð og buddu; opnar prófíl-sheet (`KidProfile`) með öllu ofantöldu.

Nýjar skrár: `src/lib/gamify.js`, `src/lib/celebrate.js`, `src/components/GamePanel.jsx`, `src/components/KidProfile.jsx`, `src/components/RewardsManager.jsx`.
Breyttar: `src/lib/store.js` (rewards+redemptions aðferðir, local+cloud), `src/App.jsx` (hleðsla, handlers, celebrate/level-up), `src/components/ListView.jsx` (GamePanel + prófíl + verðlauna-takki), `src/index.css` (allir stílar), `supabase/schema.sql`.

**Supabase-migration `add_rewards_store` ER ÞEGAR KOMIN Í LOFTIÐ** (örugg/additíf — `rewards` + `reward_redemptions` töflur með RLS gegnum `is_member`). **Ekki keyra aftur.**

Staðfest: allar 5 nýju skrár + lib þýðast hreint (esbuild/node --check). Heildarbygging tókst ekki í Cowork (sama og síðast: `node_modules` er Windows-byggt og hluta-samstilling styttir skrár VM-megin) — host-skrárnar eru samt heilar og réttar. Laga þurfti `package.json` sem var stytt frá síðustu lotu.

## Líka gert í lotu 2 — FORELDRA-LEIÐBEININGAR + SKEMA-ENDURHÖNNUN (BÍÐUR DEPLOY-S)
8. **Foreldra-leiðbeiningar** (`GameGuide.jsx`) — útskýringaspjald um spilun (krakkar, stig, borð, raðir, merki, verðlaun, áskorun). Birtist sjálfkrafa í fyrsta sinn á verk-/skemalista (man í `localStorage` `korfan.gameguide.seen`) + lítill „?"-takki við hlið „🧒 Krakkar" til að opna aftur.
9. **Skema = áþreifanleg vika** (lagaði seríu-galla). Áður var dagl./vikul. verk EIN sameiginleg lína → að breyta ábyrgð eða haka smitaði alla seríuna. Nú er hvert skema-verk **sjálfstæð lína** (recurrence 'none', eigin ábyrgð + eigin haki). „Daglega" býr til 7 línur (mán–sun). Nýr **„🔄 Byrja nýja viku"**-takki af-hakar allt en **heldur stigasögu** (afrekum). `isDone` í skema notar nú `it.checked` (per lína).

Nýjar skrár (lota 2 framhald): `src/components/GameGuide.jsx`.
Breyttar: `src/lib/store.js` (`addScheduleTasks`, `resetWeek` — local+cloud), `src/App.jsx` (`addSchedule`, `newWeek`), `src/components/ListView.jsx` (guide-modal, ?-takki, ný-vika takki, per-línu haka), `src/components/ScheduleForm.jsx` (daglega → 7 dagar), `src/index.css`.

Engin ný Supabase-tafla þurfti (notar `list_items` eins og er; `dept` hefur sjálfgefið 'other'). Athugið: gömul skema-verk sem til eru í loftinu (recurrence 'daily'/'weekly') haldast sem ein lína þar til þau eru endurgerð — ný verk fá rétta hegðun strax. Best að nota „Byrja nýja viku" / endurstofna skema eftir deploy.

10. **Bakk-hnappa villa löguð** (`src/lib/backstack.js`, `src/App.jsx`). Kvittana-skannarinn var tvískráður í bakk-staflann (bæði App og `ReceiptScanner`), og `ignoreNext` var bóóleani sem réð ekki við tvær samtímis-lokanir → notandi datt út úr appinu á tóma síðu þegar kvittana-glugga var lokað úr listavalmynd. Lagað: fjarlægði tvískráningu í App (lína 207) og breytti `ignoreNext` í teljara `ignoreCount`.
11. **Vikusýn + Vika/Dagur toggle á skema** (`ListView.jsx`, `index.css`). Skema er nú almennt vikuplan — tímasettur tékklisti yfir vikuna, nýtist bæði fyrir krakka og fullorðna (stigatafla birtist bara þegar meðlimir/krakkar eru til). Toggle: **📅 Vika** = öll vikan í einu (lóðrétt agenda, hvert verk hakanlegt beint, smellur á dagshaus „zoom-ar" í daginn); **📋 Dagur** = ítarsýn með tímalínu. Valið vistast í `localStorage` (`korfan.schedview`).
14. **Notenda-virknilogg á Stjórnborði** (`AdminView.jsx`, `store.js`, ný Supabase-fall `admin_user_activity`). Nýtt fall (security definer, aðeins admin-netfang) skilar fylki af notendum — nýjastir efst — með nafni, netfangi, skráningardags, hvað þeir eiga/gerðu (listar, vörur/verk, ✓ kláruð, kvittanir, krakkar, deildir sem þeir gengu í) og hvenær síðast virkir. Birtist neðst á 📊 Stjórnborði með „NÝR" merki á þeim sem skráðu sig í dag. **Migration `add_admin_user_activity` ER KOMIN Í LOFTIÐ.** Til að bæta við fleiri admin-netföngum: breyta `in (...)` listanum í fallinu.

26. **Retention + opt-in áminningar (lota 7).** Markmið: fá fólk aftur inn án þess að drekkja því. Áminningar **sjálfgefið slökktar** — enginn fær neitt nema hann kveiki sjálfur.
    - **Gagnagrunnur (KOMINN Í LOFTIÐ):** migration `add_push_and_notification_settings` → töflur `push_subscriptions` (endpoint unique, jsonb áskrift) og `notification_settings` (push_enabled default false, daily_tasks, daily_tasks_hour, weekly_summary default true, quiet_start/end), báðar með RLS (user = auth.uid()). Nýtir `reminder_enabled/at/last_reminded_at` á list_items sem voru þegar til.
    - **Web push (ókeypis, VAPID):** `src/lib/push.js` (opt-in: Notification.requestPermission + PushManager.subscribe). VAPID public key í push.js. **VAPID private key er EKKI í kóða — verður að setja sem edge-function secret (sjá neðar).**
    - **Service worker** `public/sw.js` (cache v2): push + notificationclick event handlers.
    - **store.js:** savePushSubscription/removePushSubscription, getNotifSettings/setNotifSettings, setItemReminder (cloud + local).
    - **NotifSettings.jsx** (🔔 í haus): altæk rofi (kveikja/slökkva → biður um leyfi, vistar áskrift), vikuyfirlit, „verk dagsins" + tími, hljóðlátur tími. **ListView:** 🔔-bjalla á hvert verk (per-verk áminning á tíma verksins).
    - **Í-appi retention (truflar engan):** HomeView fær PWA install-ábending (beforeinstallprompt → „settu á heimaskjá"). „Verk dagsins" + vikuframvinda voru þegar til.
    - **Edge function `send-reminders` (DREIFT, verify_jwt=false):** keyrt af **pg_cron á 15 mín fresti** (KOMIÐ). Sendir per-verk áminningar (verk með bjöllu á tíma sínum í dag), „verk dagsins" (valkvætt, á völdum tíma) og vikulegt uppgjör (sunnud. kl. 19). Virðir quiet hours + push_enabled. npm:web-push. Cron sendir `x-cron-secret: tsl_7Qp2x9Kf4mZ3nA8r`.
    - **⚠️ ÓGERT (notandi þarf að gera í Supabase Dashboard → Edge Functions → Manage secrets):** setja `VAPID_PRIVATE` = `ooRdxoVI04dg4aHhi5Vn3Q7OcoItC407G0rGOXy63UA`, `VAPID_PUBLIC` = `BEeSrgHNkbxxlNKY_gGEEMe9ij8Dbo_DHoN1X5vXBROHqIhM9dyDW66Myr6WRfo1XML3uHr3aN6rCr89V1IuJIM`, `VAPID_SUBJECT` = `mailto:sigursveinsson@gmail.com`, og valkvætt `CRON_SECRET` = `tsl_7Qp2x9Kf4mZ3nA8r`. Áður en VAPID secrets eru sett skilar fallið `{ok:false, error:"VAPID secrets not set"}` og sendir ekkert. **Frontend óútgefinn.**

38. **Óla-kynning v5 (lota 7u).** `Tossalisti-kynning-Olgerdin-v5.pptx` — byggt á v4 (14 glærur, retail-media þema), bætt við 4 Gríptu-glærum eftir „Gögn" og fyrir „Beiðnina": (13) HVAÐ ER FETCH? (4 tölfræði: 18M notendur, 600+ vörumerki, 1 ma.$ greitt, #1 app), (14) Gríptu — Fetch fyrir Ísland (4 skref, „nú þegar í Tossalista"), (15) Gríptu fyrir Ölgerðina (tryggð þvert á búðir, staðfest kaupgögn, borgað per kaup, fyrsti aðilinn), (16) griptu.is (tilboðasíða, herferðir, push, mælanlegt). Beiðnin uppfærð: „kostuð staðsetning + Gríptu tryggðarkerfi" + „Gríptu pilot fyrir 100 heimili". 18 glærur, allt QA-að (passar þema, engin yfirflæði). **ATH pptx-vinnsla:** host-Edit á unpökkuðum XML samstillist EKKI í bash-mount (pack les styttar skrár → „premature end") — VINNA Í /tmp (bash-native, engin stytting), afrita loka-.pptx til baka í korfan.

37. **Verðlaunakerfi (Fetch-módel) — pilot fyrir Óla (lota 7q, Í VINNSLU).** Plan: byggja lean, demo-able pilot til að sýna Óla → hann fjármagnar 100-manna pilot. Vélin **stillanleg** (verðlaunaupphæð/þök/vörur = gögn, ekki kóði) svo Óla-tölur setjast síðar; hannað vörumerkja-óháð fyrir torgið.
    - **GRUNNUR KOMINN Í LOFTIÐ (migration `add_rewards_marketplace`):** töflur `reward_brands`, `reward_products` (match_keywords[], reward_value kr, stillanlegt), `reward_earnings` (ledger: user, purchase, product, value, status pending/approved/rejected/redeemed). RLS: vörumerki/vörur allir lesa + admin skrifar; earnings user sín eigin. **Seed:** Ölgerðin + 8 vörur (Egils Appelsín/Malt/Kristall, Pepsi, Pepsi Max, 7UP, Collab, Florída) @ 30 kr placeholder.
    - **STJÓRNBORÐ KOMIÐ (lota 7r):** migration `rewards_types_and_offers` (reward_type á vörum: fixed/percent; ný tafla `reward_offers` = þröskuld-tilboð/gjafabréf). store CRUD (getRewardData, add/update/deleteRewardProduct, add/deleteRewardOffer, addRewardBrand). `RewardsAdmin.jsx` opnast úr 📊 Stjórnborði („🎁 Verðlaunakerfi"): skilgreina vörur (heiti+leitarorð+tegund kr/%+upphæð+virk) og tilboð (titill+þröskuldur+lýsing). Allt stillanlegt = engin hardkóðun. **Óútgefið.**
    - **MÁTUN + EARNINGS + NOTENDASÝN KOMIÐ (lota 7s) — DEMO-ABLE:** `matchRewards(items, products)` parar kvittanalínur við leitarorð, reiknar cashback (fixed kr eða % af verði). `addPurchase` reiknar+skráir earnings „í bið" ef `app_settings.rewards_enabled=true` (rofi í RewardsAdmin, sjálfgefið slökkt), skilar `{...pr, earned}`. App: `flash('🎁 Þú vannst þér inn X kr cashback!')` þegar skönnun gefur cashback + `loadRewards`. `getMyRewards` (balance/pending/items). `RewardsView.jsx` (staða + áunnið + tilboð með þröskuldum). Heimaskjár: cashback-spjald (birtist ef balance>0) → opnar RewardsView. **DEMO-FLÆÐI f. Óla:** kveikja á kerfinu í admin → skanna kvittun með Egils Appelsín → „🎁 +30 kr" popp → cashback-spjald á heim → RewardsView. **Óútgefið.**
    - **EFTIR:** (5) admin: samþykkja earnings (pending→approved) + skýrslur → (6) pilot-þak (100 notendur, hörð þök). Útgreiðsla handvirk fyrst. Earnings client-megin nú (í bið+manual = svikavörn); server-megin í prod.
    - **Óla-ask:** afmarkað — „fjármagnaðu allt að X kr verðlaun fyrir 100 notendur í 4 vikur; í staðinn: staðfest kaupgögn + mæld endurtekin kaup + case study." Skilgreina árangursmælikvarða FYRIR pilot.
    - **VARÚÐ:** verðlauna-öpp laða stundum ranga notendur (punkta-veiðimenn); hver heildsali = BD-samband; earnings reiknuð client-megin í pilot (í bið+manual approval = svikavörn), færa server-megin í prod.

36. **Kvittana-fingrafar + dedup (lota 7p).** Grunnur að svikavörn verðlaunakerfis, gagnlegt strax fyrir bókhald (engin tvítalning). **Migration `add_purchase_fingerprint` KOMIN Í LOFTIÐ** (fingerprint-dálkur + index á purchases(user_id,fingerprint)). `store.purchaseFingerprint(p)` = fnv1a-hash af verslun+dags+upphæð+fjölda lína+vörulínum (aðeins SAMA kvittun rekst á). `addPurchase` geymir fingrafar á öllum kvittunum (cloud+local). `checkDuplicatePurchase(p)` skilar fyrri kvittun með sama fingrafari. ReceiptScanner: athugar fyrir vistun → ef tvítekning, sýnir aðvörun „Þessi kvittun virðist þegar skráð (verslun, dags)" og hnappur verður „Vista samt" (soft, notandi má hnekkja). App tengir `onCheckDuplicate`. **ATH:** handvirkar TxForm-færslur fá líka fingrafar geymt en ekki aðvörunar-UI enn (lægri forgangur; grunnur samt kominn fyrir verðlauna-dedup). **Óútgefið.**

35. **SEO-lendingarsíður (organic vöxtur) (lota 7n).** Appið er SPA (rankar illa), svo gerðar **sjálfstæðar statískar HTML-síður** í `public/` sem Google indexar beint: `utilegulisti.html` („Útilegulisti 2026" — allur pakkinn sýnilegur sem texti) og `innkaupalisti.html` („Innkaupalisti fyrir vikuna"). Hvor með title/meta/OG/canonical, efni sem rankar, og CTA á appið með `?utm_source=seo&utm_campaign=...`. Plús `robots.txt` + `sitemap.xml`. Netlify þjónar statískum skrám á undan SPA-redirect, svo þær virka. **Eftir deploy:** skrá sitemap í Google Search Console. Bæta við fleiri síðum úr sniðmátunum (sumarbústaður, grillveisla, skólabyrjun). Tengja `innkaupalisti.is` lén. **Óútgefið.**
    - **Tölvupóstur til notenda:** ákveðið að nota Gmail-BCC í bili (21 notandi — persónulegt slær sjálfvirku við). Notendalisti sóttur + drög að endurvirkjunar-pósti gefin. Sjálfvirka kerfið bíður láns+Resend (sjá minnislista).

34. **„Bjóddu heimilisfólki"-hvati (solo→multiplayer retention) (lota 7m).** Gögn sýndu 71% notenda í SÓLÓ-listum (6/21 í deildum) — sterkasta retention-tækifærið. Gyllt spjald á heimaskjá birtist AÐEINS ef notandi á engan deildan lista (`store.hasSharedList()` — athugar hvort hann sé meðlimur annars lista EÐA eigi lista með meðlimum). Smellur → `inviteHousehold`: `createInvite` + Web Share API (`navigator.share` → OS-deilisheet) með `?invite=`-tengli, fellur á ShareModal. Hverfur sjálfkrafa þegar notandi deilir. Endurnýtir alla deilingarvélina. **Óútgefið.**

33. **Gestateljari (vefgreining) á Stjórnborði (lota 7k).** Vantaði sýn á alla gesti (ekki bara skráningar). **Migration `add_pageviews` KOMIN Í LOFTIÐ:** tafla `pageviews` (path, source, utm_campaign, referrer, visitor, created_at), RLS leyfir anon+authenticated INSERT (svo gestir fyrir innskráningu teljist), `admin_pageviews()` SECURITY DEFINER (admin-netfang) skilar views_24h/7d, einstökum gestum (visitor-id), signups_7d + breytingu, by_source, by_day. Nafnlaust: `visitorId()` = slembi-id í localStorage (engin vafrakaka — privacy-first). `attribution.js`: `visitorId`, `pageContext`. App: `store.logPageview(pageContext())` einu sinni á hleðslu (óháð innskráningu). AdminView: nýr „Umferð"-hluti. **ATH:** telur frá núna (engin afturvirk gögn); eigin heimsóknir admins teljast líka með. **Óútgefið.**

32. **Push-áminningar — villuleit & lagfæringar (lota 7i).** Áminningar bárust aldrei. Rakið í gegn:
    - **Netlify búið með bygginga-mínútur** → ný commit fóru ekki í loftið (hélt síðustu virku útgáfu). LAUSN: handvirkt `dist`-upphlað (drag-drop í Netlify Deploys, eða `npx netlify deploy --prod --dir=dist`) — notar engar bygginga-mínútur. Mínútur endurnýjast mánaðarlega.
    - **`push_subscriptions`-taflan var ÞEGAR til** (úr eldra skema) með dálkum `endpoint,p256dh,auth,platform` — EKKI `subscription`-jsonb sem kóðinn skrifar í; `create table if not exists` sleppti að búa hana til. Hver vistun klikkaði þögult → 0 áskriftir. LAUSN migrations: `fix_push_subscriptions_add_subscription_col` (bætti `subscription jsonb`+`user_agent`) og `push_subscriptions_relax_legacy_notnull` (gerði p256dh/auth/platform valkvæð). `savePushSubscription` hendir nú villu (ekki þögul). **Staðfest enda-í-enda: push barst kl. 20:45.** Cron+edge+VAPID allt í lagi.
    - **Bjöllu-vistun skráði ekki `reminder_enabled`** (3 aðskildar vistanir, gat bilað þögult). LAUSN: `setItemReminderFull` — eitt atómískt update (reminder_enabled+time+due) með villu ef 0 línur uppfærast (RLS-vörn); reminderSheet sýnir nú villu. **Óútgefið — bíður dist-upphlaðs.**
    - LEXÍA: alltaf athuga hvort tafla sé þegar til með annað skema áður en treyst er á `create table if not exists`.

31. **Lærdóms-flokkun (kerfið lærir) (lota 7g).** Notandi vildi að flokkun lærðist: leiðrétti „Ballerina kex" → snakk, „bananar" → matur, og næst þegar skannað er sé það rétt. **Migration `add_learned_categories`** KOMIN Í LOFTIÐ: tafla `learned_categories (user_id, name_norm, category)` per-notanda, RLS. `categories.js`: módúl-staðbundið `LEARNED` + `setLearnedCategories(map)`; `itemCategory(name)` ráðfærir sig nú við LEARNED **fyrst**, svo reglu-flokkun (`departmentFor`/DEPT_TO_CAT), svo „annad". store: `getLearnedCategories` / `learnCategory(name,cat)` (cloud+local). App: hleður lærða flokka við ræsingu → `setLearnedCategories`; `setItemCat(id,cat,name)` lærir nafnið + endurhleður lærða kortið áður en endurteiknað er. BudgetView: línuliða-flokkari sendir nú `it.name` með + lítil skýring „Kerfið man þennan flokk fyrir „X" næst". Virkar bæði afturvirkt (aðrar færslur með sama nafni og null-flokk endurflokkast við birtingu) og fram í tímann (nýjar skannanir). **Takmörkun:** lærdómur er á nákvæmt (normalíserað) vöruheiti — „Bananar lausir" lærist ekki af „bananar". Nóg fyrir endurteknar kvittanir úr sömu verslun. **Frontend óútgefinn.**

30. **Kostaðar auglýsingar á rofa — stýrt af admin (lota 7e).** Notandi vildi SLÖKKVA á kostuðu efni (Ölgerðin) en geyma kóðann til að kveikja aftur fyrir fund með Óla. Lausn: altæk stilling, ekki eyðing. **Migration `add_app_settings_ads_flag`** KOMIN Í LOFTIÐ: tafla `app_settings (key, value jsonb)`, RLS (allir lesa, aðeins admin-netfang skrifar), seed `ads_enabled=false`. store: `getAppSettings` / `setAppSetting`. App: hleður stillingar, `adsEnabled` (sjálfgefið false), `toggleAds`, þrætt í HomeView/ListView/AdminView. **Gataðir fletir (allir faldir þegar slökkt):** `AdBanner` (heimaskjár + listi), kostaðar drykkjar-tillögur (`sponsoredSuggest`), kostaða vörustrípan í deildarhausum (`CATEGORY_SPONSORS`), og „Kostað"-hillan í `ShelfView`. **Stjórnborð:** nýr rofi „Kostaðar auglýsingar" efst (aðeins admin = sigursveinsson@gmail.com) — kveikir/slekkur fyrir alla. ATH: aðrir notendur sjá breytinguna við næstu hleðslu/innskráningu (app_settings sótt við session-start). Fyrir Óla-fund: kveikja → endurhlaða. **Kóðinn er allur óbreyttur, bara falinn.** Frontend óútgefinn.

29. **Persónuvernd / samþykkis-skjár (lota 7d).** Fyrsta-skiptis samþykki sem (a) fær samþykki notenda og (b) kynnir „besta verð"-framtíðarsýnina. **Migration `add_profile_consent`** (consent_at, consent_version á profiles) KOMIN Í LOFTIÐ. store: `recordConsent(version)` + getMyProfile skilar nú consent_at/version. `ConsentNotice.jsx` birtist eftir ProfileSetup ef `!profile.consent_at` (líka fyrir núverandi notendur — afturvirkt samþykki). Orðalag (heiðarlegt — nafnleysi bundið við samanteknu gögnin, EKKI hráu kvittunina sem er persónuupplýsing): „Tossalisti vistar kvittanirnar þínar… í framtíðinni viljum við nota gögn í samanteknu og nafnlausu formi til að hjálpa þér að finna besta verðið… við seljum aldrei persónuupplýsingar… þú getur slökkt hvenær sem er." Útvíkkanlegur „nánari upplýsingar" hluti. **ATH:** GDPR-samþykki á að vera sértækt — raunveruleg framtíðar-notkun þarf sína eigin tilkynningu/grunn; fá lögfræði-yfirferð áður en treyst er formlega. **Frontend óútgefinn.**

28. **Sýnilegri deiling (lota 7c).** Deiling var bara grafin undir þriggja-punkta aðgerð á lista í fellivalmynd → fólk fann hana seint, fáir deildu (veirulykkjan veik). Bætti **gylltum ⤴ deila-hnappi í hausinn** (App.jsx) þegar listi er opinn (ekki í bókhaldi), kallar `openShare(list)`. Sýnilegur meðan unnið er í listanum. CSS `.share-btn` (cta-litur). Hugmynd síðar ef vill: líka lítið deila-tákn á hverja röð í ListsPanel. **Óprófað í Cowork.**

27. **Samhengisháð áminninga-bjalla (lota 7b).** Bjallan kveikti áður á áminningu en tíminn var falinn í stillingum verksins — og verklistar (type=task) höfðu engan tíma, svo áminning á slíku verki fór aldrei af stað. Lagað: bjalla (þegar slökkt) opnar nú lítinn `reminderSheet` í ListView sem spyr um réttu reitina eftir tegund: **vikuskema** → tími (dagur kemur af verkinu); **verklisti** → dagsetning + tími. Vistar svið + kveikir á áminningu í einni hreyfingu. Bjallan sýnir tímann þegar virk (🔔 16:00). Engin edge-function breyting þurfti (reglan var þegar: (weekday==í dag ‖ due_at==í dag) OG time til staðar). **Óprófað í Cowork.**

25. **Tvískráning stiga löguð (lota 6h).** Krakki/notandi gat fengið tvöföld stig ef tvísmellt var hratt á verk — `toggleItem`/`completeItem` skráðu tvö `completions` því `item.checked` var enn `false` í bæði skiptin (stöðu-tvíhleðsla). Lagað á þrjá vegu: (1) **store**: einnota verk skrá aðeins eitt afrek (athuga hvort til staðar fyrst); endurtekin verk sleppa skráningu ef nákvæmlega eins færsla er < 3 sek gömul. (2) **App.toggleItem**: `togglingRef` hunsar endurtekinn smell á sama verk á meðan sá fyrri er í vinnslu. (3) Hreinsaði tvítöldu Gylfa-færsluna úr gagnagrunni. ATH: fleiri tvítekningar frá prófunum 8.–11. júní eru enn til (item `cbc51e3a`/`2a9c3292` o.fl.) — ekki hreinsaðar (gætu verið prufugögn). **Vikumörk óbreytt: mánudag–sunnudag** (notandi staðfesti; helgin telst til þeirrar viku sem var að klárast). Frontend-hluti óútgefinn.

24. **Uppruna-rakning nýrra notenda (lota 6g).** Sést nú hvaðan notendur koma inn. `src/lib/attribution.js` les `utm_source`/`utm_medium`/`utm_campaign`, `?ref=`, `?invite=`, `fbclid` og `document.referrer` við fyrstu heimsókn → geymir „fyrsta-snertingu" í localStorage (`korfan.attr`; bein heimsókn geymd „mjúkt" svo síðari FB/IG-heimsókn uppfærir). Við innskráningu skráir App uppruna á notanda (`store.recordAttribution` → tafla `signup_attribution`, RLS, upsert ignoreDuplicates → fyrsta vinnur). **Migration `add_signup_attribution` KOMIN Í LOFTIÐ** (tafla + `admin_user_activity` uppfært til að skila `source` + `utm_campaign`). AdminView: lítið hringlaga bókstafsmerki við hvern notanda — **T**=Tossalisti (boð frá notanda), **F**=Facebook, **I**=Instagram, **G**=Google, **↗**=annað, **B**=beint (hover sýnir herferð/utm_campaign). Til að mæla herferðir: pósta hlekki eins og `tossalisti.is/?utm_source=facebook&utm_campaign=mottuhopur`. **Óprófað í Cowork.**

23. **Verslunarkeðjur sameinaðar í „Eftir verslun" (lota 6f).** Útibú sömu keðju (t.d. „Krónan Skeifunni" + „Krónan Granda") birtust sem aðskildar línur. Nýtt `storeChain(name)` í `categories.js` skilar keðjuheiti fyrir ~20 þekktar keðjur (Krónan, Bónus, Nettó, Hagkaup, Costco, Iceland, Fjarðarkaup, Kjörbúðin, Krambúð, 10-11, Vínbúðin, Lyfja, Apótekið, N1, Olís, Orkan, ÓB, IKEA, ELKO, Extra), annars upprunalega heitið. `BudgetView` grúppar `storeTotals` + síu eftir keðju; einstakar færslur í lista halda fulla söluaðila-heitinu. **Óprófað í Cowork.**

22. **Fleiri útgjaldaflokkar + eigin flokkar notanda (lota 6e).** Notandi vildi fleiri flokka OG geta búið til sína eigin (bíll, kaffihús, bíó, barir o.fl.).
    - **Migration `add_custom_expense_categories` ER KOMIN Í LOFTIÐ:** tafla `expense_categories (id, user_id→auth.users, name, icon, color, created_at)`, index + RLS (`user_id = auth.uid()`).
    - `categories.js`: innbyggðum flokkum fjölgað úr 14 → **21** (bætt við: veitingar & kaffihús 🍔, skemmtun & barir 🍸, föt 👕, gjafir 🎁, tómstundir & sport ⚽, áskriftir 📺, gæludýr 🐾).
    - store: `getCustomCategories` / `addCustomCategory` / `deleteCustomCategory` (cloud + local). Eigin flokkur: lykill = `id` (uuid); `purchases.category` / `purchase_items.category` geyma lykilinn.
    - App: hleður `customCats`, `addCategory` + `deleteCategory` handler, sendir í BudgetView.
    - `BudgetView`: byggir `allCats` (innbyggðir + eigin) + `catMap`/`catOf`. Allir flokkaveljarar (TxForm-vörulína, línuliða-flokkun) nota nýjan `CatGrid` íhlut með **„＋ Nýr flokkur"** hnappi → `NewCatForm` (heiti + 24 emoji-val + 12 lita-val) sem býr til flokk og velur hann strax. Nýtt **„⚙️ Flokkar"** sheet til að skoða/eyða eigin flokkum. CSS: `.bnewcat*`, `.bemoji`, `.bcolor`, `.bcat-new`, `.bmanage-cats`, `.bcat-list/-line/-del`.
    - **Óprófað í Cowork — prófa eftir deploy.**

21. **Handvirk útgjaldaskráning með vörulínum (lota 6d).** Skrá útgjöld án kvittunar „eftir minni". Tvær leiðir í bókhaldinu: **🧾 Skanna** (OCR) og **+ Ný færsla** (handvirkt). Handvirka formið (`TxForm` í BudgetView) endurskrifað sem vagluggi: söluaðili, dagsetning, **margar vörulínur** (nafn + verð, sjálfvirk flokkun með táknhnappi sem má smella á til að breyta), og **sjálfvirk heildarupphæð** (summa lína, eða handvirk yfirskrift). Dæmi: „Ísbúð Vesturbæjar / stór ís / 1290". store: `addPurchase`/`updatePurchase` geyma nú `category` á `purchase_items` (3 staðir). Virkar líka til að breyta skönnuðum kvittunum (sýnir liðina). **Óprófað í Cowork.**

20. **Bókhald: flokkun á undirliðum + yfirlit eftir verslun (lota 6c).** Notandi vildi flokka *línuliði* hverrar kvittunar (ein Krónu-kvittun → matur/drykkir/áfengi/hreinlæti) og sjá líka eftir verslun.
    - **Migration `add_purchase_item_category` ER KOMIN Í LOFTIÐ** (`category` á `purchase_items`).
    - `categories.js` endurskrifað: 14 sameinaðir flokkar; **`itemCategory(name)` nýtir `departmentFor` úr vörubankanum** (produce/beverages/alcohol/cleaning… → matur/drykkir/áfengi/hreinlæti). `effectiveItemCat` = handvirk yfirskrift annars sjálfvirk. `suggestCategory` nú verslunar-byggt fyrir heilar færslur.
    - store: `setItemCategory`. App: `setItemCat` handler.
    - `BudgetView` endurskrifað: rofi **„Eftir flokki" / „Eftir verslun"**; flokka-samtölur reiknaðar úr línuliðum (verslunar-samtölur úr heildum); kvittanir **útvíkkanlegar** → hver línuliður með flokka-chip sem má smella á til að breyta. Sía á yfirlit eftir flokki eða verslun.
    - **ATH óprófað:** `purchase_items.price` er notað sem línuupphæð í flokka-samtölum — ef parserinn geymir einingaverð gæti þurft að margfalda með qty. Skoða eftir deploy með alvöru kvittun.

19. **Bókhald endurhugsað → heildar-sýn (lota 6b).** Notandi vildi EKKI lista-tegund heldur eina greiningar-sýn ofan á ALLAR kvittanir. Breytt:
    - `BudgetView` sýnir nú allar færslur notandans (ekki bundinn lista). Ný efsta-sýn `view='budget'` (fléttuð í hash/back/forward, `#view=budget`).
    - Opnast af **„📒 Bókhald & útgjöld"** takka í listavalmynd (`onOpenBudget`) OG af „Útgjöld"-spjaldinu á heimaskjá (`goBudget`). Nýjar færslur úr bókhaldssýn eru persónulegar (`addExpense`, list_id null).
    - **Lista-tegundin 'budget' tekin út úr ListsPanel** (aftur í seg3). `category`-dálkurinn, RLS (sameiginleg sýnileiki) og ledger-viðmótið standa öll.
    - **`BudgetIntro.jsx`** — animeruð fyrsta-skiptis kynning (kvittun með skann-línu → flokka-súlur vaxa) sem útskýrir flæðið og býður „📷 Skanna fyrstu kvittun". Vistað í `korfan.budgetintro`.
    - **Deildir hópar + „hver borgaði hvað" bíða V2** — þá fá listar/hópar tilgang aftur (grúppun + meðlimir). **ÓPRÓFAÐ í Cowork.**

18. **Hópa-bókhald V1 (lota 6)** — ný lista-tegund `budget` („📒 Bókhald") sem endurnýtir deilingu/meðlimi/rauntíma. Færslur = `purchases` tengdar bókhalds-lista. Nýtt:
    - Gagnagrunnur: `category` á `purchases`. **RLS endurskrifað:** meðlimir sjá nú kvittanir á deildum listum (persónulegar — enginn/ódeildur listi — haldast einkamál); eigandi einn breytir/eyðir. `purchase_items` fylgja. **Migration `add_budget_categories_shared` ER KOMIN Í LOFTIÐ.**
    - `src/data/categories.js`: 10 útgjaldaflokkar + sjálfvirk flokkatillaga úr verslunarnafni.
    - `BudgetView.jsx`: færsluyfirlit (ledger), samtölur per flokk (súlur), sía eftir flokki, mánuður/allt, bæta/breyta færslu (handvirkt form + flokka-veljari), skanna kvittun beint í hópinn, snögg-flokkun á færslu.
    - store: `category` í `addPurchase`/`updatePurchase`, nýtt `setPurchaseCategory`. ListsPanel: 4. tegundin (seg4 2x2). App: `budget`-listar fara í BudgetView, `receiptListId` tengir skannaða kvittun við hóp.
    - **V2 (á minnislista): „hver borgaði hvað" + skuldajöfnun** (greiðandi + jöfn skipting + staða per meðlim + „gera upp"). **Á minnislista síðar: ójöfn/sérsniðin skipting** (t.d. „Anna 60%"). **ÓPRÓFAÐ í Cowork — prófa eftir deploy:** stofna „📒 Bókhald"-lista, bæta færslu með flokki, sjá súlu-yfirlit + síun, deila með öðrum og staðfesta að þeir sjái sameiginlegar færslur.

17. **Heimaskjá-fínpússun (lota 5b):**
    - **⚠️ ÓLEYST: Listavalmynd (ListsPanel) opnast ofan á heimaskjá við innskráningu.** Staðfest með skjáskoti. Skrýtið: `showLists` er false sjálfgefið, `setShowLists(true)` er HVERGI nema í þremur takka-smellum (engin sjálfvirk opnun), og ég bætti við deterministískum `setShowLists(false)` í `[view]`-effect þegar `view==='home'` (App.jsx ~lína 112) — en notandi segir það **opnist samt** eftir deploy. Service worker er network-first (ekki gamalt skyndiminni). 
      → **Næsta lota, debug-plan:** (1) staðfesta að deployaða útgáfan innihaldi `setShowLists(false)`-effectinn (view-source/console). (2) Setja `console.trace()` tímabundið þar sem `setShowLists` er kallað til að finna hvað opnar hana. (3) Athuga hvort `ListsPanel` endurmyndist (remount) eða hvort eitthvað í history/popstate-kerfinu (nýtt í lotu 4) hafi óvænt áhrif. (4) Prófa í devtools hvort showLists verði true eftir mount. Þarf líklega beina skoðun (Chrome-viðbót eða console hjá notanda) því kóðinn einn útskýrir þetta ekki.
    - **(virkar) Aðskilið listaheiti frá fellivalmynd** í lista-haus.
    - **Aðskilið listaheiti frá fellivalmynd** í lista-haus: var allt á einum takka (`☰ {nafn} ▾`). Nú er nafnið sér (`.curtitle`) og skipta-takkinn (`☰▾`, `.switch-btn`) aðskilinn til hægri, með „X eftir" á milli.

16. **Heimaskjár V1 (lota 5)** — ný `HomeView.jsx` sem er sjálfgefin sýn við innskráningu (`view='home'` í hash, `#view=home`). Inniheldur: persónulega kveðju + afrek vikunnar (stig/klárað úr `home_summary`), „Bíður þín" (listar með ókláruðum atriðum, úr listunum), útgjöld mánaðarins (úr `purchases`), **fjölskylduvirkni-feed** (klárun + nýjar vörur frá ÖÐRUM á deildum listum, þjappað), og AdBanner. 🏠-takki í lista-haus með **ping-merki** þegar ný óséð virkni er til (`korfan.home.seen` í localStorage). Eitt tap fer á lista; heimaskjár truflar ekki flýti.
    - Gagnagrunnur: `created_by` bætt á `list_items` (additíft, svo hægt sé að segja „X bætti við"), og `home_summary()` RPC (security definer, eigin notandi). **Migration `add_home_summary` ER KOMIN Í LOFTIÐ.**
    - store: `created_by` sett í `addItem`/`addManyItems`/`addScheduleTasks` (cloud), nýtt `store.homeSummary()`.
    - App: `view`-state ('home'|'list') fléttað í hash/back/forward kerfið (`#view=home`), `goHome`, `openSpendingFromHome`, og graceful ef RPC bregst.
    - **V2 seinna:** stjórnenda-skilaboð (messages-tafla) + ólesnar-tilkynningar. **ÓPRÓFAÐ í Cowork — prófa eftir deploy:** heimaskjár birtist við innskráningu, „bíður þín" og útgjöld rétt, fjölskyldu-feed sýnir virkni annarra, ping birtist/hverfur, 🏠 og listaskipti virka með back/forward.

15. **Lota 3 – litlar lagfæringar:**
    - **Skema-haki virkaði ekki** (confetti kom en ekkert hak). Orsök: gömlu skema-verkin voru enn `recurrence='daily'/'weekly'` (gamla líkanið) en framendinn les `it.checked` fyrir skema → hak vistaðist aldrei. **Migration `fix_schedule_items_concrete` ER KOMIN Í LOFTIÐ:** öll skema-verk → `recurrence='none'`, og „daily"-verk brotin upp í 7 sjálfstæða daga (mán–sun). Hakið virkar nú strax (enginn nýr deploy þurfti fyrir þetta — bara refresh). Ný verk voru þegar rétt.
    - **„vörur" → „verk" í listavalmynd** (`ListsPanel.jsx`): teljari undir hverjum lista sagði „vörur" fyrir skema/verk-lista. Lagað: `l.type === 'shopping' ? 'vörur' : 'verk'`.
    - **Tvöfaldur sjálfgefinn listi** (var #4 í ÓGERT): `reload()` gat búið til tvo „Vikuinnkaup" ef það keyrði tvisvar samtímis við innskráningu. Lagað með sameiginlegu create-loforði (`defaultListPromise`, App.jsx).

13. **Refresh + back/forward milli lista (endurbyggt, lota 4):** áður hoppaði refresh á efsta lista og back/forward virkaði ekki. Ný útfærsla í App.jsx gerir slóðina (`#list=&tab=`) að einu sannleiksuppsprettu:
    - `reload()` notar nú `keepId ?? prev ?? HASH0.list` (upphafsslóðin) svo refresh haldi réttum lista, plús örugg endurheimt-effect (`restoredRef`) sem leiðréttir úr `HASH0` þegar listar hlaðast (varnar race).
    - Hash-effect skrifar `pushState` við notenda-listaskipti (svo back/forward virki) en `replaceState` við fyrstu hleðslu og þegar breyting kom frá back/forward (`navRef.first/fromPop`).
    - `popstate`-hlustari les lista/flipa úr slóðinni. Lykilatriði: **gluggar breyta aldrei hash-inu** svo þetta truflar ekki glugga-bakkstaflann (`backstack.js`).
    - **Listavalmyndin var tekin úr `useBackClose`** (var `useBackClose(showLists)`) því hún lokaðist OG breytti lista samtímis → kapphlaup við `pushState`. Hún lokast nú með X eða smelli utan á hana (vélræni back-takkinn lokar henni ekki lengur — minniháttar). **ÓPRÓFAÐ í Cowork (mount-stytting + GitHub lokað) — prófa eftir deploy:** (a) skema-listi → refresh heldur sér; (b) back fer á fyrri lista, forward til baka; (c) gluggar (kvittun, deila, skema-form) lokast rétt með back án þess að detta út úr appinu.

12. **Lagað eftir fyrsta deploy (lota 2):** (a) Vikusýn var sett í 7 dálka grid á breiðum skjá en `.app` er capp-að við 460px → dálkar krömdust og verkaheiti brotnuðu í einn staf á línu. **Fjarlægði grid-media-query — vikan er nú alltaf hrein lóðrétt agenda.** Alvöru breitt stundatöflu-grid á tölvu bíður (þarf að lyfta 460px-cappi + `overflow-x:hidden`). (b) **Stigataflan fellur nú saman sjálfgefið** (`GamePanel.jsx`) — sýnir bara haus + efsta mann (peek), smellur opnar hana (vistað í `korfan.lb.open`). Minnkar ringulreið fyrir ofan vikuna.

Staðfest: GameGuide þýðist hreint (esbuild); öll breytt svæði í store/App/ListView/ScheduleForm yfirfarin host-megin (heil og jöfnuð). Heildarbygging enn ekki möguleg í Cowork (sama umhverfisbilun: Windows-`node_modules` + GitHub lokað af proxy + skemmdur git-index). **Deploy verður að koma frá þinni vél.**

22. **Íkonakerfi (úr handoff frá öðrum þræði, lota 7).** Stílhreint íkonakerfi: blár fleti + hvít lína. `src/data/icons.jsx` — `CatIcon`. **Uppfært lota 8: notar nú `@tabler/icons-react`** (MIT, þunn lína) í stað ~9 handteiknaðra: `pickIcon(name, dept)` mappar **hundruð íslenskra vöruheita → ákveðin Tabler-íkon** (mjólk→milk, banani→apple, kjúklingur→meat, klósettpappír→toilet-paper o.s.frv.), fellur á deild-íkon, svo `IconShoppingBag`. **ATH: þarf `npm install @tabler/icons-react` (komið í package.json) áður en byggt er.** Ef eitthvert íkona-nafn finnst ekki í Tabler-útgáfunni gefur byggingin skýra villu — einnar-línu lagfæring. `ListView` sýnir nú **flokkaíkon þegar innkaupavara hefur enga alvöru ljósmynd** (í stað þess að sýna ekkert / gömlu `generic_images` sem voru hvort eð er ónotuð í framenda). CSS `.cat-icon`. **Pallettu-tiltekt (gert):** `--accent`/`--info` færð í navy `#15315e` (sameinar bláa tóninn — ein breyta, auðvelt að afturkalla). Nýr `--done: #2ed3a4` (grænn = AÐEINS „búið") á öll hök (itemRow, wk-check, shopmode, ing-check, shelf-check). Stig (`.lb-points`, `.home-ach b`) í gull. Íkon líka í innkaupa-tillögum, **Vöruhillu** (CatIcon `fill` í stað `productEmoji`) og **Verslunarham** (ShoppingMode). `CatIcon` styður nú `fill`-stillingu (`.cat-icon-fill`). Óprófað í Cowork.
    - **Úr sama handoff, EKKI gert (vantar skrár):** áminningar-fídus (push) — gagnamódel + öryggisherðing eru komin í loftið, en `send-reminders.ts` (Edge Function), `reminders-client.ts` og `reminders-migration.sql` fylgdu ekki með. Deploya Edge Function + VAPID-lyklar + client-push þarf að koma þaðan. Líka: kveikja á „Leaked password protection" í Supabase-dashboard (handvirkt).

## Hugmyndir / síðar (minnislisti)

- **★★ VEGVÍSIR — ÞRÓUN KERFISINS ÁFRAM (7. okt 2026).**
  - **⛔ ÁKVÖRÐUN:** EKKI útfæra cashback-kjarnann (útreikning á netþjóni, útleysingu, reikningagerð til vörumerkja, tilboðstegundir) fyrr en samtal við heildsala hefur farið fram um hvernig þeir vilja hafa það. Hanna eftir þeirra þörfum, ekki ágiskun. Demo-útgáfan (cashback reiknað í síma, „í bið") dugar þangað til.
  - **❓ Spurningar til heildsala (Nathan / Ölgerðin) — svörin ráða hönnun cashback:**
    1. Fjármögnun: fastur pottur fyrir tímabil, eða greitt per staðfest kaup? Hámark á mánuði?
    2. Tegund verðlauna: föst upphæð, % af verði, „keyptu X fáðu Y", tvöföld stig, aðeins nýir kaupendur?
    3. Hvaða vörur fyrst — allur vörulistinn eða valdar vörur/flokkar? Vilja þeir einkarétt í flokki?
    4. Útleysing: gjafabréf (hvaða?), eigin vörur, góðgerðarmál, happdrætti? Skiptir máli að verðlaunin beini fólki aftur að þeirra vöru?
    5. Hvaða gögn/skýrslur skipta þá mestu (endurkaup, nýir kaupendur, keðjur, karfa)? Hversu oft?
    6. Hversu mikla svikavörn/samþykkt vilja þeir sjá áður en greitt er? Hver samþykkir?
    7. Reikningagerð: mánaðarlega, per herferð? Hver er tengiliður (markaður eða sala)?
    8. Pilot: fjöldi heimila, lengd, árangursmælikvarðar sem þeir samþykkja FYRIRFRAM.
    9. Sambúð við keppinauta á torginu — í lagi, eða eingöngu í sínum flokki?
    10. Samband við verslanir (Krónan/Hagar): einhverjar áhyggjur sem þarf að tækla?
  - **🔒 BÍÐUR SAMTALS VIÐ HEILDSALA (cashback-kjarni):**
    - Cashback reiknað á NETÞJÓNI (gagnagrunnur/edge-fall) í stað síma — í dag getur tæknivæddur notandi skrifað eigin færslur í `reward_earnings`.
    - Svikavörn þvert á notendur (sama kvittun hjá tveimur, of margar/dag, ótrúverðug dagsetning/upphæð); fingrafar kvittana til staðar.
    - Útleysing frá upphafi til enda: samþykkt stjórnanda → gjafabréf/góðgerð → bókhald.
    - Tilboðstegundir (nýir kaupendur, magn, conquesting, tvöföld stig).
    - Vörumerkja-innskráning: eigið mælaborð + eigin tilboð með fjárhagsþaki.
    - Mæling með samanburðarhópi (holdout) — raunveruleg söluaukning (eins og KPMG-vottun Fetch).
    - Reikningagerð per staðfest kaup + útflutningur skýrslu.
  - **✅ MÁ GERA STRAX (óháð samtalinu):**
    - **Öryggi/kostnaður AI:** dagsþak + innskráningarkrafa á `parse-receipt`; dagsþak á `parse-voice`/`brand-insights`; kostnaðarþak hjá Google; greitt Gemini-stig (notandi).
    - **Persónuvernd:** samþykkisskjár sem nær yfir gervigreind + nafnlausar tölur til vörumerkja; persónuverndarsíða; eyðing og útflutningur gagna (lögfræðiyfirferð).
    - **Neytandi — ástæða til að koma aftur:** grunnstig per kvittun tengd stigum/röðum (vana-vél Fetch); listi sem fyllir sig sjálfur (kauptaktur); mánaðaryfirlit á mannamáli (tilkynning); „bjóddu vini, fáðu stig".
    - **Skönnunar-augnablikið** (gæs + konfetti + samtala og ein lína per vörumerki, „bætist við inneignina") + „▶ Sýna augnablikið" varahnappur í Stjórnborði. Prófa á ALVÖRU kvittun (kaupa Nathan- og Ölgerðar-vörur) — AI-pörun hefur bara verið prófuð á gervikvittun. Hreinsa prófunarkvittanir eftir æfingu.
    - **Gögnin sem eign:** sameiginleg vöruskrá (sama vara þvert á verslanir, tengd strikamerki) — grunnur að greiningu, vex með hverri kvittun.
    - **Innlestur vörulista** (CSV/verðlisti → AI-pörun) — undirbúningur, nýtist strax þegar heildsali réttir lista.
    - **Fundarundirbúningur:** eins-síðu pilot-tillaga; minnisblað „hver spyr um hvað"; glæra „Takk/Krónuappið vs Gríptu"; herferðar-aðstoðarmaður í mælaborði; conquesting-demo; vikuáskorun frá vörumerki.
    - **Smátt:** íhuga að færa 🖼️ Fela/Sýna-takkann eða staðfesta áður en myndir eru faldar (gleymist auðveldlega).

- **★ LAGAÐ (lota 8, 2. okt 2026) — kvittanaskönnun felldi símann (OOM) — DEPLOYAÐ.** Notandi (Android Chrome): við skönnun fór appið aftur á heimaskjáinn + „Lítið minni veldur því að ekki er hægt að ljúka aðgerð". Rót: `receipt.js` afkóðaði myndavélarmyndina í FULLRI upplausn tvisvar (sjónlíkan + OCR) → minnistoppur sprengdi flipann (Chrome/Safari OOM endurhleður → heimaskjár). Loggar staðfestu NÚLL `parse-receipt` köll (brotnaði í síma áður en náði netþjóni). Lagað: nýtt `loadDownscaledCanvas()` afkóðar EINU SINNI með `createImageBitmap(file,{resizeWidth:1100})` (lágur minnistoppur), `enhanceForOcr()` vinnur á minnkaða striganum, `visionInvoke()` deilt; `parseReceipt` afkóðar einu sinni + endurnýtir fyrir vision+OCR, og **ef afkóðun klikkar sendir hráu skrána beint á netþjóninn** (mime úr file.type) svo síminn afkóðar ekki neitt. Þung OCR-vara sleppt ef afkóðun mistókst. Fjarlægði `compressForVision`/`preprocess`. Aðeins framendi (engin edge breyting). Node-check hreint.
  - **EFTIRFYLGNI (4. okt) — OOM kom aftur á stórri mynd, lagað betur (ÓÚTGEFIÐ, þarf deploy).** Fyrsta lagfæringin dugði fyrir venjulegar/krumpaðar kvittanir en féll aftur á stórri mynd. Rót: `loadDownscaledCanvas` hafði FULL-afkóðunar-varaleiðir (`createImageBitmap(file)` án resize + `loadImage`) sem keyrðu ef resize-afkóðun brást → sprengdu minnið (Android drepur síðuna, ógrípanlegt, svo raw-fallback náði ekki að virkja → 0 köll í netþjón, staðfest í loggum). Lagað: `loadDownscaledCanvas` gerir NÚ aðeins resize-`createImageBitmap` og kastar villu annars (engin full afkóðun). `parseReceipt` fékk stærðar-vörn: mynd > 6MB fer BEINT hrá á netþjóninn (enginn afkóðun í síma); annars létt niðurkvörðun og ef hún bregst → hrá skrá. `loadImage` nú ónotað (skaðlaust).

- **★ GRÍPTU/FETCH STEFNUMÓTUN + HEILDSALA-PITCH (lota 8, 2. okt 2026) — lykil-samantekt.** Löng stefnu-vinna þessa lotu. Kjarninn:
  - **Stefnubreyting í skoðun:** leiða með Gríptu/Fetch-módelinu því húkkurinn á samstarf við heildsala gengur miklu betur með því en „fylgstu með útgjöldum". Niðurstaða: **Gríptu = framhlið/krókur, heimilis-OS (Tossalisti) = retention-múr undir.** Ekki fullur rebrand strax — taka þá ákvörðun EFTIR að fjármagnaður pilot sýnir að krókurinn heldur fólki á Íslandi. Varnarmúrinn í litlum markaði er OS-inn, ekki kvittanaskönnunin (Fetch gerir hana betur með meira fjármagni).
  - **Allt er gated á einum akkeris-heildsala.** Án fjármagnaðs samstarfsaðila flýgur verðlaunahlutinn aldrei. Þess vegna: **hætta að byggja verðlaunavélina dýpra** (ekkert þvert-á-notendur nám, admin-skala, torg o.fl. ótímabært) og setja ALLA orku í að gera já-ið auðvelt: (1) bulletproof demo á alvöru kvittun, (2) afmörkuð áhættulítil pilot-beiðni, (3) hafa fleiri en einn aðila í bakvasanum.
  - **Útleysing — ákveðið:** Stiga-módel (1.000 stig = 100 kr). Tveir græðslu-straumar: **grunnstig per kvittun** (vana-vél, lítil, sjálf/pilot-fjármögnuð) + **vörumerkja-tilboð** (raunverulega cashbackið, heildsalinn fjármagnar). Útleysing í **hlutlausum LOKUÐUM gjafabréfum** (App Store, Spotify, Netflix, Aha/Heimkaup) — að KAUPA gjafabréf ≠ að vera í samstarfi, svo engin búð þarf að segja já. Halda lokuðu (ekki úttakanlegt reiðufé / fyrirframgreitt Visa) til að vera réttu megin við **rafeyris-reglur (Seðlabanki/FME)**. Kortaveitu-leið (Tango/Runa/BHN RaaS API) fyrst löngu síðar með tilheyrandi leyfum.
  - **Heildsalinn afgreiðir ENGAN einstakling:** leggur í afmarkaðan pott EÐA borgar per staðfest kaup → fær eitt uppgjör + eina skýrslu. Þröskuldur + breakage halda útgreiðslum fáum. Vettvangurinn gleypir „þúsund smá-greiðslur" vandann.
  - **Pilot-mekaník — tveir hreinir kostir:** (a) **happdrætti** (hver kvittun = miði, örfáir vinningar — fæstar útgreiðslur) eða (b) **góðgerðar-átak** (hver kvittun → framlag til málefnis — hreinast: engin rafeyris-regla, kvittanasvik hrynja því enginn fær sjálfur, full gögn, innbyggt PR). Fyrir tímabundinn 4-vikna pilot sem mælir sölu-lyftu þarftu bara nógar skannanir, ekki langtíma-retention.
  - **NÝ FÍDUS-HUGMYND (í mockupi):** **valkvæð útleysing — notandi velur gjafabréf fyrir sig EÐA lætur upphæðina renna óskert til góðs málefnis** (SÁÁ + hlutlaus: Barnaspítali Hringsins, Landsbjörg). Vörumerki getur **tvöfaldað framlög** (CSR-vinkill = annar/stundum stærri budget + sterkt PR). Góðgerð er veikari einstaklings-krókur til lengdar → best sem VALKOSTUR eða tímabundin herferð ofan á cashback, ekki varanlegur kjarni. **VARÚÐ:** SÁÁ (fíknimeðferð) × áfengisframleiðandi er siðferðileg hnífsegg — binda frekar við gos/sódavatn eða hlutlaust málefni / láta notanda velja.
  - **Óla-pitch rammi (úr greiningu á business.fetch.com):** burðarás **Acquire / Retain / Measure**; fjögur útkomu-loforð (ná nýjum kaupendum · trial + endurtekin kaup · category share · LTV). Selja á **mældri sölu-lyftu + % nýrra/endurtekinna kaupenda** (Odele/Tofurky case-study stíll: eitt vörumerki, einn flokkur, ein hörð tala) — EKKI birtingum. Orðalag: „center of joy, not distraction", „verified purchases". **Conquesting:** targeta þá sem kaupa keppinaut → bjóða tilboð til að skipta. Trúverðugleika-akkeri Fetch = KPMG-vottuð attribution → Gríptu útgáfa = gagnsæ staðfest kvittunargögn.
  - **Samkeppnis-aðgreining (sterk glæra):** **Takk krónur** (Hagar: Bónus/Hagkaup/Eldum rétt) og **Krónuappið** eru SMÁSÖLU-tryggðakerfi — verðlauna búðina, læsa kaupanda, GAGNSLAUS fyrir birgja. Takk-hlutföll: 1,5% snyrtivörur, 3% vítamín, 5% Skálin/salatbar, 3% grill-kjúklingur, 15% Refnum; 1 Takk króna = 1 ISK, bara nýtanleg í Hagkaup/Bónus. **Gríptu verðlaunar VÖRUNA þvert á allar búðir + gefur birgjanum gögnin.** Kjörsetning: „Takk og Krónuappið verðlauna búðina. Gríptu verðlaunar vöruna þína — alls staðar."
  - **Fetch raun-tölur (til viðmiðunar):** grunnur 25 stig/kvittun = $0,025 (sáralítið); passífur $15–30/ári, casual $3–5/mán, virkur $10–15+/mán ($120–180/ári ≈ 17–25 þús kr). Verðmæti kemur NÆR EINGÖNGU úr vörumerkja-tilboðum → staðfestir að pilot þarf alvöru fjármögnuð tilboð. Lítil upphæð per haus = góðgerðar-valið enn rökréttara. Fetch hefur afhent >1 ma.$ í stig alls.
  - **Afurðir búnar til (í korfan):** `Tossalisti-kynning-heildsalar.pptx` endurraðað til að leiða með Gríptu (25 glærur); `griptu-app-mockup.html` — lifandi Fetch-líkt Gríptu-app mockup (Heim/Tilboð/Skanna/Verðlaun/Ég) með gjafabréf-vs-gefa valinu.

- **★ FUNDIR — staða (2. okt 2026).**
  - **Óli (Ölgerðin):** EKKI búinn að gefa sér tíma í fund enn. Deck + mockup tilbúin þegar hann svarar.
  - **Nathan (nathan.is) — STAÐFESTUR FUNDUR.** Nathan = áður Nathan & Olsen (stofnað 1912, hluti af 1912-samstæðunni, ~150 starfsmenn, sameinaðist systurfélaginu Ekran undir nafninu Nathan í okt. 2025). Innflytjandi/markaðssetjari þekktra vörumerkja í **dagvöru + snyrtivörum**, dreift m.a. gegnum Krónuna. = annar heildsali, sama týpa og Ölgerðin → almenna heildsalar-deckið + Gríptu-pitch á beint við. Þetta er „plan B akkerið". **Undirbúa (ekki byrjað — staðfesta fyrst):** (1) sníða heildsalar-deck/eins-síðu að Nathan (þeirra vörumerki: dagvara + snyrtivörur), (2) bulletproof demo — forhlaða nokkrum Nathan-vörum með réttum íslenskum kvittana-leitarorðum svo lifandi skönnun virki, (3) eins-síðu pilot-tillaga (afmörkuð: fjármagna allt að X kr verðlaun/framlag fyrir N heimili í 4 vikur → staðfest kaupgögn + mæld endurtekin kaup + case study; skilgreina árangursmælikvarða FYRIR pilot), (4) velja pilot-mekaník (happdrætti vs góðgerð vs þröskuld-cashback).

- **★ AI-NATIVE STEFNA (lota 9, 4. okt 2026).** Kerfið var „AI-stutt á einum stað" (Gemini les kvittanir) en reglubundið annars staðar (leitarorð, flokkun, kostun). Ákveðið að flétta gervigreind í kjarnann. Lykilinnsýn: **línu-fyrir-línu kaupgögn þvert á ALLAR keðjur** eru eign sem enginn annar á Íslandi hefur (Krónan sér bara Krónuna, Hagar bara Haga) — gervigreind gerir þau nothæf.
  - **Fyrir neytandann — „Appið sem man fyrir þig — og borgar þér fyrir það."** Minni hugræn byrði (stærsti ávinningur, sérstaklega foreldrar), tími, peningar, samvinna. Fídusar: listi sem fyllir sig sjálfur (kauptaktur → „mjólk og Sproud að klárast"), „talaðu við listann" („taco á föstudag fyrir 6" → magn á lista), „hvað get ég eldað úr því sem ég keypti", fjármálaráðgjafi á mannamáli + mánaðaryfirlit („smjör hækkað 18%"), AI-vikuplan fyrir krakka. **Stefnulega: cashback er krókurinn (lítill, 2–4 þ.kr/ár), AI-aðstoðarmaðurinn er ástæðan til að vera** = Gríptu framhlið, Tossalisti undir.
  - **Fyrir vörumerkin:** „spurðu gögnin þín" (Q&A á mannamáli í mælaborði), herferðar-aðstoðarmaður (markmið → tilboð/markhópur/fjárhagur/spá; skrifar case-study eftir), körfugreining (samtilboð), vörulisti inn á mínútu (PDF/verðlisti → vörur + pörun), markaðshlutdeild þvert á keðjur (nafnlaust — verðmætast en viðkvæmast).
  - **Fyrir kerfið:** sjálf-batnandi pörun (hver skönnun kennir), AI-svikavörn.
  - **Varúðir:** gagnagrunnurinn reiknar ALLAR tölur, AI útskýrir bara (engar uppfundnar tölur í skýrslum til vörumerkja); vörumerki sjá aðeins samanteknar nafnlausar tölur — samþykkisskjár þarf að ná yfir þetta (lögfræðiyfirferð); kostnaður brot úr krónu per kvittun.
  - **🎤 RADDSTÝRING — GERT 4. okt (wow fyrir Nathan-fund). ✅ DEPLOYAÐ OG STAÐFEST Á SÍMA — notandi: „hrikalega flott!!"** Nýtt edge-fall `parse-voice` v2 (LIFANDI, verify_jwt + **krefst role=authenticated**, opinberi anon-lykillinn fær 401 — staðfest). Tekur WAV-hljóð (base64) EÐA texta + valkvæðan tilboðsvörulista + það sem er þegar á lista; Gemini 2.5 Flash-Lite skilar `{transcript, items:[{name,qty,unit,reward_product_id?}]}`. Skiptir í vörur, magn („tvö kíló af kartöflum" → 2 kg), **stækkar rétti** („taco fyrir sex" → ~10 hráefni með magni), parar vörumerki (almennt heiti parast EKKI: „súkkulaðismjör" ≠ Nutella). Hámark ~90 sek/4 MB. **Prófað:** texti „mjólk, tvö kíló af kartöflum, Nutella og það sem þarf í taco fyrir sex" → 12 vörur, Kartöflur 2 kg, Nutella paraðist, taco-hráefni ✓ (~4 sek); WAV-snið samþykkt (tónn → 0 vörur) ✓. **Framendi (ÓÚTGEFIÐ, þarf deploy):** `src/lib/voice.js` (WAV-upptaka 16 kHz mono gegnum Web Audio — virkar á Android Chrome + iOS Safari; `parseVoice`); í `ListView` tekur **🎤 sæti „+" þegar reiturinn er tómur** (eins og WhatsApp), aðeins á innkaupalistum. Flæði: upptaka (púlsandi hnöttur sem stækkar með hljóðstyrk, 30 sek hámark, „Klára ✓") → „Gríptu hlustar…" (gæs) → yfirlitsgluggi með hökum, magni, 🎁 cashback-merki og „á lista"-merki (tvítekningar af-hakaðar) → „Bæta X við" (paraðar vörur fá vörumynd). Villuboð: hljóðnemaleyfi / innskráning. **Prófun eftir deploy: á síma, á innkaupalista, ýta á 🎤, leyfa hljóðnema.** Ath: ekkert dagsþak enn (sjá AI-KOSTNAÐUR TODO 1).
  - **📈 VÖRUMERKJA-MÆLABORÐ — GERT 4. okt (fyrir Nathan-fund).** Opnast úr 📊 Stjórnborði → „📈 Vörumerkja-mælaborð". Fullskjár (max 1100px, 6 KPI í röð á tölvu).
    - **Gagnagrunnur (LIFANDI, migrations `brand_dashboard_v1` + `_tempfix`, afrit í `supabase/brand_dashboard.sql`):** nýr dálkur `purchase_items.reward_product_id` (AI-pörun vistuð á línu — `addPurchase` vistar hann, varaleið ef dálkur vantar); föll `norm_match()` (sama og normMatch í JS), `store_chain()` (verslun→keðja), `brand_dashboard(brand, days, min=5)` SECURITY DEFINER, **aðeins stjórnandi** (prófað: annað netfang → „not authorized"). Pörun línu = reward_product_id EÐA öll leitarorð. Skilar totals (kaup, einingar, sala, kvittanir, kaupendur, **endurkaup %, nýir kaupendur %**, cashback), by_week, by_chain, by_product (endurkaup/vöru), basket (keypt í sömu körfu). **k-nafnleysi:** < 5 kaupendur alls → `insufficient`; keðjur <5 sameinaðar í „Annað (sameinað)"; vörur/vikur <5 faldar; karfa aðeins vörur með ≥5 kaupendum. **Raunstaða 4. okt:** Nathan 1 kaup/1 kaupandi, Ölgerðin 9 kaup/2 kaupendur (þvert á Bónus/Krónuna/Hagkaup) → bæði „of fá gögn enn" (rétt og heiðarlegt).
    - **Edge `brand-insights` v3 (LIFANDI, krefst innskráningar — anon → 401 staðfest):** Gemini fær SAMANTEKNAR tölur → 4 innsýn + herferðartillaga, eða svar við spurningu. Reglur: aðeins tölur úr gögnum, prósentur ekki tugabrot, segja hreinskilnislega ef ekki er hægt að svara. **Prófað:** spurt um hagnað/einingu → „ekki hægt út frá gögnunum, vantar kostnað" (bjó EKKI til tölu) ✓.
    - **Framendi (ÓÚTGEFIÐ, þarf deploy):** `BrandDashboard.jsx` (vörumerki, 30/90/365 dagar, **Raungögn / 🧪 Sýnidæmi**), `brandDemo.js` (föst tilbúin gögn byggð á raunverulegum vörum vörumerkisins — Nathan: 1.323 kaup, 622 kaupendur, 38% endurkaup, 57% nýir, herferðarhopp í sept), KPI-spjöld (+ „kr sala per greidda cashback-krónu"), ✨ AI-innsýn + „Spurðu gögnin" + 4 tillöguspurningar, vikulínurit, keðjur („engin ein verslun sér þessa heildarmynd"), vörutafla, karfa (samtilboð), persónuverndarfótur. **Sýnidæmi alltaf merkt með gulum borða „Ekki raunveruleg sala"** — val geymist í localStorage. Eigin talnasnið (1.323) og íslensk mánaðarheiti (óháð ICU í vafra). Sjónrænt yfirfarið í forskoðun (Babel-JSX → React UMD).
    - **Næst (hugmyndir):** vörumerkja-innskráning (Nathan sjái sitt eigið mælaborð án stjórnanda), herferðar-aðstoðarmaður (markmið → tilboð/markhópur/spá), útflutningur í PDF/glærur, samanburður tímabila (vöxtur %).
  - **Röð:** (1) AI-pörun ✅ GERT (sjá að neðan) → (2) vörumerkja-mælaborð með Q&A + herferðar-aðstoð (vá fyrir Nathan) + skönnunar-augnablik (gæs hleypur, konfetti) → (3) conquesting-tilboð → (4) „talaðu við listann" + sjálf-fyllandi listi → (5) vikuáskorun frá vörumerki.
  - **(1) AI-PÖRUN — GERT 4. okt.** `parse-receipt` edge v16 (LIFANDI): tekur valkvæðan `products`-lista [{id,name,brand}], gefur stutta kóða P1..Pn í prompti, Gemini merkir hverja línu með `pid` (sama vörumerki + vörutegund, stærð má vera önnur, skilur skammstafanir, „í vafa → null"), netþjónn varpar í `reward_product_id` og hafnar ógildum kóðum. Án lista = nákvæmlega gamla hegðunin (afturvirkt samhæft). maxOutputTokens 2048→3072. **Prófað með gervikvittun:** NUTELLA 400G→Nutella ✓, SPROUD ORIG 1L→Sproud ✓, VASELINE INT.CARE→Vaseline ✓, EGILS MALT→null ✓ (Appelsín í lista — rétt hafnað), BANANAR/NOCCO→null ✓; dags 03.10.26→2026-10-03 ✓; ~5 sek. **Framendi (ÓÚTGEFIÐ, þarf deploy):** `store.getRewardMatchList()` (vörur + vörumerkjaheiti); `matchRewards` notar `reward_product_id` FYRST, leitarorð til vara; `receipt.js` sendir lista; `ReceiptScanner` sækir lista við opnun, sýnir grænt merki „🎁 Nathan · Nutella · +50 kr" á pöruðum línum (pop-animation), vistar `reward_product_id` (import aliasað `store as db` því íhluturinn á staðbundna `store`-breytu). CSS `.receipt-match`, `.receipt-row.is-match`. **Ritz-vandinn leystur án leitarorða.** Ath: `purchase_items` geymir ekki reward_product_id (aðeins notað við útreikning earnings) — íhuga dálk síðar fyrir mælaborð.

- **★ AI-KOSTNAÐUR + ÖRYGGI — GERA ÁÐUR EN NOTENDUR VERÐA MARGIR (4. okt 2026).**
  - **Kostnaður (Gemini 2.5 Flash-Lite: $0,10/M tokens inn, $0,30/M hljóð, $0,40/M út; ~130 kr/$):** kvittun ~0,06 kr (mynd ~1.500 tokens), 10 sek raddskipun ~0,04 kr (32 tokens/sek). 5.000 notendur × (8 kvittanir + 20 raddskipanir/mán) ≈ $48/mán ≈ 6.500 kr (~1,3 kr/notanda/mán). 50.000 notendur ≈ 65 þ.kr/mán. Hverfandi miðað við cashback (2–4 þ.kr/notanda/ár). Fallback-líkön (2.5-flash) dýrari en sjaldgæf.
  - **TODO 1 — Misnotkunarvörn á `parse-receipt` (MIKILVÆGT):** í dag tekur fallið við hvaða gilda JWT sem er, þar á meðal OPINBERA anon-lyklinum í appinu → hver sem er getur spammað og brennt Gemini-reikninginn. Laga: krefjast innskráðs notanda (role=authenticated) + dagsþak per notanda (t.d. 50 kvittanir/100 raddskipanir á dag; tafla `ai_usage(user_id, kind, day, count)` eða svipað). `parse-voice` er byggt MEÐ innskráningarkröfu frá byrjun; dagsþak vantar enn á bæði.
  - **TODO 2 — Kostnaðarþak hjá Google (notandi gerir):** fjárhagsviðvörun + hámark í Google Cloud Billing fyrir Gemini-lykilinn.
  - **TODO 3 — Persónuvernd (notandi athugar):** staðfesta að GEMINI_API_KEY sé á GREIDDU stigi. Á ókeypis stigi má Google nota innsend gögn til vöruþróunar — óásættanlegt fyrir kvittanir/raddupptökur notenda.

- **★ SPURNINGAR FYRIR NATHAN-FUND (7. okt 2026) — DRÖG, má bæta við.** Regla: **spyrja fyrst, sýna svo** — sýna síðan þann hluta kerfisins sem leysir það sem þau nefna. Hlusta meira en tala („segðu mér meira"), skrifa svörin niður (hluti 3 = hönnunarskjal cashback-kjarnans).
  1. **Þeirra heimur (áður en sýnt er):** (Hildur) Hvernig mælið þið í dag hvort markaðsaðgerð skilaði sölu? · (Arnar) Hvaða sölugögn fáið þið frá verslunum, og hvað vantar? · (Arnar) Hvar eruð þið að vinna/tapa hlutdeild, hvaða vörur eruð þið að koma á framfæri? · (Hildur) Hvernig skiptist markaðsféð (auglýsingar / tilboð í verslun / vörukynningar)? · (Mikael) Stærstu áskoranir framundan, hvar sjáið þið vöxtinn? · (Allir) Fáið þið eitthvað út úr Krónuappinu eða Takk?
  2. **Eftir sýningu — viðbrögð:** Hvað skiptir mestu/minnstu máli? · Ef þið hefðuð mælaborðið á morgun, hvaða spurningu mynduð þið spyrja fyrst? · Hvaða vöru mynduð þið prófa fyrst og af hverju?
  3. **Hvernig þau vilja cashback:** Fastur pottur eða greitt per staðfest kaup? · Föst upphæð / % / „keyptu þrjár" / aðeins nýir kaupendur? · Útleysing: gjafabréf, eigin vörur, góðgerðarmál? · Einkaréttur í flokki eða í lagi með keppinauta á torginu? · Hversu oft skýrslur og hver notar þær? (Sjá líka 10 spurningar í VEGVÍSI.)
  4. **Hindranir (mikilvægast):** Hvað gæti komið í veg fyrir að þið prófið þetta? · Áhyggjur af viðbrögðum verslana? · Hverjir aðrir koma að ákvörðun?
  5. **Næstu skref:** Hvaða tala eftir 3 mánuði sannaði vel heppnaðan pilot? · Hvað þyrftuð þið að sjá til að segja já? · Hvernig er ákvörðunarferlið og hvenær hittumst við næst?
  - **TODO fyrir fund:** fara yfir spurningarnar með Sverri og bæta við; gera eins síðu útprentanlegt skjal með plássi fyrir svör.

- **★ STEFNA FYRIR NATHAN-FUND (9. okt) — skoða minnisblaðið eftir helgi.** Heimild: skýrslan `reports/Árangur vörumerkja með Fetch.pdf` + nótur í `research_notes/`.
  - **Forskot Gríptu (ekki verð!):** *„Fetch sér hvað þú keyptir. Gríptu sér hvað þú ætlaðir að kaupa — og hvort þú gerðir það — í öllum búðum."*
    1. Gögn um ásetning: „á lista → keypt" (týnd sala sjáanleg). 2. Áhrif á ákvörðunarstund (rödd, kostaðar tillögur, uppskriftir — alltaf merkt). 3. Þvert á allar keðjur (Takk/Nettó ná bara til sinna). 4. Daglegt notagildi (fjölskyldulistar, verk, útgjöld) → minni þörf á dýru cashback. 5. Prufukaup nýrra vara (Sproud, Oddbird, Lucky Saint — Fetch: 61–77% nýir kaupendur hjá áskorendum). 6. Gegnsæ mæling með samanburðarhóp (Fetch felur aðferðina). 7. Persónuvernd (k≥5, engin persónugögn; andstæða við Takk-gagnrýnina). 8. „Styrktu gott málefni".
  - **Verðbirting: EKKI.** Of viðkvæmt gagnvart keðjum + samkeppnisréttur. Föst regla, ekki „ekki núna". (Fetch hefur verðgögnin en birtir þau ekki heldur.)
  - **Hvað þarf til að Nathan stökkvi á:** (1) lítill afmarkaður pilot — 2–3 vörur, 8–12 vikur, kostnaðarþak, greitt per staðfest kaup (svona byrjuðu Barilla/Kodiak/Pernod hjá Fetch); (2) notendur — stærsta hindrunin (Takk ~65þ, Nettó 80–90þ); hanna pilot sem aflar notenda („Prófaðu Sproud frítt"); (3) prinsipal-vinkill: General Mills/Unilever þekkja Fetch (Cheerios, Old El Paso, Vaseline á logo-vegg Fetch) — „íslensk útgáfa af Fetch" er saga sem Nathan getur sagt sínum birgjum; (4) gögn sem enginn annar á; (5) trúverðug mæling, engin loforð um % fyrirfram.
  - **Áhætta að styggja keðjur (Hagar ~44%, Festi ~28%, Samkaup ~16%):**
    - MIKIL: verðbirting / keðjusamanburður. MIÐLUNGS–MIKIL: ef Gríptu lítur út sem keppinautur Takk/Nettó-appsins. MIÐLUNGS: gögn eftir keðjum (sýna aðeins samanlagt); kynningarfé sem færist frá keðjum. LÍTIL: prufutilboð (fullt hilluverð, umbun eftir á — sendir fólk inn í búðirnar). ENGIN: listi/fjölskylda.
    - Hætta: Nathan spyr keðju fyrst og fær nei → undirbúa „Gríptu eykur sölu hjá ÖLLUM keðjum", ekki keppinautur.
  - **Mótvægi:** engin verð/keðjusamanburður (regla) · gögn aðeins samanlögð · bjóða keðjum að tengjast (Takk/Nettó-kvittanir gildi; Casey's-tenging við Fetch sem fyrirmynd) · byrja á nýjum vörum, ekki stærstu vörum keðjanna · kyrrlátur pilot, engin fréttatilkynning fyrr en niðurstöður liggja fyrir.
  - **Raunhæft mat:** líklegast „komið aftur með X notendur" → **spyrja hvert X er.** Gott: pilot með 1–3 (nýjum) vörum. Ólíklegt: stór samningur strax.
  - **Lykilspurningin:** *„Hvað þyrftum við að sýna ykkur til að þið gætuð prófað þetta án áhættu gagnvart keðjunum?"*
  - Fetch-dæmi um búðir með eigið vildarkerfi: Albertsons (for U) kallar Fetch „viðbót"; Casey's tengdi vildarkort beint við Fetch (2023); Dollar General notar bæði Ibotta (í eigin appi) og Fetch (í gegnum auglýsingakerfi); Walmart/Kroger völdu Ibotta inni í eigin appi. → Gríptu sem viðbót, ekki keppinautur.

- **★ TÉKKLISTI FYRIR NATHAN-FUND (skoða áður en farið er á fundinn).**
  000. **🗣️ FARA YFIR SPURNINGARNAR (sjá „SPURNINGAR FYRIR NATHAN-FUND" að ofan) og bæta við — prenta eins síðu skjal með plássi fyrir svör.** Deploy 4. okt komið inn (receipt.js OOM-eftirfylgni + Nathan kostunarvörur).
  00. **Sýna vörumerkja-mælaborðið** (📊 Stjórnborð → 📈): byrja á „Raungögn" (heiðarlegt: „of fá gögn enn — svona virkar persónuverndin"), skipta yfir í **🧪 Sýnidæmi** og segja skýrt að þetta séu tilbúin gögn sem sýna hvað Nathan fengi með nokkur hundruð notendum. Spyrja gervigreindina í beinni (t.d. „hvaða samtilboð mælirðu með?"). Best á tölvu/skjávarpa (breiðara útlit).
  0. **Æfa raddstýringu (🎤) á símanum** — t.d. „Nutella, Sproud og það sem þarf í pönnukökur fyrir fjóra". Sýna Nathan: Nutella/Sproud fá 🎁-merki strax í tillögunum. Kveikja á Verðlaunakerfi svo merkin birtist.
  1. **Prófa skönnun á stórri/há-upplausnar mynd** í Android-símanum — staðfesta að appið falli ekki (OOM). Ef það fellur enn: láta ALLAR myndir fara hráar á netþjóninn (ekkert afkóðað í síma) — bulletproof.
  2. **Prófa skönnun á alvöru kvittun með Nathan-vöru** (t.d. Nutella/Vaseline/Knorr) → staðfesta að cashback birtist. Fínstilla leitarorð ef strimilinn skrifar vöruna öðruvísi.
  3. **Kveikja á báðum rofum í 📊 Stjórnborði** fyrir fundinn: „Verðlaunakerfi" + „Kostaðar auglýsingar" (slökkva aftur eftir).
  4. **Athuga að vörumyndir birtist** (hotlinkaðar af nathan.is + OFF). A.C. Perchs vantar mynd.
  5. **Fundarmenn:** Mikael (forstjóri — áhætta/stefna), Arnar (sala — magn, gögn, samband við verslanir), Hildur (markaður — budget, CSR/gefa-vinkill). Vita hver á budgetið.
  6. Hafa `griptu-app-mockup.html` + heildsalar-deckið tilbúin.

- **★ KOSTAÐAR STAÐGENGILSVÖRUR Í RADDSTÝRINGU (7. okt 2026). ✅ DEPLOYAÐ OG STAÐFEST Á SÍMA.** „Taco veisla fyrir 6" → gervigreindin leggur til taco skeljar → ef kostun er til verður það **„Old El Paso taco skeljar · Kostað · Nathan"** (mynd af nathan.is, vara 120330). Fyrir demo aðeins EIN vara (skeljarnar) í `sponsors.js` (reitur `generic: 'Taco skeljar'`; `sponsoredForAI()`). **Heiðarleiki tryggður í kóða:** `parse-voice` v11 (LIFANDI, innskráning) býr listann til í skrefi 1 ÁN vitneskju um kostun; skref 2 (`sponsorMap`) má aðeins merkja línur sem eru þegar til, og netþjónninn staðfestir (heiti línu verður að passa + deila orðstofni með vörutegundinni — greip villu þar sem „nautahakk" var merkt). Notandi nefnir annað vörumerki (t.d. Santa Maria) → engin kostun. Kostuð vara alltaf merkt og „↺ almennt"-hnappur skiptir aftur í almenna vöru. Aðeins virkt þegar Kostaðar auglýsingar eru á. Framendi (`voice.js`, `ListView.jsx`, `index.css`) **þarf deploy**. Viðbótarvörur (tortillur, taco sósa — myndir fundnar á OFF) má bæta við síðar með einni línu hver.
  - **⚠️ GEMINI-LÍKÖN (7. okt):** Google lagði niður `gemini-2.5-flash-lite` (404 „no longer available"). Öll föll féllu á varalíkanið (2.5-flash) — virkuðu en hægar. `gemini-3.5-flash-lite` skrifaði brenglaða íslensku („rivinn ostur", „rifsrómur") → EKKI nota fyrir íslenskan texta. Gemini 3 krefst `thinkingConfig.thinkingLevel: 'minimal'` í stað `thinkingBudget: 0` (annars 400) — `genConfig(model, …)` sér um það í öllum föllum. **parse-voice:** `gemini-3.5-flash` → 2.5-flash (hrein íslenska, ~4 sek). **parse-receipt v17 + brand-insights v4: `['gemini-2.5-flash', 'gemini-3.5-flash']` — ✅ DEPLOYAÐ 7. okt.** Kvittun prófuð: 2,9 sek, rétt verslun/dags/samtala, CHEERIOS 570G GM → Cheerios, SPROUD ORIG 1L → Sproud, Egils Malt réttilega ekki parað. brand-insights: innskráningarkrafa staðfest (anon → 401); virknin óbreytt nema líkanalisti (sama 2.5-flash og áður) — staðfesta með því að opna mælaborðið.

- **★ CHEERIOS + CASHBACK-MERKI Á LISTA (6. okt 2026).** Nathan selur Cheerios (staðfest á nathan.is: 350 g, 570 g, Honey Nut — engar myndir þar). **Tryggðarvara (LIFANDI í DB):** Nathan → „Cheerios" +60 kr, leitarorð `cheerios` (nær líka Honey Nut), mynd af OFF (General Mills 350 g gulur pakki, strikamerki 0065633132818). **Kostuð tillaga (`sponsors.js`, þarf deploy):** ný EXTRA_SUGGEST-blokk, birtist við „morgunkorn/morgunkorni/cheerios/seríós/kornflex/múslí…" (prófað). **Cashback-merki á innkaupalista (`ListView` itemRow, þarf deploy):** hver vara á lista sem passar við tryggðarvöru fær grænt merki „🎁 +60 kr" / „🎁 15%" við hlið nafnsins (dofnar þegar hakað). Gildir um ALLAR tryggðarvörur (Nathan + Ölgerðin). Birtist aðeins þegar Verðlaunakerfi er á; kostaða tillagan aðeins þegar Kostaðar auglýsingar eru á. ✅ Staðfest á síma eftir að kveikt var á Verðlaunakerfi (`rewards_enabled` var false — það var orsökin þegar merkið sást ekki).
  - **Cashback-merki í leitarglugga (6. okt, þarf deploy):** kostaðar tillögur fá nú líka „🎁 +60 kr" (áður bara „Kostað · Nathan") → „morgunkorn" sýnir Cheerios með cashback. Vara sem er bæði kostuð og tryggðarvara birtist EINU sinni (kostuð lína + cashback-merki) í stað tvisvar.

- **★ NATHAN DEMO-GÖGN sett inn (lota 8, 2. okt 2026).** Til að sýna Nathan live á fundi.
  - **Tryggðarkerfi (Supabase, LIFANDI STRAX — enginn deploy):** nýtt `reward_brands`-vörumerki **Nathan** + 7 vörur í `reward_products`: Vaseline (15% ), Lucky Saint óáfengur bjór (60 kr), Oddbird óáfengt vín (80 kr), Sproud hafradrykkur (40 kr), A.C. Perchs te (10%), Nutella (50 kr), Knorr (30 kr). Leitarorð: vaseline / lucky+saint / oddbird / sproud / perchs / nutella / knorr. **Ölgerðin áfram inni (Mild Salsa, Ritz) → sýnir fjöl-vörumerkja torg.** ATH: `rewards_enabled` er sjálfgefið SLÖKKT — kveikja í admin (📊 Stjórnborð → Verðlaunakerfi) fyrir demo.
  - **Kostunar-hluti (`src/data/sponsors.js`, ÓÚTGEFIÐ — ÞARF DEPLOY):** Nathan bætt við: flokkahaus-strípur á `personalcare` (Vaseline ×2), `pantry` (Nutella, Knorr teningar), `dairy` (Sproud); óáfengir drykkir + te (Lucky Saint, Oddbird, A.C. Perchs) birtast sem kostaðar tillögur í leit (drykkjadeildin er Ölgerðar fyrir flokkahausinn). Endurskrifaði `sponsoredSuggest` í per-blokk leitarorð (var ein global BEVERAGE_TERMS). Gated af `ads_enabled` (sjálfgefið slökkt → kveikja í admin fyrir demo). Node-check hreint. **Demo-verð/leitarorð eru placeholder — fínstilla með réttum strimla-heitum fyrir fund.**
  - **Vörumyndir (2. okt):** 6 af 7 reward-vörum fengu alvöru mynd — Vaseline + Knorr af nathan.is (`GetImage.ashx?...image=/Files/Uploads/<kóði>.png|jpg`, kóðar 340175/304051), Nutella/Sproud/Lucky Saint/Oddbird af Open Food Facts (search.openfoodfacts.org endapunktinn — search.pl var niðri/throttlað). **A.C. Perchs te** fann enga mynd (ekki á OFF, engin mynd á nathan.is). reward_products.image_url LIFANDI í DB. Sömu slóðir settar í `sponsors.js` (kostunar-vörur) — bíður deploy. ATH myndir eru hotlinkaðar (nathan.is + OFF) — fyrir varanlega notkun betra að hlaða niður í `public/`.

- **Hóp-/vinnustofu-eining (workspace) fyrir vinnustaði/húsfélög/félög.** Í dag er „hópur" = deildur listi (list_members). Vantar: ein hóp-eining með föstum meðlimalista + hlutverk (admin/meðlimur) sem á MARGA lista (svo húsfélag deili ekki hverjum lista fyrir sig). **ÁKVÖRÐUN (lota 7): geymt — annar markaður (B2B/teymi) en neytenda-heimili. Stefna: klára neytendavöruna fyrst, sanna retention; EF Tossalisti nær flugi, gera B2B-útgáfu sem sérvöru ofan á sama gagnalíkani.** V1-skissa ef/þegar: `workspaces` + `workspace_members` (admin/meðlimur) + valkvæður `workspace_id` á `lists` + svæða-skiptir í hausnum; halda list_members fyrir stök óformleg deiling; sleppa fínkornóttum réttindum fyrst (allir meðlimir sjá alla lista svæðisins).
- **Vöruafbrigði / einingar (Pepsi 0,5L / 2L / 300ml).** Í dag: frjáls magn+eining reitur á lista, og hver strikamerkt stærð er sín eigin vara. Vantar skipulagt afbrigða-líkan (ein vara → margar stærðir) — verðmætt fyrir (a) verðsamanburð per einingu í bókhaldi og (b) tilteknar SKU-ur í retail-media/kostuðum vörum.
- **Fleiri SEO-lendingarsíður** (lota 7n framhald): matarsóun, vikumatseðill, sumarbústaðalisti, skólabyrjun, grillveisla — hver sniðmát/leitarorð = ný innkomuleið. Tengja `innkaupalisti.is` lén.
- **Vörumerki „Gríptu" fyrir verðlaunakerfið (lota 7t).** „Gríptu" = beinþýðing á Fetch (grípa/sækja); virkar í herferðum („Gríptu Malt", „Gríptu cashback"). Notandi kaupir `griptu.is`. **ÁKVÖRÐUN:** keyra Gríptu sem vörumerkt PRÓGRAMM inni í Tossalista (ekki sér app) — eins og Starbucks Rewards; `griptu.is` = opinber tilboða-/herferðarsíða (sýnir tímabundin tilboð sem vörumerki fjármagna, dregur í appið + söluatriði fyrir Óla). Cashback-flipi heitir „Gríptu". **Heildar-rebrand (Tossalisti→Gríptu): GEYMT** — nafnið er sterkt/sveigjanlegt (gríptu listann/verkefnið/tilboðið) og gæti orðið regnhlíf, EN ekki ákveða í flýti fyrir fund (tapar SEO/nafna-equity, endurgera SEO-síður/deck). Tryggja nafnið → meðvituð ákvörðun síðar með köldum haus. Kynna verðlaun sem „Gríptu" í Óla-deckinu.
- **Tryggðar-/cashback-kerfi fyrir heildsala (Fetch-módel) — STÓR HUGMYND (lota 7o).** Notandi skannar kvittanir → appið þekkir vörur tiltekins heildsala (t.d. Ölgerðin: Egils/Pepsi/Collab) → safnar punktum/cashback/vöruinneign sem HEILDSALINN fjármagnar → leysir út. Kvittun = sönnun á kaupum. **Af hverju sterkt:** (1) samræmir hagsmuni heildsala (magn + vörumerkja-tryggð, EKKI verð → passar channel-conflict línuna), (2) fyrsta-aðila staðfest kaupgögn, (3) mælanlegt (borga fyrir raunveruleg kaup, ekki birtingar), (4) tryggð sem fylgir kaupanda ÞVERT á verslanir — heildsalinn ræður ekki hilluplássinu en getur verðlaunað kaupandann beint (styrkir Óla-pitch STÓRLEGA: „ekki bara auglýsing heldur tryggðarkerfi"), (5) **„fáðu cashback á matarinnkaup" er miklu sterkari growth-krókur en „fylgstu með útgjöldum" → gæti leyst vaxtarvandann sjálfan** (Fetch óx á þessu). **Áskoranir (raunverulegar):** kvittanasvik/tvítekning (þarf dedup+þak+validation — dedup byrjað), nákvæm vöru-/SKU-þekking úr OCR, útgreiðslu-vélræn (inneign/gjafabréf/millifærsla) + bókhald/skattur + skilmálar, og þarf fyrsta fjármagnaða heildsalann (en Ölgerðar-áhugi til staðar). **Sequencing:** byggja þegar samstarfsaðili er kominn; hanna kvittana-þekkingu í átt að þessu núna. Tengist cashback-lið í tekjumódeli. **FJÖL-HEILDSALA MARKAÐSTORG (endastöðin):** ekki eitt vörumerki heldur mörg — tvíhliða netáhrif (fleiri vörumerki → sterkari krókur fyrir notendur → fleiri notendur → meira aðlaðandi fyrir vörumerki). Þú ert hlutlaust torg (Ölgerðin OG Vífilfell OG matvælaframleiðendur — samkeppnisvörumerki mega búa saman, kaupandinn velur). Hanna **vörumerkja-óháð frá byrjun** (tafla af þátttöku-vörumerkjum + vörum + verðlaunareglum → nýr heildsali = gagnainnsláttur, ekki nýr kóði; sama innviði og auglýsinga-CMS). Bootstrap: LANDA einum akkeris-aðila (Ölgerðin) fyrst → sanna → nota sem case study fyrir næsta. Hver heildsali = BD-samband + samningur + fjármögnun (viðskiptavinna, ekki bara tækni). **TODO: gera Óla-tillögu** (pilot með Ölgerðina sem akkeris-aðila + stærri torg-sýn). Skoða: (1) freemium/premium eða borga-per-skann, (2) **retail media / kostaðar innkaupa-tillögur** — sterkasta náttúrulega leiðin, þegar sáð (Ölgerðin/„kostað"), samhengis-ríkt af því þetta er innkaupa-app, (3) **cashback/afsláttarsamstarf** (Fetch-módel — kvittun staðfestir kaup → vörumerki borga, notandi fær cashback), (4) samansafnað nafnlaust kaupgagn (verðmætt EN persónuvernd/GDPR-jarðsprengja, aðeins opt-in), (5) fjármála-tilvísanir síðar, (6) B2B/leyfa OCR-vélina. **Kjarna-spenna: privacy-first vs gagna-monetization — velja lane.** Ráðlegging: leiða með #2 + #3 + létt #1. Næsta skref: tekjumódel-skissa (fríir vs premium fídusar) + privacy-pósitionering sem leyfir retail media + cashback án trausts-brots.
- **Alvöru desktop-útgáfa — nota breiddina fyrir alltaf-opna listavalmynd (framtíð).** ÁKVÖRÐUN (lota 7v): fyrsta responsive-tilraunin víkkaði appið í 1200px með fjöl-dálka útliti (heimaskjár 2-dálka, listar 3-dálka, vikuplan 7-daga rúða, admin 2-dálka). Notandi: **of breitt/ruglandi fyrir lista** — listar eiga að vera í EINUM dálki. Bakkað: desktop er núna einn hóflega breiður dálkur (~640px, `@media min-width:900px` í index.css), engin fjöl-dálka rúða. **Rétta stefnan þegar desktop er þróað almennilega:** nota skjábreiddina í **alltaf-opna listavalmynd (ListsPanel sem fasta hliðarslá vinstra megin)** + aðal-innihald (listinn) í hóflegum dálki hægra megin — eins og tölvupóstforrit / Todoist / Krónu-appið. Þá er breiddin nýtt án þess að teygja listana sjálfa. Vikuplan-dagatalsrúðan (7 dagar) var flott hugmynd og má taka aftur inn í þeirri útfærslu. Geymt þar til við tökum desktop-útgáfuna markvisst.
- **Kvittana-þekking / leitarorða-nám fyrir verðlaunavörur (lota 7u) — í vinnslu.** Kjarnavandi: sama vara er skráð ólíkt á strimlum („Ritz Saltkex" á Krónu vs „Ritz kex" annars staðar) og Open Food Facts gefur ENSK heiti sem passa ekki íslenska strimla. **Gert:** (1) normalisering beggja hliða, (2) match krefst allra leitarorða (nákvæmt) en uppgötvun í leit er frjálsleg (á heiti), (3) sjálfvirk leitarorð sleppa stærðum (200g/330ml), (4) **leitarorða-tillögur úr raunverulegum kvittanalínum** — við skráningu birtast kubbar með línum úr eigin (+deildum) kvittunum, smellur setur þær sem leitarorð. **Næstu skref:** (a) **þvert-á-notendur nám** — nafnlaus samantekt á kvittanalínum ALLRA notenda (SECURITY DEFINER fall eða aggregað tafla, GDPR-öruggt) svo tillögurnar batni með hverjum skönnuðum strimli óháð hver skannaði; (b) **alias-líkan** — geyma mörg strimla-af­brigði per vöru með OR-merkingu (í dag er einn AND-listi), svo ein vara nái yfir margar búðir samtímis án þess að tapa nákvæmni; (c) **sjálfvirkt nám við skönnun** — ef lína er nálægt skráðri vöru, bjóða „þetta er X?" og geyma sem alias (eins og flokkunar-námið); (d) **bootstrap:** fara í nokkrar búðir og kaupa vörurnar sem á að setja í kerfið til að fanga hvernig þær líta út á strimlum hverrar keðju (Krónan/Bónus/Nettó/Hagkaup) — eða fá strimla-/POS-heiti beint frá samstarfsaðila (Ölgerðin). Söluatriði fyrir Óla: „kerfið lærir hvernig hver verslun skráir vöruna — verður nákvæmara með hverjum notanda."
- **griptu.is: herferðir sjálfvirkt úr gagnagrunni (valkvætt, síðar).** Í stað þess að tengja ALLAN vörulistann úr tryggðarkerfinu við opinberu síðuna (óæskilegt — keppinautar sæju allan tilboðapakkann + upphæðir; Fetch gerir þetta ekki, heldur vörulista inni í appi): láta AÐEINS tímabundnar herferðir (`reward_offers`) streyma sjálfkrafa í „Tilboð í gangi" á griptu.is (les public-readable töflu við opnun, eins og artifact). Þá uppfærast herferðir án HTML-breytinga en allur listinn afhjúpast ekki. ÁKVÖRÐUN: fullur vörulisti á heima inni í appinu (þegar til: „Vörur sem gefa cashback" í RewardsView fyrir innskráða). griptu.is er markaðs-/app-sóknarsíða. Ekki áríðandi.
- **Stig/credit fyrir HVERJA skannaða kvittun (Fetch-mekaník) — virkjunar-krókur, síðar.** Í Fetch fá notendur stig/„credit" fyrir sérhverja kvittun sem þeir skanna — óháð því hvort vörumerki-cashback sé á vörunum. Þetta er lykil-virkjunardrif: gerir það þess virði að skanna ALLTAF (ekki bara þegar tilboð er í gangi), byggir vana og heldur fólki inni. Útfærsla: lítill fastur stiga-/punktabónus per kvittun (t.d. „grípur" eða stig sem safnast í sama earnings-ledger, aðskilin frá vörumerkja-cashback), með þaki/andsvikavörnum (fingrafar+dedup er þegar til), og útleysing í sama kerfi (gjafabréf/inneign). Tengist gamification sem er þegar í appinu (stig, borð, streaks) — mætti sameina: kvittanaskönnun gefur heimilis-stig OG Gríptu-credit. Kostnaður: sjálf-fjármagnað í byrjun (lítið) eða fjármagnað af samstarfsaðilum sem „velkomið"-bónus. Skoða þegar notendafjöldi og fjármögnun leyfa; frábært til að keyra vöxt (Fetch óx á þessu).
- **Innlestur á vörulista samstarfsaðila (Ölgerðin o.fl.) — síðar.** Í stað þess að treysta á Open Food Facts (notenda-skráð, oft ensk heiti, misjöfn þekja á íslenskum vörum): fá vörugögn beint frá heildsala/vörumerki. Tvær leiðir: (1) **skráar-innlestur** — Excel/CSV með strikamerki, vöruheiti, stærð, myndaslóð (eða myndir í zip) → fjölda-innlestur í `reward_products`/vörulista í einu; einfaldast og áreiðanlegast fyrir pilot. (2) **API-tenging** — ef samstarfsaðili er með vöru-API, regluleg sjálfvirk samstilling. Ávinningur: rétt íslensk heiti + opinberar myndir án handvirkrar skráningar; sterkt söluatriði („gefðu mér vörulistann ykkar og allar vörurnar eru komnar inn á mínútum"). Ath: strikamerki+opinbert heiti leysa EKKI að fullu kvittana-match (kassakerfi skrifa öðruvísi, t.d. „Egils App. 33cl") — best ef fæst líka POS-/kassaheiti, annars halda kvittana-náminu ofan á. Byrja á #1 þegar Ölgerðin réttir listann.
- **Bókhalds-fleygur fyrir útlönd + samkeppni.** Sjá `samkeppni-bokhald.md`. Lykilatriði: risarnir (YNAB/Monarch/Rocket Money) gera EKKI línuliði → glufa raunveruleg, EN **Yomio** er sterkur (línuliðir + fjölskyldu-deiling + AI + 50 lönd + 85k umsagnir). Raunverulegur varnarmúr Tally = **heildar-heimilis-OS** (listar + verk + krakka-gamification + bókhald), sem ekkert hreint kvittana-app hefur. Fleygur: leiða með bókhaldi sem krók, aðgreina á samþættingu (verk→verðlaun→útgjöld) + barnafjölskyldum / einum vel-staðfærðum markaði.
- **Alþjóðleg útrás — skoða SÍÐAR.** Ákvörðun: einbeita okkur að Íslandi fyrst (lítill, hraður prófunarvöllur; sanna retention + orðspor). Þegar/ef við skoðum útrás: gera alvöru samkeppnis- og markaðsgreiningu (keppinautar: Cozi, Bring!, AnyList, Splitwise, Greenlight, OurHome; verðlagning; glufur), velja EINN skarpan fleyg (t.d. krakka-verk+verðlaun eða „kvittun→flokkað bókhald" galdurinn) og einn enskumælandi brúarhaus, og staðfæra kvittana-/vörugögn per markað.
- **Channel conflict — verðgagnsæi vs. samstarf við verslun/heildsala (lota 7j).** Áhætta: ef Tossalisti birtir þvert-á-verslanir verðsamanburð gæti það ýtt undir samkeppni → lægra verð → fælt heildsala/verslanir frá samstarfi. Aðgreining: (a) **persónulegt bókhald** (þín eigin eyðsla úr þínum kvittunum) ógnar engum; (b) **retail-media/kynning** (Ölgerðin borgar fyrir sýnileika, EKKI verð) samræmir hagsmuni heildsala við okkar — bandamaður; (c) **opinber verðsamanburður** = neytenda-talsmanns-hlutverk, stillir okkur á móti versluninni. Stefna: leiða með (b)+persónulegu (a); meðhöndla (c) sem sérstaka, meðvitaða seinni ákvörðun (flytur okkur hinum megin við borðið). Fordæmi á Íslandi: ASÍ-verðlagseftirlit + Neytendasamtök birta verðsamanburð. Óla-skilaboð: „kynning, ekki verð".
- **Bókhald V2:** „hver borgaði hvað" + skuldajöfnun (deildir hópar/ferðalög/veislur). Síðar: ójöfn/sérsniðin skipting.
- **Stjórnenda-skilaboð** (messages-tafla) svo hægt sé að senda skilaboð á notendur úr stjórnborði.
- **Tölvupóst-kerfi (re-engagement + skilaboð).** Senda notendum tölvupóst — t.d. vikulegan sunnudags-hvata „skipuleggðu vikuna", virkjunar-póst, eða stjórnenda-skilaboð. **Forsendur áður en byggt:** (1) staðfesta `tossalisti.is` lén (SPF/DKIM), (2) Resend (eða álíka) API-lykill sem edge-function secret. Útfærsla = sama mynstur og áminningakerfið: edge-fall `send-emails` + pg_cron, les notendur+stillingar, sendir í gegnum Resend. Þarf líka afskráningar-hlekk (CAN-SPAM/GDPR) + email-stillingu í notendaprófíl (opt-out). ÁKVÖRÐUN (lota 7l): geymt þar til lén+Resend eru klár; nota push í millitíðinni. **UPPFÆRT (lota 7w): FYRRI FORSENDA ER KOMIN.** `tossalisti.is` er nú staðfest lén á Google Workspace: MX (`smtp.google.com`, pri 1) og SPF (`v=spf1 include:_spf.google.com ~all`) komin í Netlify DNS; pósthólf `sverrir@tossalisti.is` + alias `tossalisti@tossalisti.is` virk. **Eftir:** (a) DKIM (Admin → Apps → Gmail → Authenticate email → færsla á `google._domainkey`) og DMARC (`_dmarc`) — mikilvægt svo póstur lendi ekki í ruslpósti; (b) Resend API-lykill. **RÁÐLEGGING:** nota **sér undirlén fyrir app-pósta** (t.d. `send.tossalisti.is`) svo markaðs-/kerfispóstar hafi ekki áhrif á orðspor aðalpóstsins — þá bætist Resend-DKIM/SPF á undirlénið, ekki rótina. Í millitíðinni: handvirkur BCC-póstur úr Gmail dugar (gert í lotu 7w — 22 notendur, kvittanaskönnunar-kynning). Það skalar ekki — byggja Resend-flæðið áður en notendur verða >100.
- **Deila-tákn á hverja röð í ListsPanel** (til viðbótar við gyllta deila-hnappinn í hausnum, lota 7c) — gera deilingu enn sýnilegri í listayfirlitinu.
- **Auglýsinga-/kostunar-stjórnkerfi (CMS) fyrir admin.** Í dag eru auglýsingar (`data/ads.js`) og kostaðar vörur/flokkar (`data/sponsors.js`) HARÐKÓÐAÐAR; rofinn (lota 7e) kveikir/slekkur en ekki hægt að bæta við/breyta úr appinu. Síðar: stjórnborðs-viðmót til að stofna vörumerki, hlaða upp pakkamyndum, velja kostaðan flokk, setja borða-texta/hlekki, og telja birtingar/smelli — geymt í Supabase. ÁKVÖRÐUN (lota 7e): ekki byggja fyrr en fyrsti kostandinn er staðfestur; demo-gögn (Ölgerðin) duga fyrir Óla-fund.
- **Notenda-sniðmát („vista sem sniðmát").** Leyfa notendum að vista eigin lista sem sniðmát (nefna, endurnota, jafnvel deila). ÁKVÖRÐUN (lota 7h): geymt — „afrita lista" (onDuplicate) leysir ~80% af þörfinni nú þegar. Innbyggðu sniðmátin útvíkkuð í staðinn (útilega → ~74 atriði úr REI-lista, lota 7h). Byggja fullt kerfi síðar ef eftirspurn.
- **Fyllri persónuverndarsíða + hlekkur** úr samþykkis-skjánum (lota 7d) — formleg persónuverndarstefna (GDPR: réttindi, gagnaeyðing, niðurhal gagna, tengiliður) og hlekkur neðst í ConsentNotice + í stillingum.

## ÓGERT — næstu skref
1. **DEPLOY** óútkeyrða kóðann (allt að ofan — lota 1 + 2). `git add -A` + commit + push. Netlify byggir. Athugið: `node_modules` á þinni Windows-vél er rétt, svo `npm run build` virkar þar.
2. **SEO + lén** — tengja `innkaupalisti.is` í Netlify sem 301-tilvísun á tossalisti.is; bæta meta/Open Graph-merkjum + sitemap/robots í `index.html`; Google Search Console.
3. **Daglegt virkni-yfirlit** — skedúlera sjálfvirkt yfirlit úr Supabase (innskráningar, verk kláruð, útgjöld o.fl.). Ekki enn virkt.
4. **Smávilla að skoða:** tvöfaldur sjálfgefinn „Vikuinnkaup"-listi getur orðið til við fyrstu innskráningu (race í `reload()` auto-create).
5. **PRÓFA kvittanalestur-hraða (eftir deploy).** Búið að laga: þrálátur Tesseract-worker (`receipt.js`) svo íslenski málgangurinn sækist/hlaðist aðeins einu sinni í stað þess að endur-hlaðast í hvert skipti; „fyrsta skipti"-skilaboð sýnast nú aðeins raunverulega fyrsta sinni (localStorage-flagg). **Verkefni: skanna tvær kvittanir í röð og staðfesta að sú seinni sé áberandi hraðari og án skilaboða.** EF seinni er enn jafn hæg → grafa dýpra hvort flöskuhálsinn sé myndvinnslan (`preprocess`) eða vision-hlutinn (`parseReceiptVision`), ekki OCR-uppsetningin.

## Umhverfis-athugasemd
Í þessari lotu varð Linux-vinnuumhverfi Cowork óstöðugt (skemmt git-index, hluta-samstilling, npm lokað, rangt `node_modules`), svo ekki tókst að byggja/deploya úr Cowork. Allar **skráabreytingar eru samt réttar og vistaðar** á vélinni. Öruggast að keyra deploy á eigin vél, eða prófa ferskt Cowork-umhverfi (Netlify byggir við push svo `git push` einn dugar ef git virkar).

## Deploy-skipanir
```
cd C:\Users\sigur\Documents\korfan
npm run build
git add -A
git commit -m "Krakka-profilar, mynd/takn a verk, utgjold eftir verslun, kvittun ur valmynd, Utgjold-nafn, mynda-toggle, laga Bua til takka"
git push
```

## Eftir deploy — prófa (game-væðing)
- Klára verk → konfetti + hljóð + „+X stig". Safna nógu til að krossa borð → stærri fögnuður + „Nýtt borð".
- Smella á krakka í stigatöflu → prófíl með level-stiku, röð 🔥, merkjum (læst/unnin), buddu.
- 🎁 Verðlaun (foreldri) → búa til umbun → leysa út í prófíl → budda lækkar, stigatafla óbreytt.
- Áskorun vikunnar: stigamarkmið fyllist eftir því sem verk klárast; ✏️ til að breyta markmiði.

## Eftir deploy — prófa (lota 1)
- Stofna krakka með mynd → úthluta skema-verki á hann → klára → sjá hann efst í stigatöflu með andlit.
- Tákn/mynd á verk birtist stórt á verkröð.
- Útgjöld-flipi: sundurliðun eftir verslun.
- Listavalmynd: „🧾 Skrá kvittun" virkar.
- Innkaupalisti: „🖼️ Fela/Sýna" felur/sýnir myndir.
- Nýr listi: „Búa til" takkinn situr rétt í rammanum.

## Svikavörn: stig af því sem gervigreindin las (18. okt 2026)
- parse-receipt v22 vistar lesturinn í `receipt_scans` (service role) og skilar `scan_id`.
- Framendi sendir `scan_id` með kaupum. `award_purchase` reiknar stig EINGÖNGU af `receipt_scans.items`, ekki af línum sem notandi breytir eða bætir við.
- Engin skönnun → `no_scan` (0 stig). Sama skönnun tvisvar → `duplicate`.
- Prófað í SQL: fölsuð "10x Cheerios" lína hunsuð, aðeins 2 stk talin.

## Vika 0 fyrir prufuhóp — 4 kjarnalagfæringar (18. okt 2026)
1. **award_purchase**: herferð í bið/útrunnin/fullnýtt slekkur ekki lengur á stigum — grunnstig vöru gilda þegar engin herferð er í gildi. `outside_campaign` aðeins þegar grunnstig eru 0 (t.d. Coke Zero). SQL-prófað: 2×Cheerios með herferð í bið = 720 stig.
2. **brand_dashboard**: k≥5 þvingað á netþjóni (p_min hunsað nema admin), aðeins samþykktar vörur telja, starfsfólk vörumerkis (brand_members) undanskilið, `by_chain` aðeins fyrir admin, engar tölur undir k. `brand_live_counts`: „í dag“ aðeins ≥5, „síðast“ = dagur. `reward_campaigns` lesist nú aðeins af vörumerki/admin; appið notar sýnina `reward_campaigns_public` (engin budget/þök).
3. **reward_products_guard**: aðeins leitarorð/strikamerki/vörumerki setja vöru í bið; nafn, stærð, mynd og stig breytast án þess að hún fari úr loftinu; höfnuð vara → breyting = send aftur. Mörk: stig ≤500/einingu, prósenta ≤50 (vörur og herferðir). Herferð með áunnin stig má ekki eyða. **Tilkynningar**: `notify_queue` + triggerar → edge-fall `notify-admin` (pg_cron kl. :07 hverja klst.) sendir admin samantekt (vörur í bið, útleysingarbeiðnir, skönnunarbilanir ≥15%), vörumerki fá samþykktar útleysingar, notandi fær samþykkt/hafnað/afhent. **Þarf RESEND_API_KEY í Edge Function secrets** (valkv. NOTIFY_FROM, ADMIN_EMAIL).
4. **Vistun kvittunar**: villur sýndar (net, útrunnin innskráning, vörulínur); mynd skylda fyrir skannaða kvittun (2 tilraunir, annars afturkallað); `award_purchase`-bilun → biðröð á tæki (`korfan.pendingAwards`) og `retryPendingAwards()` við ræsingu/forgrunn; viðvörun í yfirferð ef engin mynd / enginn lestur (0 stig).
- Admin: stigareitur vistar við blur (ekki hvert slag), eyðing vöru með staðfestingu, „kr“→„stig“ í tilboðum.
- Eftir fyrir prufuhóp: tæma test_users, hreinsa prufustig, nýr boðskóði (hámark ~12), nýskráningarflæði (staðfestingarpóstur), SW-endurhleðsla, ErrorBoundary á aðalskjái, eyða reikningi/sækja gögn.

## Vörn gegn tilbúningi í kvittanalestri (19. okt 2026) — parse-receipt v23
- Tilefni: óskýr mynd af Krónukvittun (skuggi) → Gemini bjó til trúverðuga kvittun (Kókómjólk, grísalundir…, allar línur tvisvar, VSK 1%) og hún var vistuð.
- Fyrirmæli: `legible`-reitur, „aldrei giska“, `discount_total`, magnlína tilheyrir vörunni beint fyrir ofan (líka tveggja lína heiti), „2stk“ í heiti = pakkastærð.
- Sannprófun: línur − afsláttur ≈ samtala (±1% / 20 kr) og VSK 5–25% af samtölu. Ef ekki: endurlestur með endurgjöf (munur í kr). Ef enn ólæsileg / VSK ómögulegur / >10% munur → `unreadable`, engar línur skilaðar, skönnun ekki vistuð, notandi beðinn að koma nær.
- `receipt_scans.verified` + `check`. `award_purchase`: óstaðfest skönnun → aðeins kvittanastig, `reason: 'unverified'`.
- Framendi: `failed: 'blurry'` skilaboð; summuviðvörun í yfirferð; viðvörun um að óstaðfest skönnun gefi ekki vörustig.

## Myndgæði og kvittananúmer (19. okt 2026) — parse-receipt v25
- Orsök versnandi lesturs: lifandi myndataka (18. okt 11:18) tók ramma úr myndbandi (~200 KB) í stað ljósmyndar (~2,3 MB), og receipt.js minnkaði svo í 1100 px breidd með JPEG 0,7.
- CameraCapture: Chrome/Android tekur ALVÖRU ljósmynd (ImageCapture.takePhoto, ~2560 px, samfelldur fókus), snýr ef þarf, skalar í 2400 px langhlið, JPEG 0,86. iPhone: hæsta upplausn straumsins (biður um 4K). Leiðbeining á skjá („Komdu nær…“).
- receipt.js: mynd úr myndatöku send beint (ekki minnkuð aftur); myndasafn 1600 px breidd, JPEG 0,8. `scan_events.capture` = photo-WxH / frame-WxH / file.
- VSK ekki lengur höfnunarástæða ef summa stemmir (mislesinn VSK → null).
- Kvittananúmer: Gemini beðinn um „Kvitt“-númer frekar en „Færsla“; staðlað í síðustu 8 tölustafi (hrátt í `receipt_scans.receipt_no_raw`).

## Blönduð myndataka + langar kvittanir (20. okt 2026) — parse-receipt v26
- Myndavél símans (file input, capture) er aftur aðalleið: bestu gæðin (multi-frame, skerping, fókus). Merki `korfan.scanPending` sett áður en hún opnast; ef appið ræsist aftur með merkið (síminn slökkti á vafranum) → `korfan.camMode='live'` varanlega + skilaboð. Notandi getur líka skipt handvirkt (hlekkur undir hnöppum).
- Myndasafn hefur nú sér input án `capture` (áður opnaði „Velja mynd úr myndasafni“ myndavélina á Android).
- Upplausn: stök mynd úr myndavél símans afkóðuð í 2400 px breidd (1600 á símum með deviceMemory < 4), JPEG 0,85.
- Löng kvittun í hlutum: 2–4 myndir, allar í EITT Gemini-kall (`images: [...]`) með fyrirmælum um skörun; geymslumynd = hlutar staflaðir (900 px). Boðið eftir 'blurry' eða óstaðfestan lestur. `scan_events.capture` = `multiN-…`.
- Vikmörk summu hert: 0,2% (lágmark 5 kr). maxOutputTokens 8192.

## Þegar Gemini liggur niðri (20. okt 2026) — parse-receipt v27, notify-admin v2
- Tilefni: Google krafðist fyrirframgreiðslu (prepay) → 402 á öll köll frá 13:27; appið féll á Tesseract (rusl, engin stig) og mælingar sögðu „ok“. Lagað með prepay-inneign. Gemini-kostnaður 1.–20. okt: $0,99.
- parse-receipt: ef öll líkön bregðast → `{ai_down:true}` + röð í `notify_queue` (kind `ai_down`, mest 1 á 2 klst) + tafarlaust kall á notify-admin.
- notify-admin: rauður kafli „Kvittanalesturinn liggur niðri“ með villukóða og skýringu (402/429/5xx).
- receipt.js: ai_down → `failed:'ai_down'`, engin Tesseract-varaleið, engin endurtekning. Mæling: `ai_down`, `ocr_fallback` teljast bilanir.
- ReceiptScanner: skýr skilaboð + „Reyna aftur með sömu mynd“ (líka við netvillu).

## Á dagskrá — klára síðar (skráð 4. nóv 2026)
**Fundur:** Óli í Ölgerðinni, föstudaginn 6. nóvember 2026.

**Leitarvélar (SEO)** — tossalisti.is finnst ekki á Google í dag:
1. Google Search Console: staðfesta tossalisti.is (TXT hjá ISNIC), senda inn sitemap, biðja um skráningu forsíðu + innkaupalisti.html. (Sverrir, Claude leiðir í vafra)
2. Forsíða: raunverulegur texti í index.html (fyrirsögn, lýsing, tenglar), Schema.org SoftwareApplication, og:-merki. (Claude)
3. Tengja efnissíður saman og frá forsíðu — þær eru munaðarlausar í dag. (Claude)
4. Lengja innkaupalisti.html (algengar spurningar, prentvænn listi, ráð) + ný síða: jólainnkaupalisti. Bæta lastmod í sitemap. (Claude)
5. Utanaðkomandi tenglar: Facebook-síða, íslenskir sparnaðar-/heimilishópar, samstarfsaðilar. (Sverrir)
6. innkaupalisti.is → 301 á tossalisti.is/innkaupalisti.html: reglan komin í netlify.toml; eftir að bæta léninu við sem domain alias í Netlify og setja DNS hjá ISNIC. (Sverrir)

**Annað sem bíður:**
- RESEND_API_KEY í Supabase secrets (tilkynningar fara ekki út án hans; prófunarpóstur bíður í notify_queue).
- Netfangalisti í stað boðskóða fyrir prufuhóp; slökkva á NATHANTEST.
- Stigakerfi skv. pósti til Nathan: þröskuldur 1.000, Cheerios 50 stig; Excel-innlestur vörulista.
- Tæma test_users og hreinsa prufustig fyrir prufuhóp.
- Eyða reikningi + persónuverndarstefna.

## Fundur með Óla, Ölgerðinni (6. nóv 2026) — niðurstöður
- Ölgerðin til í samstarf. „Ölgerðarhagkerfið“: sitja uppi með bíómiða og máltíðir (t.d. KFC) úr vöruskiptum → kjörin verðlaun, nánast enginn kostnaður fyrir þá.
- Hugmyndir að herferðum (GEYMT, ekki byrjað að smíða):
  - Skyndiherferð: kippa af Malt og Appelsín fyrir jólin → bíómiði, fyrstu 1.000.
  - Stimpilkort: 10 kvittanir með Ölgerðarvörum → KFC-máltíð (tillaga: 1 stimpill á dag).
  - Sama vél: kóðabanki + skilyrði + hámark + teljari; stig áfram fyrir aðra. Áætlun 4–6 dagar.
  - Sameiginlegur stigagjaldmiðill (Fetch-leið) lagður til hliðar — kallar á uppgjör milli aðila.
- Viðskiptamódel: heildsalar vilja EKKI eiga hlut, vilja vera með „úr ákveðinni fjarlægð“. Óli lagði til greiðslusamninga: auglýsingaborðar, kostaðar vörur og herferðir, samningar til nokkurra mánaða í senn.
- Eignarhlutur heildsala: GEYMT. Sverrir telur þá ekki vilja það — þeir færu óbeint í samkeppni við kúnna sína (smásalana). Gæti komið seinna. Viðskiptaáætlun ekki uppfærð að sinni.
- Óli: heildsalar greiða nú þegar fyrir framstillingar í búðum og í netverslunum → þekkt módel. Staðsetja kostaðar vörur/borða sem „framstillingu á innkaupalistanum“ og verðleggja í sama takti (tímabil, pláss).
- Óli kallaði markaðsstjóra Ölgerðarinnar inn á fundinn; Sverrir fór stuttlega yfir verkefnið með honum líka. Eftirfylgni á að fara til beggja.
- NIÐURSTAÐA: Ölgerðin vill fá tillögur að pilot fyrir prufuhóp. Þau leggja til bíómiða og máltíðir sem verðlaun. → Næsta skref: skrifa tillögu til Óla + markaðsstjóra.
- [ ] SVIKAKVITTANIR (á lista): biðstaða „í yfirferð“ fyrir grunsamlegar kvittanir í stað sjálfvirkrar læsingar; flögg (summa/VSK, sama mynd/kvittananúmer milli notenda, mynd af skjá/breytt, nýr aðgangur sem sækir strax, óvenju tíðar skannanir, kvittun nær eingöngu herferðarvara); lokun aðgangs aðeins eftir staðfest svik. Þarf fyrir herferðir með bíómiðum/máltíðum.
- [ ] Innlausn verðlauna (kóðabanki): fer eftir formi miða frá Ölgerðinni — stafrænir kóðar (best), QR af pappírsgjafabréfum, eða sótt í móttöku.
- [ ] Póstur til Óla + markaðsstjóra Ölgerðarinnar (tillaga að prufu + spurningar um form miða/innlausn). Sverrir vill taka hann saman „á eftir“.
- Hugmynd (Sverrir): veitingastaðir með lausa afkastagetu (t.d. rólegt í hádeginu) sem verðlaunaaðilar, paraðir við vörumerki. Dæmi: 10 Nathan-vörur eða 1.000 stig → 2 fyrir 1 í hádeginu. Krefst Gríptu-útgefinna QR-kóða + einfaldrar staðfestingarsíðu fyrir starfsfólk (litlir staðir hafa ekki kóðakerfi).
- Nathan & Olsen á Emmessís → ís/frystivara getur fylgt Nathan sem viðbótarflokkur (uppfært í sölu- og tekjuáætlun v2, 8. nóv).
- Eignatengsl (Sverrir, 8. nóv): Bera á Ölgerðina, Danól, Gæðabakstur og Kjarnavörur. → Samstæðusamningur við Beru mögulegur í 3–4 flokkum (drykkir, neytendavörur/Danól, brauð/Gæðabakstur, bakstursvörur/Kjarnavörur). Árekstrar: Danól vs Nathan í neytendavörum; Gæðabakstur vs Myllan í brauði. Uppfært í áætlun v2 (nýr flokkur: bakstursvörur/hnetur).

## Ákvörðun: app fyrir iOS og Android (8. nóv 2026)
- Ástæða: trúverðugleiki gagnvart samstarfsaðilum („appið kemur í verslanir í janúar“), push-tilkynningar fyrir herferðir, skjalaskanni, fyrsta upplifun nýrra notenda.
- Leið: Capacitor utan um núverandi vefapp + ML Kit / VisionKit skjalaskanni + push. Nafn: Tossalisti (Gríptu sem þáttur) — staðfesta.
- Áætlun: vika 46: Sverrir sækir um D-U-N-S, Apple Developer (fyrirtæki), Google Play. Lok nóv: Capacitor-pökkun + TestFlight/innri prófun sem samstarfsaðilar geta sett upp (sýnieintak). Des: lokuð prófun með prufuhópi (12 prófarar/14 dagar hjá Google). Jan 2027: í App Store og Google Play.
- Forgangur í nóv: herferðavél + svikavörn fyrst (þarf fyrir Ölgerðarprufu), pökkun samhliða. Apple-kröfur sem þarf hvort sem er: eyða reikningi, persónuverndarstefna.

## Prufuhópur eftir netfangi (8. nóv 2026)
- `pilot_emails` (admin-RLS) + `pilot_emails_add(text,note)` (margar í einu, sannar snið) + `pilot_emails_overview()` (skráð? kvittanir, stig, síðast virk). `is_pilot_member` tekur netfangalistann með; `my_pilot` skilar note sem label.
- Netfang má bæta við áður en notandi skráir sig — gengur sjálfkrafa í hópinn við skráningu.
- NATHANTEST gerður óvirkur; Eva og stjórinn settir á listann. Boðskóðar áfram til (faldir undir „details“) fyrir stærri hóp síðar.
- RewardsAdmin: „Prufuhópur eftir netfangi“ með textareit, merkingu, stöðulista og fjarlægja.

## Herferðavél: skyndiherferðir, stimpilkort, kóðaverðlaun (8. nóv 2026)
- Töflur: `reward_prizes` (verðlaun vörumerkis: bíómiði, máltíð; kind code/qr/manual), `prize_codes` (kóðabanki, einn kóði á notanda), `campaign_progress` (stimplar), `campaign_awards` (vinningar: pending_review/awarded/rejected).
- `reward_campaigns.kind`: points (óbreytt) | instant (kaup → verðlaun strax, `min_line_qty`, `max_redemptions`=hámark vinninga) | stamps (`stamps_required` kvittanir, 1 stimpill/dag). `per_user_limit`, `open_to_all` (líka utan prufuhóps), `description`.
- `apply_campaigns()` kallað úr `award_purchase` eftir pörun: grunsamleg kvittun (óstaðfest/flögg) → vinningur í `pending_review` (engin kóði fyrr en admin samþykkir); kóðar búnir → líka í bið. Notendur utan prufuhóps fá engin stig en geta unnið open_to_all herferðir.
- RPC: `my_campaigns`, `my_awards` (notandi), `brand_prizes`, `brand_add_codes` (vörumerki), `admin_awards`, `review_award` (admin: approve úthlutar kóða + póstur til notanda, reject losar kóða). `brand_campaigns` skilar kind/prize/vinningum/kóðum eftir.
- Framendi: BrandCampaigns (gerðarval, verðlaun, hámark, opin öllum), BrandPrizes (stofna verðlaun, líma kóða), GriptuTab (herferðir m. teljara/stimpilkorti, vinningar m. kóða + afrita), AwardsAdmin í Verðlaunakerfi, toast við vinning. notify-admin v4: award_review (admin), award_granted (notandi).
- SQL-prófað: kippa → bíómiði (BIO-1), 2. kvittun → stimpilkort fullt → BIO-2, per_user_limit stöðvar endurtekningu, teljari 999 eftir.
- EKKI prófað í vafra/síma. Svikaflögg umfram summu/flags (nýr aðgangur, tíðni, mynd af skjá) eru enn á lista (#52).
- 9. nóv: Stuttur póstur sendur til Óla + markaðsstjóra Ölgerðarinnar (vörur, vinningsskilyrði, form miða, tengiliður). Bíðum svars.

## Eigin kóðar + QR-staðfesting (9. nóv 2026)
- `brand_generate_codes(prize, n)`: Gríptu býr til einkvæma kóða GR-XXXX-XXXX (án 0/O/1/I). `brand_set_redeem_pin` (bcrypt). `reward_prizes.own_codes/redeem_pin/redeem_hint`.
- Opið (anon): `lookup_code(code)` → verðlaun, vörumerki, gildur/notaður/útrunninn (engin persónugögn); `redeem_code(code, pin)` → merkir notaðan, 5 rangar PIN-tilraunir/klst á kóða. `mark_my_code_used(award)` fyrir notanda.
- Staðfestingarsíða: `tossalisti.is/k/<kóði>` (CodeCheck.jsx, engin innskráning, PIN geymt í sessionStorage síma starfsmanns). robots: Disallow /k/.
- Appið: vinningur með eigin kóða sýnir QR (zxing BrowserQRCodeSvgWriter) + leiðbeiningu; notaður kóði grár.
- BrandPrizes: tveir hamir — „Líma inn kóða frá öðrum“ / „Gríptu býr til kóða“ (fjöldi, PIN, leiðbeining). Chip: QR + PIN / QR án PIN.
- SQL-prófað: 5 kóðar → PIN 1234 → rangt PIN hafnað → rétt PIN merkir notaðan → aftur = already_used.
- 9. nóv: Deploy staðfest (tossalisti.is/k/… virkar: „Kóðinn fannst ekki“). Fyrsta hleðsla rétt eftir push sýndi gömlu útgáfuna → SW-uppfærsla hert: reg.update() við forgrunn, reload við controllerchange (ekki við fyrstu uppsetningu), CACHE v4, aðeins /assets/ cache-first, annað network-first.

## Capacitor-app: grunnur í kóða (9. nóv 2026)
- `capacitor.config.json` (appId `is.tossalisti.app`, webDir dist, hostname tossalisti.is + https → sama origin og vefurinn, Supabase-lotur/djúptenglar ganga). `codemagic.yaml`: iOS → TestFlight við tag `ios-*`, Android → Play internal við tag `android-*`; lyklar aðeins í Codemagic-viðmóti. Leiðbeiningar í `APP-UPPSETNING.md`.
- `src/lib/native.js`: feature-detect brú (window.Capacitor, engin static import → vefbygging brotnar ekki án pakkanna): skjalaskanni (@capgo/capacitor-document-scanner: ML Kit/VisionKit, allt að 4 síður), push-tóki (APNs/FCM), appUrlOpen, backButton, splash/statusbar.
- ReceiptScanner: í appinu fer „Skanna“ og „Taka í hlutum“ í innfædda skjalaskannann. push.js: í appinu vistast tóki í push_subscriptions sem endpoint `apns:`/`fcm:` (send-reminders sleppir þeim — APNs/FCM-sending á lista). main.jsx: enginn SW í appinu.
- package.json skriptur: `app:install`, `app:init`, `app:assets`, `app:sync`, `app:ios`, `app:android` (keyrðar af Sverri — sandkassinn hefur ekki npm). Pakkar EKKI uppsettir enn.
- **Eyða reikningi** (krafa Apple/Google): `delete_my_account('EYÐA')` RPC (SQL-prófað m. gervinotanda í rollback: auth.users, profiles, push_subscriptions hreinsast; prize_codes með used_at halda notkun en assigned_to núllað). Appið eyðir kvittanamyndum úr storage fyrst (storage leyfir ekki SQL-delete). UI: Listarnir mínir → „Eyða reikningi“ (DeleteAccount.jsx), staðfesting við `/?eytt=1`.
- **Persónuverndarstefna**: `public/personuvernd.html` (tengd neðst í listapanel). Nefnir Supabase, Netlify, Resend, Google Gemini; k≥5 gagnvart vörumerkjum; 13 ára aldurstakmark; tossalisti@tossalisti.is.
- Næst (þarf Sverri): D-U-N-S → Apple Developer (fyrirtæki) → Google Play Console (12 prófendur/14 dagar) → Codemagic. Svo `npm run app:install && npm run app:init`, assets/icon.png 1024 + splash.png 2732, .well-known skrár fyrir djúptengla (Team ID, SHA-256), Supabase redirect URL `is.tossalisti.app://*`.
- Ekki búið: APNs/FCM-sending, .well-known, app-tákn/splash-skrár. Android til-baka notar backstack.js (history.back lokar glugga).

## Markaðsviðmið og samkeppnisárekstrar (9. nóv 2026)
- Friðjón (Steindal heildverslun, m.a. Red Bull): framstillingar í búðum kosta 200 þús.–1 m.kr. fyrir 3–4 vikna samning, auk þess sem nánast öll framlegð vörunnar fer í framstillinguna. Fyrsta raunverulega verðviðmiðið fyrir Gríptu-herferðir. Ákveðið að uppfæra EKKI tekjuáætlunina — „látum verkin tala“.
- **Steindal/Red Bull ekki í boði** meðan Ölgerðin er í samtali um drykkjaflokkinn: Steindal tók Red Bull-umboðið af Ölgerðinni. Samningur við Friðjón myndi stygga Ölgerðina. Varaleið ef Ölgerðin hafnar.
- Næstu samtöl: verðlaunaaðilar (bíó, einn veitingastaður með lausa hádegisgetu) og innanhússvinna fyrir 10 manna hóp (Nathan-vörulisti, tæma test_users, hreinsa prufugögn). Stóru flokkarnir (Myllan, SS, MS) bíða þar til prufan hefur sannað sig.
- Nathan-póstur: Sverrir sendir 9. nóv.

## Hugmyndalisti — seinna, ekki núna (9. nóv 2026)
- **Kortatenging við banka (Markaðstorg Landsbankans).** 9. nóv kynntu Landsbankinn og Reon „Brutto“ (brutto.is): rekstrarkerfi fyrir lítil fyrirtæki ofan á opnu bankakerfi Landsbankans — kort, reikningar, kvittun pöruð sjálfkrafa við kortafærslu, 4.990 kr./mán. Tossalisti gæti orðið sambærilegt fyrir heimili: kvittun pöruð við kortafærslu (bókhald hverfur fyrir notandann, nánast fullkomin svikavörn fyrir Gríptu — kvittun sem passar við raunfærslu er ekki fölsuð). Ákvörðun Sverris: koma núverandi kerfi í loftið fyrst. Þegar að því kemur: finna umsjónaraðila Markaðstorgsins hjá Landsbankanum; hitta Reon (ekki keppinautur, hafa farið í gegnum tenginguna).

## Nathan-prufa: vörur komnar inn (10. nóv 2026)
- Hildur Soffía Vignisdóttir tekur verkefnið hjá Nathan. Sendi 10 vörur m. strikamerkjum (neytendaeiningar): Cheerios, Cocoa Puffs, Pop Secret, Hellmann's majones, Isio4, Crawford's kremkex, Hobnobs Milk, Libero Up&Go 6, Tunnock's Caramel Wafer, Sun-Maid rúsínur. Gjafakarfa OK (hún spyr: ein eða fleiri → tillaga 5). Sverrir sendir tillögu að fundartíma.
- Allar 10 í `reward_products` undir Nathan, approved, 50 stig. Myndir úr Open Food Facts (CC-BY-SA) á 7; Isio4, Crawford's, Libero myndalausar (nathan.is náðist ekki úr sandkassa; Sverrir tekur myndir í búð / Hildur sendir). Leitarorð víð (libero, hellman, cheerios…) — þrengja eftir raunkvittunum.
- Cheerios lækkað 300 → 50. Herferðin „Nathan Prufa“ (Cheerios, til 17. nóv) er enn virk — yfirfara gildi/dagsetningar fyrir ræsingu.
- Thai Choice eytt. Coca-Cola Zero (ekki Nathan-vara) + „Cola“-herferð + 24 stigafærslur færð á nýtt óvirkt vörumerki „Prufugögn (innanhúss)“ → sést ekki lengur hjá Nathan. Hverfur alveg við hreinsun prufugagna.
- Þröskuldur enn 800 (pósturinn sagði 1.000) — óbreytt, bíður ákvörðunar.
- ZoomImg.jsx: smella á vörumynd/kvittanamynd í stjórnborði stækkar hana (BrandProducts, RewardsAdmin, AwardsAdmin). Þarf deploy.

## Fyrsti óþekkti ofurnotandinn (10. nóv 2026) — á bið
- helgaogbjarki@hotmail.com: kom af Google 13. okt, 12 kvittanir á 4 vikum (6 skannaðar 10. nóv í einni lotu), 8 verslanir (Bónus ×5, Prís, Kostur, Nettó, Hagkaup, Garðheimar, JYSK), 5 innkaupalistar, allar skannanir tókust. Deilir engum lista.
- Lærdómur: skannar í lotum (safnar í viku) → dagsmörkin 3 kvittanir/dag myndu stoppa hann; endurskoða fyrir ræsingu (t.d. mörk á kaupdag frekar en skönnunardag).
- ÁKVEÐIÐ en EKKI STRAX: bæta honum í prufuhóp (pilot_emails) og senda stuttan boðspóst með ósk um endurgjöf. Sverrir segir til hvenær.

## Markaðsefni: kvittanaskönnun + heimilisbókhald (10. nóv 2026)
- Mappa `markadsefni/`: myndaröð `tossalisti-kvittun-1/2/3.png` (1080×1350), stök mynd `tossalisti-kvittun-stok.png` (1080×1080), myndband `tossalisti-kvittun-bokhald.mp4` (1080×1920, 17 sek., án hljóðs), textar + handrit í `kvittanaskonnun-faerslur.md`.
- Búið til með Pillow + ffmpeg: `markadsefni/make.py` (myndir) og `video.py` (myndband; `python3 video.py út.mp4`, keyrt úr sömu möppu). Skjáir eru teiknaðir eftir hönnunarkerfinu, ekki skjáskot. Öll gögn sýnidæmi („Matvörubúðin“, 8.061 kr., 187.400 kr.).
- Ekki birt enn. Nýskráningarflæði ætti að laga áður en greitt er fyrir dreifingu.

## Kostaðar tillögur fyrir Nathan-prufuna + vörumyndir (10. nóv 2026) — ÞARF DEPLOY
- `src/data/sponsors.js`: almennt heiti → Nathan-vara. bleyjur/bleiur→Libero, rúsínur→Sun-Maid, matarolía/olía→Isio4, majónes→Hellmann's, popp→Pop Secret, kex→Hobnobs+Crawford's+Tunnock's, morgunkorn→Cheerios+Cocoa Puffs (taco→Old El Paso var fyrir). Allar með `generic` → raddstýring má skipta almenna heitinu út.
- Nýtt: hugtak með „=" fremst passar aðeins við heilt orð (`termMatch`): „kex" hittir ekki „hrökkkex", „olía" ekki „ólífuolía", „krem" (Vaseline) ekki „kremkex". Prófað í node.
- Vörumyndir frá Sverri (af nathan.is o.fl.) í `public/vorur/` (webp/jpg, 22–69 KB): libero, isio4, crawfords-kremkex, hellmanns, pop-secret, hobnobs, sun-maid. `reward_products.image_url` vísar á `https://tossalisti.is/vorur/…` → myndirnar birtast EKKI fyrr en eftir deploy. Cheerios, Cocoa Puffs, Tunnock's enn með Open Food Facts-myndir.
- Sun-Maid myndin er með arabískum texta (Mið-Austurlandapakkning) — skipta út fyrir íslenska/evrópska pakkamynd.
- `ads_enabled` er true (kostaðar tillögur sýnilegar öllum notendum, ekki bara prufuhópi).

## „Aðeins þessi stærð“ á Gríptu-vörum (10. nóv 2026) — DB lifandi, framendi þarf deploy
- `reward_products.size_strict` (default false). `size_tokens(text)` les þyngd/rúmmál (g, gr, kg, ml, cl, dl, l, ltr, lítri; komma eða punktur) → grömm/ml. `size_ok(lína, stærð)`: satt ef varan hefur enga þyngd/rúmmál, EÐA línan sýnir enga sambærilega stærð, EÐA stærðin passar ±3%. Stykkjafjöldi ekki borinn saman.
- `award_purchase` (báðar leiðir: AI-pörun `reward_product_id` og leitarorð) krefst nú `not size_strict or size_ok(it.name, size)`. SQL-prófað á 17 dæmum (CHEERIOS 570G ✓, 375 GR ✗, án stærðar ✓, 0,57 kg ✓, Honey Nut 400g ✗, ISIO4 500ML ✗, Pop Secret 540G vs 544 g ✓ …).
- Kveikt á öllum 10 Nathan-vörum. RewardsAdmin: gátreitur „aðeins <stærð>“; BrandProducts sýnir „(aðeins þessi stærð)“.
- TAKMARKANIR: (a) kvittun án stærðar gefur stig óháð raunstærð; (b) afbrigði í sömu stærð (t.d. annað bragð) greinast ekki — þarf útilokunarorð síðar; (c) `brand_dashboard` og „+stig“-merki á innkaupalista nota enn aðeins leitarorð, ekki stærð.
- Herferðin „Nathan Prufa“ (Cheerios 300 stig, prufa frá okt) gerð óvirk → Cheerios sýnir nú 50 stig.
- ListView: lína án myndar notar mynd Gríptu-vörunnar ef heitið passar (Cocoa Puffs).

## Gríptu af heimaskjá með listavali (10. nóv 2026) — ÞARF DEPLOY, óprófað í vafra
- HomeView: nýr hnappur „Gríptu vörur og herferðir“ (aðeins `rewardsEnabled && pilot.member`, sama skilyrði og Gríptu-flipinn).
- `GriptuHome.jsx`: heilskjár með sama efni og flipinn (GriptuTab) + val á innkaupalista efst (sjálfgefið síðast opni innkaupalistinn, annars sá fyrsti; einn listi → engin valmynd). `griptuHomeAdd` setur vöru á valinn lista án þess að yfirgefa heimaskjá; „Á listanum“ miðast við valinn lista. Skanna-hnappurinn tengir kvittun við valinn lista.
- GriptuOffers sendir nú mynd vörunnar með (`onAdd(name, image_url)`) → lína á lista fær vörumyndina.
- 10. nóv (síðar): innsláttur sýndi AÐEINS kostaðar tillögur fyrir „bleyjur“/„örbylgjupopp“ (orðin vantaði í vörubankann). Lagað: almenna varan sem slegin er inn birtist alltaf EFST merkt „almenn vara“ þegar kostaðar/Gríptu-tillögur eru í boði (`showTyped` í ListView); „bleyjur“, „blautþurrkur“, „örbylgjupopp“ bætt í products.js. Regla: kostað er viðbót, aldrei eini kosturinn. Þarf deploy.
- **Hugmyndalisti: nýr flokkur „Bílavörur“** (10. nóv 2026). Rúðuvökvi, bón, þurrkublöð, olía, perur. Hugsanlegir aðilar: Bílanaust, Poulsen, N1, AB varahlutir, Bauhaus (allir bæði innflytjendur og smásalar — annað módel en heildsalar í matvöru), eða umboð einstakra merkja (t.d. Sonax, selt í Krónunni). Styrkur: árstíðabundið (rúðuvökvi/frostlögur á haustin), vörumerkjadrifið, kvittanir úr matvörubúðum OG bílabúðum skannast. Veikleiki: lág kauptíðni (stimpilkort henta illa, skyndiherferðir betur), N1/Olís eiga eigin tryggðarkerfi. Ekki í tekjuáætlun enn. Bíður þar til matvöruprufan hefur sannað sig.
- 10. nóv: **Tveir rofar í stað eins.** `ads_enabled` = kostaðar VÖRUR (tillögur við innslátt/rödd, „Kostað“-merki, hilla); nýtt `banner_enabled` = auglýsingaBORÐI (AdBanner á heimaskjá og listum, sýnidæmi). Stjórnborð → Tölfræði sýnir báða. Staða í DB: ads_enabled=true, banner_enabled=false. (Sverrir hafði slökkt á ads_enabled til að fela borðann → kostaðar tillögur hurfu.) Þarf deploy; þar til sýnir gamla útgáfan borðann aftur.
- ATH: með ads_enabled=true sjá ALLIR notendur líka eldri sýnidæmi í sponsors.js sem enginn greiðir fyrir (Ölgerðin: Egils/Pepsi/7UP við „gos“; Nathan: Vaseline, Nutella, Knorr, Sproud, Lucky Saint, Oddbird). Ákveða: fjarlægja, eða takmarka við prufuhóp.
- GriptuHome: listaval nú spurt við fyrstu „Á listann“ (gluggi „Á hvaða lista?“), stika efst með „Breyta“.
- 10. nóv: „+stig“-merki á innkaupalista og Gríptu-vörutillögur sáust ÖLLUM notendum þótt aðeins prufuhópur safni stigum (villandi loforð). Lagað: `rewardCatalog` hlaðið aðeins ef `pilot.member || !pilot.pilot_only`. Kostaðar tillögur (ads_enabled) sjást áfram öllum. Þarf deploy. hertharos@gmail.com (systir Sverris) sett í pilot_emails.
- **Á dagskrá: stjórnborð fyrir kostaðar staðsetningar** (10. nóv 2026). Í dag hardkóðað í `src/data/sponsors.js` → hver breyting = kóði + deploy, engin tímamörk, ENGAR mælingar. Þarf: (1) tafla `sponsored_placements` (brand, vara, leitarorð, starts_on/ends_on, scope all/pilot, active); (2) mælingar: birting → valið á lista → keypt skv. kvittun (síðasta skrefið einstakt söluatriði); (3) stjórnun í stjórnborði, síðar sjálfsafgreiðsla heildsala m. samþykki. ÁKVÖRÐUN 10. nóv: hvort tveggja (stjórnborð + mælingar) bíður þar til fleiri notendur eru komnir — lítið að marka tölur úr 10 manna hópi. Eldri sýnidæmi (Egils/Pepsi/7UP „Kostað · Ölgerðin“, Vaseline, Nutella o.fl.) mega vera inni í bili skv. Sverri.

## Neytandinn (Strimillinn ehf.) — lærdómur (10. nóv 2026)
- neytandinn.is: opinn verðgagnagrunnur úr innsendum strimlum. ~20 strimlar/dag, 600–900/mán, 3–25 nýskráðir/mán; ~5.900 verðathuganir síðasta mánuð (Bónus 3.133, Krónan 1.499, Prís 286, Hagkaup 269, Costco 164, Nettó 162). 122 þús. strimlar uppsafnað (Bónus 100 þús.). Orðabók strimilstexti→vara er þeirra verðmæti. Prís sker heiti við 20 stafi; „gm cheerios tvenna 1“ (Cheerios-tvenna — spyrja Hildi hvort telst og sem 1 eða 2).
- Niðurstaða Sverris: fólk skannar ekki strimla til að gagnast öðrum — hvatinn verður að koma til notandans sjálfs. Við getum gert betur.
- Ekki sótt sjálfvirkt. Mögulegt: ein afritun á yfirlitssíðum 7 keðja (~10 síður) til að stilla leitarorð; póstur á neytandinn@neytandinn.is um gagnaskipti. Hugsanlegur samstarfsaðili síðar.
- **Hugmyndir að virði fyrir notandann úr eigin kvittunum** (aðeins hans eigin gögn, engin verðbirting út á við): (1) verðminni — „mjólkin kostaði 234 kr. í Bónus en 289 í Hagkaup hjá þér“; (2) „hvar er karfan mín ódýrust“ út frá eigin kaupum; (3) verðhækkunarviðvörun á vörur sem keyptar eru reglulega; (4) sjálfvirk áfylling — „þú kaupir mjólk á 4 daga fresti, setja á listann?“; (5) mánaðaryfirlit „þú eyddir X í snakk“.

## „Líklega að klárast“ (10. nóv 2026) — DB + edge lifandi, framendi þarf deploy
- `purchase_items.canon` (samræmt auðkenni: vörumerki+vara+stærð, lágstafir), `canon_label` (heiti á lista), `canon_at`. Edge-fall `canon-items` (verify_jwt=false, engin leyndarmál í beiðni; vinnur aðeins óunnar línur, 150/keyrslu, 60/Gemini-kall, orðasafn notandans fylgir svo sama vara fái sama auðkenni óháð verslun). pg_cron `canon-items` */10 (var */2 meðan bakfyllt var). Kvittanalestri (parse-receipt) EKKI breytt.
- RPC `canon_todo`/`canon_save` (aðeins service_role). `my_restock(p_limit)`: notandi ≥6 kvittanir/60 d; vara ≥3 kaupdagar/180 d, miðgildisbil 2–60 d, reglulegt (max ≤2,5×, min ≥0,35× miðgildi), bil leiðrétt fyrir magni síðustu kaupa; birt frá 85% til 3× bils; ekki ef á opnum innkaupalista; `dismiss_restock` felur í eitt bil. `restock_dismissed` (RLS, cascade við eyðingu reiknings).
- Framendi: `RestockCard.jsx` efst á innkaupalista (Á listann / X / Setja allar) + ein lína á heimaskjá sem opnar innkaupalista. Gríptu-stig sýnd ef varan gefur stig. Persónuverndarstefna uppfærð.
- Fyrsta keyrsla: Gemini gaf heiti í Title Case → prompt lagaður, allt endurunnið frá grunni.
- Bakfyllt: 1.501 línur → 1.422 með auðkenni, 79 ekki vörur (pokar o.fl.), 706 ólíkar vörur. Samræming þvert á verslanir virkar („Pepsi Max 4x2L“ Prís = „pepsi 4*2 lítrar max“ Bónus; Myllu ostaslaufur Prís = „my ostaslaufur 4“ Bónus). Gemini skilar Title Case → `label_case()` í `canon_save` lagar (fyrsta orð stórt, skammstafanir halda sér).
- Prófað 10. nóv: helgaogbjarki fær 1 tillögu („Fk hundasnakk“, á 9 daga fresti, síðast fyrir 9 dögum). Sverrir, Eva, stjórinn: 0 (prufukvittanir án reglulegs mynsturs). Þekkt: „d.j mangó“ m/ og án kommu fengu ólík auðkenni.

## Leitarorð Nathan-vara stillt eftir Neytandanum (10. nóv 2026) — DB lifandi
- ~12 handvirkar uppflettingar á neytandinn.is (leit: /wa/SMAction/search?searchString=…), aðeins fyrir Gríptu-vörurnar. Ákvörðun: EKKI sjálfvirk/dagleg söfnun af Neytandanum (kerfisbundin taka úr gagnagrunni); uppflettingar aðeins fyrir vörur samstarfsaðila þegar þær koma inn.
- Nýtt: `reward_products.exclude_keywords` + `kw_any()`; `award_purchase` hafnar línu sem inniheldur útilokunarorð (báðar pörunarleiðir). `size_tokens` les nú fjölpakkningar („6x91 gr“ = 546 g, „2x500 gr“ = 1000 g) og „líter“.
- Breytingar: Cheerios útil. honey/granola; Pop Secret útil. butter/extra; Hellmann's stærð 600 ml (strimlar sýna ml, ekki g) + útil. lig/light/garlic/swe; Crawford's leitarorð „crawford vanill“ (súkkulaðiafbrigðið útilokað); Hobnobs útil. orig/orginial/gf; Libero leitarorð „libero up“ (comfort/touch/blautklútar útilokað, öll Up&Go-stærðir telja); Tunnock's útil. „bar“ (stök stykki á 95 kr gáfu áður 50 stig).
- SQL-prófað á 30 raunverulegum strimilstextum — allt eins og til er ætlast.
- Spurningar fyrir Hildi: (1) teljast Cheerios-tvennur (2x500 g, algengasta Bónus-línan, 111 athuganir) — nú NEI vegna stærðar; „cheerios tvenna“ án stærðar (Krónan/Prís) telst sem 1 eining; (2) Libero: öll Up&Go eða aðeins nr. 6; (3) Sun-Maid 1 kg sást hvergi á strimlum, aðeins 500 g — selt í búðum?
- Ekki enn: exclude_keywords í RewardsAdmin-viðmóti; brand_dashboard notar enn bara leitarorð (ekki stærð/útilokun).

## Póstlisti fyrir tilboð og herferðir (10. nóv 2026) — DB + edge lifandi, framendi þarf deploy
- `notification_settings.offers_email` (default false), `offers_email_at` (stimplað með trigger = sönnun á samþykki), `unsub_token`. `offer_email_log` (user, herferð). RPC `unsubscribe_offers(token)` (anon), `offers_outbox`/`offers_mark_sent` (aðeins service_role).
- Edge `send-offers` (verify_jwt=false; sendir aðeins ósend pör, engin mögnun) + pg_cron `send-offers-daily` kl. 11:00. Reglur: herferð virk, í gildi, byrjaði á síðustu 14 dögum; notandi skráður, netfang staðfest, getur tekið þátt (prufuhópur eða open_to_all); max 1 tilboðspóstur á 6 daga; fleiri herferðir sameinaðar í einn póst. List-Unsubscribe haus. Hnappur „Opna Gríptu“ → /?opna=griptu.
- Framendi: hak (óhakað) við nýskráningu → user_metadata.offers_opt_in → vistað í stillingum við fyrstu innskráningu; rofi „Tilboð og herferðir í tölvupósti“ neðst í Áminningum (óháð push); `/afskra?t=` síða (Unsubscribe.jsx). robots: Disallow /afskra. Persónuverndarstefna uppfærð.
- SQL-prófað (rollback): samþykki stimplað, prufuherferð birtist í outbox, afskráning tekur notanda út, ógildur tóki = false.
- Eftir: DMARC á tossalisti.is; íhuga undirlén send.tossalisti.is fyrir markaðspóst (OFFERS_FROM env); Resend frítt þrep 100/dag, 3.000/mán. Enginn skráður enn — núverandi notendur þurfa að kveikja sjálfir (ekki má skrá þá sjálfkrafa).
- **ÁKVEÐIÐ (10. nóv): Wonder ehf. á appið og er ábyrgðaraðili.** (Áður opin ákvörðun.) Þarf fyrir D-U-N-S → Apple/Google fyrirtækjaaðgang, persónuverndarstefnu (nú á nafni Sverris), fót á tossalisti.is og samninga við Nathan/Ölgerðina. Wonder ehf., kt. 471119-1560, Nesvegi 100, 170 Seltjarnarnesi — sett í persónuverndarstefnu (ábyrgðaraðili), innskráningarsíðu, listapanel og fót efnissíðna (10. nóv). Sverrir: D-U-N-S fyrir Wonder ehf.

## Stefnubreyting: stofnaðild (kostun) fyrst, hvatakerfi seinna (10. nóv 2026)
- Hugmynd Sverris: semja við fáa aðila (Ölgerðin, Nathan, Nói Siríus, MS…) um einkarétt á flokki fyrir 100–200 þús./mán, allt fé í markaðssetningu til að fjölga notendum. Borðar + kostaðar vörur + herferðir + kostaðar uppskriftir/sniðmát + mánaðarskýrsla. Hvatakerfið (stig/verðlaun) heldur áfram í Nathan-prufu og Ölgerðarherferð en er ekki forsenda. Ráð: mæla kostnað á virkan notanda (t.d. 100 þús. í FB/IG í 2 vikur) áður en lofað er tölum.
- `Griptu-flokkar-og-pakkar.xlsx`: Tilboð Ölgerðin (drykkir grunnur + Já/Nei viðbætur: snakk, Danól, Gæðabakstur, Kjarnavörur; samstæðuafsláttur 10% við 2+ flokka), Forsendur (þrep Stór 200/Mið 150/Lítill 100 þús., pakkainnihald 15/8/4 kostaðar vörur, 3/2/1 herferðir, 4/2/1 uppskriftir, 12/6/3 borðavikur; 6 mán + 6 mán framlengingarréttur, verðendurskoðun), Flokkar (16 flokkar með undirflokkum, aðilum, stöðu). Áfengismörk 2,25% (ekki 2,5%) skv. áfengislögum; auglýsingabann. Allt tillögur.

## SEO – 11. nóv. 2026
- index.html: nýr titill/lýsing (innkaupalisti + heimilisbókhald), canonical, OG, JSON-LD (WebApplication + Organization Wonder ehf.), lesanlegur texti inni í #root (React skiptir út) með tenglum á allar leiðbeiningar.
- Nýjar síður: fjarmal-heimilisins.html, matarkostnadur.html, kvittanir.html (Article + FAQPage JSON-LD).
- „Fleiri leiðbeiningar“ krosstenglar á öllum leiðbeiningasíðum; sitemap.xml uppfært með lastmod.
- Eftir: Search Console (Sverrir staðfestir lén með DNS TXT), senda inn sitemap, biðja um flokkun; innkaupalisti.is → 301 á tossalisti.is/innkaupalisti.html.

## Lending og gestaaðgangur – 13. nóv. 2026
- Meta-auglýsing skilaði ~5 raunverulegum gestum (FB-vafri, Android) 13. nóv.; enginn reyndi nýskráningu. Gestir mældir í public.pageviews.
- Auth.jsx: nýir gestir sjá nýskráningu fyrst (localStorage tossa.known), kvittana-skilaboð, „Alveg ókeypis — byrjaðu strax“, hnappur „Byrja núna“. CSS-villa löguð: „Skrá inn“ hlekkur erfði gula hnappinn.
- Gestaaðgangur: „Prófa fyrst án skráningar“ = supabase.auth.signInAnonymously(). Gulur borði „Vista aðganginn“ → SaveAccount.jsx (updateUser email → password; ef staðfesting krafist: tossa.needPw → ResetPassword). Útskráning gests varar við gagnatapi.
- DB: trigger on_auth_user_email_changed heldur profiles.email í takt. Gestir eru ekki í pilot (netfang null) → engin stig.
- KREFST: Supabase → Authentication → Sign In / Providers → „Allow anonymous sign-ins“ = ON.
- Seinna: hreinsa gamla nafnlausa notendur (t.d. >30 daga án virkni), íhuga CAPTCHA/hámark á kvittanaskönnun.

## Virkjun nýrra notenda – 13. nóv. 2026
- Dæmakvittun: HomeView „Engin kvittun við höndina? Sjáðu dæmi“ (aðeins ef engar kvittanir) → ReceiptScanner demo (12 línur, „Bónus (dæmi)“) → vistað → Bókhald opnast.
- Vistunarhvatning: gestur fær SaveAccount („Vel gert! Viltu vista þetta?“) eftir fyrstu kvittun og þegar 3 vörur eru komnar á lista; einu sinni hvort (localStorage tossa.nudge.*), með „Seinna“.
- Trekt: RPC admin_funnel(p_days) reiknuð úr gögnum (gestir → byrjuðu → vara → dæmi → skönnun → gestur vistaði). Sýnd í Stjórnborði > Tölfræði. Gestir merktir user_metadata.guest=true.
- Stjórnborð: umferð á dag/klst., nýjustu heimsóknir; tæki stjórnanda talið frá (tossa.noTrack).
- Undanskilnaður stjórnanda (13. nóv.): töflur excluded_ips / excluded_users, pageviews.excluded. Trigger á pageviews merkir heimsókn ef JWT = stjórnandi eða IP í excluded_ips (IP gesta aldrei geymd). RPC note_session() (kallað við hverja innskráningu) lærir IP stjórnanda og merkir notendur af þeirri IP (prufuaðgangar). admin_stats / admin_user_activity / admin_pageviews (view pageviews_counted) / admin_funnel sía þetta út. ~300 eldri heimsóknir stjórnanda + 9 vélmenni merkt afturvirkt.
- Mæling á upphafssíðu (13. nóv.): tafla landing_events (view, scroll, focus_email, click_guest, guest_ok/err, click_signup, signup_ok/err, click_signin, leave + ms). src/lib/landing.js (fetch keepalive), Auth.jsx kallar. RPC admin_landing → Stjórnborð „Upphafssíðan“. Stjórnandi/vélmenni síuð.
- VILLA LÖGUÐ: IP-trigger á pageviews hafði tvírætt „ip“ → heimsóknaskráning brást 20:55–21:30 13. nóv. (1 raunverulegur gestur, endurskráður handvirkt). Triggers grípa nú allar villur svo mæling stöðvar aldrei skráningu.

## Beint inn úr Facebook/Instagram – 14. nóv. 2026
- shouldAutoGuest() (landing.js): uppruni facebook/instagram, fbclid eða Meta-auglýsinganúmer í utm_campaign, ekki vélmenni, ekki tossa.known/tossa.noAuto → App stofnar prufuaðgang sjálfkrafa (user_metadata guest=true, auto=true), „Opna Tossalista…“ á meðan. Villa → venjuleg upphafssíða.
- Gestaborði: „Þú ert að prófa Tossalista · Vista aðgang · Skrá inn“ + persónuverndarlína fyrir auto-gesti. „Skrá inn“ skráir út úr prufu (varar við ef vörur), setur tossa.noAuto.
- Mæling: landing_events auto_guest/_ok/_err, app_view/app_leave. admin_funnel skilar cohorts (auto / landing / registered) + app_median_sec; tafla í Stjórnborði.
- Hreinsun: cleanup_idle_guests() með pg_cron kl. 04:15 daglega — eyðir prufuaðgöngum >7 daga án vara/kvittana.

## Google-innskráning – 14. nóv. 2026
- GoogleButton.jsx; Auth.jsx: „Halda áfram með Google“ (signInWithOAuth) í nýskráningu og innskráningu; SaveAccount: „Vista með Google“ (linkIdentity → prufuaðgangur verður varanlegur). Falið í Facebook/Instagram-vöfrum (isInAppBrowser, Google bannar þar).
- App: nafn forútfyllt úr Google (full_name), tossa.known sett við varanlega innskráningu, OAuth-villur úr slóð sýndar á íslensku.
- Supabase: „Allow manual linking“ = ON (13./14. nóv). Redirect URLs innihalda https://tossalisti.is/**.
- KOMIÐ (14. nóv.): Google Cloud verkefni „tossalisti“, samþykkisskjár útgefinn (production), vefbiðlari „Tossalisti vefur“; Google virkjað í Supabase. Prófað: authorize-slóð opnar Google-reikningsval. Google sýnir „continue to butgofssgsmlfxtwylgf.supabase.co“ — lagast með Supabase custom domain (t.d. auth.tossalisti.is, greidd viðbót). Sign in with Apple fyrir iOS-app í janúar.

## Hugmyndalisti: Listar sem vettvangur (14. nóv. 2026)
- Hver tegund lista opnar nýjan flokk samstarfsaðila: innkaup → heildsalar (Nathan, Ölgerðin); gjafalistar → verslanir (sbr. Óskar/Aranja: ELKO, 66°N, IKEA borga fyrir sýnileika + gögn); verkefni/framkvæmdir → byggingavöruverslanir; útilega/ferðir → útivistarverslanir.
- Tossalisti sem „ásetningslag“ heimilisins: það sem fólk ætlar að kaupa, áður en það kaupir. Samantekin gögn (k≥5) þvert á flokka.
- Fyrsta litla skref: sniðmát „Jólagjafalisti“ + nafnlaust „Ég tek þetta“. ÁKVEÐIÐ 14. nóv.: bíður til hausts 2027 (fyrir jólin 2027) — kjarninn (innkaupalisti, bókhald, Gríptu) fyrst.
- Möguleg tenging/samstarf við Óskar (Aranja ehf.) frekar en bein samkeppni.

## Hugmyndalisti: „Veskið“ – inneignarnótur, gjafakort, afsláttarkóðar (14. nóv. 2026)
- Undir Kvittanir & ábyrgðir: mynd/kóði → AI les verslun, upphæð, gildistíma, kóða/strikamerki → áminning fyrir gildislok → sýna strikamerki á kassa, merkja notað/eftirstöðvar → deilt með heimilinu.
- Endurnýtir kvittanaskönnun, geymslu og áminningar. Gríptu-vinningar (gjafakóðar) lenda í sama veski.
- Síðar: fyrirtæki senda starfsfólki gjafakort beint í Tossalista; verslanir gefa út rafræna inneign → nýr B2B-flokkur.
- Varúð: geymum, höndlum aldrei fé (engin greiðslumiðlun/leyfi). PIN/kortanúmer falin þar til „sýna“. Strikamerki á skjá virkar ekki alls staðar.
- Tímasetning: tilbúið fyrir janúar (skil eftir jól = mikið af inneignarnótum), samhliða app-útgáfu. Áminning til Sverris 1. des.

## Svikavarnir á kóðaverðlaunum – 14. nóv. 2026 (#52 lokið)
- Fyrir: tvítekningar (fingrafar, kvittananr. sama/annar notandi), VSK/heildar-ósamræmi, aldur >14 d., 3 vörukvittanir/dag, óstaðfestur lestur → ekki vörustig, flögguð kvittun → vinningur í yfirferð, útleysing alltaf yfirfarin handvirkt með myndum.
- NÝTT: award_risk(user, purchase) → vinningur fer í yfirferð (pending_review) ef aðgangur <48 klst., kvittun án myndar, eða 2+ vinningar á 7 dögum; reward_campaigns.require_review (sjálfgefið false) fyrir dýr verðlaun. campaign_awards.risk skráð og sýnt í AwardsAdmin (admin_awards skilar flags + risk).
- Meta-IP svið síuð úr tölfræði (is_meta_ip) — vélar sem yfirfara auglýsingar.
- Search Console: public/google1136b7d37f1d50bb.html (staðfestingarskrá) — staðfesta eftir deploy.

## Gríptu falið frá notendum – 14. nóv. 2026
- Ákvörðun Sverris: enginn boðshópur, Gríptu tekið út úr appinu í bili. app_settings.rewards_enabled = false (afturkræft með einum rofa í Stjórnborði → Verðlaunakerfi, eða SQL).
- Áhrif: enginn Gríptu-flipi, stigaborði, Gríptu-hnappur á heimaskjá, +stig á vörum eða stigagjöf við kvittun. HomeView sýnir stigaborða aðeins ef rewards_enabled. „Gríptu“ tekið úr forsíðutexta (index.html).
- Óbreytt: heildsalamælaborð (griptu.is), kostaðar vörur (ads_enabled=false nú þegar), gögn og stig í gagnagrunni (ekkert eytt).
- Search Console (14. nóv.): eign https://tossalisti.is/ staðfest (HTML-skrá — EKKI eyða public/google1136b7d37f1d50bb.html). sitemap.xml sent inn: Success, 8 síður fundnar.

## Velkomupóstur – 14. nóv. 2026
- Sniðmát: public/postur/velkomin.html (birt á vefnum; edge-fallið sækir það við hverja keyrslu → breyta textanum = venjulegt deploy). Drög/forsýn: markadsefni/velkomupostur*.html. Myndir: public/postur/*.png (teiknaðar með markadsefni/postur.py).
- DB: welcome_emails (user_id, token, sent_at); welcome_outbox() velur notendur með netfang, ekki nafnlausa, stofnaða frá 14.11.2026, ekki stjórnanda/stjorinn88/excluded_users/vörumerkjanotendur; welcome_mark_sent(); join_offers(token) → offers_email=true.
- Edge send-welcome (verify_jwt=false), pg_cron „send-welcome“ */10. Einn póstur á mann.
- /postlisti?t=<tóki> → JoinOffers.jsx (skráning á póstlista með einum smelli). robots: Disallow /postlisti.
- 14. nóv. kl. ~20:20: einskiptis póstur „Nýtt í Tossalista: kvittanir sem verða að bókhaldi“ sendur á 27 eldri notendur (welcome_emails.kind='existing'; existing_outbox(p_exclude)). Brynjar Vigfússon undanskilinn að ósk Sverris. send-welcome tekur {kind:'existing', exclude:[…]}.

## RÆÐA 15. NÓV (minna Sverri á)
- **Vikumatseðill → innkaupalisti:** virkni sem býr til matarprógram fyrir heila viku (fjöldi, smekkur, fjárhagur, það sem er til) og innkaupalista út frá því. Byggir á uppskriftum + gervigreind.
- **Tímasetning pósta:** markpóstur (tilboð/fréttir) á fimmtudegi kl. 11–12 eða sunnudagskvöld kl. 19–20 (skipulag vikunnar); prófa og mæla opnanir. Velkomupóstur áfram strax við skráningu.

## Velkomuskjár gesta – 15. nóv. 2026
- Staða 24 klst: 57 gestir beint inn, 3 með vöru, 1 kvittun, 3 vistuðu; miðgildi 5 sek., 11/49 >15 sek. → vandinn orðinn fyrsta sýn inni í appinu.
- WelcomeGuest.jsx: fyrir prufuaðgang án vara/kvittana, einu sinni (tossa.welcomed). „Heimilisbókhald sem sér um sig sjálft / Hvað viltu prófa fyrst?“: Skanna kvittun (gulur) · Sjá dæmi · Búa til innkaupalista · Skoða appið fyrst. Mælt: welcome_scan/demo/list/skip → admin_landing + Stjórnborð.
- Gamla boost-herferðin (120252284559960156) var enn í gangi 15. nóv. — Sverrir setji á pásu.
- Dæmakvittun (15. nóv.): raunveruleg kvittun Sverris, Bónus Fiskislóð 2.11.2026 (6.121 kr, 11 vörur). Mynd: public/postur/demo-kvittun.jpg — kvittananr., færslunr. og kortastafir afmáðir, strikamerki og færsluhirðisblokk skorin af. DEMO_ITEMS í ReceiptScanner.jsx (tímabundin lækkun -10 dregin af bláberjum).
- Ofurnotandi helgaogbjarki@hotmail.com (15. nóv.): 13 kvittanir síðan 13. okt., 7 síðustu 7 daga, ~103 þús. kr skráð, 7 verslanir (Bónus, Prís, Kostur, Nettó, Hagkaup, Jysk, Garðheimar), skannar í lotum. ÁKVEÐIÐ: hafa samband þegar leikur/herferð er komin (endurgjöf, tilvitnun í kynningu, vinaboð gegn umbun) — ekki fyrr.

## Hugmyndalisti: Samstarf við sérvöruverslanir (Jysk, Garðheimar o.fl.) – 15. nóv. 2026
- Kveikja: ofurnotandi skannar líka Jysk/Garðheima. Kvittanir sýna útgjöld þvert á flokka (heimili, garður), ekki bara matvöru.
- Möguleikar: (1) samantekin innsýn fyrir verslanir (k≥5): hvar heimili versla í flokknum, árstíðir, körfustærð; (2) árstíðabundin tilboð í appinu (vor → garðvörur) sem allir sjá, ekki einstaklingsmiðuð án samþykkis; (3) ábyrgðir/skilafrestir: verslun gefur rafræna kvittun/ábyrgð beint í Tossalista; (4) tengist Veskinu (inneignarnótur).
- Varúð: einstaklingsmiðuð markaðssetning út frá kvittunum krefst skýrs samþykkis. Tímasetning: eftir kjarna + Nathan/Ölgerð.

## Veskið – 15. nóv. 2026
- DB wallet_items (kind gift_card/credit_note/coupon/membership/other, store, title, amount, balance, code, pin, expires_on, image_path, used_at, reminded_30_at/7_at). RLS: aðeins eigandi (prófað). Myndir: receipts/<uid>/wallet-<id>.jpg.
- Edge parse-wallet (verify_jwt=true, Gemini): mynd → kind/store/amount/code/pin/expires_on.
- send-reminders v8: push 30 og 7 dögum fyrir gildislok (kl. 10).
- WalletView.jsx (yfirlit, taka mynd/slá inn, strikamerki Code128 úr lib/barcode.js, PIN falið, eftirstöðvar, fullnýtt, breyta/eyða). Aðgangur: Listarnir mínir → „Veskið“ + spjald á heimaskjá (rennur út / samtala / „Nýtt: Veskið“).
- Næst: deila með heimilinu; tölvupóstáminning fyrir þá sem eru ekki með push.

## Hugmyndalisti: Rafrænar kvittanir (15. nóv. 2026)
- Staða á Íslandi: engin almenn kortatengd rafræn kvittun. Takk-appið (Hagar: Bónus, Hagkaup, Eldum rétt) sýnir kvittanir en lokað inni; Arion/Íslandsbanki: handvirk mynd tengd kortafærslu; Skatturinn í norrænu eReceipt-tilraunaverkefni 2022 (enginn staðall síðan). Erlendis: ReceiptHero (FI) með Visa/Mastercard.
- (1) Áframsending tölvupóstkvittana: hvert heimili fær netfang (t.d. kvittun-xyz@tossalisti.is), netverslanakvittanir og rafræn gjafabréf lesin sjálfkrafa → Bókhald/Veskið. Þarf inbound-póst (Resend inbound eða sambærilegt) + edge-fall.
- (2) Skjámynd úr Takk-appinu: líklega virkar skanninn nú þegar — prófa og nefna í leiðbeiningum.
- (3) Langtíma: samstarf við Haga/Takk eða banka um kvittanir beint með samþykki notanda (eftir þúsundir virkra notenda).

## FYRIR NÆSTU HERFERÐ (ákveðið 15. nóv. — bíða og mæla vikuna fyrst)
Staða 48 klst: 122 gestir, 58 úr auglýsingu: 57% <5 sek, 28% 5–15 sek, 16% >15 sek; ~3% gera eitthvað (4), ~15% af þeim sem staldra við.
1. Auglýsing: nýtt myndband sem sýnir appið á 1. sek (sími → kvittun → bókhald); síandi texti („fyrir heimili sem vilja vita hvert peningarnir fara“); 25–50 ára, aðeins FB/IG feed.
2. Fyrsta sýn: dæmið sýnir bókhaldið sjálfkrafa (án „Vista“); stutt hreyfimynd á velkomuskjá.
3. „Prófa seinna“: „Minntu mig á þegar ég versla næst“ (netfang/push, t.d. fim kl. 17), „Settu á heimaskjá“ á velkomuskjá.
4. Eftirfylgnipóstar: dagur 3 („Skannaðirðu fyrstu kvittunina?“), dagur 7 („Svona var vikan þín“).
5. Tímasetning: birta auglýsingar/pósta þegar fólk undirbýr innkaup eða er á leið í búð (fim–fös síðdegis, laugardagsmorgun, sunnudagskvöld fyrir vikuna). Skoða tölur í lok vikunnar (um 20.–22. nóv.).

## 16. nóv 2026 — Leið út úr Facebook/Instagram-vafranum (lagfæring 1 af 5)
- `EscapeGate.jsx` + `landing.js` (shouldEscape, androidIntentUrl, noteEscaped). Gildir fyrir ALLA úr in-app vafra, áður en prufuaðgangur er stofnaður.
- Android: sjálfvirkt `intent://…;package=com.android.chrome` (fallback `?esc=fail` → heldur áfram í FB-vafra). iPhone: leiðbeiningar „••• → Opna í ytri vafra“ + „Afrita hlekk“. Alltaf „Halda áfram hér“.
- Atburðir: escape_shown_android/ios, escape_android_auto, escape_click, escape_copy, escape_stay, escape_fail, escaped. Sýnt í Stjórnborði („Út úr Facebook-vafra“).
- Næst: 2) OTP-kóði við vistun, 3) fyrsti skjár eftir utm_content, 4) netfang eftir fyrstu aðgerð, 5) og:image 1200×630 + first_item/email_saved.
- 16.11 kl. 12: Fyrstu tölur eftir deploy (~10:35): Android 1/1 komst í Chrome og var í appinu. iPhone 3/3 fóru án þess að gera neitt á heilsíðuskjánum → breytt: iPhone fer beint inn og fær lítinn gulan borða (••• → Opna í ytri vafra + Afrita hlekk). Android óbreytt.
- LÆRDÓMUR: athuga alltaf Netlify-deploy eftir push (barcode.js-yfirskrift braut deploy 15.–16.11).
- 16.11 síðdegis: Android líka mjúk leið (borði + „Opna í Chrome“ hnappur) — sjálfvirkur flutningur missti 3 af 5. EscapeGate.jsx ekki lengur notað.

## 16. nóv — Tilkynningar á sameiginlegum listum (eins og Bring!)
- Trigger list_items_notify → list_notify_queue (aðeins innkaupalistar með ≥2 notendum). RPC notify_shopping(p_list) þegar ýtt er á „Versla“ (max 1×/klst.).
- Edge notify-list (cron */2, x-cron-secret), hópar: bíður 90 sek eftir síðustu viðbót → „Anna bætti við: mjólk, egg og 3 fleiri“. Virðir push_enabled, nýja stillingu notification_settings.list_activity (sjálfgefið á) og næðistíma.
- Prófað 16.11 kl. 16:35: 1 tilkynning send á síma Sverris (prófunarfærsla á „Verkefni í vinnu“).
- Takmörkun: aðeins 3 notendur með push og 4 sameiginlegir listar. Push á iPhone krefst heimaskjás þar til app kemur í App Store.
- Vörumyndir: 22 af 227 vörum á innkaupalistum hafa mynd. Tillaga: eigin samræmt myndasett (~150 algengar vörur) frekar en myndir af vefjum verslana (höfundarréttur).

## 16. nóv kvöld — ÁKVÖRÐUN: leyfa þessu að malla
- Staðan: 37 skráðir (án Sverris): 18 aldrei virkir, 12 einn dag, 5 í 2–4 daga, 2 í 5+ daga. Enginn daglegur.
- Lærdómur: kvittanir = vikulegur taktur; dagleg notkun kemur frá sameiginlegum lista; fyrsta kvittun gefur of lítið; of lítið magn til að fínstilla.
- Ákvörðun: hætta daglegum fínstillingum, auglýsingar á jöfnum lágum takti. Endurmat ~15. des: hve mörg heimili skönnuðu kvittun 3 vikur í röð?
- Í pokahorninu (ekki byrjað): sunnudagsyfirlit vikunnar, innsýn strax eftir fyrstu kvittun, „Minntu mig á“, áminning í verslunarham, eigið myndasett, tala við 7 endurkomunotendur.
- 16.11: Velkomuskjár 3. valkostur → „Sameiginlegur innkaupalisti“ sem býr til lista og opnar deilingu strax (welcome_list). cleanup_idle_guests eyðir ekki gesti sem hefur deilt lista með öðrum.
- 16.11: user_days (opnaði appið á dag, via note_session + visibilitychange). Stjórnborð: Skráðir / Gestir með virkni; gestir án virkni faldir og aðeins taldir; merki „Í DAG“ og „N dagar“.
- 17.11: Sjálfgefnar vörumyndir: generic_images (aðeins stjórnandi skrifar; gamla Pexels-tilraunin hreinsuð), fötu product-images (opin lesning). Stjórnborð → Vörumerki → Vörumyndir: ~65 algeng heiti, taka mynd í búð. lib/generic.js: genericKey fjarlægir magn („nautahakk 500 g“ → „nautahakk“). Listi: eigin mynd > vörubanki > sjálfgefin mynd.
- 17.11: Tól /vorumyndir (aðeins stjórnandi): skanna strikamerki → mynd úr Open Food Facts (stór) eða eigin mynd → vista í vörubanka + valfrjálst sem sjálfgefin mynd almenns heitis. Tilvísun OFF (CC BY-SA) neðst.
- 17.11: „Minn listi“: RPC my_staples() (purchase_items, lykill canon_label, ≥2 kaupdagar, pokar síaðir; <3 kvittanir → líka innkaupalistar), takt-útreikningur og „vantar líklega“ (bil ≥4 d, >1,15× og <4× bil). staple_prefs (festa/fela, RLS eigandi). MyListView.jsx + spjald á heimaskjá („Á listann“). Prófað á raunnotanda: 10 vörur, 2 vantar.
- 17.11: Tvískönnun: checkDuplicatePurchase grípur nú líka sama kvittananúmer, eða sömu upphæð + sama dag/sömu keðju (120 d). my_staples: tvískannaðar kvittanir (sama upphæð í sama mánuði) teljast einu sinni; ótrúverðug kaupdagsetning → skönnunardagur.
- 17.11: „Oft keypt“ er nú flipi á innkaupalistanum (Listinn | Oft keypt) — + setur vöru á ÞANN lista. Heimaspjald opnar innkaupalistann á Oft keypt-flipanum. Sérskjárinn tekinn út.
- 17.11: /vorumyndir flipi „Leita í Open Food Facts“: algeng heiti → edge off-search (aðeins stjórnandi via am_admin(); search-a-licious, cgi til vara) → velja mynd → sjálfgefin mynd + vörubanki.
- 17.11: Velkomuskjár 3. valkostur → „Segðu hvað vantar“ (rödd) þar sem hljóðnemi er í boði; annars sameiginlegur listi. Opnar innkaupalista með stóru raddspjaldi (upptaka hefst við snertingu). Atburðir welcome_voice, voice_start; admin_landing telur welcome_voice.
- 17.11: VILLA lagfærð: landingEvent vantaði import í ListView → raddspjald gerði ekkert. Gæsin/„Gríptu hlustar“ tekin úr raddstýringu. Nýtt próf: node scripts-undef-check.cjs <skrár> (finnur óskilgreind heiti fyrir deploy).

## FYRIR NÆSTU HERFERÐ — raddstýring (17.11)
- Myndband tilbúið: markadsefni/tossalisti-rodd-med-rodd.mp4 (rödd Sverris, 15 sek) + tossalisti-rodd-tonlist.mp4 (án raddar). Smíðað með video_rodd.py / video_rodd_rodd.py.
- Taka röddina upp aftur með betri hljóðnema (heyrnartól með hljóðnema eða lítill USB/lavalier-hljóðnemi, rólegt herbergi, 15–20 cm frá munni). Sömu setningar: „Mjólk, tvö kíló af kartöflum, brauð og bananar.“ og „Þú talar íslensku. Tossalisti skilur.“ → Claude setur inn og samstillir.
- Auglýsingatexti: „Segðu bara hvað vantar — á íslensku. Tossalisti býr til innkaupalistann, flokkar hann eftir búðinni og deilir honum með heimilinu. Ókeypis.“ utm_content=rodd.
- Fréttahorn: íslensk máltækni („íslenskt app sem skilur íslensku“).
- DAGATAL: Dagur íslenskrar tungu 16. nóv 2027 — tilvalinn dagur fyrir raddstýringarherferð og fréttatilkynningu („íslenskt app sem skilur íslensku“). Undirbúa í byrjun nóv 2027.

## 17.11 kvöld — Krónan API prufa
- KRONAN_TOKEN (Sverris) í Supabase-leyndarmálum. Edge `kronan` (verify_jwt=false; aðgangur: am_admin eða x-cron-secret=lestur). SQL-hjálpari _kronan_probe(jsonb) (aðeins postgres) til könnunar.
- NIÐURSTÖÐUR: /me virkar. Kaupsaga (product-purchase-stats) og pantanir TÓMAR hjá Sverri þótt hann versli í Krónunni → API nær aðeins yfir netpantanir (Snjallverslun), EKKI kaup í búð. Kvittanaskönnun áfram nauðsynleg.
- Vöruleit virkar vel: heiti, verð, verð/ltr, myndir (media.kronan.is), sku. Innkaupamiði (shopping note) tekur frjálsan texta + magn → „Senda í Krónuna“ krefst engrar vörupörunar.
- Smíðað: hnappurinn „Krónan“ á innkaupalista (aðeins stjórnandi) sendir óhakaðar vörur á innkaupamiðann í Krónuappinu.
- Spyrja Krónuna: kaupsaga úr búðum (kortakaup / Krónukort?), OAuth, myndanotkun.
- 18.11: Krónuvörur í tillögum á innkaupalista (stjórnandi): leit 350 ms eftir innslátt → mynd, verð, verð/kg; val vistar ext_sku/ext_price/ext_source á list_items; verð á línu og „Áætlað í Krónunni“ neðst; „Krónan“-hnappur sendir SKU (tengd vara) eða texta, án tvítekninga.
- 18.11: Rödd + Krónan (stjórnandi): eftir raddgreiningu er leitað að Krónuvöru fyrir hverja vöru; sjálfgefið efsta niðurstaða, ↺ flettir (síðast „Almenn vara“). Magn úr röddinni (heil tala án einingar) → qty.
- 18.11: Krónukarfa (stjórnandi): KronanCart.jsx — hver óhökuð vara fær Krónuvöru (valin eða efsta leit, ↺/Sleppa), forskoðun (checkout/preview-lines: staða + áætluð upphæð), „Setja í körfu“ = checkout/lines replace:false (bætir við, eyðir engu), sýnir körfu alls m. pokagjaldi + hlekk í Snjallverslun. ALDREI checkout/complete. Innkaupamiði sem varaleið.
- NÆST (byrjað að kanna 18.11 nótt): Krónuuppskriftir — /recipes/search (query, tags), /recipes/{slug} (hráefni tengd vörum + framboð), meal-plans (autofill, ingredients, add-to-product-list). Ekkert smíðað enn. Óklárað deploy: „Krónan: frá lista í körfu“ (KronanCart) bíður push.

## 18.11 nótt — Krónan: Vöruhilla, uppskriftir, tilboð (allt aðeins stjórnandi)
- Edge `kronan` v5: recipes_search, recipe, categories, category_products (aðeins lauf-flokkar), on_sale. Allt lestur.
- Vöruhilla: flipar „Krónan“ | „Almennar vörur“. Krónan: Tilboð + 25 yfirflokkar (táknmyndir) → undirflokkar → vörur m. mynd/verði/afslætti; leit í Krónuúrvali; val fer á lista með SKU/verði.
- Uppskriftir: flipar „Frá Krónunni“ | „Tossalisti“. KronanRecipes.jsx: leit + flýtiflokkar, 458 uppskriftir, síðuskipting; uppskrift: mynd, tími, skammtar (± kvarðar magn), hráefni tengd Krónuvörum (afhaka það sem er til), „kostar um X kr.“, „Á innkaupalistann“ (velur lista) og „Í Krónukörfuna“ (KronanCart). Texti uppskriftar og aðferð.
- Tilboðsmerki á innkaupalista: vörur með ext_sku sem eru á tilboði fá „Tilboð −20%“ og tilboðsverð (líka í „Áætlað í Krónunni“).
- Prófað: gagnasnið allra endapunkta, parse + import + óskilgreind heiti. EKKI prófað í vafra (ekkert byggt hér) — þarf deploy og prufu.
- 18.11: Raddmyndband lokaútgáfa: markadsefni/tossalisti-rodd-med-rodd.mp4 (ný upptaka Sverris 18.11, 1,2× með atempo, 14,2 sek; smíðað með video_rodd_rodd3.py). Tilbúið í auglýsingu, utm_content=rodd.
- 18.11 kvöld: „Beint í verkið“ — auto-gestir úr auglýsingum fá engan velkomuskjá; lenda á innkaupalista með „Hvað vantar?“ (skrifa náttúrulega → parse-voice textahamur → sama yfirferð og rödd), Tala-hnappur ef hljóðnemi, dæmi-hnappar, „Skoða appið fyrst“. Atburðir qs_*. pageviews.utm_content vistað. Ástæða: 0 af 23 raddauglýsingagestum prófuðu rödd (hljóðnemi ekki í FB-vafra).

## Verðvakt og innhólf — 21. nóv. 2026
- **Verðvakt:** líma slóð á vöru í „Bættu við vöru eða límdu slóð…“ → edge-fall `price-watch` (action add) sækir heiti, mynd og verð (JSON-LD → lýsigögn → Gemini). Línan fær verð, hlekk og merkið „Verðvakt“. Dálkar á list_items: url, watch_id, price_first, ext_cur (ext_source='web').
- Tafla `price_watches` (ein röð á slóð, aðeins netþjónn). pg_cron `price-watch-hourly` (mín. 23) kallar action run með lykli úr private.app_secrets; hver vara athuguð á ~20 klst fresti, mest 40 í keyrslu. Lækkun ≥1% → skilaboð í innhólf þess sem vistaði.
- Þak: 30 vaktaðar vörur á notanda; vakt hættir 90 dögum eftir vistun eða þegar hakað er við. Gervigreind aðeins ef verð er ekki í gögnum síðunnar, og ekki aftur ef tölurnar í kringum verðið eru óbreyttar.
- Prófað á netþjóni 21.11.: rétt verð hjá IKEA, JYSK, ELKO, Epal, Hagkaup, A4, Heimkaup, Nexus (JSON-LD), Boozt (lýsigögn), Lyfju (gervigreind). BYKO virkar ekki (verð hlaðið í vafra). Icewear-slóðin í prófinu var ógild.
- **Innhólf:** bjalla á Heim (`Inbox.jsx`), töflur inbox_messages (user_id null = til allra) og inbox_state (seen_at). Stjórnandi getur sent öllum úr innhólfinu.
- Atvik: watch_add, watch_ok, watch_noprice, watch_fail, inbox_open.
- Óprófað: viðmótið í vafra (bygging og birting), „Lækkaði um“ á línu, innhólfið sjálft. Fyrra verð (was) er ekki lesið úr JSON-LD.

## Óskalisti með frátekt — 22. nóv. 2026
- Ný listategund `wish`. Heim: hnappurinn „Búa til óskalista“ / „Óskalistinn minn“. Óskir skrifaðar eða límdar sem slóð (Verðvakt fylgir).
- „Deila hlekk“ → `wish_share()` býr til tákn → `tossalisti.is/osk/<tákn>` (`WishView.jsx`, sjálfstæð síða í main.jsx, sjálfvirkur gestaaðgangur).
- Gestir: „Taka frá“ / „Hætta við“; aðrir sjá bara „Frátekið“ (nafnlaust). Eigandi (og meðlimir listans) fá aldrei frátektir: `wish_view()` felur þær á netþjóni. Töflurnar wish_shares og wish_claims hafa engar RLS-reglur (aðeins föll).
- Frátekt lifir þótt gestaaðgangi sé eytt; cleanup_idle_guests eyðir ekki gestum með frátekt.
- Ákvarðanir Sverris: nafnlaus frátekt, hlekkur án skráningar, einn listi á mann.
- Prófað í SQL (rúllað til baka): ókunnugur getur ekki búið til hlekk, eigandi getur ekki tekið frá né séð frátekt, annar gestur fær „taken“ og getur ekki afturkallað frátekt annarra, list_id lekur ekki. Óprófað: viðmótið í vafra.
- Atvik: wish_open, wish_share, wish_view, wish_claim, wish_unclaim.
- ATH (eldra): RLS-reglan members_insert leyfir hverjum sem er að bæta SJÁLFUM sér á lista ef hann veit list_id. Þess vegna skilar wish_view aldrei list_id. Þarf að skoða með boðsflæðinu.

## Tölvupóstval: nýjungar og Verðvakt — 22. nóv. 2026
- notification_settings: news_email (+news_email_at), price_email. Hök undir Áminningum: „Nýjungar í Tossalista“, „Verðvakt í tölvupósti“, „Tilboð og herferðir“ (Gríptu, óbreytt).
- Innhólf: skilaboð með action='news_email' sýna hnappinn „Já, sendu mér fréttir af nýjungum í tölvupósti“ (einn smellur). Verðlækkunarskilaboð bjóða „Fá verðlækkanir líka í tölvupósti“. Aðeins fyrir notendur með netfang (ekki gesti).
- Edge-fall `send-price-mail` (cron mín. 33): sendir verðlækkanir til þeirra með price_email, merkir inbox_messages.emailed_at. /afskra slekkur nú á öllum valkvæðum pósti.
- Óprófað: raunveruleg póstsending (engin verðlækkun enn). Ekki smíðað: fjöldasending á news_email-listann (þarf fall eins og send-offers).
- Atvik: optin_news, optin_price.
- Verðvakt hefur nú eigin inngang: hnappur á Heim opnar lista af gerðinni 'watch' (sama einfalda útlit og óskalisti, án deilingar). Slóð má áfram líma í hvaða innkaupalista sem er.
- Heiti: listinn/hnappurinn heitir „Kaupa seinna“ (ákvörðun Sverris 22.11.); „Verðvakt“ er heiti á tilkynningunni/merkinu á vörunni.
- Innhólf heitir nú „Tilkynningar“: ein bjalla í hausnum með teljara opnar þær; tannhjól í glugganum opnar stillingar (áminningar og tölvupóstur). Ólesin tilkynning sést líka sem spjald efst á Heim. Umslagið á Heim fjarlægt.

## SEO-efnissíður — 22. nóv. 2026
- `scripts/gen-seo.mjs` býr til: /uppskriftir/ (yfirlit) + /uppskriftir/<id>/ fyrir allar 76 uppskriftir (schema.org Recipe, brauðmolar, „Fleiri uppskriftir“), /verdvakt.html, /oskalisti.html, /jolainnkaup.html, /vikumatsedill.html (FAQ-schema á verðvakt og óskalista), uppfærir „Fleiri leiðbeiningar“ á öllum síðum og sitemap.xml (89 slóðir). Keyra aftur ef uppskriftum er breytt.
- Heimilisbókhald og sparnaður styrkt: Sigga og Jón (/siggaogjon), Excel vs. app, Kaupa seinna, vikumatseðill, FAQ-schema. index.html (seo-pre) tengir á nýju síðurnar.
- Nýjar uppskriftir í appinu: mömmukökur, piparkökur, hálfmánar, möndlugrautur; nýr flokkur „Jól“.
- Djúptengill `/?uppskrift=<id>`: sjálfvirkur gestaaðgangur, sleppir velkomuskjá, opnar „Setja á listann“-gluggann (býr til innkaupalista ef enginn er). Atvik: recipe_link.
- ATH: 66 af uppskriftunum eru merktar innblæstri frá íslenskum uppskriftavefjum (authorName/sourceUrl); síðurnar sýna „Innblástur: <vefur>“ með hlekk.
- Eftir deploy: senda sitemap aftur í Search Console og skoða eftir 3–4 vikur.
- 22.11. eftir deploy: uppskriftasíður og djúptengill staðfestir í loftinu (glugginn opnast með hráefnunum). Sitemap sent aftur í Search Console.
- Lagað (bíður deploy): canonical, og:url og sitemap nota nú slóðir án .html (Netlify ber síðurnar fram þannig og endurskrifar tengla). Magn í uppskriftum námundast ekki þegar skammtafjöldi er óbreyttur (125 g var 130 g). Vörulínur fá aðeins stóran fyrsta staf, ekki hvert orð („Smjör 225 g“, ekki „Smjör 225 G“).

## Sex smíðaverk kláruð — 22. nóv. 2026
- **Push:** `send-price-mail` (cron */10) sendir nú líka persónulegar tilkynningar (kind price/join) sem push til þeirra með push_enabled, utan næðistíma; inbox_messages.pushed_at. Prófað: 1 push sent (Dyngja-prófunin).
- **„X gekk í listann“:** accept_invite skrifar tilkynningu (kind join) til þess sem bjó til boðið og eiganda listans; push fylgir.
- **Sjálfvirk hreinsun:** list_items.checked_at (trigger) + archived_at; cron `archive-bought-items` kl. 04:30 geymir (archive) hakaðar vörur á innkaupalistum sem voru hakaðar fyrir >6 klst. Ekki eytt: brand_dashboard og mælingar halda gögnunum. store.js sýnir aðeins archived_at is null. Texti undir „Allt komið í körfuna“.
- **Samþykki fyrir illa lesnum kvittunum:** hnappurinn „Senda okkur kvittunina“ í kvittanaskannanum (blurry/empty/unverified/mismatch, ekki fyrir stjórnanda). scan_reviews.consent; RLS: notandi má setja inn eigin línu með consent=true og hlaða upp í scan-review/<uid>/; aðeins stjórnandi les/eyðir. Lofað: „eytt eftir yfirferð“ → eyða í Yfirferð eftir skoðun.
- **Afsláttur á vöru:** parse-receipt v32 (samstillt við v30 sem var nýrri en staðbundna skráin: VSK-tafla o.fl.) skilar `discount` á línu; framendi dregur frá vörunni, afgangur verður „Afsláttur“. Prófað með tilbúnum kvittunum: tveir vöruafslættir paraðir rétt; félagsafsláttur af samtölu helst sem sér lína.
- **„Skoða appið fyrst“** sýnist aðeins gestum; skráðir notendur sjá „Loka“.
- Bíður deploy (framendi): hreinsunartexti, samþykkishnappur, afsláttur í framenda, Loka-hnappur, tilkynningar til notanda virka þegar framendi les archived_at.

## Samræmd verslunarheiti — 22. nóv. 2026
- Bókhaldið flokkaði þegar eftir keðju (storeChain). Nú: fleiri keðjur (Prís, Húsasmiðjan, BYKO, JYSK, Vínbúðin, Lyf og heilsa, SPAR, Te & kaffi o.fl.), íslenskir stafir einfaldaðir við samanburð, „ehf.“ burt og HÁSTAFIR lagaðir.
- Nýtt `storeLabel()`: birting „Bónus · Spöng“, „ELKO · Lindir“ í bókhaldi og kvittanasafni. Upprunalega heitið helst óbreytt í `purchases.store` (fingrafar/tvítekningarvörn óbreytt).
- DB: `purchases.store_chain` (trigger, fall `store_chain_name()`), fyllt fyrir allar kvittanir: 70 Bónus-kvittanir úr 18 afbrigðum, 61 Krónu úr 16. Fyrir greiningar og bankasamtal.
- ATH: eldra fallið `store_chain(s)` (notað af brand_dashboard, skilar „Aðrar verslanir“ utan matvörukeðja) var látið óbreytt.

## Facebook-tenging — 22. nóv. 2026
- `src/lib/social.js` (FACEBOOK_URL = facebook.com/tossalisti, notendanafn sótt 22.11). Heim: spjald „Fylgdu Tossalista á Facebook“ neðst, ekki fyrir nýja gesti, hverfur eftir smell eða ×. Atvik fb_follow_click. Listapanell: „Facebook“ hjá Persónuvernd.
- Allar efnissíður og index.html (seo-pre) fá „Fylgdu Tossalista á Facebook“; WebApplication-schema fær sameAs. gen-seo.mjs: FACEBOOK fasti.
- Ekki gert: tenglar í tölvupóstum (send-welcome o.fl. – athuga fyrst að staðbundnar skrár passi við útgáfur í loftinu), Instagram (vantar slóð).
- 22.11: Instagram bætt við (https://www.instagram.com/tossalisti.is/): social.js, spjaldið á Heim („Fylgdu Tossalista“ með Facebook- og Instagram-hnöppum, atvik ig_follow_click), listapanell, allar vefsíður, sameAs, velkomupóstur (public/postur/velkomin.html), verðlækkunarpóstur (send-price-mail v3).
- Ekki breytt: send-offers (Gríptu-tilboðspóstur) — staðbundin skrá ekki borin saman við útgáfu í loftinu.
- **ÁMINNING: næsta tilkynning til allra notenda á að innihalda „Fylgdu okkur á Facebook og Instagram“** (ákvörðun Sverris 22.11.).

## Black Friday auglýsing — 23. nóv. 2026
- Valið: `markadsefni/tossalisti-blackfriday-stutt.mp4` (7,8 sek, Reels/Stories; eitt skilaboð + lokamynd með lógói; tónlist = intró lagsins, án söngs). Skript: blackfriday_video_stutt.py.
- Ákvörðun Sverris: fer út seinna í vikunni, ekki á mánudegi. Kvittanaauglýsingin rennur út mið. 25.11 kl. 16:34 og fer illa af stað eftir endurræsingu (88 kr/lending).

## Áframsendar kvittanir (23.11.2026)
- Notandi áframsendir rafræna kvittun (PDF frá ELKO o.fl., mynd, eða kvittun í meginmáli) á sitt netfang `<tóki>@kvittun.tossalisti.is`.
- Edge-fall `inbound-receipt` (verify_jwt=false, Svix-undirskrift staðfest): Resend `email.received` → sækir skeytið og viðhengi → vistar í `receipts/<uid>/mail/…` + röð í `mail_receipts` (status new) + tilkynning (kind 'mail', action 'mail_receipt'). Hámark 30/dag á notanda, 3 skrár á skeyti, 10 MB.
- Enginn Gemini-kostnaður við móttöku: lesið þegar notandinn ýtir á „Lesa inn“ (Kvittanir & ábyrgðir) → sami skanni og staðfesting. PDF geymt í kvittanasafni (receipts bucket leyfir nú application/pdf og text/plain).
- Töflur: `receipt_mail` (user_id, token), `mail_receipts`. RPC: `my_receipt_mail()`, `reset_receipt_mail()` (gestir fá ekkert netfang).
- Kveikt á eiginleikanum í appinu með `app_settings` key `inbound_domain` (jsonb strengur). Engin færsla = falið.
- send-price-mail v5: push fyrir kind 'mail' líka.
- Prófað: parse-receipt les PDF-reikning (vörur, afslátt, 5 ára ábyrgð, samtala stemmir) og texta úr pósti.
- Bíður Sverris: Resend Receiving á kvittun.tossalisti.is (MX), webhook á inbound-receipt, leyndarmál RESEND_WEBHOOK_SECRET.

## Lendingarsíða /kvittun (23.11.2026)
- `src/components/ScanLanding.jsx`, leið í main.jsx (`/kvittun`). Dæmakvittun (data/demoReceipt.js, sama og í skannanum) + einn hnappur „Skanna kvittun“ → skannlína 1,6 sek → flokkuð niðurstaða → skráning (netfang + lykilorð, valfrjálst fréttabréf) → appið opnar skannann strax (localStorage `tossa.openScan`, lesið í App.jsx).
- „Prófa með minni kvittun án skráningar“ → gestur (shouldAutoGuest les `tossa.openScan`) beint í skannann.
- Mælingar (landing_events): lp_view, lp_scan, lp_result, lp_lines, lp_focus_email, lp_signup_click/ok/err, lp_try_guest, lp_open_scan.
- Í loftinu 23.11: nýir gestir af Facebook/Instagram á forsíðunni (/) fá lendingarsíðuna sjálfkrafa (main.jsx fbNewVisitor) — engin breyting á auglýsingaslóð. /kvittun opin öllum. Undanþegnir: invite/uppskrift/reset/griptu/esc, tossa.known/noAuto/openScan, virk seta.

## REGLA: aldrei krafist innskráningar (25.11.2026)
- Allir nýir gestir fara beint inn í appið sem gestir (landing.js shouldAutoGuest). Innskráningarsíða aðeins ef tækið hefur skráð sig inn áður (tossa.known), notandi valdi „Skrá inn“ (tossa.noAuto), innskráningarhlekkur/reset/griptu, eða vélmenni.
- Lendingarsíðan (nýir af FB/IG): „Skanna mína kvittun“ (gestur → skanninn) eða „Sjá dæmi fyrst“. Eftir dæmið: Skanna mína kvittun, „Minntu mig á“ (bara netfang + Í kvöld/Á morgun/Um helgina) og valfrjáls skráning.
- ?skanna=1 í slóð opnar skannann (main.jsx → tossa.openScan).

## Áminningar um fyrstu kvittun (edge-fall scan-reminders, cron */10)
- A) scan_reminders (RPC request_scan_reminder, anon): ein áminning á völdum tíma + ein eftirfylgni eftir 7 daga ef engin kvittun. GET ?stop=<tóki> afþakkar.
- B) onboarding_due(): nýskráðir 20–48 klst án kvittunar fá EINN póst (onboarding_mails kind day1).
- Hnappurinn í pósti = Supabase magic link → /?skanna=1. Notandi stofnaður ef ekki til (staðfestist við smell).
- POST {dry:true} með x-cron-key sýnir hvað yrði sent.
- Gestur → skráning (25.11): „Skrá inn“ í gestastikunni geymir prufuaðganginn (tossa.guestSession) og skráir út aðeins staðbundið. Velji hann svo „Nýskráning“ (netfang eða Google) verður prufuaðgangurinn að skráða aðganginum (updateUser / linkIdentity) og allt fylgir. „Halda áfram sem gestur“ endurheimtir hann. Gestastikan: „Stofna aðgang“ (áður „Vista aðgang“).
- Kvittananetfang (25.11): <gælunafn>-<3 stafir>@kvittun.tossalisti.is, t.d. sigga-k7p. Sjálfgefið gælunafn úr netfangi notandans (receipt_alias_clean, íslenskir stafir umritaðir). Notandi getur breytt nafni (reset_receipt_mail(p_alias)) → nýtt netfang. „Sýna í búðinni“ birtir netfangið stórt á skjá. inbound-receipt v2 les nýja sniðið.


## UX-yfirferð 26.11.2026 (bíður deploy)
- **Villa löguð — til baka/áfram:** þegar glugga var lokað með hnappi í sama andartaki og sýn breyttist (kvittun vistuð → Bókhald; Tilkynningar → „Opna listann“) lenti `history.back()` frá glugganum á nýju slóðinni og sýnin hoppaði til baka. Notandinn sá því aldrei flokkuðu útgjöldin eftir skönnun. Lagað í `lib/backstack.js` (`whenHistoryIdle`, popstate-hlustandi skráður við innlestur + `stopImmediatePropagation`) og slóðarskrif í `App.jsx` bíða.
- **Til baka lokar nú líka:** listavalmynd, „Stofna aðgang“ (áður endurhlóðst síðan og innslegið glataðist), „Eyða reikningi“, smágluggar lista (breyta/úthluta/áminning/deild/börn/verðlaun/skema), smágluggar bókhalds, opin uppskrift.
- **`lib/isLocale.js`:** íslenskt tölu-/dagsetningasnið þar sem vafrinn kann ekki `is-IS` (Chrome sýndi „November 26, 2026“ og „3,837 kr“). Sett upp í `main.jsx`.
- **Útlit:** ✕ í gluggum og „…“ í listavalmynd voru óstílaðir gráir kassar; fótur listavalmyndar flæddi út á 375px. Undirfyrirsögn Heim („kláraðu fyrsta verkið…“) birtist nú aðeins þeim sem eru með verkefnalista.
- Prófað: hermun á vafrasögu í node (5 sviðsmyndir), Babel-parse, undef-check. Villan staðfest í lifandi appi fyrir lagfæringu.
- **Ólagað / tillögur:** dæmakvittun er blindgata (42 opnuðu, 2 fóru í alvöru skönnun); „Kaupa seinna“ og „Óskalisti“ taka pláss efst á Heim en eru nánast ónotuð (2 og 1); listinn sjálfur lendir undir „Fleiri algengar vörur“.

## Boð á lista í tölvupósti 28.11.2026 (framendi bíður deploy)
- Áður sendi „Bjóða með netfangi“ engan póst: `share_list` bætti aðeins notanda sem var þegar með aðgang á listann, annars villa sem sást illa.
- Nýtt edge-fall `invite-email` (v1, verify_jwt=true, skráin er heimildin): býr til boðshlekk í nafni notandans (`create_invite`) og sendir póst gegnum Resend, reply-to = sendandinn. Aðeins skráðir notendur (ekki gestir), mest 10 boð/sólarhring, sama netfang+listi ekki oftar en á 10 mín.
- Tafla `list_invite_mails` (RLS, aðeins þjónustulykill). `store.sendInviteEmail`, `App.emailInvite` (share_list fyrst, svo póstur), `ShareModal` sýnir stöðu í glugganum. Atburður `invite_email`.
- Óprófað enda á milli (þarf innskráðan notanda): prófa eftir deploy.
- share_list: skráður viðtakandi fær nú tilkynningu í appinu (inbox_messages, kind 'join', með „Opna listann“). Migration share_list_inbox_notice. sw.js v5 + útgáfuathugun í main.jsx (appið endurhleður sig eftir deploy).

## Krónan: eigin lykill á notanda 28.11.2026 (framendi bíður deploy)
- Áður: einn sameiginlegur KRONAN_TOKEN (stjórnandi) og netfang skrifað fast í kóðann. Nú: aðgangslisti `private.kronan_users` (stjórnandi + Eva) og hver notandi með SINN lykil.
- Lyklar í Supabase Vault (`kronan_token_<uid>`), aðeins service_role les (`kronan_token_get/set/clear`, `kronan_user_allowed`). `kronan_status()` segir appinu allowed/has_token/admin.
- Edge-fall `kronan` v7: `token_set` (prófar lykil gegn /me/ áður en vistað), `token_clear`; notandi á lista fær 428 `no_token` án eigin lykils — aldrei lykil stjórnanda. Stjórnandi notar áfram KRONAN_TOKEN ef hann á engan eigin.
- Framendi: `KronanConnect.jsx` (Listarnir mínir → „Tengja Krónuna (prófun)“), `store.kronanStatus/SetToken/ClearToken`, `kronanOn` í App.jsx í stað fasts netfangs.
- Bæta notanda við prófun: `insert into private.kronan_users(user_id) values ('<uid>')`. ALDREI er gengið frá pöntun. Óprófað enda á milli.

## Lendingarsíða: myndavél beint + mælingar 29.11.2026 (bíður deploy)
- Greining 26.–29.11.: `lp_scan` = „Sjá dæmi fyrst“ (22 smelltu, enginn hélt áfram). „Skanna mína kvittun“ = `lp_try_guest_start`/`lp_try_guest` (8 smelltu, allir komust í skannann, 7 fóru án myndar, 1 lestur mistókst). 0 nýskráningar síðan 26.11.
- Breyting: „Skanna mína kvittun“ á lendingarsíðunni opnar myndavélina innan smellsins (falið `<input capture>` í `ScanLanding.jsx`). Myndin fer í `window.__tossaScanFile`, `main.jsx` (`LpRoot`) skiptir yfir í `<App />` án endurhleðslu og `App.jsx` opnar skannann með `initialFile`.
- Varaleið: merkið `tossa.lpCam` stendur eftir ef síðan var drepin með myndavélina opna → `lp_cam_reload`, `korfan.camMode=live` og gamla flæðið (`goApp`).
- Nýir atburðir: `lp_cam_open`, `lp_cam_photo`, `lp_cam_nofile`, `lp_cam_reload`, `lp_scan_file`; í skanna: `scan_cam_tap`, `scan_gallery_tap`, `scan_cam_auto_opened`, `scan_cam_auto_blocked`, `scan_cam_nofile`, `scan_cam_reload`.
- Óprófað á síma. Opið: opna „Vel gert! Viltu vista þetta?“ sjálfkrafa eftir fyrstu kvittun (ekki samþykkt enn).

## Skráning aftur við dyrnar + skráning eftir fyrstu kvittun 29.11.2026 (bíður deploy)
- **Reglan „aldrei krefjast innskráningar“ er felld úr gildi að hluta (ákvörðun Sverris 29.11.).** Ástæða: 16.–22.11. skilaði skráningarsíðan við dyrnar um 5% (37 af ~730 FB-gestum); 26.–29.11. („allir beint inn“) 0 af ~115.
- `shouldAutoGuest` (lib/landing.js): beint inn sem gestur aðeins með erindi — mynd/skanni af lendingarsíðu (`__tossaScanFile`, `tossa.openScan`), `?invite`, `?uppskrift`, `?add`. Aðrir nýir gestir sjá skráningarsíðuna með hlekknum „Prófa strax — án skráningar“.
- `nudgeSave('receipt')` opnar nú `SaveAccount` einu sinni, 2,5 sek eftir fyrstu vistuðu kvittun gests: „Kvittunin er lesin. Stofnaðu aðgang til að geyma hana“, með „Halda áfram án aðgangs“.
- Nýir atburðir: `save_shown`, `save_google`, `save_email_click`, `save_ok`, `save_confirm_sent`, `save_skip`.
- Mat: bera hlutfall nýskráninga saman við ~5% eftir um 300 FB-gesti.

## Sjálfvirk vistun fyrstu kvittunar 30.11.2026 (bíður deploy)
- Mælingar 29.–30.11. (4 opnuðu myndavél af lendingarsíðu): 1 fékk kvittun lesna rétt tvisvar en ýtti aldrei á „Vista kvittun“; 2 fóru úr myndavélinni án myndar; hjá 1 drap Facebook-vafrinn á iPhone síðuna (`lp_cam_reload`). `scan_cam_auto_blocked` í öll 5 skiptin: myndavél opnast aldrei án smells.
- `ReceiptScanner` fær `autoSave` (App: `purchases.length === 0`, þ.e. aðeins FYRSTA kvittun notanda). Standist lesturinn öll próf (≥2 línur, verslun, dagsetning innan 120 daga, samtala > 0, `check.ok === true`, mynd ef krafist, ekki tvítekning) er vistað strax → Bókhald → skráningargluggi hjá gestum. Annars yfirferðarskjár eins og áður.
- Atburður `scan_autosave`. Toast: „Kvittunin er vistuð. Þú getur breytt henni eða eytt hér í bókhaldinu.“ Óprófað í vafra.

## Flæði eftir tæki + dæmahlekkur 30.11.2026 (bíður deploy)
- iPhone í Facebook-/Instagram-vafra (`inAppPlatform()==='ios'`): „Skanna mína kvittun“ á lendingarsíðu opnar INNBYGGÐU myndavélina (`CameraCapture`, getUserMedia) svo síðan fari ekki í bakgrunn og verði drepin. Aðrir fá myndavél símans. Höfnun leyfis / „Nota myndavél símans“ → myndavél símans. Sama sjálfgefna regla í `ReceiptScanner` (camMode 'live') ef notandinn hefur ekki valið annað.
- Atburðir: `lp_plat_{ios_inapp|android_inapp|ios|android|desktop}`, `lp_live_open`, `lp_live_ready`, `lp_live_denied`, `lp_live_unavailable`, `lp_live_photo`, `lp_live_to_system`, `lp_live_close`.
- „Sjá dæmi fyrst“ er nú textahlekkur undir aðalhnappnum („Engin kvittun við höndina? Sjá dæmi“). Áður völdu flestir dæmið (5 á móti 1 þann 30.11.) og enginn hélt áfram þaðan.
- Leiðrétting: `lp_cam_reload` (síða drepin) er 1 staðfest tilvik af 4, ekki 2. Óprófað á síma.

## Vinnuregla: safna breytingum í útgáfur (30.11.2026)
- Hver Netlify-útgáfa kostar 15 einingar; 117 útgáfur á tímabilinu 7.11.–6.12. kláruðu mánaðarskammtinn (1.000) 28.11. Keyptar 500 í viðbót, 241 eftir 30.11. Nýr skammtur 6.12.
- Regla: litlum breytingum er safnað saman og beðið um EINA útgáfu þegar pakkinn er tilbúinn. Aðeins brýnar lagfæringar (bilun í lifandi flæði) fara út stakar.
- Óútgefið 30.11.: innbyggð myndavél fyrir iPhone í Facebook-vafra + dæmahlekkur á lendingarsíðu.
- Raddauglýsing (kvittanir): formatið ákveðið — rödd 1,1×, lagið óklippt frá byrjun, styrkur lækkaður við 8. sek þegar söngurinn byrjar. Sverrir tekur röddina upp aftur; `markadsefni/video_kvittun_rodd.py` þarf þá nýja tíma (VOICE_OFFSET, VOICE_END_SRC, SCENES).

## Raddauglýsing (kvittanir), samsett rödd 30.11.2026
- `markadsefni/tossalisti-kvittun-rodd-samsett.mp4` (13,3 sek): upptaka B (lesin hægar) + lokasetningin úr upptöku A. Rödd 1,2×, lagið óklippt frá byrjun, styrkur lækkaður við 8. sek.
- Samsetning raddar: `ffmpeg -i rodd-kvittun-261130-b.m4a -i rodd-kvittun-261130.m4a -filter_complex "[0:a]atrim=0:12.60,asetpts=N/SR/TB,highpass=f=80,afftdn=nf=-28,deesser=i=0.6:m=0.6:f=0.5:s=o,highshelf=f=6000:g=-6[b];[1:a]atrim=12.99:17.07,asetpts=N/SR/TB,highpass=f=80,afftdn=nf=-28,deesser=i=0.6:m=0.6:f=0.5:s=o,volume=1dB[a];[b][a]acrossfade=d=0.04[o]" -map "[o]" -ar 48000 -ac 1 rodd-kvittun-samsett.wav`
- Smíði: `python3 video_kvittun_rodd.py tossalisti-kvittun-rodd-samsett.mp4 rodd-kvittun-samsett.wav Smart_Cart_Anthem_90871_Lyria_3_Pro.mp3 hreinsad`
- Lærdómur: hærri i/m í ffmpeg-deesser hækkar s-toppana; i=0.6:m=0.6 mældist best. Claude heyrir ekki hljóð — Sverrir dæmir.

## Raddauglýsing (kvittanir): lokadrög 30.11.2026
- `markadsefni/tossalisti-kvittun-rodd-lokadrog.mp4`, 13,7 sek, 1080×1920. Sverrir: „alveg að smella“. Ekki endanlega samþykkt; opið: dósahljóð (lækkað 4 dB við 1,2 kHz, óstaðfest), val á „Tossalisti – ókeypis“ (10 útgáfur í `tossalisti-okeypis-samanburdur.m4a`).
- Rödd: upptaka D (`rodd-kvittun-261130-d.m4a`, síðasta takan frá 45,75 sek), 1,2×, endar á „Tossalisti. Ókeypis.“ („Prófaðu næstu kvittun“ sleppt). Texti: „Hvert fóru peningarnir í þessum mánuði? Taktu mynd af kvittuninni. Tossalisti les hana fyrir þig og þú sérð nákvæmlega í hvað peningarnir fóru. Tossalisti. Ókeypis.“
- Lokamynd: „Skannaðu næstu kvittun“ undir hnappinum. Tónlist: lagið óklippt frá byrjun, lækkað við 8. sek undir talinu, lyftist í fullan styrk eftir síðasta orðið og lifir ~3 sek.
- Smíði: `python3 video_kvittun_rodd.py tossalisti-kvittun-rodd-lokadrog.mp4 rodd-kvittun-261130-d.m4a Smart_Cart_Anthem_90871_Lyria_3_Pro.mp3` (allar stillingar í skriptinu).
- Eftir fyrir herferð: dagsfjárhæð og tímabil (Sverrir), ein app-útgáfa (iPhone-myndavél + dæmahlekkur), hlekkur `tossalisti.is/kvittun?utm_source=facebook&utm_campaign=kvittun-rodd-des`, Meta-auðkenning fyrir 4.12.

## 3.12.2026 — Aldur og auglýsing
- FB-auglýsing „Kvittun rödd“: 65+ fóru úr 46% í 80% af smellum (1.–3.12), skráningar 6→2→0. Ad set þrengt í 30–50 ára, Advantage+ audience af (3.12 kl. 21). Bera saman 4.12.
- Engin aldursgögn um skráða notendur. Síðar: valfrjáls könnun (aldursbil, fjöldi í heimili) og/eða Meta pixel CompleteRegistration (krefst samþykkisborða).
- Fyrsta raunverulega rafræna kvittunin kom 3.12 (PDF). 6 hafa sótt kvittananetfang. Áminning eftir 7 daga + leiðbeiningar um sjálfvirka áframsendingu: bíða þar til fleiri notendur.
- TIL MINNIS (Sverrir 4.12): Mánaðamótaherferðir byrja fyrr, u.þ.b. 3–4 dögum fyrir mánaðamót og standa 1–2 daga fram yfir. Fólk hugsar mest um peninga rétt fyrir útborgun, minna eftir. Næsta tækifæri: ~27.12–2.1 (athuga jólaáhrif) og ~27.1–2.2. Stöðluð áætlun: hærri dagsfjárhæð í stuttan tíma.
- Markhópur (Sverrir 4.12): 30–50 ára er kjarnahópurinn (mestu heimilisútgjöldin, verslar mest). Halda því. Yngri hópur (t.d. 20–30) þegar Gríptu-verðlaun fara í loftið. 4.12 til kl. 15: færri gestir (26 vs 72) en tvöfalt hlutfall sem skannar (15% vs 8%).
- 4.12 með 30–50: CPM 838, LPV 43 (~92 kr/stk vs ~21), FB eyddi í stökkum (kl. 17 og 23 ~1.250 kr hvort). 5.12: víkkað í 25–55, reels overlay tekið út, Advantage+ audience áfram af. Lærdómur: ekki of þröngt með lítilli fjárhæð og stuttri herferð.
- HUGMYND (5.12): Færeyjar (Bónus er þar). Allir tala dönsku → dönsk útgáfa nægir (nýtist líka í Danmörku síðar). Þarf: danskt viðmót/lendingarsíða/póstar, kvittanalestur í DKK og færeyskum verslunum (SMS, Miklagarður, FK o.fl.), færeysk persónuverndarlög. Tímasetning: þegar Ísland er komið í nokkur hundruð virka notendur. Byrja á ódýrri prufu: dönsk lendingarsíða + ~2.000 kr/dag í viku.
- Bónus opnaði bonus.is/saekja-kvittun (uppfært 3.12): sækja rafræna kvittun fyrir kortagreiðslu daginn eftir. Sverrir prófar → ef PDF, benda notendum á að senda á kvittananetfangið (lausn á stórum kvittunum). Ekki sækja sjálfvirkt (kortaupplýsingar).
- 5.12 DEILING: 22 bjuggu til boð (26 hlekkir), aðeins 4 opnuð, 0 nýir notendur úr boðum. Líkleg villa: hlekkur búinn til EFTIR smell → iPhone hafnar deilingarvalmynd. Lagað (hlekkur sóttur við opnun glugga + SMS/Messenger/WhatsApp/Póstur/Afrita, mælingar share_*). Minna þá 15 sem eru einir á lista á deilingu SÍÐAR (Sverrir ákveður). Deiling = aðalvaxtarleiðin (sbr. Óskar: 66 þús skráðir, 700/dag).
- Óskar: árstíðabundið, ekki ógn núna. Óskalisti/jólagjafir sem vaxtarleið á næsta ári ef notendafjöldi leyfir.
- 6.12: JÓLAPAKKI (í næsta push): /jol lendingarsíða (prufukvittun með gjöfum, skilafrestur+ábyrgð, lp_jol_view); áminningar í tölvupósti (notification_settings.reminder_email, send-reminders v12 sendir póst ef ekkert push — skilafrestur/ábyrgð/gjafakort kl. 10); gluggi eftir vistaða kvittun „Viltu að við minnum þig á?“ (push / tölvupóstur / ekki núna, einu sinni á tæki, ekki fyrir gesti; remind_*); „Jólaskil 15.1.“ sem skilafrestsval f. kaup 15.11–31.12 (lib/holidayReturn.js); ábendingaspjald á heimaskjá (voice/warranty/wallet/share, eitt á dag, tip_*). Handrit jólaauglýsingar í spjalli 5.12.
- 6.12 VIRKNI: 86 notendur, 47% hafa ekkert gert, aðeins 5 af 60 (eldri en 14 d) enn virkir. Áætlun (röð): 1) innsýn eftir hverja kvittun [GERT: lib/receiptInsight.js, toast 8 s, insight_<type>: verðbreyting / mánuður vs síðasti / ferðir í keðju / flokkur / dýrasta vara / fyrsta] 2) boð til maka eftir 3. kvittun 3) vikupóstur „Vikan þín í tölum“ (opt-in) + „Fyrsta vikan“ áskorun 4) „Árið þitt í innkaupum“ deilikort um áramót 5) öpp í verslanir (push á iPhone) 6) Krónu-kvittanir, ASÍ/Neytendasamtök, stofnandi í FB-hópum, mæla kostnað á VIRKAN notanda. Norðurstjarna: heimili sem skanna ≥1 kvittun á viku (~12 núna).
- 6.12 (Sverrir): EKKI tala um „maka“ — margir búa einir eða með öðrum. Orðalag: „heimilið“ / „þau sem þú býrð eða verslar með“. Boð eftir 3. kvittun sett í BIÐ.
- VINNUREGLA (Sverrir 6.12): Vera HREINSKILINN, ekki sykurhúða, ekki bergmálshellir. Segja beint þegar eitthvað er veikt eða rangt, líka eigin fyrri ráð.
- 6.12: Stefnuskjal „Tossalisti – stefna, hugmyndir og forgangsröðun (des 2026)“: https://claude.ai/artifact/QGstf9N4BTDpdJ1Dwj4WKZ — Gríptu er vélin, sala fyrst, Ölgerðarprufa jan–feb (OJ&K varaleið), byggingarstopp, markmið 31.12: 130/25, 31.1: 200/50 + 1 prufa, 31.3: 500/120 + 2 aðilar.
- 5.12 FORGANGUR (Sverrir): 1) Nathan-prufan RÆST (tilbúin síðan 10.11: 10 vörur, gjafakarfa, rewards_enabled=false, test_users=[stjorinn88] — tæma fyrir ræsingu). Ýta á eftir Hildi — „þeir sem garga hæst fá athyglina“. 2) Ganga frá kaupum á Wonder ehf. → D-U-N-S → Apple/Google fyrirtækjaaðgangur → öpp í jan; líka forsenda samninga við Nathan/Ölgerð. 3) Óli/Ölgerðin með Nathan sem fordæmi. 4) OJ&K. 5) Jólaherferð.
- VERKEFNI SUN 6.12: push+símapróf; drög: póstur til meðeiganda Wonder á ENSKU, skilaboð til Hildar (Nathan), póstur til Óla (Nathan sem fordæmi); athuga ársreikningaskil Wonder. MÁN 7.12: Hildur (símtal), Óli (póstur fyrir hádegi), meðeigandi (póstur), OJ&K forstjóri (skilaboð).
- 6.12: Auglýsing látin klárast óbreytt (lýkur 7.12 kl. 22:41). Lærdómur: þrenging + Advantage+ af → gestir 119→58→42 en skráningar 0→2→3; tvær breytingar á 2 dögum endurræstu lærdóm. JÓLAHERFERÐ 15.12: ný herferð 25–55, víðar birtingarstöður, lifetime budget (jafnari dreifing), engar breytingar fyrstu 3 daga, mæla kostnað á skráningu/skönnun.
- 6.12: Raddauglýsingin „Kvittun rödd“ (tossalisti-kvittun-rodd-lokadrog.mp4) = fast efni fyrir hverja mánaðamótaherferð. Jólamyndband (/jol) byggt á video_kvittun_rodd.py + ný upptaka Sverris (4 línur) — fyrir 15.12.
- ATH 6.12: Ölgerðin bað 6.11 um tillögu að prufu (verðlaun: bíómiðar/máltíðir frá þeim); stuttur póstur sendur Óla + markaðsstjóra 9.11 — ekkert svar í ~4 vikur. Næsti póstur = EFTIRFYLGNI til beggja, ekki nýtt tilboð.
- HUGMYND (Sverrir 6.12): Te & Kaffi sem samstarfsaðili — kaffi í búðum + eigin kaffihús → lokað kerfi: stig fyrir kaffi úr búð, útleysing á kaffihúsi (lágur jaðarkostnaður, dregur fólk inn). Árekstur við OJ&K í kaffiflokki — velja einn. Einkunn 4,5, samtal í jan.
- ÁKVEÐIÐ 6.12 (Sverrir): Te & Kaffi er „fullkominn samstarfsaðili“ → kaffiflokkurinn til Te & Kaffi, samtal í DES. OJ&K–Ísam fær aðra flokka (ekki kaffi) til að forðast árekstur. Hringlokunar-hugmyndir safnast í stefnuskjal (SS pylsur ↔ pylsuvagn, bíó, líkamsrækt o.fl.).
- 7.12: Póstur SENDUR til eigenda Te & Kaffi (Gríptu, Fetch-fyrirmynd, kaffi úr búð → stig → útleysing á kaffihúsi, boð um fund fyrir jól). Eftirfylgni ef ekkert svar: fim 10.12.
- HUGMYND (7.12, Í BIÐ — byggingarstopp): áminning við greiðslu. iPhone: Shortcuts „Transaction“-sjálfvirkni (iOS 17+, Apple Pay) → opnar skanna / „Mundu kvittunina“; tilbúin flýtiskipun + leiðbeiningasíða. Android: ekki raunhæft (tilkynningalestur ágengur). Síðar í appi: staðsetningaráminning við matvöruverslun. Eftir jólaherferð.
- 7.12: Fótbolti.net (Konráð Elí Kjartansson, 848-7574, markaðsfulltrúi; ~30 þús daglegir lesendur) bauð desemberpakka → afþakkað, hann hefur samband í FEBRÚAR. Möguleiki: Gríptu-herferð með Ölgerðinni (gos/snakk, fótboltaáhorfendur) sem Ölgerðin greiði.
- 7.12 ★ TE & KAFFI SVARAÐI SAMDÆGURS: Kristín María Dýrfjörð (eigandi, 695 2233) — „áhugavert að tengja þessa markaði saman, höfum viljað það lengi en ekki haft lausn“. Fyrir nokkrum árum: toppar af kaffipokum → kaffibolli (myndu ekki gera það í dag — spyrja AF HVERJU). Bauð mið 16.12 e.h. eða fös 18.12 f.h.
- ★ 7.12 (Sverrir): SÖMU EIGENDUR að Nathan & Olsen, Emmessís og Huppu-ísbúðunum → Nathan getur LOKAÐ HRINGNUM: Emmessís (eða Nathan-vörur) keypt í búð → stig → ís í Huppu. Bæta við Nathan-prufuna (fyrst ræsa grunnprufu, svo Huppa sem útleysing). Ræða við Hildi.
- 7.12: Póstur SENDUR til Óla hjá OJ&K–Ísam (vinur, fótbolti vikulega; Arnar í cc) — Gríptu, Fetch-fyrirmynd, boð um kaffibolla fyrir jól m. markaðsfólki. ATH: ekki kaffiflokkur (frátekinn f. Te & Kaffi). Eftirfylgni ef ekkert svar: fim 10.12 (eða í fótboltanum).
- ATH nöfn: „Óli“ hjá Ölgerðinni ≠ „Óli“ hjá OJ&K–Ísam.

## SAMANTEKT 7.12.2026 (kvöld)
- SALA: Te & Kaffi → fundur MIÐ 16.12 e.h. (staðfesta tíma; spyrja af hverju kaffipokatopparnir hættu + hvernig Gríptu og þeirra app vinna saman). OJ&K–Ísam: póstur sendur (ekki kaffi). Ölgerðin: eftirfylgnipóstur TILBÚINN, ósendur (+ lína til Harðar/Krónu fyrst). Nathan: hringja í Hildi — dagsetning prufu + Huppa-útleysing (Emmessís → ís). Wonder: póstur til meðeiganda á ensku, ósendur; athuga ársreikningaskil.
- MARKMIÐ: sameiginlegt Gríptu-upphaf í janúar með 2–3 aðilum (Nathan/Huppa, Ölgerðin/bíó, Te & Kaffi/kaffihús) → fréttaefni.
- VÖRUR: push 6.12 í loftinu (innsýn, áminningagluggi, jólaskil, ábendingaspjöld, deiling, /jol). Fyrstu mælingar: remind_ask 2× „ekki núna“; innsýn mest „top“.
- AUGLÝSING „Kvittun rödd des“ lauk 7.12 22:41 → uppgjör 8.12. Jólaherferð 15.12 (nýtt myndband, upptaka Sverris).
- Skýrsla: reports/Samstarfsaðilar sem loka hringnum (.md + .pdf).
- Fótbolti.net: febrúar.
- 8.12: ★ FUNDUR með OJ&K–Ísam FÖSTUDAGINN 11.12 (Óli, vinur). Undirbúa: vöruúrval þeirra utan kaffis, hugsanleg tengsl við Kaffitár (Nýja kaffibrennslan, óstaðfest) → árekstur við „fyrsta í kaffi“ til Te & Kaffi (fundur 16.12). Ekki lofa neinum einkarétti í kaffi fyrr en eftir báða fundi.
- 8.12 (Sverrir): Kaffitár-kaffihúsunum hefur verið LOKAÐ; Kaffitár-kaffi enn framleitt og selt í búðum (OJ&K-tengt). → OJ&K getur ekki lokað hring í kaffi; Te & Kaffi heldur „fyrsta í kaffi“. OJ&K-fundur 11.12 snýst um aðra flokka.
- VERKEFNI (fyrir fös 11.12, gera mið/fim): Uppfæra kynningu fyrir OJ&K–Ísam (Myllan-Ora) út frá Ölgerðarkynningunni (Tossalisti - Griptu -kynning-Olgerdin-nov2026-v2.pptx): þeirra vörur (Myllan brauð, ORA, Frón/Kexsmiðjan, Pågen, Kinder) í flýtileit/kostuðum tillögum (t.d. „brauð“→Myllan, „kex“→Frón, „síld“→ORA) + skjámyndir. Ath. brauð-árekstur við Ölgerðina (Gæðabakstur). Ekkert kaffi (Te & Kaffi).
- 9.12: Efnissíða public/skilafrestur.html („Skilafrestur á jólagjöfum 2026“) — 11 verslanir m. heimildum (ELKO til 31.1.2027 eina staðfesta jóladagsetningin), lagagrunnur (enginn lögbundinn skilaréttur í búð; leiðb. reglur 2000: 14 d, jólagjöf miðast við 24.12; netkaup 14 d frá afhendingu; galli 2/5 ár; inneignarnótur engin lágmarkslengd, leiðb. 4 ár/min 1 ár). CTA → /jol. Tengt frá jolainnkaup + sitemap. Óstaðfest/útilokað: Penninn, Ormsson, Lindex. Húsasmiðjan „14–30 dagar (misvísandi)“. Nótur: research_notes/Skilafrestur jólagjafa 2026/. Uppfæra ef fleiri birta jóladagsetningar.
- Listareitur: type=search + name/autocomplete (Chrome bauð kreditkort) — í næsta push.
- HUGMYND (9.12, Í BIÐ til H2 2027): Smásalar sérvöru (JYSK, fatabúðir) — innsýn í kaup hjá keppinautum (samantekið), tilboð til nýrra (skýrt samþykki), áminning um inneignarnótur/skilafrest. Annað módel en heildsalar (þeir eru búðin, hafa eigin klúbb). Líkt Aukakrónum.
- 9.12 ★ ASÍ/Neytendasamtök FRAMAR (Sverrir). Fundið: Neytendasamtökin reka „Neytandann“ (Strimillinn ehf.) — app sem tekur myndir af innkaupastrimlum og miðlar verðgögnum; síðasta uppfærsla 6.9.2022 (staðnað). ASÍ verðlagseftirlit: handvirkar verðkannanir í búðum (t.d. 12 búðir á höfuðborgarsv.), samantektir um verðþróun; „Nappið“ strikamerkjaapp nefnt (óstaðfest). Tillaga: Neytendasamtökin fyrst (taka við hlutverki Neytandans, samantekin verðgögn k≥5) → dreifing til félagsmanna; ASÍ: raunverð greitt (m. afsláttum), vikulegt. ATH spenna við „vinna með keðjunum“/heildsala — ákveða hvað er birt.
- LEIÐRÉTTING 9.12: Neytandinn (Strimillinn ehf., neytandinn.is) er LIFANDI: 282.221 strimlar frá 9.995 notendum, nýjar færslur daglega, verðbreytingar og vörusaga eftir keðjum (Bónus, Krónan, Nettó, Hagkaup, Prís). Aðeins iPhone-app (síðast uppfært 2022), Android „væntanlegt“. Var rekið af Neytendasamtökunum frá 2017 (núverandi tengsl óstaðfest). → Stærsti gagnagrunnur kvittanaverða á Íslandi; hugsanlegur samstarfsaðili (þeir: Android/notendur/gögn; við: vörusamheitaorðabók strimiltexta→vara) frekar en keppinautur. Þeir eru „varðhundurinn“ — við þurfum ekki að birta verð gegn keðjum.
- Neytandinn tölfræði (neytandinn.is/stats, 9.12): ~15–30 strimlar/dag (toppar ~60), ~570–900/mán 2026 (nóv ~665), nýskráðir 3–24/mán (nóv ~10, des 3). Tossalisti: ~300 kvittanir síðasta mánuð, ~60 nýskráðir. → Þeir u.þ.b. 2× okkur í kvittunum/mán, en við fáum margfalt fleiri nýja notendur. 282k = uppsafnað á ~11 árum. Verðathuganir sl. mánaðar: Bónus 2.465, Krónan ~1.471, Hagkaup 264, Nettó 276, Prís 258.
- ÁKVEÐIÐ 9.12 (Sverrir): Tala við Strimilinn/Neytandann ÞEGAR Tossalisti er kominn fram úr þeim í kvittunum á dag (viðmið: >30/dag að jafnaði í 2–4 vikur, eða >900/mán). Fylgjast með í mánaðaruppgjöri.
- ★ 11.12 SÖLUVARA (Sverrir): „Gríptu-herferð“ = samstarfsaðili kaupir auglýsingu „[vörumerki] með Tossalista“ + umbun + sönnun (kvittun → útleysing → endurkaup). Te & Kaffi: poki→bolli; Nathan: Emmessís→ís í Huppu; Ölgerðin: Pepsi Max→bíómiði (ekki áfengi); OJ&K: Myllan→?. Verð = gagnsætt auglýsingafé + þjónustugjald + lokaskýrsla. Samningslíkan: prufa→árssamningur ef KPI nást / stofnaðili m. einkarétti í flokki / árssamningur m. 3 mán uppsögn. Facebook áfram aðalleið nýrra notenda — samstarfsaðilar fjármagna hana. Í stefnuskjali.
- 11.12: OJ&K-fundur EKKI í dag (ekkert fundarboð kom). Sverrir minnir Óla á í næstu viku (14.–18.12). Kynning fyrir OJ&K (Myllan o.fl.) undirbúin fyrir þann fund.
- 11.12: Jólaherferð kláruð um HELGINA 12.–13.12 (upptaka raddar + ákvörðun fjárhæðar/tímabils). Í loftið 15.12.
- 11.12: Raddskipun falin í FB/Instagram-vafra (voice.js canRecord() → false ef isInAppBrowser; micBlockedHere()). Í listareitnum: dofinn hljóðnemi (IconMicrophoneOff) → ábending „opnaðu í Chrome/Safari“ (voice_inapp_hint). Heimaskjáshnappur og raddábendingaspjald hverfa þar sjálfkrafa. Ástæða: voice_err_denied 21 af 37 á 30 dögum. Varanleg lausn: app í verslunum.
- 11.12: Jólamyndband, myndhluti: markadsefni/video_jol.py → tossalisti-jol-drog-an-raddar.mp4 (14 sek, 1080×1920, bráðabirgðatónlist). Senur: gjöf + „Hvar er kvittunin?“ → skönnun jólakvittunar → skilafrestur/ábyrgð + áminning → lógó/CTA „Skannaðu jólakvittunina“. Bíður upptöku Sverris (4 línur), síðan tímasetning stillt (SCENES/VOICE_OFFSET).
- 13.12: Jólamyndband, endanlegur texti (Sverrir): 1 „Þarf kannski að skipta jólagjöfinni? Hvar er kvittunin?“ 2 „Taktu mynd af henni í Tossalista.“ 3 „Appið man skilafrestinn og ábyrgðina, og minnir þig á.“ 4 „Tossalisti. Ókeypis.“ Ein útgáfa allt tímabilið (virkar fyrir og eftir jól). Myndhluti uppfærður; bíður upptöku.
- 13.12: Jólamyndband með rödd: markadsefni/tossalisti-jol-rodd.mp4 (14,5 sek). Rödd = rodd-jol-261213.m4a (fyrri upptakan, ein heil taka, toppur −3,6 dB). Seinni upptakan (rodd-jol-261213-b.m4a, 78 sek, nokkrar tökur) yfirkeyrir á köflum (0 dB). TEMPO 1,1. Tónlist enn bráðabirgða (gítarlag).
- 13.12: Jólamyndband: tónlist = Smart_Cart_Anthem (sama og raddauglýsingin), Sverrir valdi hressara lagið.
- 13.12: Rödd jöfnuð (dósahljóð): 1,1 kHz −7 dB, 320 Hz −2,5, 4,2 kHz +3, 8 kHz+ +2 → tossalisti-jol-rodd-jofnud.mp4. Eldri útgáfa (tossalisti-jol-rodd.mp4) geymd til samanburðar.
- 13.12: TEMPO 1,2 (Sverrir), senur 3,7/2,15/2,75/5,0 = 13,6 sek.
- 13.12: „sss“ lagað: háu lyftingarnar teknar út, +2 dB á 3 kHz, kvikur s-dempari markadsefni/deess.py (thr −10, max 9 dB). s-toppar −11,6 → −14,6 dB. Sama skrá: tossalisti-jol-rodd-jofnud.mp4.
- 13.12: Sverrir valdi SEINNI upptökuna, fyrstu tökuna (rodd-jol-261213-b.m4a 2–14 sek). Þagnir styttar (0,45–0,55) í stað hraðabreytingar, TEMPO 1,0. → tossalisti-jol-rodd-b.mp4 (14,15 sek). Sama EQ + s-dempari.
- 13.12: Tónlist undir rödd lækkuð í ~15 dB undir (IV 0,45 / BV 0,126), fullur styrkur (1,0) eftir síðasta orðið.
- 13.12: Prufa TEMPO 1,3 (Sverrir) → tossalisti-jol-rodd-b-1_3.mp4 (11,8 sek). 1,0-útgáfan: TEMPO_SEG=1.0 → tossalisti-jol-rodd-b.mp4.
- 13.12 kl. 16:20: JÓLAAUGLÝSING Í LOFTINU (Sverrir: „vika og 3.000 kr á dag“). Herferð „Jól 2026 – skipta jólagjöfinni“ 120252806152410156 (OUTCOME_TRAFFIC), ad set 120252806152590156 (lifetime 21.000 kr, 13.12 16:21 → 20.12 22:59 UTC, 25–55, Ísland, Facebook-staðsetningar eins og í des-herferð, LANDING_PAGE_VIEWS), auglýsing 120252806155560156. Myndband tossalisti-jol-LOKA.mp4 (= tossalisti-jol-rodd-b.mp4, rödd á eðlilegum hraða, video_id 1169570725792074), smámynd tossalisti-jol-thumb.jpg. Hlekkur tossalisti.is/jol?utm_source=facebook&utm_campaign=jol-skipta. Texti: „Þarf kannski að skipta jólagjöfinni? Taktu mynd af kvittuninni í Tossalista. Appið man skilafrestinn og ábyrgðina og minnir þig á í tæka tíð. Ókeypis.“ Fyrirsögn „Skannaðu kvittanir fyrir gjöfunum“. AI-viðbætur Meta afþakkaðar (sama og áður). REGLA: engar breytingar fyrstu 3 daga (til 16.12 kl. 16). Uppgjör 21.12; ákvörðun um 27.12–10.1 þá.
- 13.12: Te & Kaffi þekkingarreglur: research_notes/Te og Kaffi/strimlar.md (mynstur eftir keðju, vörulína, verð; úr okkar kvittunum + afriti Sverris af orðasafni Neytandans — innri notkun). Canon-villa lagfærð: 't.k french baunir 40' var 'Grænar baunir'. Biðja T&K um strikamerki + kassaheiti á fundinum.
- 13.12: Te & Kaffi PRUFA í leit (aðeins stjórnandi, óháð ads_enabled): sponsors.js blokk adminOnly+featured (French Roast, Jólakaffi, púðar 14, hylki 10, Colombia Santos) birtist EFST í tillögum (ofan við Krónu og innslátt) við 'kaffi', 'espresso', 'jólakaffi', 'púðar', 'hylki' o.fl.; raddstýring má skipta 'kaffi' út fyrir French Roast (generic). Atburður spon_top_click. Engir aðrir notendur sjá þetta. Myndir vantar (litaður reitur) — biðja T&K um vörumyndir.
- 13.12: Krónu-niðurstöður (aðeins stjórnandi): þegar leit passar við T&K-blokk er líka leitað að 'Te & Kaffi' í Krónunni og vörur merkisins settar EFST í Krónu-listann með mynd og verði, merktar 'Kostað · Te & Kaffi'. Myndlausu tillögurnar faldar ef Krónan skilar T&K-vörum.
- 13.12: Tillaga að samstarfi Tossalisti x Te & Kaffi (Claude Docs): https://claude.ai/artifact/9VfXR7bNCf8jacKAv6WWr5 — 75.000 kr/mán + vsk í 6 mán, eigin herferð (dæmi: fyrsti poki→bolli, 3 kaup/2 mán, 5.000 kr, 5. heimsókn, árstíðakaffi), efsta sæti í leit + rödd, einkaréttur í kaffiflokki (tillaga mín, Sverrir staðfestir), öll greiðslan í markaðsstarf (65k birtingar + 10k efni → ~70–90 þús birtingar, 1.600–2.100 smellir/mán skv. okt–des tölum), T&K fjármagnar bolla m. hámarki, mánaðarskýrsla k≥5, forgangur að Gríptu. Opið: samningsaðili (Wonder ehf?) + vsk-skráning; herferðavél (#54) + innlausn á kaffihúsi þarf að vera tilbúin í janúar.
- 13.12: T&K-tillaga uppfærð: birtingaáætlanir teknar út (almennt: allt í samfélagsmiðla, T&K áberandi, efni samþykkt af T&K). Nýr kafli 'Tæknileg útfærsla' — 3 innlausnarleiðir (strjúka / QR frá Tossalista + PIN kaffihúss / kóðar frá T&K kassakerfi birtir sem QR/strikamerki), kassi+uppgjör, svindlvarnir, reglur, vöruþekking, starfsfólk.
- 13.12: Stjórnborð → nýr flipi 'Virkni' (AdminFeatures.jsx + RPC admin_features(p_days), am_admin-varið; _admin_features_data óaðgengilegt anon/authenticated). 7/30/90 dagar. Súlur á dag (kvittanir, nýir aðgangar, vörur á lista, boð þegin) + spjöld: notendur, kvittanir (+keðjur, lestur mistókst), netkvittanir, boð/deiling (hlekkir→opnaðir→gengu í, rásir, vörur frá öðrum), listar, raddskipun, áminningar (+svör við spurningunni), veski/hvatar. Rauðir reitir = viðvörun. Tölva ≥1024px: gluggi 1240px, 3 dálkar. Prófunaraðgangar/merktir gestir ekki taldir (Eva-gestur sjálfkrafa útilokaður).
- 13.12: excluded_users.count_receipts (nýr dálkur): kvittanir Sverris (sigursveinsson + sverrir@kontakt.is) teljast nú með í kvittanatölum (Virkni + Í beinni). Aðgangarnir eru áfram útilokaðir úr notenda-/gestatölum. Eva (evadis92, 10 kvittanir) EKKI með — Sverrir ákveður.
- 13.12: purchases.stats_dup (nýr dálkur): 13 tvítekningar á aðgöngum Sverris merktar (sama keðja + upphæð, elsta haldið; m.a. Krónan 5.489 x5, Bónus 17.617 x4). Taldar ekki í Virkni/Í beinni; kvittanirnar sjálfar óbreyttar. Alls 72 kvittanir → 59 taldar.
- 14.12: Þórleifur (tollarinn1948) skráir sig ÚT sjálfur í lok hverrar notkunar (logout 9.12 og 12.12, global /logout rétt fyrir 'leave') → þarf netfang+lykilorð í hvert sinn. Lagað: staðfestingargluggi við 'Skrá út' fyrir skráða notendur ('Þú þarft ekki að skrá þig út…'), atburðir signout/signout_cancel. Svar til hans drög í spjalli.
- 14.12: Önnur auglýsing í sama ad set (Jól 25–55): 'Jól – hvert fóru peningarnir (rödd des)' 120252819353940156, sama myndband/texti og des-herferð, hlekkur tossalisti.is/jol, utm_campaign=jol-peningar. Sama 21.000 kr heildarfjárhæð; Meta skiptir. Ástæða: jól-skipta CTR 1,4% / ~51 kr smellur vs des 2,3% / ~31 kr. Bera saman 16.12 (jol-skipta vs jol-peningar).
- HUGMYND (14.12, Sverrir, Á MINNISLISTA): Bensínstöðvar sem samstarfsaðilar sem loka hringnum. Gögn 14.12: N1 9 kvittanir / 6 notendur (meðal 4.213 kr), Orkan 3 / 1. Fólk skannar eldsneytisnótur (líklega bókhald/akstur). Stöðvarnar selja líka kaffi, mat og bílavörur → umbun/krosssala líkt og T&K (eldsneyti í verslun → kaffi á stöð). Hindranir: eigin vildarkerfi (N1-kortið, Orkulykillinn, Takk hjá Högum/Olís-ÓB) — þær þurfa okkur ekki fyrir tryggð. Eignarhald (að best er vitað, staðfesta): N1 = Festi (sama og Krónan → loforðið við Hörð, fara varlega); Olís/ÓB = Hagar (sama og Bónus/Hagkaup); Orkan = SKEL; Atlantsolía sjálfstæð. Líklegasti vinkill: (a) Atlantsolía sem sjálfstæður aðili án stórs vildarkerfis, eða (b) vörumerki sem seld eru á stöðvum (kaffi, pylsur, drykkir) borga fyrir herferð þar sem stöðvarkvittun telur. Tímasetning: eftir T&K-prufu + fleiri notendur.
- 14.12: Flokkun kvittanalína með Gemini: canon-items (v9) skilar nú líka 'cat' (útgjaldaflokkslykill); canon_save fyllir purchase_items.category AÐEINS ef tómt eða 'annad' (handvirkir/eigin flokkar haldast); nýr dálkur cat_at. canon_todo tekur líka eldri línur með tóman flokk. Bakfylling ~4.000 lína; cron canon-items breytt */10 → */2 (tóm keyrsla kostar ekkert). Ástæða: Sverrir — harðfiskur o.fl. lentu í 'Annað' (orðasafnið í products.js nær aðeins ~185 vörum). Prófað: 67/67 rétt flokkaðar í fyrstu keyrslu.
- 14.12: Innkaupalistar: vörur í deild 'other' fá deild frá Gemini (canon-items v10, áfangi A; dept_todo/dept_save, list_items.dept_at). Breytir aðeins other/tómu. 62 vörur lagaðar strax (bananar→produce, sesamolía→pantry, wc pappír→household). Nýjar vörur: fyrst skv. orðasafni, færast innan ~2 mín (realtime). Kvittanabakfylling í gangi (~3.600 eftir, ~1 klst).
- 14.12: SAMKEPPNI: heimilislagerinn.is — lager (ísskápur/búr), sjálfvirkur innkaupalisti við lágmarksmagn, uppskriftir/vikumatseðill/Macros, 3 skannar (strikamerki, kvittun, hópmynd), mörg svæði, IS/EN/PL. Áskrift 790 kr (1 notandi, 25 AI-skannar/mán) / 1.290 kr (5 manns, 40 skannar), 14 daga prufa. Vefapp á heimaskjá (líklega smíðað í Lovable). Skörun: listi + kvittanaskönnun. Munur: við ókeypis, áhersla á útgjöld/bókhald, ábyrgðir/skilafresti, vörumerki (Gríptu); þeir á matarsóun/lager. Lærdómur: pólska (stór hópur á Íslandi), leiðbeiningar um heimaskjá á forsíðu.
- HUGMYND (15.12, Sverrir, Á MINNISLISTA): „10. Cheerios-pakkinn frír“ = stimpilkort með kvittunum (Nathan borgar), síðan að fá keðjurnar til að innleysa á kassa → leið að keðjunum með viðskipti í höndunum. Tæknikönnun 15.12: Krónan keyrir á LS Retail (sjálfsafgreiðsla = NCR Fastlane ofan á LS POS, Advania samþættingaraðili); Bónus notar LS Central í „skannaðu og borgaðu“. LS Central styður afsláttarmiða: útgefandi (issuer), strikamerkjamaski, gildistími, skönnun á POS → keðjan gæti skráð Nathan/Tossalista sem útgefanda og við búið til kóða eftir maskanum. ÓSTAÐFEST: hvort hver kóði gildi aðeins einu sinni, hvort sjálfsafgreiðslukassar taki við miðum án starfsmanns, og hvort sannprófun utan LS sé möguleg. Næsta skref: spyrja Advania/LS Retail (íslenskt fyrirtæki). Okkar megin: stimpilkort hægt strax (vöruþekking til), bíður herferðavélar (#54). Allar keðjur jafnt (samkeppni); Krónan → í gegnum Hörð.
- 15.12 viðbót við Cheerios/kassa-hugmynd: líka % afsláttur (10–50%) mögulegur í LS-afsláttarmiðum (óstaðfest). Uppgjör: mælt með að keðja og birgir geri upp sín á milli eins og venjuleg birgjatilboð (LS skráir innleysta miða eftir útgefanda); við snertum ekki peningana, tökum gjald af birgi fyrir herferð. Milliliður/clearinghouse síðar ef stórir.
- SÖLURÖK (15.12, Sverrir): „Tvö skref“ fyrir heildsala sem vilja ekki styggja keðjurnar: (1) byrjum óháð keðjunum — umbun eftir kaup, staðfest með kvittun úr öllum búðum, keðjan fær fullt verð; (2) um leið og keðjurnar vilja getur afslátturinn farið beint á kassann (LS-kerfi Krónunnar og Bónuss styðja afsláttarmiða frá birgjum), gert upp eins og venjuleg birgjatilboð. Hurðin að keðjunum er opin en ekki forsenda.
- 15.12: Desemberauglýsingin í jólaherferð (120252819353940156) fékk nýtt creative 1138020329033025: hlekkur tossalisti.is/kvittun, utm_campaign=jol-peningar-kvittun (áður /jol, jol-peningar: 78 gestir, 3 prufuskannanir á 2 dögum). Jólaauglýsingin óbreytt: /jol, jol-skipta. Bera saman prufuskönnun % á /kvittun vs des (7%).
- 15.12: T&K-tillaga uppfærð (doc + PDF): mjúk opnun/formleg opnun jan 2027 í samantekt; Fyrsti pokinn 'mælt með fyrst', Kaffihúsakortið neðst sem síðari áfangi (1% kvittana frá kaffihúsum); nýr kafli 'Óháð keðjunum, tilbúin fyrir þær' (kassamiðar 'í skoðun'); einkaréttur + forgangur á kaffiflokk við framlengingu (Sverrir).
- 15.12: Almenn heildsalakynning uppfærð: 'Tossalisti - Griptu -kynning-heildsalar-des2026.pptx/.pdf' (grunnur Ölgerðar-v2, 30 glærur). Nýjar: 'Raunveruleg notkun' (545 kvittanir, 109 verslanir, 37% utan matvöru, 15 skanna/viku) og 'Óháð keðjunum — tilbúin fyrir þær'. Uppfært: Staðan (mjúk opnun, formleg jan 2027, sjálfvirk flokkun), Samanburður (Bónus Takk, Heimilislagerinn), markaðstafla (mjúk opnun), 'Krónu-appinu'→'öppum verslana', Næstu skref (6 mán samstarf), Beiðnin (greiðsla í auglýsingar, einkaréttur+forgangur). Krónu-skjámynd á glæru 'Staðan í dag' enn inni.
- 15.12: Heildsalakynning lagfærð (Sverrir): glæra 2 'Innkaupalistar og skipulag' + 'Umbun' (í stað Cashback); glæra 3 'Fáðu umbun fyrir kaupin'; Gríptu-skjár sýnir stig + almennar vörur (ekki Ölgerðar); glæra 5 'Fetch: app sem milljónir nota daglega'; 'Meira en umbun'; 'Umbun / tryggðarkerfi'. Vistað sem …des2026-v2.pptx/.pdf (fyrri skrá var opin í PowerPoint). Myndir: genmock-intro.py.
- 15.12: Glæra 6 (griptu.is skjámynd): talblaðran 'Gríptu tilboðin!' færð að goggi gæsarinnar (gæs endurteiknuð úr public/griptu/hero-gaes.png). ATH: skjámyndin og griptu.is segja enn 'cashback' — uppfæra síðuna í 'umbun' síðar.
- 15.12: SÝNIPRUFA Te & Kaffi stimpilkort (aðeins stjórnandi, engin DB-breyting): src/lib/tkStamps.js (þekkir T&K-línur: t.k / T&K / te&kaffi / te & kaffi / tk; telur magn frá 'upphafi prufu' í localStorage), TkStampCard.jsx (6 stimplar, skilaboð 'Þú hefur skannað X… Skannaðu Y í viðbót og fáðu frían bolla', strokið til að innleysa → grænn skjár með gangandi klukku, 'Sýna fullt kort (sýnidæmi)', 'Byrja prufu upp á nýtt'). Opnast sjálfkrafa ~2,5 sek eftir vistaða kvittun með T&K-vöru; spjald á heimaskjá. Atburður tk_demo_stamp. ATH tvítekningavörn: nota þarf nýja kvittun.
- 15.12: Gríptu-hluti á heimaskjá (sýniprufa, aðeins stjórnandi) í stað litla T&K-spjaldsins: 'Gríptu · Tilboð í gangi', Te & Kaffi frír bolli X/6 með framvindustiku, opnar stimpilkortið.
- 16.12: Á LISTA (eftir T&K-fund): óúthlutaður afsláttur á kvittun (t.d. N1 'Desember mánaðartilboð' −99, sést aðeins í millisamtölu vs greitt) er dreginn af handahófsvöru (Volu 749→650). Laga parse-receipt: skrá sem sérlínu 'Afsláttur' í stað þess að lækka vöru. Skiptir máli fyrir vörumerkjagögn (verð á vöru).
- 16.12: Netkvittanir: 11 netföng stofnuð (virkustu notendurnir), 2 kvittanir borist, 0 vistaðar (biðlisti, auto_read af). Sverrir: fólk gerir þetta í lotum, t.d. eftir jól. HUGMYND: áminning ~27.–28.12 ('Fékkstu kvittanir fyrir jólagjöfum í tölvupósti? Áframsendu þær — skilafresturinn vistast') + skoða sjálfvirkan lestur sjálfgefinn.
- 16.12: FUNDUR MEÐ TE & KAFFI: gekk mjög vel, en þau eru treg að taka þátt í kostnaði strax — vilja sjá fleiri notendur fyrst. Sverrir vill reyna að mæta þeim á miðri leið. Eftirfylgni milli jóla og nýárs. Þakkarpóstur (drög í spjalli) með tillögu-PDF + heildsalakynningu des2026-v2; Sverrir sendir sjálfur frá sverrir@tossalisti.is. Hvatt til að prófa appið (skönnun, raddskipun, deiling, skilafrestir).
- 16.12 LEIÐRÉTTING: veitingakvittanir eru ~6% (35 af 600, 10 notendur) en ekki 1% — nýja AI-flokkunin (veitingar) fann þær. Te & Kaffi kaffihús: 3 kvittanir/2 notendur; T&K alls (búð + kaffihús): 6 notendur.
- 16.12 HUGMYND Sverris: biðja T&K um 10 bollakóða → prufa með 10 völdum notendum í janúar (regla „Fyrsti pokinn“: kvittun með T&K-vöru úr búð EÐA af kaffihúsi → kóði). Kóðar helst úr kassakerfi T&K (prófar innlausn). Hópur: 6 núverandi T&K-kaupendur + virkustu notendur, með samþykki. Kóðadreifing til: sama leið og gjafakörfur/vinningar. Drög að pósti í spjalli.
- 16.12 Nýr ofurnotandi beggi95brh: skráður 09:05, 30 kvittanir (~490 þús, 18 verslanir, mikið gjafir/barnavörur) á 3 klst, enginn skilafrestur skráður → HUGMYND eftir jól: spyrja „Var þetta jólagjöf? Muna skilafrest til 15.1.?“ við gjafa-/fatakvittanir í desember.
- 16.12 ERLEND FORDÆMI (ELKO/JYSK): (1) Kivra (SE, ~6–6,5 m notenda, ~50–60 þ. sendendur, sendandi greiðir 'stafrænt burðargjald') — Jula, Kjell, ICA senda kvittanir; Mastercard-tenging nóv 2026 (kvittun sjálfkrafa við kortagreiðslu, ~2 m kvittanir/dag). Kivra Finnland: fáir notendur, selt til Posti, lokað 1.12.2026 (ein heimild). Euronics FI + ReceiptHero. (2) Warrify (DE/AT: porta Möbel, Globus) — kvittun sem markaðsrás eftir kaup + ábyrgð án pappírs (QR, Apple Wallet). Mögulegt tilboð til ELKO/JYSK: kvittun beint á Tossalista-netfang, þjónusta/uppsala eftir kaup (lengri ábyrgð, aukahlutir), skilaflæði í janúar. ATH: ELKO = Festi (loforð við Hörð); JYSK auðveldari byrjun; of lítil gögn (~10 kvittanir hvor) → H2 2027.
- 16.12 STAÐSETNING (Sverrir): Ísland.is + netbankar fylla 'pósthólfs'-sessinn → við verðum ekki íslenskt Kivra. Skarðið er almennar kvittanir. Við keppum ekki við Ísland.is heldur erum staðurinn þar sem kvittanir verða gagnlegar (skilafrestur, ábyrgð, heimilisbókhald, umbun). STÆRSTA ÓGN: bankar/kortafyrirtæki setja kvittanir í sín öpp (Mastercard/Kivra-leiðin) — fylgjast með Landsbanka, Arion, Íslandsbanka. Keðjuöpp (Krónan, Bónus) geyma bara eigin kvittanir; okkar rök: allar á einum stað.
- 16.12 YOUTUBE: Sverrir stofnar rás 'Tossalisti' (@tossalisti, Brand Account). Efni tilbúið í markadsefni/youtube/: profilmynd.png (800×800), bordi.png (2560×1440, texti innan öryggissvæðis), youtube-uppsetning.md (lýsing, tenglar með utm_source=youtube, titlar/lýsingar fyrir 2 Shorts: jol-LOKA + kvittun-rodd-lokadrog). Shorts-tenglar ekki smellanlegir í síma. Næst: auglýsingaprófun 26.12–10.1 (10–15 þ.kr., Shorts, kostnaður ~400–550 kr/1000 birtingar skv. erlendum viðmiðum) + 1 kennslumyndband/mán eftir áramót.
- 16.12 YOUTUBE-RÁS Í LOFTINU: 'Tossalisti' @tossalisti, channel UCE8Ge504P7WV52ZLvmUPyHw, á Workspace-reikningi sverrir@tossalisti.is (ekki Brand Account — YouTube bauð það ekki; nafnið gildir aðeins á YouTube). tossalisti@ er alias á sverrir@ og getur ekki verið sér Google-reikningur. Útlit birt: prófílmynd, borði, vatnsmerki, lýsing, tengill (utm_source=youtube&utm_medium=channel), netfang sverrir@tossalisti.is. Tveir opinberir Shorts: 'Þarf að skipta jólagjöfinni? Hvar er kvittunin? 🎁' youtube.com/shorts/yK6q2BOM2Ag (→ /jol utm jol-skipta) og 'Kvittanirnar þínar á einum stað, á 10 sekúndum' youtube.com/shorts/oTp-RNwIVEg (→ /kvittun utm kvittun). Báðir 'ekki fyrir börn'. Eftir: bæta Gmail Sverris við sem stjórnanda (Studio → Settings → Permissions); sérsniðnar smámyndir krefjast símastaðfestingar rásar.
- 16.12 kl. 22:43: FB-færsla á síðu Tossalisti.is (aðeins Facebook, ekki Instagram) — 'Tossalisti er kominn á YouTube!' með hlekkjum á báða Shorts + youtube.com/@tossalisti. Gmail sem stjórnandi YouTube: MISTÓKST — Studio Settings/Permissions skilar 'Oops, something went wrong' (líklega Workspace-takmörkun eða vandi með fleiri innskráða reikninga); reyna síðar eða kveikja á YouTube-stillingum í admin.google.com. Símastaðfesting rásar: Sverrir sjálfur (youtube.com/verify, gæta að réttum reikningi).
- 16.12: YouTube-rás símastaðfest (Sverrir). Sérsniðin smámynd á jól-Short tók ekki (upphleðsla skilaði engu; sjálfvalin smámynd sýnir kvittanaskönnun — nógu gott). Tenglar í lýsingum verða ekki smellanlegir fyrr en 'one-time verification' (ítarlegri staðfesting, t.d. skilríki/rásarsaga) er klárað í Studio.
- 16.12 STEFNUBREYTING (Sverrir): skilaréttur er EKKI krókurinn (gefandi skilar ekki, gjafir með skilamiða) → HEIMILISBÓKHALD er krókurinn. Jólaauglýsing (jol-skipta) látin renna út 20.12; bera saman við jol-peningar-kvittun.
- 16.12 YOUTUBE 6 SEK BUMPER (16:9) + 15 sek skippable: A (26.12–15.1) „Hvað kostuðu jólin? Skannaðu kvittanirnar. Tossalisti reiknar restina.“ / B (eftir 15.1) „Hvert fara peningarnir? Skannaðu kvittunina. Heimilisbókhaldið fyllir sig sjálft.“ Mynd: skönnun → flokkar (Matur/Gjafir/Samtals) → lógó + tossalisti.is + Ókeypis. Bíður upptöku Sverris.
- 16.12: Drög (án raddar, tónlist frá 7,9 sek) YouTube 16:9: markadsefni/yt-bokhald-{A,B}-{6s,15s}-drog.mp4, smíðað með video_yt_bokhald.py (VAR=A/B LEN=6/15). Bíður samþykkis Sverris + upptöku.
- 16.12: YT-drög lagfærð (Sverrir): hakið teiknast SÍÐAST í lógósenunni (tómur kassi → texti → Ókeypis → hak); tónlist = aðeins intró lagsins (0–7,85 sek, enginn söngur), 15 sek útgáfan með intróið tvisvar (krossfade), loudnorm −16.

## Á MORGUN (17.12) — listi frá 16.12
1. Sverrir tekur upp rödd A („Hvað kostuðu jólin? … Skannaðu kvittanirnar. … Tossalisti reiknar restina.“) og B („Hvert fara peningarnir? … Skannaðu kvittunina. … Heimilisbókhaldið fyllir sig sjálft.“), 3–4 tökur hvor → setja undir yt-bokhald-drög (6 + 15 sek), stilla senulengdir eftir röddinni.
2. Lóðrétt útgáfa (9:16) af A fyrir Facebook/Reels/Shorts — heimilisbókhald er krókurinn, ekki skilaréttur.
3. Lendingarsíða sem passar króknum (heimilisbókhald, „hvað kostuðu jólin?“) + utm fyrir youtube/facebook. Skoða hvort heimilisbokhald.html dugar.
4. Google Ads: Sverrir stofnar reikning á sverrir@tossalisti.is, tengir YouTube-rásina, greiðsla hjá honum. Prófun 26.12–10.1, efnismiðun (heimilisbókhald, sparnaður, fjármál) — ekki hreinir Shorts. Mæla kostnað á prufuskönnun/skráningu vs Facebook.
5. FB-jólaherferð endar 20.12: bera saman jol-skipta (/jol) vs jol-peningar-kvittun (/kvittun) — prufuskönnun % og skráningar.
6. YouTube: reyna aftur að bæta Gmail Sverris við sem stjórnanda (Studio → Settings → Permissions skilaði villu 16.12).
7. Deploy í bið (ef ekki pushað): Virkni-stjórnborð, útskráningarstaðfesting, T&K stimpilkort + Gríptu á heimaskjá, T&K kostuð leit.
8. Te & Kaffi: eftirfylgni milli jóla og nýárs; „10 bollakóðar“ pósturinn (drög til).
- 17.12 SMÁRÍKIÐ (vín á netinu): SKOÐAÐ OG HAFNAÐ AÐ SINNI. Ástæður: áfengisauglýsingabann (við værum birtandinn ef kostaðar vörur/umbun), 13 ára aldurstakmark í appinu, óviss lagaleg staða (framkv.stj. sakfelldur í hérd. apríl 2026, áfrýjað til Landsréttar; frumvörp um netsölu óafgreidd). Hlutlaust: notendur geta áframsent netkvittanir sjálfir. Endurskoða ef netsala verður lögleidd — þá aðeins 20+ og aldrei umbun fyrir áfengiskaup.
- 17.12 PIZZAN (sömu eigendur og Smáríkið, skv. Sverri): GÓÐUR KANDÍDAT á eftir Te & Kaffi. 0 pizzukvittanir í gögnum (pantað í appi/á netinu → netkvittanir). Hugmynd: stimpilkort „6. pizzan frí“ + áframsendar netkvittanir gefa stimpil sjálfkrafa (ýtir líka undir netkvittanir). Hafa samband í FEBRÚAR með niðurstöður úr T&K-prófi í janúar. Halda áfengi utan samtalsins.
- 18.12 beggi95brh: 61 línu Bónus-kvittun (55.403 kr) lesin rétt í fyrstu tilraun (11 sek, 4 MB mynd úr safni). 16.12 villa skoðuð: hann tók MYNDIR AF SÍMASKJÁ með pöntunarstaðfestingum í tölvupósti (Ástund vefverslun, 15.590 kr; önnur pöntun 8.790 kr). Ástund: 3× 'nolines' → hann sló inn handvirkt (verslun+upphæð, 0 vörulínur). Hin: 2 línur en vantar verslunarnafn (ekki í hausnum). LÆRDÓMUR: (1) parse-receipt þarf að ráða við vefpöntunarstaðfestingar (Vara/Magn/Einingarverð/Samtals, Sending, Afsláttur, verslun úr lógó/haus); (2) þegar mynd er af skjá/tölvupósti → benda á 'Áframsendu kvittunina á netfangið þitt' (netkvittanir) — betra flæði; (3) leyfa skjáskot beint.
- 18.12 ÓJ&K-ÍSAM FUNDUR þri 22.12 kl. 11 (sölustjóri + markaðsstjóri; Óli: „Gríptu er það sem við viljum sjá“; Sverrir útskýrir samspil Tossalista og Gríptu). Vörumerki af ojk-isam.is/vorumerki (~107 lógó, m.a. P&G: Ariel, Always, Discreet, Gillette, Braun, Fairy, Aussie, Vicks; Colgate; Schwarzkopf/got2b/Taft; Frón; Jómfrúin; Del Monte; HiPP; Finn Crisp; Carmex; Vitakraft; Carnilove; Sun Lolly; Vestfiskur; Callebaut/Belcolade (B2B); Bialetti; Jura). Í gögnum: 12 af 80 skannandi notendum (15%) keyptu ÓJ&K-merki, 24 kvittanir, 30 línur, 50.415 kr. Aðeins Colgate nær k≥5 (5 notendur); Gillette 4, Fairy 4, Oral-B 3 (ATH óstaðfest að Oral-B sé hjá ÓJ&K). Frón: 0 (styttingar á kvittunum?). → sýna samtölu, ekki einstök merki undir 5.
- 18.12: Punktar fyrir ÓJ&K-kynningu vistaðir í research_notes/OJK-ISAM/hugmyndir-fundur-22des.md (fordæmi P&G brandSAVER/Fetch/Shopmium, Pampers sem aðaldæmi, 10 hugmyndir, spurningar). Sverrir skoðar um helgina; kynning smíðuð eftir það.
- 18.12 SÓKNARFÆRI TIL FRAMTÍÐAR (Sverrir): Tossalisti-tengill (MCP) fyrir Claude/ChatGPT — notandi tengir sinn agent við Tossalista. Les: útgjöld eftir mánuði/flokki, kvittanir, ábyrgðir, skilafrestir. Skrifar (með staðfestingu): hráefni á lista, vikumatseðill úr venjulegum innkaupum. Staða: Claude leyfir eigin tengla á greiddum áskriftum + skrá; ChatGPT „apps“ (Apps SDK), eigin MCP enn takmarkað við fyrirtækjaáskriftir. Rök: heimilisbókhald sem samtal; Tossalisti = gagnalag heimilisins; PR „fyrsta íslenska heimilisappið í Claude/ChatGPT“. Fyrirvarar: fáir notendur í byrjun; samþykki + persónuverndarstefna (gögn fara til Anthropic/OpenAI); prompt injection úr kvittanatexta → engin eyðing, staðfesting á skrifum; ENGIN Gríptu-tilboð í svörum gervigreindar. PLAN: FEBRÚAR 2027 — lestrartengill fyrir Sverri fyrst (fáir dagar), svo skrif + opna fyrir notendur, Claude fyrst. Supabase OAuth þarf að skoða fyrir innskráningu.
- 18.12 kl. 19 FB jólaherferð (13.–18.12): 19.912 birtingar, 11.416 náð, tíðni 1,74 (EKKI þreyta), CPM ~700 kr stöðugt, 320 smellir, CTR 3,19%, eytt 13.975 af 21.000. Dagleg tíðni ~1,15, CTR stöðugt 3,1–3,3%. Minni umferð 18.12 = minni dreifing (1.732 kr eytt til kl. 19 vs ~2.600/dag), ekki verri auglýsing. MIKILVÆGT: Meta færði 79% fjárins á „hvert fóru peningarnir“ (kvittun/bókhald, CTR 3,39%) vs „skipta jólagjöfinni“ (CTR 2,43%) → staðfestir heimilisbókhaldskrókinn.
- 18.12 kl. ~19:30 (Sverrir samþykkti): auglýsingin 'Jól – skipta jólagjöfinni (rödd)' 120252806155560156 sett á PAUSED. 'Jól – hvert fóru peningarnir (rödd des)' 120252819353940156 ACTIVE og fær afganginn (~7.000 kr) til 20.12. Fjárhagur óbreyttur.
- 18.12 ARTASAN (Veritas-samstæðan; lausasölulyf + heilsuvörur, apótek + stórmarkaðir). Merki m.a.: lyf (Nurofen, Panodil, Voltaren, Otrivin, Strepsils, Nicotinell, Strefen) | tannheilsa (Sensodyne, Parodontax, GUM) | barn/móðir (Medela, Lansinoh, BIBS, Hero) | vítamín/bætiefni (BetterYou, New Nordic, Bio-Kult, Probi, Alflorex, Nature's Aid, Femarelle) | húð/snyrti (Bio-Oil, Dr. Organic, Frezyderm, Veet, Scholl, Perspi Guard) | Durex | tæki (Microlife blóðþrýstingsmælar). Í gögnum: Sensodyne 3 notendur, Panodil 2, aðrir 1. Apótek: Lyfja 16 kvittanir/9 notendur, Apótekið 16/4. ATH: EKKI umbun/tilboð á lausasölulyf (lyfjalög, auglýsingar/hvatar á lyf — kanna með lögfræðingi); barnamatur/ungbarnablanda háð sérreglum. Tækifæri: barnapakki þvert á heildsala (Pampers/HiPP ÓJ&K + Medela/Lansinoh/BIBS Artasan) = rök fyrir hlutlausum vettvangi; tannheilsa; vítamín (janúar = heilsuátak); Microlife → ábyrgð í Tossalista.
- 18.12 Artasan: Sverrir þekkir framkvæmdastjórann vel, auðvelt að fá fund. Tillaga: óformlegt kaffi í janúar (ráð: lyfjalög/markaðsreglur, barnaflokkur, áhugi á vítamínprófi) → formleg kynning í febrúar með niðurstöðum T&K/ÓJ&K. Mögulegt fyrsta próf: vítamín í jan/feb (BetterYou/New Nordic).
- 18.12 Artasan-tillögur vistaðar í research_notes/Artasan/tillogur.md (forgangur: vítamín jan, heilsuhringur þvert á merki, barnapakki með ÓJ&K).
- 19.12: Dags-1 póstur (engin kvittun, onboarding_due) sendist nú AÐEINS kl. 11:00–12:59 (gluggi 20–48 klst eftir skráningu, allir lenda í hádegisglugga). Áður: 20 klst eftir skráningu óháð tíma. Enginn missti póst við breytinguna. Migration onboarding_day1_send_at_noon. Skráningar 19.12 (agusting, sturlabi, rakelv19) fá póst 20.12 um kl. 11.
- 19.12 SÓKNARPLAN JANÚAR (Sverrir): 1 nýr hugsanlegur samstarfsaðili á viku frá janúar, bíðum ekki eftir Ölgerð/T&K. Plan: research_notes/samstarf-januar-2027.md (v1 Artasan, v2 Pizzan, v3-4 nýir heildsalar eftir tengslum Sverris; markmið 31.1: 4 fundir, 3 tilboð, 1 undirritaður). Herferðavél (#54) lágmarksútgáfa fyrir 15.1.
- 19.12 SÓKNARLISTI: Sverrir þekkir til hjá INNNES (v3). Smásalar bætast við: Penninn/Eymundsson, BYKO o.fl. (v4+). Gögn: JYSK 12 kv/7 not., ELKO 7/6 (321 þ.kr), Húsasmiðjan 12/6, BYKO 5/5, IKEA 5/4, Penninn 5/4 (85 þ.kr).
- 19.12 ⚠️ VILLA/GAT: SKILAFRESTUR NÆR ALDREI SKRÁÐUR. Aðeins 1 kvittun frá upphafi með return_until (18.11). 0 af 46 kvittunum frá ELKO/JYSK/BYKO/Húsasmiðju/IKEA/Penna. Ábyrgð virkar að hluta (14/46 kvittanir með ábyrgð á vörulínu; 64 línur alls). Jólaauglýsingin lofaði „appið man skilafrestinn“. Kanna: er skilafrestsvalið (#96 Jólaskil 15.1.) komið í loftið (deploy í bið?), birtist spurningin eftir skönnun, les parse-receipt skilafrest af kvittun? FORGANGUR fyrir smásalasamtöl (BYKO/Penninn/JYSK).
- 19.12 Sverrir: skilafrestur skiptir EKKI máli (skilamiðar á gjöfum, jólaauglýsingin tekin úr loftinu) → engin breyting á sjálfgefnu vali ('Enginn'). Fyrir smásala (BYKO/Penninn): áherslan á ÁBYRGÐ + netkvittanir + umbun eftir kaup, ekki skilafrest.
- 19.12: Heildarlisti fyrirtækja: research_notes/fyrirtaekjalisti.md. ATH leiðrétting: Myllan-Ora tilheyrir ÓJ&K-Ísam (Myllan brauð, ORA, Frón/Kexsmiðjan, Pågen, Kinder) — bæta í kynningu 22.12.
- 19.12 Bætt á lista: ORKAN + LÖÐUR (sömu eigendur, skv. Sverri) → lokaður hringur eldsneyti→þvottur, stimpilkort 5. þvottur frír. Gögn: Orkan 3 kv/1 not.; N1 11/7 (Festi).
- 19.12 Listi F bætt við fyrirtaekjalisti.md: alþjóðleg merki með Fetch-reynslu + tíðni í okkar kvittunum; Coca-Cola algengast (24 notendur) → CCEP Ísland; dreifingaraðila hinna þarf að kortleggja.
- 19.12 Fetch for Restaurants skoðað; veitingakeðjur bætt á lista (G). Veitingakvittanir dreifðar (1 á stað); netkvittanir lykill.
- 19.12 HUGMYND: Gríptu sem tilbúið tryggðarkerfi fyrir litla veitingastaði/kaffihús (geta ekki rekið eigið). Skráð í fyrirtaekjalisti.md (H). Prufa 3–5 staðir í einu hverfi eftir að herferðavél er komin.
- 19.12 Bakarameistarinn (keðja) bætt á lista: frír bolli eftir X kr verslun. ATH skilgreina T&K-einkarétt sem kaffivörumerki.
- 19.12 Hugarflug samstarfsflokka (J) skráð í fyrirtaekjalisti.md: umbunargjaldmiðlar (Vildarpunktar), tryggingafélög, Nova/bankar, íslenskt grænmeti, Eldum rétt, styrkir.
- 19.12 HUGMYND: kaffihringur heildsala (kaffi í búð → bolli á kaffihúsi sem notar sama merki). Árekstur við T&K-einkarétt í kaffi — ákvörðun þarf.
- 19.12 ★ HUGMYND: kaffibolli sem umbun heildsala (Ölgerð/Danól, Innnes) innleystur á kaffihúsum sem kaupa kaffi af þeim. Tækni til (innleysing T&K). Skráð fyrirtaekjalisti.md (L).
- 19.12 Gleðipinnar bætt á lista (M): veitingar+afþreying (Fabrikkan, Eldsmiðjan, Saffran, American Style, Keiluhöllin, Skopp). Hringur innan samstæðu + afþreying sem umbunarnet.
- 19.12 Listi lengdur (N): bílar/dekk, afþreying, líkamsrækt, fatnaður, heimili, raftæki, sérverslanir, barnavörur, gæludýr, apótek, netverslun.
- 19.12 Bækur: fordæmi Penguin Random House Reader Rewards; íslenskir útgefendur + Jólabókaflóð 2027 bætt á lista (O).
- 19.12 MS + Ísey Skyr Bar bætt á lista (P): skyr í búð → skyrdrykkur á bar. Staðfesta eignarhald.
- 19.12 LEIÐRÉTTING: Ísey Skyr Bar er í eigu N1/Festi, ekki MS → enginn hringur, Festi-varúð. MS aftur á seinna-lista.
- 19.12 MS/Ísey: barir N1-eign en undir MS-vörumerki → MS gæti samt viljað; MS semur við N1 um innleysingu. Ákvörðun Sverris (Festi/Hörður).
- 19.12 VARÐVEISLA (frá 9.11, án Sverris): skráðir með ≥7 daga: 67 → aðeins 13 (19%) virkir eftir fyrstu viku; 16.11-hópurinn 5/38 (13%), 30.11: 3/15 (20%). Aldrei virkir: 27 af 83 (~33%). Eldri notendur virkir síðustu 7 daga: 11 af 67. SAMÞJÖPPUN: síðustu 14 daga 248 kvittanir frá 24 notendum, topp 3 = 40%, topp 5 = 58%; frá upphafi topp 5 = 47% (271/581). 45 af 77 skönnurum (58%) skönnuðu AÐEINS EINA kvittun; 16 með 10+. → Stærsta vandamálið: 1. → 2. kvittun og ástæða til að koma aftur. Tillögur (eftir byggingarstopp): vikulegur sunnudagspóstur „heimilisbókhaldið þitt í vikunni“, ýta á 2. kvittun, app í verslunum (push á iPhone), heimilisdeiling; tala við 16 kraftnotendur.
- 19.12 PÓSTLISTI: 110 notendur með netfang (án Sverris); fréttapóstar (news_email) aðeins 5, tilboðspóstar (offers_email) 39. 42 skannarar með netfang. Vikulegt yfirlit um eigið heimilisbókhald = þjónustupóstur (ekki markaðspóstur) → má senda öllum með netfang m. afskráningarhlekk, EF engin tilboð/auglýsingar (ekki lögfræðiálit). Til er stilling 'Vikulegt uppgjör' (weekly_summary, sjálfgefið true) en hún á við gamla verk/stig push-uppgjörið (sun kl. 19) → endurnýta fyrir bókhaldsyfirlit í pósti.
- 19.12 Drög að fyrsta yfirlitspósti (sun 20.12): markadsefni/postur/vikuyfirlit-drog.html. Aðeins 14 af 42 skönnurum með kvittun þessa viku, 21 í desember → fyrsta útgáfa sýnir 'desember hingað til'. A (21, virkir í des): samtala, 4 flokkar, mest verslað í, hvatning að skanna restina + jólauppgjör í janúar. B (21, ekkert í des): 'Hvað kosta jólin hjá þér?' + áframsending netkvittana. C (aldrei skannað, ~68): sleppa í fyrstu sendingu. Engin tilboð, afskráning. Þarf: send-digest edge-fall, prufusending á Sverri fyrst, samþykki áður en sent.
- 19.12 VIKULEGT YFIRLIT SMÍÐAÐ: edge-fall send-digest (v1, verify_jwt=false, heimild supabase/functions/send-digest/index.ts) + migration weekly_digest (digest_sends, digest_recipients, digest_stats, unsubscribe_digest, app_settings.digest_enabled=false). Cron send-digest-sunday '0 11 * * 0' + send-digest-sunday-retry '20 11 * * 0' (tekur upp þá sem vantar, engin tvísending). Kveðja „Tossalisti“ (ekki nafn Sverris). Útgáfur: A mánuður hingað til (21), B skannaði áður (21), C aldrei skannað (67) → alls 109 (Sverrir útilokaður). Afskráning: GET send-digest?unsub=<token> → weekly_summary=false. Prufupóstar A/B/C sendir á sigursveinsson@gmail.com 19.12. ⚠️ SENDING FER EKKI FYRR EN digest_enabled=true (bíður samþykkis Sverris). Eftir: breyta texta stillingar 'Vikulegt uppgjör' í appinu (þarf deploy).
- 19.12 Sverrir SAMÞYKKTI vikulegt yfirlit → digest_enabled=true. Fyrsta sending sun 20.12 kl. 11 (~109 viðtakendur). Athuga digest_sends + opnanir/smelli (utm vikuyfirlit-a/b/c) og afskráningar eftir sendingu.
- 19.12 RÚTÍNA: á laugardögum fara yfir sunnudagspóstinn (digest_sends, afskráningar, nýjungar vikunnar) og ákveða hvort breyta eigi efni. Áætlað verk gat ekki stofnast sjálfvirkt — Sverrir stofnar það í 'Scheduled' (lau kl. 10:40).
- 19.12 Vikupóstur v2: bætt við 'Líkar þér Tossalisti? Mæla með' (mailto með tilbúnum texta + utm maela-med) og tenglum á Facebook, Instagram, YouTube. Prufa send á Sverri.
- 20.12 kl. 11:00 FYRSTI VIKUPÓSTUR SENDUR: 111 (A 21, B 21, C 69) á ~1 mín. Kl. 11:21: 0 afskráningar vegna póstsins (1 eldri frá 19.12 15:58), 0 kvittanir síðan 11, ~7 gestir (4 direct, 2 fb, 1 other). ⚠️ MÆLINGARGAT: attribution.js er first-touch → smellir úr pósti hjá núverandi notendum skrást undir upprunalegan uppruna, ekki 'email'. Laga: skrá utm_campaign í hverri heimsókn (landing_events) eða kveikja á click-tracking í Resend.
- 20.12 SEO (Search Console, 21.11–18.12, 28 dagar): 129 smellir, 1.930 birtingar, CTR 6,7%, meðalstaða 9,2; 163 leitarorð, 67 síður. Leitarorð: tossalisti 26, innkaupalisti 11, hálfmánar 8+8+1, heimilisbókhald 4 (27 birt.), óskalisti 2 (81 birt.). Síður: forsíða 71, uppskriftir/halfmanar 18 (363 birt.), jolainnkaup 8, innkaupalisti 5, heimilisbokhald 4 (59), oskalisti 3 (244 birt. → CTR-tækifæri). Gögn appsins: google-gestir ~20/viku, 3 skráningar með source google. Tillögur: styrkja heimilisbókhald-síðu (krókurinn), betri titill/lýsing óskalista, ný síða 'Hvað kostuðu jólin / jólauppgjör' fyrir janúar, uppskriftasíður → 'setja hráefni á lista' CTA.
- 20.12 SEO GERT STRAX (Sverrir): ný síða public/jolauppgjor.html ('Hvað kostuðu jólin? Jólauppgjör', FAQ-schema, CTA utm jolauppgjor); heimilisbokhald.html styrkt (nýr titill, kaflar: flokkar, rafrænar kvittanir, heimilið saman, jólauppgjör; 'makanum' → heimilið); oskalisti.html nýr titill/lýsing (afmæli/ferming/brúðkaup, ekki bara jól); jólauppgjör tengd úr heimilisbókhaldi og jólainnkaupum; sitemap uppfært. Uppskriftir höfðu þegar 'Setja hráefnin á innkaupalistann'. BÍÐUR DEPLOY + biðja um flokkun í Search Console (jolauppgjor, heimilisbokhald, oskalisti).
- 20.12 ★ VIKUPÓSTUR VIRKAR (líkleg tenging): arnaringik78 skráður 6.12, 1 kvittun 6.12, síðan ekkert í 2 vikur → fékk vikupóst A kl. 11:01 ('Desember hingað til: 29.336 kr … fleiri jólakvittanir? skannaðu þær') → skannaði 14 kvittanir kl. 16:15–16:37 (167.561 kr; Bónus, Costco, JYSK, Sports Direct, Fiska o.fl.). Ekki sannað orsakasamband (mælingargat), en sterk vísbending.
- 20.12 kl. 22 Niðurstaða 1. vikupósts (111 sendir): 3 viðtakendur virkir eftir: arnaring (A, 14 kv eftir 2 vikna hlé), bjarkifj (C, FYRSTA kvittun nokkurn tíma, 16:45, 31.621 kr), beggi95brh (A, 1 kv, var virkur hvort eð er). 0 afskráningar. Sunnudagur til samanburðar 13.12: 5 skannarar/8 kv; 20.12: 4/17. Lítið úrtak — fylgjast með næstu sunnudaga.
- 21.12 FB jólaherferð lauk 20.12 22:59 → umferð hrundi (20.12: 84 gestir/63 FB; 21.12 kl. 11: 4/0). Valkostir lagðir fyrir (endurræsa 'Hvert fóru peningarnir' 2.000/dag til 23.12 + ný 26.12). Sverrir: ákvörðun FREST eftir ÓJ&K-fund þri 22.12.
- 21.12 HÓPUR frá 14.11 (skönnun í boði): skráðir 87 (16.12: 71); skannað 38 (44%, óbreytt hlutfall); virkir 7 daga 26 (30%; 16.12: 13 = 18%); virkir 14 daga 28 (32%; 27%); komu aftur eftir 1. viku 14/67 (21%; 17%); 10+ kvittanir 14 (11); 2+ kvittanir 26. Aukning í virkum 7 daga skýrist að hluta af nýskráningum vikunnar (16) og vikupóstinum.
- 21.12 SÝNIDÆMI fyrir ÓJ&K-fund (local): BrandDashboard fær kynningarmerki 'ÓJ&K-Ísam (sýnidæmi)' (DEMO_BRANDS, aðeins stjórnandi, alltaf sýnidæmi, engar DB-breytingar/virkar vörur): Pampers, Fairy, Ariel, Gillette, Colgate, HiPP, Myllan, Frón, Jómfrúin (brandDemo KNOWN: Pampers endurkaup 71%). Aðrir flipar faldir fyrir sýnidæmismerki. griptu-hero: 'Fáðu umbun fyrir vörurnar…'. Keyra: npm run dev → localhost:5173/?griptu → innskrá → Mælaborð → velja ÓJ&K-Ísam (sýnidæmi). Ekki enn í loftinu.
- 21.12 griptu-sýnidæmi: ?demo=ojk sýnir ÓJ&K-tilboð (Pampers, HiPP, Fairy, Ariel, Gillette, Colgate, Myllan, Frón, Jómfrúin) í stað lifandi Nathan-tilboða á griptu-síðunni. Aðeins birting (GriptuOffers DEMO_OFFERS), ekkert í DB. Slóð: localhost:5173/?griptu&demo=ojk.

## Hugmynd (21.12): bankafærslur inn í bókhaldið
- Kveikja: verajoha handskráði „Jólagjafir“ 11.111 kr (aðeins 2 handskráðar færslur alls, báðar óflokkaðar). Fólk vill að bókhaldið nái yfir allt, líka það sem er ekki kvittun.
- Skref 1 (einfalt): innlestur á CSV/Excel úr netbanka → AI flokkar → parað við kvittanir svo ekkert tvíteljist (kortafærsla + kvittun = ein færsla).
- Skref 2 (síðar): bein tenging (PSD2/opið bankakerfi) í gegnum leyfisskyldan milliaðila — kanna leyfi, kostnað og hvaða aðilar ná til íslenskra banka. Meniga (íslenskt) er bæði samkeppni og mögulegur samstarfsaðili.
- Ekki byrjað. Eftir janúar-samstarfsplan.

## Stefna Gríptu (24.12.2026, Sverrir)
„Umbun fyrir innkaupin – hvar sem þú verslar.“ Engin klúbbkort, ekkert árgjald, enginn ákveðinn banki eða kreditkort, engin skylda að versla hjá sömu keðju. Matvara, bensín eða kaffi — bara skanna kvittunina.
- Nota sem framtíðarsýn í kynningum fyrir vörumerki og fjárfesta („þetta er það sem við erum að byggja“).
- EKKI sem loforð í neytendaauglýsingum fyrr en raunveruleg tilboð frá samstarfsaðilum eru í boði fyrir alla notendur.
- Ekki segja „fyrsta íslenska“ nema það sé staðfest.

## Á listanum fyrir janúar (24.12.2026): Tilboðsflipi
- Flipi „Tilboð“ með tilboðum verslana: eftir verslun, mynd, verð, fyrra verð, afsláttur, gildistími, „Á listann“, sía/leit.
- Byrja á Nettó + JYSK, fyrst aðeins á aðgangi Sverris. Söfnun á netþjóni á nóttunni.
- Bónus: kanna. Krónan: AÐEINS með leyfi. Hagkaup: aðeins ef þau senda tilboðin.
- Færri frekar en röng tilboð; viðvörun til stjórnanda ef lestur bilar. Kurteisisbeiðni til verslana samhliða.
- Næsta skref síðar: láta vita þegar vara á listanum er á tilboði.

## Eftir jól: póstur á alla mánudaginn 28.12 (ákveðið 24.12)
- Sunnudagspóstur 27.12 FELLDUR NIÐUR: app_settings.digest_enabled = false (cron keyrir en sleppir). Muna að kveikja aftur eftir mánudagssendingu svo 3.1 fari út.
- Ný útgáfa D í send-digest (v3, deployað 24.12): notendur með aðeins EINA kvittun → „Bókhaldið þitt er byrjað – skannaðu næstu kvittun“.
- Prufukeyrsla (dry) 24.12: 113 viðtakendur — A 20 (kvittanir í des.), D 14 (ein kvittun), B 12 (skannað áður, ekki í des.), C 67 (aldrei skannað).
- Sunnudagur 27.12: fara yfir texta með „Hvað kostuðu jólin?“ áherslu (þátíð eftir jól), prufusending á Sverri, samþykki.
- Mánudagur 28.12 kl. 11: senda á alla eftir samþykki Sverris, kveikja svo aftur á digest_enabled.

## Tossalista-vísitalan (hugmynd 24.12, Sverri líst vel á)
- Verð á sömu körfu milli mánaða, úr raunverulegum kvittunum (ekki auglýstum verðum). Saga fyrir fjölmiðla.
- Fyrsta athugun (des. 2026): brauð 106 línur/23 notendur, ostur 66/19, kók/pepsi 63/18, nýmjólk 45/15, skyr 42/12, bananar 37/10, smjör 31/19, kaffi 22/7, egg aðeins 4.
- Aðferð: nákvæm vara+stærð, miðgildi einingaverðs, lágmark ≥5 notendur á vöru. Allar búðir saman, ALDREI eftir keðjum (Krónu/Festi-loforð). Fyrsta mæling des→jan, birt seint í jan./byrjun feb.
- Verkefni #101.

## Markmið 2027 — ákvörðun 24.12.2026
- Vandinn: nýir notendur hafa engin gögn til að setja upphæðarmarkmið.
- Leið: **Janúar = mælingarmánuður.** Fyrsta markmiðið er að skanna ÖLL innkaup í janúar (framvinda viku fyrir viku). Í byrjun febrúar: „Janúar kostaði X — viltu setja markmið fyrir febrúar?“ með tillögu úr eigin gögnum (meðaltal −10%).
- Sala fyrst: fólk þarf að skanna til að markmiðin verði mælanleg. Sagan í pósti/auglýsingum: „Janúar: sjáðu hvert peningarnir fara. Febrúar: taktu stjórnina.“
- Tæknilega til: tafla budget_goals (tóm, RLS) og drög src/components/BudgetGoals.jsx (EKKI tengd) — nýtist í febrúar.
- Ekkert smíðað meira fyrr en Sverrir gefur grænt ljós.

## Breyting 24.12 (Sverrir): EKKERT „Hvað kostuðu jólin?“
- Fólk vill ekki horfast í augu við jólakostnaðinn og hefur ekki skannað hann hvort eð er.
- Mánudagspóstur 28.12 → horfa FRAM: nýtt ár, „sjáðu hvert peningarnir fara“, janúar sem mælingarmánuður.
- Á sunnudag: breyta desember-textum í send-digest (D-fyrirsögn „Hvað kostuðu jólin?…“, B „Hvað kosta jólin hjá þér?“, jólaábendingar) í nýársáherslu.
- Engin jólakostnaðarauglýsing 28.12–3.1. Markmiðaauglýsing frá mánudegi 4.1.

## Áminning (24.12): kaupa vísitala.is + visitala.is hjá ISNIC (Sverrir kaupir sjálfur) → vísa á tossalisti.is/visitala. Claude setur upp áframsendingu þegar komið.

## Tossalista-vísitalan — hvenær birtanleg (24.12)
- Vogir Hagstofu (COICOP2018, des. 2025) vistaðar: research_notes/visitala/.
- Viðmið áður en birt opinberlega: ~200–300 heimili sem skanna í hverjum mánuði (nú ~44 á 30 dögum), ≥15–20 athuganir á hverja körfuvöru á mánuði, a.m.k. 3 mánuðir af sögu, dreifing yfir helstu keðjur.
- Þangað til: keyra innanhúss mánaðarlega og bera saman við VNV-undirvísitölur til að sjá hvort við fylgjum þeim.
- Mögulegur trúverðugleikafélagi síðar: verðlagseftirlit ASÍ.

## Vísitölu-PILOT (24.12.2026) — aðeins stjórnandi
- Stjórnborð → „Vísitala“. RPC admin_price_index(p_months, p_min_obs), coicop_of()/coicop_base() flokka línur í COICOP2018, tafla vnv_weights (vogir Hagstofu).
- Aðferð: vara = canon (heiti+stærð), miðgildi einingaverðs/mánuð, hlutföll 0,5–2, Jevons innan flokks, vegið með vogum Hagstofu.
- Fyrsta keyrsla: nóv→des +0,1% (17 vörur, 57% af vægi matar), okt→nóv +0,2% (6 vörur). 92,5% matarlína flokkaðar.
- Afsláttarlínur útilokaðar. Næst: bera saman við mánaðarlegar undirvísitölur Hagstofu (VIS01302).

## JANÚAR 2027 — yfirlit yfir það sem á að skoða (sett saman 24.12)
- [ ] Sun 27.12: undirbúa nýárspóst (ekkert „hvað kostuðu jólin“), prufusending; mán 28.12 kl 11 senda + kveikja aftur á digest_enabled.
- [ ] Mán 28.12: kaupa vísitala.is + visitala.is (Sverrir) → áframsending á tossalisti.is/visitala.
- [ ] Mán 4.1: markmiðaauglýsing („Settirðu þér fjárhagsleg markmið fyrir 2027?“) — myndbönd A/B, 6/15 sek, 9:16 + 16:9.
- [ ] #102 Janúar = mælingarmánuður („Skráðu allt í janúar“) → upphæðarmarkmið í febrúar.
- [ ] #100 Tilboðsflipi (Nettó + JYSK, aðeins stjórnandi fyrst).
- [ ] #101 Tossalista-vísitalan — pilot í stjórnborði; bera saman við undirvísitölur Hagstofu (VIS01302).
- [ ] #103 Styrkir: Nýsköpunarsjóður (frestir eftir áramót), skattfrádráttur R&Þ, ráðuneytisstyrkir (sjá research_notes/styrkir-2027.md). Byrja tímaskráningu þróunar 1.1.
- [ ] Samstarf: ÓJ&K tilboð fyrir 8.1; T&K 10 bollakóðar (prufuhópur 5+5); vikuleg heimsókn (Artasan, Pizzan, Innnes, BYKO/Penninn).
- [ ] Áminning eftir fyrstu kvittun (skráð í vikupósti, útgáfa D komin).
- [ ] Bankainnlestur (CSV) — eftir samstarfsplanið.

- 24.12 lagfæring: „statement timeout“ í Vísitölu-flipa. Flokkun (regex) tók ~6 sek → nú geymd í purchase_items.coicop (trigger við insert/update). Vísitalan reiknast nú á ~0,05 sek. Ef flokkunarreglum er breytt: keyra `update purchase_items set coicop = coicop_of(lower(coalesce(nullif(canon,''), name)), category);`

## Ódýrar uppskriftir (25.12.2026) — tilbúið til deploy
- src/data/cheapRecipes.js: 33 nýjar + 18 eldri merktar „Ódýrt“ (51), verðmat → verðbil („ca. 1.000–1.500 kr. fyrir 4“, áætlað).
- App: flokkurinn „Ódýrt“ fremst í uppskriftum, raðað eftir verði; verðbil á spjaldi og í uppskrift.
- Vefur: 33 nýjar síður public/uppskriftir/<id>/ (Recipe schema), samantekt /odyrar-uppskriftir.html (raðað eftir verðbilum, FAQ), „Ódýrt“-hluti efst á /uppskriftir/, sitemap +34.
- Framleiðsla síðna: node research_notes/gen_odyrt.mjs <repo>. Engin verslun nefnd.
- Eftir deploy: biðja Google um skráningu á /odyrar-uppskriftir.html.

## Auglýsing: Ódýrar uppskriftir (sett upp 25.12.2026, Á BIÐ)
- Herferð 120252987837070156 „Ódýrar uppskriftir – des 2026“ (OUTCOME_TRAFFIC), ad set 120252987837250156: 1.500 kr/dag, til 31.12.2026 23:59, Ísland 18–65, Facebook + Instagram (sjálfvirkar staðsetningar), landing page views.
- 3 auglýsingar: myndband 9:16 (texti A), myndband 1:1 (texti B), mynd 4:5 (texti A). Hlekkur: tossalisti.is/?uppskriftir=odyrt&utm_campaign=odyrt (krefst deploy).
- Allt PAUSED — Sverrir kveikir sjálfur eftir yfirferð og deploy.

- 25.12 kl. ~22: Sverrir bað um að keyra herferðina; ad set + 3 auglýsingar sett á ACTIVE (voru PAUSED). Auglýsingar í yfirferð hjá Meta (IN_PROCESS).

## 26.12.2026 – Uppskriftaauglýsing: lendingarvilla lagfærð
- Fyrstu ~30 klst: ~120 gestir úr FB/IG, 117 lentu á KVITTANA-lendingarsíðunni (ScanLanding) því `shouldAutoGuest` þekkti ekki `?uppskriftir=`. Aðeins 16 komust í uppskriftirnar, 0 skráningar.
- Lagað: `uppskriftir` bætt í shouldAutoGuest (beint inn sem gestur → Uppskriftir/Ódýrt).
- CTA: grænn borði efst í Ódýrt („Ýttu á + Á lista…“), „+ Ný uppskrift“ falinn þar.
- Eftir fyrstu uppskrift á lista (gestur): SaveAccount reason 'recipe' eftir 1,8 sek („Hráefnin eru komin á innkaupalistann!“ / „Vista listann – ókeypis“). Mæling: recipe_added, save_shown_recipe.
- Seinni villa (sama dag): main.jsx `fbNewVisitor()` sendir alla nýja FB/IG-gesti á ScanLanding á undan App → `uppskriftir` (og `add`) bætt í undanþágulistann. Fyrri lagfæringin (shouldAutoGuest) dugði ekki ein.
- Myndir á 48 af 51 ódýrum uppskriftum (src/data/recipeImages.js, Pexels, sóttar beint af images.pexels.com; „Mynd: Pexels“ á stórri mynd). Vantar: plokkfiskur, kjötsúpa, bjúgu (AI-myndir). Val: research_notes/uppskriftamyndir/. Skoðað í vafra: allar hlaðast.
- Mæling: recipe_open, recipe_add_click.
- Myndir líka á 52 aðrar uppskriftir (100 af 109 alls). Án myndar: plokkfiskur, kjötsúpa, bjúgu, pönnusteiktur lax, sænskar kjötbollur, saltkjöt, lambalæri, mömmukökur, hálfmánar.
- 26.12 kvöld: 2 gestir ýttu á + Á lista en enginn staðfesti. Orsök líkleg: staðfestingarhnappur í AddToListModal neðan við skjá (80vh, 10+ hráefni). Hnappur gerður sticky + vísbending „taktu hakið af því sem þú átt“.
- AddToListModal endurhannaður: 1) velja lista (eða stofna nýjan, nafn sjálfgefið „Matur vikunnar“; tómi sjálfvirki listinn endurnefndur), 2) hráefni. Busy-staða á hnappi. Sprettigluggi um aðgang eftir uppskrift fjarlægður, aðeins lína í gestastiku. Mæling: recipe_new_list.

## 26.12.2026 kvöld – Yfirferð á notendaflæði gests (lifandi app, 375px, innbyggði vafrinn, noTrack)
Prófað: auglýsingahlekkur → Ódýrt → + Á lista (gamli og nýi glugginn) → listi → Heim → Bókhald (kynning, Skanna, Ný færsla) → Nýr listi → Kaupa seinna → Óskalisti → Veskið → Deila → Sjáðu dæmi → uppskriftarsíða → Stofna aðgang → Tilkynningar. Til baka lokar gluggum rétt.
Lagað:
- „+ Á lista“: tómir listar með sjálfgefnu nafni (Innkaupalisti/Vikuinnkaup/Nýr listi) teljast ekki listar notandans (sjálfvirki listinn hét Vikuinnkaup, ekki Innkaupalisti → var forvalinn). Óvirkur hnappur dofnar.
- Uppskriftakort: styttri lína („35 mín · fyrir 4 · 7 hráefni“), verðmiði í einni línu, „Engin einkunn enn“ falið á kortum.
- Uppskriftarsíða: „+ Setja hráefni á innkaupalista“ límist neðst á skjánum.
- Ódýrt-röðun: dýrasta verðbil fyrst, réttir með mynd á undan innan verðbils (Fiskur í raspi efst í stað Kjötsúpu án myndar).
- Bakgrunnur skrunar ekki lengur undir opnum glugga. „Maka“ → „heimilinu“ á þremur stöðum.
Ólagað / til ákvörðunar: „Nýr listi“-flís stofnar tóman lista við hvern smell; Bókhald tómt hefur engan „Sjáðu dæmi“-hlekk; dagsetning í Ný færsla fylgir tungumáli vafra.

## REGLA (26.12.2026): prufukeyra flæði ÁÐUR en auglýsing/póstur fer út
Tilefni: uppskriftaauglýsing fór í loftið án prófunar; ~100 gestir lentu á kvittanalendingu, glugginn gaf ekkert merki við smell.
1. Deploy fyrst, auglýsing/póstur svo (ekki virkja fyrr en breytingin er lifandi).
2. Claude opnar sjálfan hlekkinn sem NÝR GESTUR á símaskjá (hreint localStorage, utm_source eins og í auglýsingu, tossa.noTrack) og fer alla leið: lending → aðalaðgerð → eftirleikur.
3. Sverrir opnar hlekkinn í eigin síma, helst inni í Facebook-appinu (in-app vafrann er ekki hægt að herma).
4. Tölur skoðaðar eftir fyrstu 10–20 gestina, ekki daginn eftir.
5. Póstar: prufupóstur á Sverri og allir hlekkir smelltir áður en sent er á alla.
„Parse-check: undef 0“ er EKKI prófun á flæði.

## 26.12.2026 – Vikupóstur með áramótatexta (send-digest v4, deployað)
- `ny` = 26.–31.12. og allur janúar: „Áskorun fyrir janúar: taktu mynd af hverri kvittun í einn mánuð“ (A/B/D) + grænn kassi „Nýtt í appinu: yfir 50 ódýrar uppskriftir“ (hlekkur ?uppskriftir=odyrt). C (aldrei skannað, 68 manns) leiðir með uppskriftunum, hnappur „Skoða ódýrar uppskriftir“.
- Efnislínur: A „Desember hingað til: X kr“ · B „Nýtt ár: hvert fara peningarnir í janúar?“ · D „Nýtt ár: sjáðu hvert peningarnir fara í janúar“ · C „Á að spara í janúar? Yfir 50 ódýrar máltíðir í Tossalista“. Ekkert „hvað kostuðu jólin“.
- Dry run: 114 viðtakendur (A 20, B 12, C 68, D 14). Prufa (4 útgáfur) send á Sverri 26.12.
- digest_enabled = false ENN. Cron sendir sunnudaga kl. 11:00 (og 11:20 aftur) ef true. Bíður samþykkis Sverris.
- 26.12. kvöld: Sverrir samþykkti („Senda takk“). digest_enabled = true. Fer sjálfkrafa sun. 27.12. kl. 11:00 á 114 viðtakendur; heldur áfram vikulega (janúartextar út janúar). Athuga digest_sends eftir kl. 11:20.

## 26.12.2026 – „Senda mér uppskriftina í pósti“ (bíður deploy á vef + prófunar)
- Tilefni: gestir lesa uppskriftir í 30–60 sek en 3 af 35 setja á lista, 1 skráir sig. Eldra „Minntu mig á“ (kvittanalending): 1 af 1.242.
- App: RecipeMail í RecipesView (undir verði á uppskriftarsíðu): netfang + óhakað „ódýrar uppskriftir vikunnar“. Aðeins innbyggðar uppskriftir. Mæling: recipe_mail_open/click/ok/optin/err.
- DB: recipe_mails + request_recipe_mail() (anon má kalla; mörk: sama uppskrift/netfang 10 mín, 5/netfang/klst, 10/gest/klst, 120 alls/klst).
- Edge: send-recipe v2 (verify_jwt=false, x-cron-key). Efnið kemur af https://tossalisti.is/uppskriftir-gogn.json (búið til með `node research_notes/gen_recipe_mail_data.mjs`, keyra aftur þegar uppskriftir breytast). Hnappur í pósti: ?uppskrift=<id>. GET ?stop=<tóki> afskráir.
- opt_in=true netföng má nota í vikupóst með uppskriftum (EKKI smíðað enn). Önnur netföng: aðeins þessi eini póstur.
- 66 uppskriftir eru „af vefnum“ (Eldhússögur o.fl.) — heimild sýnd í pósti eins og í appi.

## 27.12.2026 – Vikupóstur fór út kl. 11:00 (114: A 19, B 12, C 69, D 14)
- Fyrstu 3 klst: ~10 smelltu á uppskriftahlekkinn (4 opnuðu uppskrift, 2 í 6+ mín), 0 á lista, 1 kvittun (D), 0 afskráningar.
- ★ GALLI Í FLÆÐI: flestir sem smella úr pósti eru EKKI innskráðir í þeim vafra (póstforrit) → verða nýr gestur (auto_guest) í stað þess að lenda á eigin aðgangi. Til skoðunar: innskráningarhlekkur (magic link) í vikupósti, eins og scan-reminders notar.
- Mæling lagfærð (bíður deploy): utm_source=email → source 'email' (var 'other'), og uppruni helst þótt slóðin sé hreinsuð (varð 'direct').
- 27.12: send-digest v5 — hnappar í vikupósti fara í gegnum ?go=<uid.exp.hmac>&to=h|u|s (gildir 10 daga); fallið býr til magic link við smell og vísar áfram → viðtakandi lendir innskráður. B/D-hnappar opna nú skannann (?skanna=1). Ógildur tóki → venjuleg slóð. Staðfest: redirect_to leyft fyrir u og s; ógildur tóki vísar rétt. ÓSTAÐFEST: gildur hlekkur alla leið (prufa send á Sverri 27.12, 4 útgáfur). ÁHÆTTA samþykkt af Sverri: áframsendur póstur = aðgangur í 10 daga. {"check_redirect":email} prófar án þess að skila tókum.
- 27.12 kl. 16:15: „Senda mér uppskriftina í pósti“ Í LOFTINU og prófað sem nýr gestur (375px): hnappur → netfang → „á leiðinni“ → röð í recipe_mails, sent á 2 sek. (Shakshuka á Sverri). Óstaðfest: útlit póstsins og hnappurinn í honum (Sverrir skoðar).
- 27.12 STEFNA (Sverrir): uppskriftir ná fólki inn („hvað er í matinn?“ er daglegt), kvittanir halda því. Veiki hlekkurinn: engin leið til baka úr Facebook-glugganum → pósthnappurinn. Hugmynd á lista: VIKUMATSEÐILL (5 ódýrir kvöldverðir + einn innkaupalisti).
- Endurkomur, bráðabirgðatala 27.12 kl. 16:30: af 95 uppskriftagestum 25.–26.12 komu 4 aftur annan dag (~4%), 3 þeirra virkir. ENDURTAKA 28.12 þegar tveir heilir dagar eru komnir (mælt á gesta-auðkenni í vafra; vanmetur ef fólk kemur í öðrum vafra).

## 27.12.2026 kvöld – Einn smellur + „Sendu mér listann“ (bíður deploy + prófunar)
- Gögn: nýi listavalsglugginn (26.12) → 3 af 15 kláruðu, gamli 3 af 5. → `addRecipe`: beint á lista ef notandi á færri en 2 raunverulega innkaupalista (allir gestir); gluggi aðeins við 2+ lista. Mæling: recipe_add_direct.
- ListMail.jsx (gult spjald efst á innkaupalista gests með vörum): netfang → `auth.updateUser({email})` (aðgangur, ekkert lykilorð) → RPC request_list_mail → edge send-list v1 → póstur með listanum + ?go= innskráningarhlekk (10 dagar). Nafn/litur (ProfileSetup) frestað til næstu heimsóknar (sessionStorage tossa.deferProfile). Mæling: list_mail_shown/click/ok/taken/err/hide.
- ATH: aðgangar verða til án lykilorðs og með óstaðfest netfang (innskráning um hlekk í pósti eða „gleymt lykilorð“).
- REGLA Sverris: sem minnstar hindranir; prófa sem mest fyrir skráningu; læra af hverri herferð → research_notes/herferdir/laerdomar.md (lifandi skjal).
- 27.12 kl. 18:27: einn smellur + „Sendu mér listann“ Í LOFTINU, prófað sem nýr gestur (375px): + Á lista → enginn gluggi → listinn með 5 vörum + gult spjald → netfang → aðgangur (ekki lengur gestur, enginn nafnaskjár) → póstur sendur á 1 sek. Prufuaðgangur sigursveinsson+listaprufa@… settur í excluded_users. ÓSTAÐFEST: hnappurinn í póstinum (Sverrir prófar í síma).

## 28.12.2026 – Te & Kaffi: póstur SENDUR (Sverrir) á Kristínu Maríu og Halldór
- Tillaga í tveimur áföngum: (1) prufa í byrjun jan. með 10 bollakóðum úr kassakerfi T&K, 5 sem hafa skannað T&K-vöru + 5 sem hafa aldrei gert það, með samþykki; (2) tveggja vikna FB/IG-herferð seinni hluta jan.: við greiðum auglýsingar (~42 þ.kr.) og tækni, þau leggja til umbun með þaki (t.d. 200 bollar) og samþykkja efni.
- Þau velja regluna (dæmi í pósti: Fyrsti pokinn · Ný vara · Safnkort 5 pokar · Tveir í einu · Búð og kaffihús). Okkar tillaga: Fyrsti pokinn í prufunni.
- Lofað: samantekt eftir herferð (þátttaka, innlausnir) + önnur 6 vikum síðar (endurkaup). Aðeins samanteknar tölur.
- Beðið um: 10 kóða + hvaða regla. Enginn fundur boðinn.
- UNDIRBÚA áður en kóðar koma: þátttakendalisti (T&K-kaupendur: 5 úr búð + 1 kaffihús; hinir 5 úr virkum skönnurum), samþykkisskilaboð, kóðaúthlutun fyrir alvöru notendur (stimpilkort er enn sýniprufa fyrir stjórnanda), reglurnar „Ný vara“/„Tveir í einu“/„Búð og kaffihús“ eru ósmíðaðar.
- Myndbandsdrög: markadsefni/tossalisti-tk-frir-bolli-DROG-916.mp4 (ekki sent með svo vitað sé).
- 28.12 SAMANBURÐUR (Sverrir benti á): skráningar á 100 FB-gesti — kvittana-/bókhaldsauglýsingar 2,3–4,3; uppskriftir 0,5; Black Friday 0,5. Tími á síðu spáir ekki fyrir um skráningar. Sjá laerdomar.md.

## 28.12.2026 ~kl. 11 – Auglýsingafé fært úr uppskriftum í kvittanir (Sverrir samþykkti)
- „Sendu mér listann“ eftir 16 klst: 85 í uppskriftum → 6 á lista (einn smellur: 6 af 6) → 7 sáu spjaldið → 0 netföng. Uppskriftapóstur: 0 opnanir.
- Herferðin „Ódýrar uppskriftir – des 2026“ (120252987837070156) → PAUSED. Eytt alls ~6.500+ kr. (mynd 4:5: 5.916 kr./386 smellir).
- Endurræst: „Kvittun rödd des 2026“ (120252562624110156), auglýsingahópur 120252562624120156: lokadagur færður í 31.12. 23:59, dagsfé óbreytt 3.000 kr., aðeins Facebook, 25–55 ára, lending /kvittun. Staða IN_PROCESS (yfirferð Meta). Mest ~12.000 kr.
- Lending /kvittun prófuð sem nýr gestur (375px): síðan opnast, „Skanna kvittunina“ les prufukvittun og sýnir mánaðardæmið.
- Fylgjast með: skráningar á 100 gesti (viðmið 2,3 frá 1.–7.12.).
- 28.12 ~kl. 11:20: Instagram bætt við „Kvittun rödd“ auglýsingahópinn (fréttaveita, Stories, Reels, Explore). Dagsfé 3.000 kr. og aldur 25–55 óbreytt, lok 31.12. Samanburður við 1.–7.12. (aðeins FB) er því ekki lengur alveg hreinn.
- 28.12 TILGÁTA Sverris: kvittanaauglýsingin („hvert fóru peningarnir í þessum mánuði?“) virkar best síðustu daga mánaðar. Skráð í laerdomar.md með prófunaráætlun (28.–31.12 nú; 26.–31.1 á móti 1.–6.2).

## 28.12.2026 — Heimilisboð: móttökuflæði lagað + boðshvatning
- **Próf sem nýr gestur (375px) á boðshlekk:** virkar tæknilega, en kvittanaspurning kom yfir allan skjáinn á undan listanum, vörurnar sáust ekki án skruns, gula spjaldið sagði ranglega „Listinn er bara til í þessum glugga“ og tilkynningin til þess sem bauð var nafnlaus.
- **Lagað (framendi, bíður útkeyrslu og endurprófs):** kvittanaspurning geymd (`tossa.houseAskPending`) og spurt 12 s eftir að viðkomandi á eigin kvittun · `ListView itemsFirst/footer`: vörur efst á lista sem manni var boðið á · `ListMail shared/sharedBy`: „Haltu listanum með X“ · nafnareitur í græna borðanum (`invite_set_name`).
- **Gagnagrunnur (komið inn):** `inbox_messages.actor`, `accept_invite` skráir actor, `invite_set_name(p_name)`, `request_list_mail` leyfir meðlimi (ekki aðeins eiganda), `digest_alone(p_user)`.
- **Boðshvatning í appi:** spjald efst á Heim/Bókhaldi hjá skráðum með 2+ eigin kvittanir og engan annan í heimili. × felur til frambúðar, smellur í 7 daga. Atburðir: `house_nudge_shown/click/hide`, `house_mail_open`, `house_ask_shown`, `invite_named`, `list_mail_shown_invite`, `list_mail_ok_invite`.
- **Vikuyfirlit (send-digest v6):** þeir sem eru einir í heimili með 2+ kvittanir (28 af 114 í þurrkeyrslu) fá gulan kassa „Kaupir einhver annar líka inn fyrir heimilið?“ í stað uppskriftakassans (A og B). Hlekkur `to=b` → `?heimili=1` → boðsglugginn opnast. `check_redirect` fyrir `b`: same=true. Prufupóstar sendir á Sverri 28.12.
- **Óprófað:** allt framendaflæðið eftir útkeyrslu; hnappurinn „Stofna heimili“ og `?heimili=1` þurfa innskráðan notanda (Sverrir í síma).
- **Endurpróf 28.12. eftir útkeyrslu (nýr gestur, 375px):** nafnareitur virkar (tilkynning varð „Jón gekk í heimilið“), engin kvittanaspurning, vörur ofan við „Fleiri algengar vörur“, gult spjald neðst. **Galli fannst:** gesturinn lenti á heimaskjá í stað listans (kapphlaup við „örugga endurheimt“ HASH0; lagað með `restoredRef.current = true` í boðsflæðinu, bíður útkeyrslu og endurprófs). Texti lagaður: „Haltu listanum með Anna“ (rangt fall) → „Haltu listanum“ + „Anna deildi listanum með þér…“.
- **visitala.is keypt 28.12.** (Sverrir): hugsað sem lykill að samstarfi við félagasamtök og opinbera aðila.
- **visitala.is uppsetning 28.12.:** bætt við sem domain alias á tossalisti-verkefninu í Netlify með Netlify DNS (dns1–4.p04.nsone.net, sömu og tossalisti.is). Nafnaþjónaflutningur sendur inn hjá ISNIC („í vinnslu“). `netlify.toml`: visitala.is/* → `/visitala/index.html` (200). Bráðabirgðasíða `public/visitala/index.html` (noindex) þar til fyrsta mæling (#101) er til. **vísitala.is (með í)** er líka skráð en enn á biðþjónum ISNIC, óstillt. Þar til næsta útkeyrsla fer út sýnir visitala.is appið sjálft.
- **visitala.is, leiðrétt 28.12. síðdegis:** Sverrir vill EKKERT á lénið strax. Lénið var orðið virkt sem alias á tossalisti-verkefninu (sýndi appið um stund). Alias fjarlægt úr Netlify; DNS-svæðið stendur eftir tómt (0 færslur), nafnaþjónar hjá ISNIC eru áfram Netlify. Lénið svarar því engu. Reglurnar teknar úr `netlify.toml` og bráðabirgðasíðan færð í `research_notes/visitala/` (ekki gefin út). Lærdómur: ekki tengja lén við lifandi verkefni fyrr en efnið er tilbúið og samþykkt.
- **Boðshlekkur endurprófaður 28.12. (nýr gestur, 375px, 3 keyrslur):** lendir á listanum í öll skiptin, vörur efst, nafnareitur í borða, engin kvittanaspurning, „Haltu listanum“ neðst með réttum texta. Óprófað: að senda netfang úr „Haltu listanum“ (póstur til meðlims), kvittanaspurning eftir fyrstu kvittun gests, gula boðsspjaldið og `?heimili=1` (krefjast innskráningar/síma).
