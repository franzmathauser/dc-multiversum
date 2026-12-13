# Marvel-Multiversum – Datenmodell

Stand: 13.12.2026 · 110 Titel · 10 Universen/Spuren · 52 Verbindungen

Die Daten bilden einen **gerichteten Graphen**:

- **Knoten** sind die Titel (`titles`).
- **Spuren** sind die Universen (`universes`).
- **Kanten** sind die Verbindungen (`relations`), und zwar nur zwischen zwei *verschiedenen* Titeln, immer von früher nach später in der Schaureihenfolge.

Wo ein Titel in mehreren Welten spielt, steht das bei ihm selbst in `appearances`.

| Datei | Inhalt |
|---|---|
| `marvel-multiverse.json` | die Daten |
| `multiverse-filter.js` | Referenz-Filter mit Überbrückung (ES-Modul, ohne Abhängigkeiten) |

## Aufbau von `marvel-multiverse.json`

```
meta        Version, Stand, erlaubte Werte aller Aufzählungsfelder (meta.enums)
sections    5 Abschnitte der Watchlist
universes   Spuren (Erde-616, Erde-10005 alt/neu, TVA …)
titles      Titel in Schaureihenfolge
relations   Verbindungen zwischen Titeln
```

### `titles[]` – Filter-Attribute

| Feld | Werte / Beispiel |
|---|---|
| `order` | Schaureihenfolge, 1–110 |
| `section` | 1–5 |
| `type` | `film`, `series`, `short`, `animated_series`, `special` |
| `franchise` | `mcu`, `fox_x_men`, `raimi_spider_man`, `webb_spider_man`, `sony_spider_man_universe`, `spider_verse` |
| `studio` | z. B. `Marvel Studios`, `Marvel Television`, `20th Century Fox` |
| `platform` | `cinema`, `disney_plus`, `netflix_original`, `bonus_material` |
| `release_year`, `release_date` | Erscheinungsjahr; Datum nur bei 2026er-Titeln |
| `status` | `released` oder `upcoming` (derzeit nur Doomsday) |
| `setting` | `label` (Text) + `year_from`/`year_to` (Zahl, `null` = außerhalb der Zeit/unklar) |
| `appearances[]` | `{universe, role, certainty, note?}` – `role`: `primary`, `secondary`, `cameo`, `reference` |
| `multiverse_relevant` | `true`, wenn der Titel Universen verbindet oder ein Crossover-Knoten ist |

Beispiel: Bei *No Way Home* ist `616` die Hauptspur (`primary`). Raimi, Webb und SSU stehen als `cameo` dabei, und dort zeichnest du die gestrichelten „Figur taucht auf“-Kreise.

### `universes[]`

- `kind`: `universe`, `timeline` (Teilzeitlinie, z. B. Erde-10005 alt/neu) oder `meta` (TVA, außerhalb der Zeit).
- `branch`: gibt es nur bei Spuren, die durch eine **Abzweigung** entstehen. Es enthält `{from_universe, at_title, event}`:
  - `x10n` entsteht aus `x10o` bei `dofp`.
  - `tva` entsteht aus `616` bei `loki1`.
- `designation_source`: woher die Nummer stammt:
  - `official_film`: im Film genannt
  - `official_marvel`: von Marvel genannt, aber nicht im Film
  - `handbook`: nur aus Datenbanken/Handbüchern (Raimi, Webb)
- `color`: Farbe der Spur aus dem PDF.

### `relations[]`

| Feld | Bedeutung |
|---|---|
| `type` | `continuation` (Geschichte geht weiter), `crossover` (Figuren wechseln das Universum), `reference` (Verweis/Cameo ohne Übertritt) |
| `from`, `to` | Titel-IDs; `to` liegt immer später in der Schaureihenfolge |
| `from_universe`, `to_universe` | bei Crossovern Pflicht, sonst optional |
| `mechanism` | `plot`, `post_credit`, `cameo`, `dialogue`, `archive_footage`, `re_release_scene` |
| `strength` | `essential` (vorher schauen!) oder `helpful` |
| `spoiler` | `true` bei Abspann-/Zusatzszenen |
| `characters`, `description`, `certainty` | Details; `certainty` zusätzlich `announced` für Doomsday |

## Filtern und Überbrücken

Wenn du Titel ausblendest, z. B. alle Serien, entstehen Lücken in den Verbindungsketten. Ohne Gegenmaßnahme würde *Endgame → Loki S1 → Loki S2 → Deadpool & Wolverine* einfach verschwinden. `filterGraph` überbrückt solche Lücken:

1. Kanten, deren beide Enden sichtbar sind, bleiben unverändert (`derived: false`).
2. Von jedem sichtbaren Titel aus läuft die Funktion über ausgeblendete Titel weiter, bis sie wieder einen sichtbaren erreicht. Daraus wird **eine** neue Kante (`derived: true`, `via: [ausgeblendete IDs]`, `segments: [Original-Kanten]`).
3. Den Typ der neuen Kante bestimmt das stärkste Glied der Kette: `crossover` vor `reference` vor `continuation`. Die Universen kommen vom ersten bzw. letzten Übertritt. `essential` bleibt die Kante nur, wenn alle Glieder `essential` sind.
4. Gibt es schon eine direkte Kante gleichen Typs, entsteht keine zusätzliche überbrückte Kante. Bei mehreren Umwegen gewinnt der kürzeste.
5. Liegt der Abzweigungspunkt einer Spur auf einem ausgeblendeten Titel, rückt er auf den ersten sichtbaren Titel dieser Spur (`branch.at_title_visible`, `reanchored: true`).
6. `tracks[universe]` liefert die sichtbaren Titel je Spur. Eine Spur ohne Titel hat `visible: false`.

```js
import { filterGraph } from "./multiverse-filter.js";
const data = await (await fetch("marvel-multiverse.json")).json();

// nur Filme, Verbindungen bleiben über Serien hinweg erhalten
const view = filterGraph(data, t => t.type === "film");

// nur Kino + Disney+, ohne Spoiler-Kanten
const v2 = filterGraph(data, t => t.platform !== "netflix_original");
const safe = v2.relations.filter(r => !r.spoiler);

// nur Crossover-Linien, Story-Fortsetzungen ignorieren
const v3 = filterGraph(data, t => t.multiverse_relevant, { relationTypes: ["crossover", "reference"] });
```

Ergebnis mit „nur Filme“ (66 Titel, 34 Verbindungen, davon 4 überbrückt):

```
[crossover]    Avengers: Endgame → Deadpool & Wolverine          via Loki S1, Loki S2
[crossover]    Avengers: Endgame → Multiverse of Madness          via Loki S1
[continuation] Avengers: Endgame → Multiverse of Madness          via WandaVision
[continuation] Avengers: Endgame → The Marvels                    via WandaVision
Abzweigung TVA/Multiversum → rückt auf Deadpool & Wolverine
```

Zum Ausprobieren: `node multiverse-filter.js marvel-multiverse.json films`. Weitere Modi sind `all`, `no-netflix` und `multiverse`.

## Darstellungshinweise für die Website

- Zeilen nach `order`, Spalten nach `universes` (Reihenfolge wie im Array).
- Punkt pro `appearance`:
  - `primary`: gefüllter Punkt
  - `secondary`: Ring
  - `cameo`: gestrichelter Kreis
  - `reference`: nur dünne Linie
- Kanten von `(from, from_universe)` nach `(to, to_universe)`. Fehlt ein Universum, nimm die Hauptspur des jeweiligen Titels.
- Überbrückte Kanten (`derived`) gestrichelt zeichnen und `via` im Tooltip zeigen („über Loki S1, Loki S2“).
- `certainty` ≠ `confirmed` mit „?“ kennzeichnen (z. B. das X-Men-Universum in *The Marvels*).

## Hinweise zum Inhalt

- `relations` enthält alle Universums-Übergänge aus dem PDF und eine **Auswahl** der wichtigsten Story-Abhängigkeiten. Fortsetzungen innerhalb einer Filmreihe sind nicht vollständig erfasst. Du kannst weitere Kanten im selben Format ergänzen, und der Filter verarbeitet sie automatisch.
- Die Kante `dofp → doom` (Rückkehr der Fox-X-Men) und die Doomsday-Auftritte sind `announced`, weil der Film erst am 16.12.2026 startet.
