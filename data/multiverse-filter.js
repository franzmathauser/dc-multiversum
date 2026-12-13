// multiverse-filter.js – filtert die Watchlist und passt die Verbindungen an.
// Ohne Abhängigkeiten, läuft im Browser und in Node (ES-Modul).
//
//   import { filterGraph } from "./multiverse-filter.js";
//   const view = filterGraph(data, t => t.type === "film");
//
// Ergebnis: { titles, relations, universes, tracks }
// - relations enthält direkte Kanten (derived: false) und überbrückte Kanten
//   (derived: true, via: [ausgeblendete Titel-IDs]).
// - universes: visible, und branch.at_title_visible (Abzweigung auf den ersten
//   sichtbaren Titel der neuen Spur verschoben, falls der Ursprung ausgeblendet ist).
// - tracks: { universeId: [titleId, …] } in Schaureihenfolge.

const TYPE_RANK = { continuation: 0, reference: 1, crossover: 2 };
const CERT_RANK = { confirmed: 0, announced: 1, unconfirmed: 2, disputed: 3 };

export function filterGraph(data, predicate = () => true, options = {}) {
  const {
    relationTypes = ["continuation", "crossover", "reference"], // welche Kantentypen berücksichtigt werden
    contract = true,            // ausgeblendete Titel überbrücken
    maxHops = 8,                // max. ausgeblendete Titel in Folge
    trackRoles = ["primary", "secondary"], // welche Auftritte eine Spur bilden
  } = options;

  const byId = new Map(data.titles.map(t => [t.id, t]));
  const visible = new Set(data.titles.filter(predicate).map(t => t.id));
  const rels = data.relations.filter(r => relationTypes.includes(r.type));

  const out = new Map(); // from -> [relation]
  for (const r of rels) {
    if (!out.has(r.from)) out.set(r.from, []);
    out.get(r.from).push(r);
  }

  const result = [];
  const directKey = new Set();
  for (const r of rels) {
    if (visible.has(r.from) && visible.has(r.to)) {
      result.push({ ...r, derived: false, via: [] });
      directKey.add(`${r.from}>${r.to}>${r.type}`);
    }
  }

  if (contract) {
    const best = new Map(); // key -> derived relation (kürzester Umweg gewinnt)
    for (const start of visible) {
      const stack = [{ node: start, path: [] }];
      while (stack.length) {
        const { node, path } = stack.pop();
        for (const r of out.get(node) || []) {
          if (path.some(p => p.from === r.to) || r.to === start) continue; // Zyklen vermeiden
          const p = [...path, r];
          if (visible.has(r.to)) {
            if (p.length < 2) continue; // direkte Kante, schon oben erfasst
            const d = merge(p);
            const key = `${start}>${r.to}>${d.type}`;
            if (directKey.has(key)) continue;
            const prev = best.get(key);
            if (!prev || prev.via.length > d.via.length) best.set(key, d);
          } else if (p.length <= maxHops) {
            stack.push({ node: r.to, path: p });
          }
        }
      }
    }
    result.push(...best.values());
  }

  const order = id => byId.get(id).order;
  result.sort((a, b) => order(a.to) - order(b.to) || order(a.from) - order(b.from));

  const titles = data.titles.filter(t => visible.has(t.id));
  const tracks = {};
  for (const u of data.universes) {
    tracks[u.id] = titles
      .filter(t => t.appearances.some(a => a.universe === u.id && trackRoles.includes(a.role)))
      .map(t => t.id);
  }

  const universes = data.universes.map(u => {
    const v = { ...u, visible: tracks[u.id].length > 0 };
    if (u.branch) {
      const at = u.branch.at_title;
      let atVisible = visible.has(at) ? at : null;
      if (!atVisible) {
        const first = tracks[u.id].find(id => order(id) >= order(at));
        atVisible = first || null;
      }
      v.branch = { ...u.branch, at_title_visible: atVisible, reanchored: atVisible !== at };
    }
    return v;
  });

  return { titles, relations: result, universes, tracks };
}

// Fasst eine Kette von Kanten über ausgeblendete Titel zu einer Kante zusammen.
function merge(path) {
  const type = path.reduce((t, r) => (TYPE_RANK[r.type] > TYPE_RANK[t] ? r.type : t), "continuation");
  const certainty = path.reduce((c, r) => (CERT_RANK[r.certainty] > CERT_RANK[c] ? r.certainty : c), "confirmed");
  const first = path[0], last = path[path.length - 1];
  const crossings = path.filter(r => r.type !== "continuation");
  return {
    id: "d:" + path.map(r => r.id).join("+"),
    type,
    from: first.from,
    to: last.to,
    from_universe: (crossings[0] || first).from_universe ?? first.from_universe,
    to_universe: (crossings[crossings.length - 1] || last).to_universe ?? last.to_universe,
    mechanism: "indirect",
    strength: path.every(r => r.strength === "essential") ? "essential" : "helpful",
    spoiler: path.some(r => r.spoiler),
    characters: [...new Set(path.flatMap(r => r.characters))],
    description: path.map(r => r.description).filter(Boolean).join(" → ") || null,
    certainty,
    derived: true,
    via: path.slice(0, -1).map(r => r.to),
    segments: path.map(r => r.id),
  };
}

// Kleines CLI zum Ausprobieren:  node multiverse-filter.js dc-multiverse.json films
if (typeof process !== "undefined" && process.argv?.[1]?.endsWith("multiverse-filter.js")) {
  const fs = await import("node:fs");
  const data = JSON.parse(fs.readFileSync(process.argv[2] || "dc-multiverse.json", "utf8"));
  const mode = process.argv[3] || "films";
  const preds = {
    all: () => true,
    films: t => t.type === "film",
    "no-netflix": t => t.platform !== "netflix",
    multiverse: t => t.multiverse_relevant,
  };
  const v = filterGraph(data, preds[mode]);
  const name = id => data.titles.find(t => t.id === id).title_de;
  console.log(`${mode}: ${v.titles.length} Titel, ${v.relations.length} Verbindungen ` +
              `(${v.relations.filter(r => r.derived).length} überbrückt)`);
  for (const r of v.relations.filter(r => r.derived))
    console.log(`  [${r.type}] ${name(r.from)} → ${name(r.to)}   via: ${r.via.map(name).join(", ")}`);
  for (const u of v.universes.filter(u => u.branch))
    console.log(`  Abzweigung ${u.label}: ${name(u.branch.at_title_visible ?? u.branch.at_title)}${u.branch.reanchored ? " (verschoben)" : ""}`);
}
