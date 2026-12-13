"""Merge research/titles-*.json into data/dc-multiverse.json (Marvel format). Run: python3 -I research/integrate.py"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RES = ROOT / "research"
PARTS = ["klassik", "arrowverse-a", "arrowverse-b", "dceu-elseworlds", "dcu-serien"]
LOG = []
def log(msg): LOG.append(msg)

# ids written differently by different parts -> id-rule id
ALIAS = {"justice_league": "justice_league_2017", "batman_and_robin": "batman_robin",
         "crisis_on_infinite_earths": "arrow_s8"}  # Ezra-Miller-Cameo = Crisis Teil 4 = Arrow S8E8

# --- load -------------------------------------------------------------------
titles, owner, rels, univ_defs = {}, {}, [], {}
for p in PARTS:
    f = RES / f"titles-{p}.json"
    if not f.exists():
        log(f"FEHLT: {f.name}"); continue
    d = json.loads(f.read_text())
    for t in d["titles"]:
        if t["id"] in titles:
            log(f"Titel doppelt: {t['id']} ({owner[t['id']]} / {p}) – erster behalten"); continue
        titles[t["id"]] = t; owner[t["id"]] = p
    for r in d["relations"]:
        r = dict(r, _part=p)
        r["from"], r["to"] = ALIAS.get(r["from"], r["from"]), ALIAS.get(r["to"], r["to"])
        rels.append(r)
    for u in d["universes"]:
        univ_defs.setdefault(u["id"], []).append((p, u))

# --- content fixes found during integration (each logged) --------------------
def app(tid, uid): return next((a for a in titles[tid]["appearances"] if a["universe"] == uid), None)

# Wiedergeburts-Montage ist in Crisis Teil 5 (Legends S5), nicht in Arrow S8
titles["arrow_s8"]["appearances"] = [a for a in titles["arrow_s8"]["appearances"] if a["universe"] not in ("e2", "e9", "e19", "e21")]
app("arrow_s8", "e96")["note"] = "Brandon Routhʼs Superman als Paragon, Crisis Teil 4"
log("arrow_s8: Auftritte e2/e9/e19/e21 entfernt (Wiedergeburts-Montage ist Crisis Teil 5 = legends_s5)")
drop_rel = {("swamp_thing_2019", "arrow_s8"), ("doom_patrol_s1", "arrow_s8"), ("arrow_s8", "stargirl_s1"),
            ("lucifer", "batwoman_s1")}  # Lucifer-Cameo ist Crisis Teil 3 (The Flash S6E9)
# Lucifer: Diggle, Mia, Constantine besuchen Erde-666 in Crisis Teil 3
titles["flash_s6"]["appearances"].append({"universe": "e666", "role": "cameo", "certainty": "confirmed",
                                          "note": "Crisis Teil 3: Besuch bei Lucifer auf Erde-666"})
log("flash_s6: Cameo-Auftritt e666 ergänzt (Lucifer-Szene in Crisis Teil 3)")
# DCEU endet mit Aquaman 2; Peacemaker S2 verweist nur auf S1 (Kante peacemaker_s1 -> peacemaker_s2 trägt das)
titles["peacemaker_s2"]["appearances"] = [a for a in titles["peacemaker_s2"]["appearances"] if a["universe"] != "dceu"]
log("peacemaker_s2: Verweis-Auftritt dceu entfernt (DCEU-Spur endet bei aquaman_lost_kingdom; Übergang über Kante peacemaker_s1 → peacemaker_s2)")

# --- universes ---------------------------------------------------------------
# preferred defining part per universe (the part that owns the lane's titles)
PREF = {"dceu": "dceu-elseworlds", "flashpoint": "dceu-elseworlds", "joker": "dceu-elseworlds", "reeves": "dceu-elseworlds",
        "dcu": "dcu-serien", "gotham": "dcu-serien", "e9": "dcu-serien", "e21": "dcu-serien", "e19": "dcu-serien",
        "e2": "dcu-serien", "e666": "dcu-serien", "solo": "klassik", "e66": "klassik", "e89": "klassik", "e96": "klassik",
        "e90": "klassik", "e167": "klassik", "e203": "klassik", "nolan": "klassik",
        "e38": "arrowverse-b", "bl": "arrowverse-b", "sl": "arrowverse-b", "bizarro": "arrowverse-b"}
LANES = [  # (id, color) – lane order left->right; colors tuned for #0a0a0c, min. ΔE 35 untereinander, Kontrast ≥ 3,5:1 – geprüft in validate.py
    ("e66", "#ffee00"), ("e89", "#8855aa"), ("e96", "#2f7bff"), ("e90", "#ff2200"), ("e167", "#00ffff"), ("e203", "#ff66dd"),
    ("e2a", "#ffdd88"), ("ex", "#aa4466"), ("e1", "#11bb33"), ("prime", "#ffffff"), ("e38", "#22ccff"), ("bl", "#88ff00"),
    ("sl", "#dd3344"), ("bizarro", "#ddbbee"),
    ("e2", "#ffaa00"), ("e9", "#b45cff"), ("e21", "#00eeaa"), ("e19", "#7f9a2e"), ("e666", "#ff2288"),
    ("dceu", "#117777"), ("flashpoint", "#ffaaaa"), ("dcu", "#0077bb"),
    ("reeves", "#bb5500"), ("joker", "#ccff77"), ("nolan", "#99aa88"), ("gotham", "#996644"), ("solo", "#776677")]
used = {a["universe"] for t in titles.values() for a in t["appearances"]} | \
       {r[k] for r in rels for k in ("from_universe", "to_universe") if r.get(k)}
universes = []
for uid, color in LANES:
    if uid not in used:
        log(f"Universum ungenutzt, entfernt: {uid}"); continue
    defs = dict(univ_defs[uid])
    src = defs.get(PREF.get(uid)) or defs.get("arrowverse-a") or next(iter(defs.values()))
    u = {k: src.get(k) for k in ("id", "label", "description", "color", "designation", "number", "designation_source", "kind")}
    u["color"] = color
    if src.get("note"): u["note"] = src["note"]
    if src.get("ends_at"): u["ends_at"] = src["ends_at"]
    if src.get("branch"): u["branch"] = src["branch"]
    universes.append(u)
missing = used - {u for u, _ in LANES}
if missing: sys.exit(f"Universen ohne Spur in LANES: {missing}")
U = {u["id"]: u for u in universes}
U["e666"]["note"] = "In Crisis on Infinite Earths Teil 3 (The Flash S6E9) als Erde-666 benannt."
U["e1"]["note"] = "Heimat von Arrow, The Flash, Legends (S1–S4) und Batwoman (S1 bis Folge 9); geht in der Crisis on Infinite Earths (2019/20) in Erde-Prime auf. Die NBC-Serie Constantine wurde nachträglich hier verortet."
U["prime"]["branch"] = {"from_universe": "e1", "at_title": "arrow_s8",
                        "event": "Crisis on Infinite Earths Teil 4: Das Multiversum wird neu erschaffen, Erde-1, Erde-38 und Black Lightnings Welt verschmelzen"}
U["prime"]["note"] = "Neue Hauptwelt aus Erde-1, Erde-38 und der Black-Lightning-Erde. Die Crisis läuft quer durch Supergirl S5, Batwoman S1, The Flash S6, Arrow S8 und Legends S5; diese Staffeln liegen daher auf beiden Spuren."
U["dceu"]["ends_at"] = "aquaman_lost_kingdom"
U["e19"]["note"] = "In Crisis on Infinite Earths Teil 5 als Erde-19 benannt. Die Vor-Crisis-Erde-19 aus The Flash S3/S4 (H. R. Wells, Gypsy) ist nicht als eigene Spur erfasst."
U["e2a"]["label"] = "Erde-2 · Arrowverse"

# --- titles: order + section ------------------------------------------------
SECTIONS = [
    (1, "Klassiker (1966–1997)", "Adam Wests Batman, Christopher Reeves Superman, Burtons und Schumachers Batman, The Flash von 1990.", "0000", "1998"),
    (2, "Neue Anfänge (1998–2012)", "Smallville, Superman Returns und Nolans Dark-Knight-Trilogie.", "1998", "2012-09"),
    (3, "Arrowverse & DCEU (2012–2017)", "Arrow, The Flash und Supergirl bauen das Arrowverse, Man of Steel startet das DCEU.", "2012-09", "2018"),
    (4, "Krise der Welten (2018–2021)", "Crisis on Infinite Earths verbindet fast alle DC-Welten; aus Erde-1 wird Erde-Prime.", "2018", "2022"),
    (5, "Neues DCU & Elseworlds (2022–2028)", "Das DCEU endet, The Batman und Joker laufen eigenständig, James Gunns DCU beginnt.", "2022", "9999"),
]
TYPE_RANK = {"film": 0}  # ties: films before series
def key(t): return (t["sort_date"], TYPE_RANK.get(t["type"], 1), t["id"])

# dedupe relations first (needed as ordering constraints for same-day ties)
PRIO = {"crossover": 0, "continuation": 1, "reference": 2}
by_pair = {}
for r in rels:
    pair = (r["from"], r["to"])
    if pair in drop_rel:
        log(f"Kante verworfen (falscher Crisis-Teil): {r['id']} {pair[0]} → {pair[1]}"); continue
    if r["from"] == r["to"]:
        log(f"Kante auf sich selbst verworfen: {r['id']}"); continue
    for end in pair:
        if end not in titles: sys.exit(f"Kante {r['id']} zeigt auf unbekannten Titel {end}")
    old = by_pair.get(pair)
    if old is None: by_pair[pair] = r; continue
    # keep the version of the part that owns the target title, else the stronger type
    def score(x): return (x["_part"] != owner[pair[1]], PRIO[x["type"]])
    keep, lose = (r, old) if score(r) < score(old) else (old, r)
    for k in ("from_universe", "to_universe"):
        if not keep.get(k) and lose.get(k): keep[k] = lose[k]
    by_pair[pair] = keep
    log(f"Kante doppelt: {lose['id']} ({lose['type']}) in {keep['id']} ({keep['type']}) aufgegangen")
rels = list(by_pair.values())

# order: date sort; relations decide only between titles with the same sort_date
ordered = sorted(titles.values(), key=key)
changed = True
while changed:
    changed = False
    pos = {t["id"]: i for i, t in enumerate(ordered)}
    for r in rels:
        a, b = titles[r["from"]], titles[r["to"]]
        if pos[a["id"]] > pos[b["id"]] and a["sort_date"] == b["sort_date"]:
            ordered.remove(a); ordered.insert(pos[b["id"]], a); changed = True
            log(f"Gleiches Datum, Reihenfolge per Kante: {a['id']} vor {b['id']}"); break
for i, t in enumerate(ordered, 1):
    t["order"] = i
    t["section"] = next(s[0] for s in SECTIONS if s[3] <= t["sort_date"] < s[4])

# --- relations: direction, universes, ids -----------------------------------
out_rels = []
for r in rels:
    a, b = titles[r["from"]], titles[r["to"]]
    if a["order"] > b["order"]:
        log(f"Kante gegen Schaureihenfolge verworfen: {r['id']} {a['id']} → {b['id']}"); continue
    if r["type"] == "crossover":
        for k, t in (("from_universe", a), ("to_universe", b)):
            if not r.get(k):
                r[k] = next(x["universe"] for x in t["appearances"] if x["role"] == "primary")
                log(f"{r['id']}: {k} aus Hauptspur ergänzt ({r[k]})")
    if (r["from"], r["to"]) == ("lucifer", "flash_s6"):
        r["to_universe"] = "e666"
    out_rels.append(r)
out_rels.sort(key=lambda r: (titles[r["to"]]["order"], titles[r["from"]]["order"]))
REL_KEYS = ["id", "type", "from", "to", "from_universe", "to_universe", "mechanism", "strength", "spoiler", "characters", "description", "certainty"]
out_rels = [{**{k: r.get(k) for k in REL_KEYS}, "id": f"r{i:03d}"} for i, r in enumerate(out_rels, 1)]

TITLE_KEYS = ["id", "order", "section", "title_de", "title_original", "type", "franchise", "studio", "platform",
              "release_year", "release_date", "status", "setting", "appearances", "note", "multiverse_relevant"]
out_titles = []
for t in ordered:
    if not t.get("setting"):
        t["setting"] = {"label": "offen", "year_from": None, "year_to": None}
    out_titles.append({k: t.get(k) for k in TITLE_KEYS})

# --- meta -------------------------------------------------------------------
LABELS = {
    "type": {"film": "Film", "series": "Serie", "short": "Kurzfilm", "animated_series": "Animationsserie", "special": "Special"},
    "platform": {"cinema": "Kino", "the_cw": "The CW", "fox": "FOX", "cbs": "CBS", "abc": "ABC", "wb_network": "The WB",
                 "max": "HBO/Max", "dc_universe": "DC Universe", "netflix": "Netflix", "tv_other": "Sonstiges TV"},
    "franchise": {"reeve_superman": "Reeve-Superman", "batman_66": "Batman 1966", "burton_schumacher": "Burton/Schumacher-Batman",
                  "nolan": "Nolan-Trilogie", "dceu": "DCEU", "arrowverse": "Arrowverse", "smallville": "Smallville",
                  "elseworlds_reeves": "Elseworlds: The Batman", "joker": "Joker", "dcu": "DCU",
                  "dc_streaming": "DC-Streamingserien", "standalone": "Einzelfilme", "other_series": "Weitere Serien"},
}
meta = {
    "title": "DC-Multiversum – Watch-Zeitleiste", "version": "1.0", "as_of": "2026-12-13", "language": "de",
    "order_field": "order = empfohlene Schaureihenfolge (1 = zuerst); Serien je Staffel nach Staffelstart",
    "enums": {
        "type": list(LABELS["type"]), "franchise": list(LABELS["franchise"]), "platform": list(LABELS["platform"]),
        "appearance.role": ["primary", "secondary", "cameo", "reference"],
        "certainty": ["confirmed", "unconfirmed", "disputed", "announced"],
        "relation.type": ["continuation", "crossover", "reference"],
        "relation.mechanism": ["plot", "post_credit", "cameo", "dialogue", "archive_footage", "re_release_scene"],
        "relation.strength": ["essential", "helpful"],
        "universe.kind": ["universe", "timeline", "meta"],
        "universe.designation_source": ["official_film", "official_series", "official_dc", "handbook", None],
    },
    "labels": LABELS,
}
data = {"meta": meta, "sections": [{"id": s[0], "title": s[1], "description": s[2]} for s in SECTIONS],
        "universes": universes, "titles": out_titles, "relations": out_rels}
(ROOT / "data" / "dc-multiverse.json").write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
print("\n".join(LOG))
print(f"\n{len(out_titles)} Titel · {len(universes)} Universen · {len(out_rels)} Kanten · {len(SECTIONS)} Abschnitte")
