"""Merge research/chars/part-*.json -> data/characters.json (Marvel format).
Run: python3 -I research/build_chars.py   -> exit 1 on validation errors (characters.json is then not written).
Fix data in the part files, never in characters.json."""
import json, re, sys, unicodedata
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ROLE_RANK = {"cameo": 0, "supporting": 1, "lead": 2}
CERT_RANK = {"announced": 0, "unconfirmed": 1, "disputed": 1, "confirmed": 2}
FIELDS = ("id", "name", "alias", "actor", "alignment", "home_universe")
META = {"as_of": "2026-12-13", "note": (
    "Kanten Figur -> Titel. Gleiche Figur in anderem Universum/mit anderem Darsteller = eigene id mit Darsteller-Suffix "
    "(z. B. clark_kent_reeve, clark_kent_welling, clark_kent_hoechlin, clark_kent_cavill, clark_kent_corenswet). "
    "Rueckkehrende Darsteller derselben Figurversion behalten ihre id ueber Universen hinweg (z. B. Keaton-Batman in "
    "Batman 1989 und The Flash 2023, Shipp-Flash in The Flash 1990 und Crisis on Infinite Earths). home_universe = "
    "Universum des ersten Auftritts. Arrowverse-Figuren vor und nach Crisis teilen sich eine id (Erde-1 -> Erde-Prime). "
    "Serien mit einem Eintrag pro Staffel: Auftritte je Staffel. Erzeugt von research/build_chars.py aus research/chars/part-*.json.")}

def norm(s):
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()

def actors(s):
    return [a.strip() for a in (s or "").split(" / ") if a.strip()]

def completeness(c):
    return sum(1 for k in FIELDS if c.get(k) not in (None, ""))

parts = sorted((ROOT / "research" / "chars").glob("part-*.json"))
if not parts:
    sys.exit("keine research/chars/part-*.json gefunden")
raw_chars, raw_apps, raw_maps = [], [], []  # (part, record)
for p in parts:
    d = json.loads(p.read_text())
    raw_chars += [(p.name, c) for c in d.get("characters", [])]
    raw_apps += [(p.name, a) for a in d.get("appearances", [])]
    raw_maps.append((p.name, d.get("relation_name_map", {})))

errors, notes = [], []

# 1) dedupe by id: keep the more complete record, combine differing actors with " / "
chars = {}
for part, c in raw_chars:
    c = {k: c.get(k) for k in FIELDS}
    old = chars.get(c["id"])
    if old is None:
        chars[c["id"]] = c
        continue
    keep, other = (c, old) if completeness(c) > completeness(old) else (old, c)
    merged = dict(keep)
    for k in FIELDS:
        if merged[k] in (None, "") and other[k] not in (None, ""):
            merged[k] = other[k]
    acts = actors(keep["actor"]) + [a for a in actors(other["actor"]) if a not in actors(keep["actor"])]
    merged["actor"] = " / ".join(acts) or None
    diff = [k for k in ("name", "alias", "alignment", "home_universe") if keep[k] and other[k] and keep[k] != other[k]]
    notes.append(f"id-Duplikat {c['id']} ({part})" + (f", abweichend {diff}: behalte {[keep[k] for k in diff]}" if diff else ""))
    chars[c["id"]] = merged

# 2) near-duplicates: same name (any " / " part) + same actor under different ids -> one id.
# Not alias (Shipp is Barry Allen and Jay Garrick, both "The Flash"), not stripping "(Erde-X)" (Overgirl != Supergirl).
app_count = Counter(a["character"] for _, a in raw_apps)
groups = defaultdict(set)
for c in chars.values():
    for a in actors(c["actor"]):
        for n in actors(c["name"]):
            groups[(norm(n), norm(a))].add(c["id"])
rename = {}
def root(i):
    while i in rename:
        i = rename[i]
    return i
for key, ids in sorted(groups.items()):
    ids = sorted({root(i) for i in ids})
    if len(ids) < 2:
        continue
    canon = max(ids, key=lambda i: (app_count[i], -len(i), [-ord(ch) for ch in i]))  # most appearances, then shortest/alphabetical
    for i in ids:
        if i != canon:
            rename[i] = canon
            notes.append(f"Beinahe-Duplikat {i} -> {canon} (Name+Darsteller {key})")
for i in list(rename):
    old, new = chars.pop(i), chars[root(i)]
    for k in FIELDS[1:]:
        if new[k] in (None, "") and old[k] not in (None, ""):
            new[k] = old[k]
    new["actor"] = " / ".join(dict.fromkeys(actors(new["actor"]) + actors(old["actor"]))) or None

# 3) dedupe appearances (character, title): keep bigger role, then stronger certainty
apps = {}
for part, a in raw_apps:
    a = {"character": root(a["character"]), "title": a["title"], "role": a["role"], "certainty": a.get("certainty", "confirmed")}
    k = (a["character"], a["title"])
    if k in apps:
        o = apps[k]
        a = {**a, "role": max(o["role"], a["role"], key=ROLE_RANK.__getitem__),
             "certainty": max(o["certainty"], a["certainty"], key=CERT_RANK.__getitem__)}
    apps[k] = a

# 4) relation_name_map: exactly the strings used in relations[].characters
dcm = json.loads((ROOT / "data" / "dc-multiverse.json").read_text())
titles = {t["id"] for t in dcm["titles"]}
by_title = defaultdict(set)
for c, t in apps:
    by_title[t].add(c)
cands = defaultdict(list)
for part, m in raw_maps:
    for s, v in m.items():
        for x in (v if isinstance(v, list) else [v]):
            x = root(x)
            if x not in cands[s]:
                cands[s].append(x)
uses = defaultdict(list)
for r in dcm["relations"]:
    for s in r.get("characters") or []:
        uses[s].append(r)
rmap = {}
for s in sorted(uses):
    if not cands[s]:
        errors.append(f"relation_name_map: kein Eintrag fuer {s!r} (Relationen {[r['id'] for r in uses[s]]})")
        continue
    # keep candidates that actually appear in a from/to title of a relation using this string
    hit = [x for x in cands[s] if any(x in by_title[r["from"]] or x in by_title[r["to"]] for r in uses[s])]
    pick = hit or cands[s]
    if len(cands[s]) > 1:
        notes.append(f"relation_name_map {s!r}: Kandidaten {cands[s]} -> {pick}")
    rmap[s] = pick[0] if len(pick) == 1 else pick

# 5) validate
ids = list(chars)
for i in ids:
    if not re.fullmatch(r"[a-z0-9_]+", i):
        errors.append(f"ungueltige id {i!r}")
for (c, t), a in apps.items():
    if c not in chars:
        errors.append(f"Auftritt mit unbekannter Figur {c} in {t}")
    if t not in titles:
        errors.append(f"Auftritt mit unbekanntem Titel {t} (Figur {c})")
    if a["role"] not in ROLE_RANK or a["certainty"] not in CERT_RANK:
        errors.append(f"ungueltige role/certainty {a}")
used = {c for c, _ in apps}
for i in ids:
    if i not in used:
        errors.append(f"Figur ohne Auftritt: {i}")
for s, v in rmap.items():
    for x in (v if isinstance(v, list) else [v]):
        if x not in chars:
            errors.append(f"relation_name_map {s!r} -> unbekannte id {x}")
no_chars = [t["id"] for t in dcm["titles"] if not by_title[t["id"]]]

for n in notes:
    print("note:", n)
for t in no_chars:
    print("Titel ohne Figuren:", t)
if errors:
    for e in errors:
        print("FEHLER:", e)
    sys.exit(1)

out = {"meta": META, "characters": [chars[i] for i in ids],
       "appearances": list(apps.values()), "relation_name_map": rmap}
(ROOT / "data" / "characters.json").write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n")
print(f"ok: {len(chars)} Figuren, {len(apps)} Auftritte, {len(rmap)} Relation-Namen, "
      f"{len(titles) - len(no_chars)}/{len(titles)} Titel mit Figuren, {len(rename)} Beinahe-Duplikate zusammengefuehrt")
