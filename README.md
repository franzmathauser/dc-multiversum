# DC Multiversum

Interaktive Watch-Zeitleiste für DC-Realfilme und die großen DC-Realserien: jede Erde bzw. Kontinuität ist eine eigene Spur (Erde-66, Erde-89, Arrowverse mit Erde-1 und Erde-Prime, DCEU, Nolan, The Batman, das neue DCU …), dazu Crossover, Pflicht-Vorgänger („Was muss ich vorher sehen?“), Figuren, Trailer- und IMDb-Links, Filmplakate und FSK-Freigaben. Statische Website (Vite + TypeScript, ohne Framework, ohne Backend), gedacht für <https://franzmathauser.github.io/dc-multiversum/>.

Der „Gesehen“-Status bleibt nur in deinem Browser (localStorage, Schlüssel `dcmv.seen.v1`).

## Verhältnis zu Marvel Multiversum

Der Code ist eine Kopie von [Marvel Multiversum](https://github.com/franzmathauser/marvel-multiversum) und das Datenformat ist **dasselbe**: gleiche Dateien, gleiche Feldnamen, gleiche Bedeutung (siehe `data/DATENMODELL.md`). Unterschiede:

- Die Hauptdatei heißt `data/dc-multiverse.json` statt `marvel-multiverse.json`.
- Die Aufzählungen `type`, `platform` und `franchise` haben DC-Werte (z. B. `the_cw`, `max`, `arrowverse`). Die Website liest ihre deutschen Anzeigenamen aus `meta.labels` der Datendatei; fehlt ein Eintrag, nimmt sie eine eingebaute Tabelle und zuletzt die rohe ID.
- Eigener localStorage-Schlüssel, weil beide Seiten unter derselben Origin `franzmathauser.github.io` laufen.
- Eigenes Farbschema „Gotham-Nacht“ (Nachtblau, Akzent `#2b7fff`, Gold `#f2c94c` für Multiversum-Knoten).

Verbesserungen am Code lassen sich deshalb zwischen beiden Repos übertragen.

## Tastenkürzel (Desktop)

| Taste | Wirkung |
|---|---|
| `/` | Suche öffnen, vorhandener Text ist markiert (auf „Figuren“ deren Suche) |
| `↑` `↓` | vorheriger / nächster sichtbarer Titel in der Zeitleiste |
| `Esc` | Pfad-Dialog oder Sheet schließen |

## Lokal entwickeln

```sh
npm install
npm run dev      # Entwicklungsserver
npm test         # Tests (vitest, mit tests/fixture-main.json statt der echten Daten)
npm run build    # Typprüfung + Build nach dist/ (braucht data/dc-multiverse.json)
npm run preview  # Build lokal ansehen
```

Jeder Push auf `main` baut die Seite und veröffentlicht sie über GitHub Pages (`.github/workflows/deploy.yml`).

## Daten

| Datei | Inhalt |
|---|---|
| `data/dc-multiverse.json` | Titel, Universen, Abschnitte, Verbindungen, Anzeigenamen (siehe `data/DATENMODELL.md`) |
| `data/multiverse-filter.js` | Filter mit Überbrückung ausgeblendeter Titel |
| `data/characters.json` | Figuren und ihre Auftritte (optional) |
| `data/links-*.json` | IMDb- und Trailer-Links je Titel-ID (optional, werden zusammengeführt) |
| `data/media-*.json` | TMDB-ID, Filmplakat-URL und FSK-Freigabe je Titel-ID (optional, werden zusammengeführt) |
| `data/character-images-*.json` | Figurbild und Fandom-Wikiseite je Figuren-ID (optional, werden zusammengeführt) |
| `data/character-profiles-*.json` | Fähigkeiten und Schwächen je Figuren-ID (optional) |
| `research/` | Recherche-Teile, aus denen `research/integrate.py` die Hauptdatei baut; `research/validate.py` prüft sie |

Fehlen optionale Dateien, läuft die Seite trotzdem: Trailer- und IMDb-Knöpfe fallen dann auf eine Suche zurück, Plakate und FSK-Angaben entfallen, Figuren zeigen ihre Initialen. Bild-URLs werden nur übernommen, wenn sie `https` sind und vom erwarteten Host kommen (Plakate: `image.tmdb.org`, Figurbilder: `static.wikia.nocookie.net`, Wikiseiten: `*.fandom.com`); alles andere wird ignoriert.

Serien stehen je Staffel in der Zeitleiste (Arrowverse, Titans, Doom Patrol, Stargirl, Peacemaker, Superman & Lois), ältere oder abgeschlossene Serien als ein Eintrag (z. B. Batman 1966, Smallville, Gotham, Lucifer).

## Hinweis

Inoffizielles Fanprojekt. Nicht mit DC, Warner Bros. oder Warner Bros. Discovery verbunden. Daten: eigene Recherche.

Filmplakate: TMDB. Dieses Produkt nutzt TMDB-Daten, ist aber nicht von TMDB unterstützt oder zertifiziert.

Figurbilder: Fandom-Fanwikis, © der jeweiligen Rechteinhaber.
