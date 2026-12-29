# Aktualizace v91

Přidané vrstvy 06–18 WebP a video Florián 1x/2x/4x. Aktuální cesty a instalace: `CTI-ME.txt`.

# Fotografické hero

## Instalace

Obsah ZIPu sloučit se stávajícím webem a zachovat vlastní fotografie a videa.
Aktuální seznam sedmi souborů k nahrazení je v `CTI-ME.txt`.
Při aktualizaci ze starší verze převzít také ostatní soubory z balíčku.
Zdrojový modul `source/hero-optics.js` nahrazuje `source/hero-atmosphere.js`;
starý zdrojový soubor už není použitý a může se smazat.
Pro provoz není potřeba nic instalovat ani sestavovat.

## Kompozice

Všechny vrstvy zachovávají společné plátno, poměr stran a stejné měřítko.
Výřez `cover` je zarovnaný na střed vodorovně a na spodní okraj svisle.
Celá fotografická sestava je společně posunutá nahoru o 1,7 % výšky a
přiblížená na 106 %. Na širokých monitorech tak zůstává více spodního
zasněženého popředí a méně horní části oblohy. Při shodném poměru stran
je posun menší, protože ve zdroji už není další svislá rezerva pro ořez.
Spodní přesah po posunutí stále pokrývá celý rozsah parallaxu.

Fotografie ani jejich barvy se nepřevzorkovávají a nepřebarvují. Texty,
tlačítka a header zůstávají na svých místech; změna se týká krajiny.
Hero neobsahuje velké 3D logo ani jeho náhradní statickou podobu.
Malé animované logo v headeru je zachované.

## Boční skleněná optika — v91

Boční rozmazání zasahuje z každé strany do 12 % šířky na počítači a 10 %
na mobilu. Síla klesá plynule od okraje až k nule; střed je ostrý.
Nativní backdrop-filter s rozostřením 3 px pracuje nad skutečnou scénou,
doplněný velmi jemným barevným nádechem skla. Texty a tlačítka jsou nad ním.

Dvě kompletní kopie fotografické scény a vícestupňové SVG filtry jsou
odstraněné: 18 fotografií se vykresluje pouze jednou, místo 54 pohybovaných
obrazových prvků. Nevznikají samostatné filtrované obdélníky s hranami.
Původní protažení a silné oddělování RGB kanálů nahrazuje jednodušší boční sklo.
Při pohybu myši se měření slučují do jednoho animačního snímku.

Přidaný sníh, prachové částice a větrné poryvy jsou úplně odstraněné,
včetně canvasu a jejich animační smyčky. Zůstává jemný statický šum.
V klidu hero nevyžaduje průběžné vykreslování snímků. Překreslí se při
pohybu myši, scrollování, změně velikosti nebo dokončení načítání fotografie.

## Přechod a mobil

Krajina, header, texty i tlačítka při scroll přechodu zůstávají společně
připnuté. Měkká maska postupuje odspodu, celé hero se rozostřuje a mizí.
Další sekce přijíždí přes něj bez dodatečné mezery. Při přechodu se
parallax zastaví v poslední poloze; při návratu nahoru se opět zapne.
Na mobilu zůstává 64 px mezi textovým blokem a tlačítky a 64 px spodní
odsazení. Vyšší mobilní obsah nejprve dojede k tlačítkům a potom se připne.
Při omezeném pohybu je vypnutý parallax a scroll blur. Bez JavaScriptu
je hero v běžném toku stránky a fotografie zůstávají viditelné.
CTA zůstává na 150 ms za fotografii; podrobnosti v `CTA-OBRAZKY.md`.

## Fotografie

| Vrstva od pozadí | Cesta |
| --- | --- |
| 01 | `images/homepage/hero/homapage-hero-01-2x.avif` |
| 02 | `images/homepage/hero/homapage-hero-02-2x.webp` |
| 03 | `images/homepage/hero/homapage-hero-03-2x.webp` |
| 04 | `images/homepage/hero/homapage-hero-04-2x.webp` |
| 05 | `images/homepage/hero/homapage-hero-05-2x.webp` |

Všechny exporty musí mít stejné plátno z Photoshopu, u 02–05 s průhledností.
Sada 2x je přímo v `hero/`, zatím stejná na všech šířkách. Nové obrázky pro
optiku nejsou potřeba; mapy deformace se vytvoří lokálně ve skriptu.
Originální fotografické vrstvy není součástí dodaných podkladů
ani ZIPu. Používají se tvoje stávající soubory ve výše uvedených cestách.

## Ověření

Prošly výpočtové kontroly spodního přesahu a krajů při maximálním pohybu
pro 320–5120 px, plynulosti a zrcadlení deformace, bezpečného vzorkování
uvnitř fotografie a návaznosti na střed. Kontroly simulovaných událostí
ověřily připnutí, masku odspodu, zmrazení parallaxu, návrat nahoru,
pauzu mimo obraz a ve skryté záložce, mobil, resize, chyby obrázků a
uvolnění optických vrstev. Ověřena syntaxe HTML/CSS/JS a zachování
ostatního obsahu a podstránek.

Výsledný vzhled v prohlížeči s originálními fotografiemi nebyl vizuálně
ověřen. Nejde o měření FPS ani záruku výkonu na konkrétním zařízení.
