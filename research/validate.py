"""Check data/dc-multiverse.json. Run: python3 -I research/validate.py [path]  -> exit 1 on errors."""
import json, re, sys
from itertools import combinations
from pathlib import Path

path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent / "data" / "dc-multiverse.json"
d = json.loads(path.read_text())
E, W = [], []
err, warn = E.append, W.append

def lab(hexcol):  # sRGB hex -> CIE L*a*b* (D65)
    c = [int(hexcol[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    r, g, b = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    xyz = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047, 0.2126 * r + 0.7152 * g + 0.0722 * b, (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883
    f = [t ** (1 / 3) if t > 0.008856 else 7.787 * t + 16 / 116 for t in xyz]
    return 116 * f[1] - 16, 500 * (f[0] - f[1]), 200 * (f[1] - f[2])

def lum(hexcol):  # WCAG relative luminance
    c = [int(hexcol[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    r, g, b = [x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return 0.2126 * r + 0.7152 * g + 0.0722 * b

meta, en = d["meta"], d["meta"]["enums"]
for k in ("meta", "sections", "universes", "titles", "relations"):
    if k not in d: err(f"Schlüssel fehlt: {k}")
for k in ("type", "platform", "franchise"):
    for v in en[k]:
        if v not in meta.get("labels", {}).get(k, {}): err(f"meta.labels.{k}.{v} fehlt")

def enum(name, v, where):
    if v not in en[name]: err(f"{where}: {name}={v!r} nicht in meta.enums")

def unique(items, what):
    ids = [x["id"] for x in items]
    for i in {i for i in ids if ids.count(i) > 1}: err(f"{what}-id doppelt: {i}")
    return set(ids)

S = unique(d["sections"], "section")
U = unique(d["universes"], "universe")
T = unique(d["titles"], "title")
unique(d["relations"], "relation")
order = {t["id"]: t["order"] for t in d["titles"]}
if sorted(order.values()) != list(range(1, len(d["titles"]) + 1)): err("order ist nicht 1..N ohne Lücken")
if [t["order"] for t in d["titles"]] != sorted(order.values()): warn("titles[] nicht nach order sortiert")

for t in d["titles"]:
    w = f"Titel {t['id']}"
    if not re.fullmatch(r"[a-z0-9]+(_[a-z0-9]+)*", t["id"]): err(f"{w}: id nicht snake_case")
    for k in ("type", "platform", "franchise"): enum(k, t[k], w)
    if t["section"] not in S: err(f"{w}: section {t['section']} fehlt")
    if t["status"] not in ("released", "upcoming"): err(f"{w}: status {t['status']!r}")
    if not isinstance(t.get("setting"), dict) or "label" not in t["setting"]: err(f"{w}: setting fehlt")
    if "sort_date" in t: err(f"{w}: Hilfsfeld sort_date nicht entfernt")
    if not t["appearances"]: err(f"{w}: keine appearances")
    if not any(a["role"] == "primary" for a in t["appearances"]): warn(f"{w}: keine primary-Spur")
    for a in t["appearances"]:
        if a["universe"] not in U: err(f"{w}: Universum {a['universe']} fehlt")
        enum("appearance.role", a["role"], w); enum("certainty", a["certainty"], w)

tapps = {t["id"]: {a["universe"] for a in t["appearances"]} for t in d["titles"]}
for r in d["relations"]:
    w = f"Kante {r['id']} {r['from']}→{r['to']}"
    enum("relation.type", r["type"], w); enum("relation.mechanism", r["mechanism"], w)
    enum("relation.strength", r["strength"], w); enum("certainty", r["certainty"], w)
    if not isinstance(r["spoiler"], bool): err(f"{w}: spoiler kein bool")
    if r["from"] not in T or r["to"] not in T: err(f"{w}: Titel fehlt"); continue
    if order[r["from"]] >= order[r["to"]]: err(f"{w}: order(from) >= order(to)")
    for k, tid in (("from_universe", r["from"]), ("to_universe", r["to"])):
        u = r.get(k)
        if u is None:
            if r["type"] == "crossover": err(f"{w}: {k} bei crossover Pflicht")
        elif u not in U: err(f"{w}: {k} {u} fehlt")
        elif u not in tapps[tid]: warn(f"{w}: {k} {u} ist keine Spur von {tid}")
pairs = [(r["from"], r["to"], r["type"]) for r in d["relations"]]
for p in {p for p in pairs if pairs.count(p) > 1}: err(f"Kante doppelt: {p}")

used = {u for s in tapps.values() for u in s}
for u in d["universes"]:
    w = f"Universum {u['id']}"
    enum("universe.kind", u["kind"], w); enum("universe.designation_source", u["designation_source"], w)
    if u["id"] not in used: err(f"{w}: ohne Titel")
    if not re.fullmatch(r"#[0-9a-f]{6}", u["color"] or ""): err(f"{w}: color kein #rrggbb")
    elif (lum(u["color"]) + 0.05) / (lum("#0a0a0c") + 0.05) < 3: err(f"{w}: Kontrast zu #0a0a0c < 3:1")
    if u.get("ends_at") and u["ends_at"] not in T: err(f"{w}: ends_at {u['ends_at']} fehlt")
    if u.get("ends_at") in T:
        late = [t for t, s in tapps.items() if u["id"] in s and order[t] > order[u["ends_at"]]]
        if late: err(f"{w}: Auftritte nach ends_at: {late}")
    b = u.get("branch")
    if b:
        if b["at_title"] not in T: err(f"{w}: branch.at_title {b['at_title']} fehlt")
        if b["from_universe"] not in U: err(f"{w}: branch.from_universe {b['from_universe']} fehlt")

# lane colours: no two alike (CIE76 distance in L*a*b*)
cols = [(u["id"], lab(u["color"])) for u in d["universes"] if re.fullmatch(r"#[0-9a-f]{6}", u["color"] or "")]
dist = sorted((sum((x - y) ** 2 for x, y in zip(a, b)) ** .5, i, j) for (i, a), (j, b) in combinations(cols, 2))
for de, i, j in dist:
    if de < 20: err(f"Farben zu ähnlich: {i}/{j} (ΔE {de:.1f})")
print(f"{path.name}: {len(T)} Titel · {len(U)} Universen · {len(d['relations'])} Kanten · {len(S)} Abschnitte")
print("knappste Farbpaare: " + ", ".join(f"{i}/{j} ΔE {de:.0f}" for de, i, j in dist[:5]))
for m in W: print("WARN ", m)
for m in E: print("FEHLER", m)
print("OK" if not E else f"{len(E)} Fehler")
sys.exit(1 if E else 0)
