# Technické doplnění v77

SEO homepage: branding, obalový design, weby a animace pro značky a produkty. Viditelné hlavní texty ani existující animace se nemění. Doplněné metadata, canonical HTTPS, OG/Twitter PNG 1200 × 630, strukturovaná data WebSite/Person, favicon SVG/ICO/PNG/Apple, manifest, přeskok k obsahu a viditelný focus. Prozkoumat otevírá dodanou stránku Floriána; ostatní case studies zůstávají nedostupné do doplnění.

## Nahrání na GitHub Pages
Obsah balíčku vložit do stávajícího publikačního adresáře vedle index.html. Zachovat své existující images/, video/ a konfiguraci domény (CNAME). Balíček neobsahuje všechny vaše lokální fotografie a videa. Nenahrazovat celý repozitář smazáním jeho obsahu.

404.html musí být v kořeni publikačního adresáře. Její odkazy a styly jsou absolutní, aby fungovaly i pro chybné URL v podadresářích. Platí pro doménu https://jandanekdesign.com/. Stavové stránky se proto zobrazí kompletně až po nahrání jejich assetů na doménu. Nastavení GitHub Pages / Enforce HTTPS zkontrolovat v repozitáři. DNS ani CNAME se v tomto balíčku nemění.

Formulář odesílá přes AJAX endpoint FormSubmit (formsubmit.co/ajax/…); úspěch (animace „Děkuji, brzy se ozvu!“ v tlačítku) se ukáže až po potvrzení služby, jinak chybová hláška. Děkovací stránka je zrušená. Aktivaci příjemce a doručení ověřit po nasazení. CAPTCHA ani ochrany služby nejsou vypnuté. Vlastní stav chyby po odpovědi externí služby zatím zůstává na službě.

Sitemap obsahuje jen homepage a florian.html, nikoli nedodané podstránky. 404 je noindex a není v sitemapě. robots.txt není bezpečnostní ochrana. Při veřejném testování nové verze před spuštěním použít soukromý/staging náhled nebo vhodné omezení indexace; tento balíček je připravený pro finální doménu.

## Zbývá
Ověřit skutečný hosting, nasazení a přesměrování starých URL. Ostatní podstránky a jejich adresy nejsou automaticky vytvářeny. Ochrana soukromí je rozpracovaná ve v78; potvrzené údaje i konkrétní neuzavřené body před zveřejněním jsou v SOUKROMI-PRED-SPUSTENIM.md. V kódu je FormSubmit a Adobe Fonts; příjemce je Gmail. Analytika ani reklamní pixel se nepřidávají. Dále dodat úvodní video Floriána a ostatní reálná média, změřit jejich objem a otestovat výkon na telefonech/UHD. OG obrázky jsou jednoduché technické náhledy ze stávajícího loga, lze je později graficky nahradit při zachování názvů a rozměrů.

Validace: syntaktická kontrola JS, kontrola HTML metadat, sitemap XML, rozměrů ikon a OG a existence nových odkazovaných assetů. Vzhled v prohlížeči, stav HTTP 404 na hostingu ani doručení e-mailu nebyly ověřeny.

## Umístění obrázků od v80

Ikony se načítají z `images/shared/favicons/`, statické logo z
`images/shared/logos/`, OG náhledy z `images/socials/` a
`images/florian/social/`. Přesné názvy a rozměry jsou v `UMISTENI-OBRAZKU.md`.
Při nasazení zkopírovat i tyto nové podsložky. Manifest zůstává v kořeni.
