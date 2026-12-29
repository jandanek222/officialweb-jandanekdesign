# Florián & partneři — zapojená média

## Soubory a pořadí

Fotografie se načítají přímo z tvých složek. Používáme **AVIF** a členění
`images / stránka / sekce / rozlišení / soubor`. Číslo rozlišení je také
součástí názvu. Balíček s kódem nepřepisuje tvoje projektové exporty.

| Umístění | Pořadí snímků |
|---|---|
| První pás | 01, 02, 03, 04, 05, 06, 07 |
| Druhý pás | 08, 09, 10, 11, 12 |
| Carousel Responzivita | 01–07 |
| Galerie, první řada | 01, 02, 03, 04 |
| Galerie, druhá řada | 05, 06, 07, 08 |
| Galerie, třetí řada | 09, 10, 01 (opakovaný snímek), 11 |

Pásy obsahují všech 12 snímků 01–12 včetně doplněného čísla 06.
Čísla souborů se nepřejmenovávají.
Skript vytvoří kopii každé řady pro nepřerušovanou smyčku.

| Varianta | Příklad pásu | Příklad carouselu |
|---|---|---|
| 1x | `images/florian/strip/1x/florian-case-strip-01-1x.avif` | `images/florian/carousel/1x/florian-case-carousel-01-1x.avif` |
| 2x | `images/florian/strip/2x/florian-case-strip-01-2x.avif` | `images/florian/carousel/2x/florian-case-carousel-01-2x.avif` |
| 4x | `images/florian/strip/4x/florian-case-strip-01-4x.avif` | `images/florian/carousel/4x/florian-case-carousel-01-4x.avif` |

## Rozměry a výběr varianty

Rozměry návrhu odpovídají viewportu 1920 CSS px. Nad 1920 px se velikosti
zvětšují stejně jako ostatní obsah. Poměr stran zůstává zachovaný,
v pásech, carouselu a galerii se fotografie zobrazuje celá.

| Umístění | 1x | 2x | 4x |
|---|---:|---:|---:|
| Pásy | 592 × 309 px | 1184 × 618 px | 2368 × 1236 px |
| Carousel — snímky 01, 02, 03, 07 | 297 × 602 px | 594 × 1204 px | 1188 × 2408 px |
| Carousel — snímky 04, 05 | 296 × 602 px | 592 × 1204 px | 1184 × 2408 px |
| Carousel — snímek 06 | 295 × 602 px | 590 × 1204 px | 1180 × 2408 px |

Šířky v `srcset` vycházejí z rozměrů dostupných dřívějších 2x exportů,
menší a větší varianty mají odpovídající poloviční / dvojnásobné rozměry.
Pokud nový export rozměrově změníš, jeho údaj `w` v HTML musí odpovídat
skutečné šířce souboru. Soubory 4x exportuj z kvalitního originálu;
zvětšování již malého obrázku nevytvoří další detail.

`sizes` odpovídá aktuálnímu CSS: pás má nejméně 256 px, dále přibližně
30,833 % šířky viewportu. Mobilní carousel má poloviční karty, maximálně
148,5 px široké; desktopové jsou 297 px, nad 1920 px úměrně rostou.
Při omezeném pohybu se pásy skládají do statické mřížky a `sizes`
zohledňuje i toto rozložení. Prohlížeč vybírá variantu i podle hustoty
pixelů displeje, nikoli jen podle názvu breakpointu.

Obrázky mají rezervovanou plochu a načítání `lazy`, aby neblokovaly úvod.
Zaoblení a mezery zajišťuje CSS; nevypaluj je do obrázků.
Pod doplněnými fotografiemi není šedá výplň. CSS placeholder se zobrazuje
pouze u zcela prázdného média; pozadí výřezu galerie zůstává #FBFEFF.

## Galerie — snímky 01–11

| Varianta | Rozlišení | Příklad cesty |
|---|---|---|
| 1x | 650 × 340 px | `images/florian/gallery/1x/florian-case-gallery-01-1x.avif` |
| 2x | 1300 × 680 px | `images/florian/gallery/2x/florian-case-gallery-01-2x.avif` |
| 4x | 2600 × 1360 px | `images/florian/gallery/4x/florian-case-gallery-01-4x.avif` |

Čísla fotografií jsou 01–11. Galerie má 12 pozic ve třech řadách po čtyřech;
předposlední pole opakuje 01 a úplně poslední je telefon 11.
Nenačítá se neexistující soubor 12.
Kopie je skrytá pro čtečky obrazovky. Prohlížeč vybírá variantu přes `srcset`
a `sizes` podle skutečné šířky dlaždice a hustoty displeje. Šířka zohledňuje
i výšku okna, aby tři řady pokryly celý výřez.

Na desktopu galerie vyplňuje obrazovku a má původní jednorázovou animaci.
Na mobilu má statický výřez o výšce 50svh. Okrajové obrázky se ořezávají.
Soubory AVIF patří do tvých složek; balíček přidává jejich zapojení v HTML.

## Hero video

| Zařízení | Soubor |
|---|---|
| Mobil včetně telefonu na šířku | `images/florian/hero/2x/florian-case-hero-01-2x.webm` |
| Desktop | `images/florian/hero/4x/florian-case-hero-01-4x.webm` |

Stejný výběr 2x/4x platí pro úvodní fotografie projektů. Mobilní varianta
se použije do šířky 768 CSS px a také na dotykových zařízeních na šířku
do 1024 × 500 CSS px. Ostatní rozměry používají 4x. Úvodní médium vyplní
zaoblený rám 1558 : 720 a jeho střed zůstává uprostřed banneru.

## Prototyp a závěr

Tlačítko Prototyp otevírá <https://florian-partneri.framer.website/>.
Závěrečný průběh scrollu je prodloužený o 15 % (z max(64rem, 160svh)
na max(73.6rem, 184svh)), včetně náhradních hodnot pro vh.
Mezera Vývoj → Další projekt na širokých monitorech roste s UHD měřítkem:
15rem zaokrouhlených nahoru po 8 px, například 320 px při šířce 2560 px
a 480 px při šířce 3840 px. Do 1920 px má 240 px a do 1280 px 192 px.
Připnutí obsahu i animace loga a záře zůstávají stejné.
