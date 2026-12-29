# Kam ukládat ikony a obrázky

Všechny nově přidané obrazové soubory jsou nyní pod `images/`.
Sdílené prvky jsou v `shared/`; obrázky konkrétní stránky v její složce.
Balíček už obsahuje ikony a náhledy na těchto cestách a kód je používá.

| Účel | Umístění | Formát / rozměr |
| --- | --- | --- |
| Univerzální favicon | `images/shared/favicons/favicon.ico` | ICO se zabalenými velikostmi |
| Vektorový favicon | `images/shared/favicons/favicon.svg` | SVG |
| Malá PNG ikona | `images/shared/favicons/favicon-32.png` | 32 × 32 px |
| Ikona pro Apple | `images/shared/favicons/apple-touch-icon.png` | PNG, 180 × 180 px |
| Ikona manifestu | `images/shared/favicons/icon-192.png` | PNG, 192 × 192 px |
| Velká ikona manifestu | `images/shared/favicons/icon-512.png` | PNG, 512 × 512 px |
| Společné statické logo | `images/shared/logos/logo.svg` | SVG |
| Náhled při sdílení odkazu – homepage a všechny ostatní stránky kromě prací | `images/socials/og-homepage.png` | PNG, 1200 × 630 px |
| Náhled při sdílení stránky práce (výřez hero obrázku) | `images/socials/og-<práce>.jpg` | JPG, 1200 × 630 px |
| Náhled Floriána při sdílení odkazu | `images/florian/social/og-florian.png` | PNG, 1200 × 630 px |

Favicony a sdílecí náhledy nepřevádět na AVIF: mají záměrně vlastní
SVG/ICO/PNG formáty a konkrétní velikosti podle svého použití.
Dělení fotografií 1x / 2x / 4x se tím nemění.

`site.webmanifest`, `robots.txt` a `sitemap.xml` zůstávají vedle `index.html`;
nejsou to obrázky. Manifest odkazuje do `images/shared/favicons/`.

Animované logo v headeru: `images/homepage/header/logo-black.gif` (bílé logo pro tmavé
pozadí, všechny stránky; nad bílou plochou homepage se invertuje) a `logo-white.gif` (tmavé logo,
zatím nepoužité), obě 201 × 60 px. Původní `images/logos.gif` už header nepoužívá. Ostatní již zapojené
fotografie se nepřesouvají.
Hero používá soubory přímo v `images/homepage/hero/`; seznam je v `HERO-2.5D.md`.
Sekce služeb (ledová scéna) používá `images/homepage/service/`: fotku ruky
`homepage-service-hand-4x.webp` (průhledné pozadí, špička prstu u horního okraje)
a vrstvy ledu `homepage-service-ice-{light,light-mid,light-deep,ambient,transmit,refract}-{2x,1x}.webp`
(light / light-mid / light-deep = světlo tečky v hloubce 0,45 / 1,05 / 1,8 m)
vykreslené v Cycles (zdroj `Documents\Blender\sluzby-led-realisticky.blend`):
2x = 3840 × 2240 px (desktop), 1x = 1920 × 1120 px (mobil), mapa lomu (`refract`)
v polovičním rozlišení. Po výměně vrstev zvyš `?v=` vrstev v `source/ice-scene.entry.js`.

Po zkopírování nových složek a odpovídajících HTML můžeš staré kopie ikon
v kořeni a starou složku `images/site/` odstranit; kód už je nepoužívá.
Při kopírování složku `images/` sloučit, nikoliv smazat a nahradit —
balíček neobsahuje všechny tvé fotografie a videa.
