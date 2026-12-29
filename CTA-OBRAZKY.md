# CTA na homepage — soubory a rozlišení

Používáme `homapage-cta-01-1x.avif`: značka, `homepage` / `case`, sekce,
dvoumístné pořadí a varianta rozlišení. Ve skupině se mění pouze `01` až `10`.
Soubory patří do podsložek podle stránky, sekce a rozlišení:

| Varianta | Cesta k první fotografii |
|---|---|
| 1x | `images/homepage/cta/1x/homapage-cta-01-1x.avif` |
| 2x | `images/homepage/cta/2x/homapage-cta-01-2x.avif` |
| 4x | `images/homepage/cta/4x/homapage-cta-01-4x.avif` |

Číslo rozlišení zůstává také v názvu souboru. Název fotografie se nemění.

## Dodané exporty

| Název | Skutečné rozlišení | AVIF v balíčku |
|---|---:|---:|
| `homapage-cta-01-1x.avif` | 600 × 400 px | 81 kB |
| `homapage-cta-01-2x.avif` | 1200 × 800 px | 282 kB |
| `homapage-cta-01-4x.avif` | 2048 × 1365 px | 480 kB |

PNG podklady jsou převedené na AVIF bez změny rozměrů. `4x` je zde označení
souboru, nikoli skutečný čtyřnásobek šířky `1x`. Ten by byl **2400 × 1600 px**.
Větší variantu je potřeba exportovat z původního kvalitního zdroje; zvětšení
tohoto 2048px obrázku by další detail nepřidalo.

## Jak velká je fotografie na stránce

Výpočet vychází z aktuálního CSS, při běžných nulových safe-area okrajích.
Rozměry viewportu jsou **CSS pixely** — ne vždy fyzické rozlišení monitoru.

| Šířka stránky | Šířka rámu fotografie | Výška rámu | Zdroj při DPR 1 |
|---:|---:|---:|---|
| 393 px — mobil | 377 px | 283 px | 1x stačí |
| 768 px — mobil / tablet | 752 px | 564 px | 2x |
| 992 px — tablet | 960 px | 720 px | 2x |
| 1440 px — PC | 821 px | podle formuláře | 2x |
| 1920 px — Full HD | 1109 px | podle formuláře | 2x |
| 2560 px — širší PC | 1488 px | podle formuláře | 4x |
| 3840 px — UHD | 2246 px | podle formuláře | 4x alespoň 2400 px široký |

Do šířky obsahu 960 px je fotografie pod formulářem přes celou jeho šířku.
Výše jsou sloupce v poměru 40 : 60, mezi nimi 24 px; nad viewportem 1920 px
roste mezera v rem. Boční odsazení je 8 px na mobilu, 16 px na tabletu,
24 px na desktopu. Žádný maximální limit šířky fotografie není.

Zdroje mají poměr přibližně **3 : 2**, mobilní rám **4 : 3**.
`object-fit: cover` proto na mobilu ořízne přibližně 5,6 % z každého boku.
Na desktopu výšku fotografie řídí formulář, takže ořez závisí i na jeho výšce.
Rozložení, rádiusy a vstupní animace fotografie zůstávají zachované.

`srcset` obsahuje skutečné šířky 600w, 1200w a 2048w. Skript navíc zohlední
výšku rámu a zvětšení při `cover`. Prohlížeč vybírá vhodný soubor podle
potřebné velikosti a hustoty displeje. Například mobil 393 px s DPR 2 potřebuje
pro tento ořez přibližně 848 px na šířku — využije 2x; s DPR 3 přibližně
1272 px, tedy větší variantu. Není správné zamknout každý mobil na 1x.

Po nahrazení 4x exportem 2400 × 1600 uprav jeho deskriptor v `index.html`
z **2048w na 2400w**. Současný 2048px soubor se na UHD s viewportem 3840 px
musí přibližně o 10 % zvětšit. Pro běžný UHD při DPR 1 stačí 2400px export;
u ještě většího viewportu nebo vyšší hustoty to není neomezená záruka ostrosti.

## PC sekvence — jeden snímek každých 0,15 sekundy

Testovací rozsah je **1281–1920 CSS px**. Používá výslovně soubory `2x`;
nejde o automatický výběr ostrosti pro Retina displej. Mobil, tablet a UHD
zatím zobrazují responzivní první fotografii. Carousel se tímto krokem nemění.

```text
images/homepage/cta/2x/homapage-cta-01-2x.avif
images/homepage/cta/2x/homapage-cta-02-2x.avif
images/homepage/cta/2x/homapage-cta-03-2x.avif
images/homepage/cta/2x/homapage-cta-04-2x.avif
images/homepage/cta/2x/homapage-cta-05-2x.avif
images/homepage/cta/2x/homapage-cta-06-2x.avif
images/homepage/cta/2x/homapage-cta-07-2x.avif
images/homepage/cta/2x/homapage-cta-08-2x.avif
images/homepage/cta/2x/homapage-cta-09-2x.avif
images/homepage/cta/2x/homapage-cta-10-2x.avif
```

Po desáté fotografii následuje první; při všech deseti trvá cyklus 1,5 sekundy.
Jde o přímé střídání, bez prolínání či přidaného hover efektu. Obrázky se před
přehráváním načtou a dekódují. Mimo záběr, v neaktivní záložce nebo při
nastaveném omezení pohybu sekvence neběží.

**V přílohách je zatím pouze snímek 01**, nikoli deset různých fotografií.
Kód je pro 02–10 připravený. Po jejich vložení do `images/homepage/cta/2x/` obnov stránku.
Chybějící nebo poškozené snímky se přeskočí; s jediným dostupným souborem
zůstane vidět první fotografie, bez blikání prázdné plochy.
