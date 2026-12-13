# DC-Multiversum – Datenmodell

Stand: 13.12.2026 · 122 Titel · 27 Universen/Spuren · 160 Verbindungen · 5 Abschnitte

Inoffizielle Fan-Übersicht. Das Format ist **identisch mit dem Marvel-Multiversum** (gleiche Feldnamen, gleiche Bedeutung). Neu sind nur die DC-Werte der Aufzählungen und `meta.labels`.

Die Daten bilden einen **gerichteten Graphen**:

- **Knoten** sind die Titel (`titles`).
- **Spuren** sind die Universen (`universes`).
- **Kanten** sind die Verbindungen (`relations`), und zwar nur zwischen zwei *verschiedenen* Titeln, immer von früher nach später in der Schaureihenfolge.

Wo ein Titel in mehreren Welten spielt, steht das bei ihm selbst in `appearances`.

| Datei | Inhalt |
|---|---|
| `dc-multiverse.json` | die Daten |
| `multiverse-filter.js` | Referenz-Filter mit Überbrückung (ES-Modul, ohne Abhängigkeiten) |

Erzeugt wird `dc-multiverse.json` aus den Recherche-Teilen `research/titles-*.json` mit `python3 -I research/integrate.py`. Prüfen: `python3 -I research/validate.py`.

## Aufbau von `dc-multiverse.json`

```
meta        Version, Stand, erlaubte Werte aller Aufzählungsfelder (meta.enums), deutsche Anzeigenamen (meta.labels)
sections    5 Abschnitte der Watchlist
universes   Spuren (Erde-66, Erde-1, Erde-Prime, DCEU, DCU …)
titles      Titel in Schaureihenfolge
relations   Verbindungen zwischen Titeln
```

### `meta.labels`

Deutsche Anzeigenamen für jede ID aus `type`, `platform` und `franchise`, z. B. `"the_cw": "The CW"`, `"max": "HBO/Max"`, `"cinema": "Kino"`. Die Website soll diese Namen verwenden statt eigener Tabellen.

### `sections[]`

| id | Titel |
|---|---|
| 1 | Klassiker (1952–1997) |
| 2 | Neue Anfänge (1998–2012) |
| 3 | Arrowverse & DCEU (2012–2017) |
| 4 | Krise der Welten (2018–2021) |
| 5 | Neues DCU & Elseworlds (2022–2028) |

### `titles[]` – Filter-Attribute

| Feld | Werte / Beispiel |
|---|---|
| `order` | Schaureihenfolge, 1–122: nach Kinostart bzw. Staffelstart; bei gleichem Datum Filme vor Serien, dann alphabetisch, außer eine Kante verlangt es anders (Supergirl S5 vor Batwoman S1, beide am 6.10.2019) |
| `section` | 1–5 |
| `type` | `film`, `series`, `short`, `animated_series`, `special` |
| `franchise` | `reeve_superman`, `batman_66`, `burton_schumacher`, `nolan`, `dceu`, `arrowverse`, `smallville`, `elseworlds_reeves`, `joker`, `dcu`, `dc_streaming` (Titans, Doom Patrol, Stargirl, Swamp Thing), `standalone`, `other_series` |
| `studio` | z. B. `Warner Bros. Pictures`, `Warner Bros. Television`, `DC Studios` |
| `platform` | `cinema`, `the_cw`, `fox`, `cbs`, `abc`, `wb_network`, `max`, `dc_universe`, `netflix`, `tv_other` (Erstausstrahlung in den USA) |
| `release_year`, `release_date` | Erscheinungsjahr und Datum (Kinostart bzw. Staffelstart), hier bei allen Titeln gefüllt |
| `status` | `released` oder `upcoming` (derzeit *Man of Tomorrow* und *The Batman Part II*) |
| `setting` | `label` (Text) + `year_from`/`year_to` (Zahl, `null` = außerhalb der Zeit/unklar; `label` „offen“, wenn noch nichts bekannt ist) |
| `appearances[]` | `{universe, role, certainty, note?}` – `role`: `primary`, `secondary`, `cameo`, `reference` |
| `multiverse_relevant` | `true`, wenn der Titel Universen verbindet oder ein Crossover-Knoten ist |

Serien: ein Eintrag **pro Staffel** bei den Arrowverse-Serien, Titans, Doom Patrol, Stargirl, Peacemaker, Superman & Lois und Lanterns (IDs wie `arrow_s1`, `flash_s1`, `legends_s1`). Ein Eintrag **pro Serie** bei Batman (1966), The Flash (1990), Lois & Clark, Smallville, Birds of Prey (2002), Gotham, Lucifer, Krypton, Pennyworth, Swamp Thing (2019), Watchmen (2019), Naomi, Constantine (2014) und The Penguin.

Beispiel: Bei *Arrow – Staffel 8* (Crisis Teil 4) ist `e1` die Hauptspur und nach der Crisis auch `prime`. Erde-38 und Erde-96 stehen als `cameo` dabei, ebenso das DCEU (Ezra Millers Flash).

### `universes[]`

- `kind`: `universe`, `timeline` (Teilzeitlinie, hier die Flashpoint-Zeitlinie aus *The Flash* 2023) oder `meta` (Sammelspur `solo`).
- `branch`: gibt es nur bei Spuren, die durch eine **Abzweigung** entstehen. Es enthält `{from_universe, at_title, event}`:
  - `prime` entsteht aus `e1` bei `arrow_s8` (Crisis on Infinite Earths Teil 4).
  - `flashpoint` entsteht aus `dceu` bei `flash_2023`.
  - Das DCU ist **keine** Abzweigung des DCEU, sondern ein Neustart; der Übergang steckt in der Kante `peacemaker_s1 → peacemaker_s2`.
- `ends_at`: letzter Titel einer Spur. Erde-1, Erde-38, Erde-2 (Arrowverse) und die Black-Lightning-Erde enden mit der Crisis (`arrow_s8`), das DCEU mit `aquaman_lost_kingdom`.
- `designation_source`: woher die Nummer stammt:
  - `official_film`: im Film genannt
  - `official_series`: in einer Serie genannt (fast alle Erd-Nummern stammen aus den Arrowverse-Crossovern *Elseworlds* 2018 und *Crisis on Infinite Earths* 2019/20)
  - `official_dc`: von DC genannt, aber nicht im Film oder in der Serie
  - `handbook`: nur aus Datenbanken/Handbüchern
  - `null`: keine Nummer
- `color`: Farbe der Spur, abgestimmt auf den dunklen Hintergrund `#0a0a0c` (Kontrast mindestens 3,5:1, Farbabstand zweier Spuren mindestens ΔE 35 in CIE-L\*a\*b\*).

Reihenfolge der Spuren = Reihenfolge der Spalten. Verwandte Spuren stehen nebeneinander: zuerst die älteren Welten, die in der Crisis auftauchen, dann das Arrowverse, dann die DC-Universe-/Max-Serien, dann DCEU und DCU, dann die Einzelwelten.

| id | Bezeichnung | Inhalt | Farbe | kind | Titel |
|---|---|---|---|---|---|
| `e66` | Erde-66 | Batman 1966 (Adam West) | `#ffee00` | universe | 4 |
| `e89` | Erde-89 | Burton/Schumacher-Batman | `#8855aa` | universe | 6 |
| `e96` | Erde-96 | Reeve-Superman · Superman Returns | `#2f7bff` | universe | 8 |
| `e90` | Erde-90 | The Flash (1990) | `#ff2200` | universe | 3 |
| `e167` | Erde-167 | Smallville | `#00ffff` | universe | 2 |
| `e203` | Erde-203 | Birds of Prey (2002) | `#ff66dd` | universe | 2 |
| `e2a` | Erde-2 · Arrowverse | Zooms Erde aus The Flash S2 | `#ffdd88` | universe | 7 · endet bei `arrow_s8` |
| `ex` | Erde-X | Nazi-Welt aus Crisis on Earth-X | `#aa4466` | universe | 4 |
| `e1` | Erde-1 | Arrowverse bis zur Crisis | `#11bb33` | universe | 24 · endet bei `arrow_s8` |
| `prime` | Erde-Prime | Arrowverse nach der Crisis | `#ffffff` | universe | 15 · Abzweigung von `e1` bei `arrow_s8` |
| `e38` | Erde-38 | Supergirl-Welt bis zur Crisis | `#22ccff` | universe | 12 · endet bei `arrow_s8` |
| `bl` | Black-Lightning-Erde | Freeland auf einer eigenen Erde | `#88ff00` | universe | 3 · endet bei `arrow_s8` |
| `sl` | Superman-&-Lois-Erde | Eigene Erde der Serie Superman & Lois | `#dd3344` | universe | 4 |
| `bizarro` | Bizarro-Welt | Spiegel-Erde aus Superman & Lois S2 | `#ddbbee` | universe | 1 |
| `e2` | Erde-2 | Stargirl | `#ffaa00` | universe | 4 |
| `e9` | Erde-9 | Titans | `#b45cff` | universe | 6 |
| `e21` | Erde-21 | Doom Patrol | `#00eeaa` | universe | 6 |
| `e19` | Erde-19 | Swamp Thing (2019) | `#7f9a2e` | universe | 2 |
| `e666` | Erde-666 | Lucifer | `#ff2288` | universe | 2 |
| `dceu` | DCEU | DC Extended Universe 2013–2023 | `#117777` | universe | 18 · endet bei `aquaman_lost_kingdom` |
| `flashpoint` | Flashpoint-Zeitlinie (2023) | Veränderte Zeitlinie aus The Flash (2023) | `#ffaaaa` | timeline | 1 · Abzweigung von `dceu` bei `flash_2023` · endet dort |
| `dcu` | DCU | Neues DC Universe von DC Studios, ab 2024 | `#0077bb` | universe | 8 |
| `reeves` | The Batman (Reeves) | The Batman, The Penguin | `#bb5500` | universe | 3 |
| `joker` | Joker-Filme | Todd Phillips' Joker-Filme | `#ccff77` | universe | 2 |
| `nolan` | Nolan-Trilogie | The Dark Knight-Trilogie | `#99aa88` | universe | 3 |
| `gotham` | Gotham (Serie) | Fox-Serie Gotham (2014–2019) | `#996644` | universe | 1 |
| `solo` | Eigene Welten | Einzelfilme und -serien ohne gemeinsames Universum | `#776677` | meta | 13 |

Zwei Welten tragen die Nummer 2: `e2a` ist die Vor-Crisis-Erde-2 des Arrowverse (Harrison Wells, Zoom), `e2` die Nach-Crisis-Erde-2 von *Stargirl*.

### `relations[]`

| Feld | Bedeutung |
|---|---|
| `type` | `continuation` (Geschichte geht weiter), `crossover` (Figuren wechseln das Universum), `reference` (Verweis/Cameo ohne Übertritt) |
| `from`, `to` | Titel-IDs; `to` liegt immer später in der Schaureihenfolge |
| `from_universe`, `to_universe` | bei Crossovern Pflicht, sonst optional |
| `mechanism` | `plot`, `post_credit`, `cameo`, `dialogue`, `archive_footage`, `re_release_scene` |
| `strength` | `essential` (vorher schauen!) oder `helpful` |
| `spoiler` | `true` bei Abspann-/Zusatzszenen und Wendungen |
| `characters`, `description`, `certainty` | Details; `certainty` zusätzlich `announced` für angekündigte Titel |

## Filtern und Überbrücken

Wie beim Marvel-Multiversum: `filterGraph(data, prädikat)` aus `multiverse-filter.js` blendet Titel aus und überbrückt die entstehenden Lücken mit abgeleiteten Kanten (`derived: true`, `via: [ausgeblendete IDs]`). Liegt der Abzweigungspunkt einer Spur auf einem ausgeblendeten Titel, rückt er auf den ersten sichtbaren Titel dieser Spur.

```js
import { filterGraph } from "./multiverse-filter.js";
const data = await (await fetch("dc-multiverse.json")).json();

// nur Kinofilme, Verbindungen bleiben über Serien hinweg erhalten
const view = filterGraph(data, t => t.type === "film");

// nur Arrowverse
const av = filterGraph(data, t => t.franchise === "arrowverse");

// nur Crossover-Linien, ohne Spoiler-Kanten
const v3 = filterGraph(data, t => t.multiverse_relevant, { relationTypes: ["crossover", "reference"] });
const safe = v3.relations.filter(r => !r.spoiler);
```

## Darstellungshinweise für die Website

- Zeilen nach `order`, Spalten nach `universes` (Reihenfolge wie im Array).
- Punkt pro `appearance`:
  - `primary`: gefüllter Punkt
  - `secondary`: Ring
  - `cameo`: gestrichelter Kreis
  - `reference`: nur dünne Linie
- Kanten von `(from, from_universe)` nach `(to, to_universe)`. Fehlt ein Universum, nimm die Hauptspur des jeweiligen Titels.
- Überbrückte Kanten (`derived`) gestrichelt zeichnen und `via` im Tooltip zeigen.
- `certainty` ≠ `confirmed` mit „?“ kennzeichnen (z. B. Keatons Batman als Erde-89 in *The Flash* 2023).
- Anzeigenamen für Typ, Plattform und Franchise aus `meta.labels`.

## Hinweise zum Inhalt

- Staffeln sind die kleinste Einheit. Die Crisis on Infinite Earths läuft quer durch Supergirl S5, Batwoman S1, The Flash S6, Arrow S8 und Legends S5 (Teile 1–5); diese Staffeln liegen deshalb sowohl auf `e1`/`e38` als auch auf `prime`, obwohl Erde-Prime erst in Arrow S8 entsteht.
- `relations` enthält die Universums-Übergänge und eine **Auswahl** der wichtigsten Story-Abhängigkeiten. Fortsetzungen innerhalb einer Reihe sind nicht vollständig erfasst. Weitere Kanten im selben Format verarbeitet der Filter automatisch.
- *Man of Tomorrow* (9.7.2027) und *The Batman Part II* (18.2.2028) sind `upcoming`, ihre Auftritte `announced`.
