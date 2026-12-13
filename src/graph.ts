import { esc, fskBadge, metaLine, primaryUniverse } from './labels';
import { isSeen } from './store';
import type { AppData, Title, ViewRelation } from './types';

export interface LaneGraphOpts { lanes: string[]; laneWidth: number; rowHeight: number; selected?: string; compact?: boolean }

const SECTION_H = 36;
export const X0 = 8;
const BG = '#070a12';
const onTrack = (t: Title, u: string) => t.appearances.some((a) => a.universe === u && (a.role === 'primary' || a.role === 'secondary'));

/** One SVG behind HTML rows: lanes are universes, rows are titles in watch order. */
export function laneGraphHtml(data: AppData, titles: Title[], relations: ViewRelation[], o: LaneGraphOpts): string {
  const { lanes, laneWidth: LW, rowHeight: RH } = o;
  const lx = new Map(lanes.map((u, i) => [u, X0 + i * LW + LW / 2]));
  const ys = new Map<string, number>();
  const rows: string[] = [];
  const padl = X0 + lanes.length * LW + 12;
  let y = 0;
  let section = -1;
  for (const t of titles) {
    if (t.section !== section) {
      section = t.section;
      const s = data.sections.find((x) => x.id === section);
      rows.push(`<div class="sec-row" style="height:${SECTION_H}px;padding-left:${padl}px">Abschnitt ${section}${s && !o.compact ? ` · ${esc(s.title)}` : ''}</div>`);
      y += SECTION_H;
    }
    ys.set(t.id, y + RH / 2);
    y += RH;
    rows.push(rowHtml(t, RH, padl, t.id === o.selected, !!o.compact, o.compact ? '' : fskBadge(data.media[t.id])));
  }
  const H = y;
  const parts: string[] = [];

  if (titles.length) {
    const lo = titles[0].order, hi = titles[titles.length - 1].order;
    for (const u of lanes) {
      const all = data.titles.filter((t) => onTrack(t, u)).map((t) => t.order);
      const here = titles.filter((t) => onTrack(t, u)).map((t) => ys.get(t.id)!);
      if (!all.length || !here.length) continue;
      // lane continues off-screen when the universe has hidden titles before/after the visible range
      const y1 = Math.min(...all) < lo ? 0 : Math.min(...here);
      const y2 = Math.max(...all) > hi ? H : Math.max(...here);
      parts.push(`<path d="M${lx.get(u)} ${y1}V${y2}" stroke="${data.universeById.get(u)!.color}" stroke-opacity=".5" stroke-width="3"/>`);
    }
  }

  // lane of a title for an edge: the relation's universe, else its primary lane, else any visible lane it appears in
  const laneOf = (t: Title, u?: string | null) =>
    [u, primaryUniverse(t), ...t.appearances.map((a) => a.universe)].find((x): x is string => !!x && lx.has(x));
  for (const r of relations) {
    const f = data.byId.get(r.from)!, t = data.byId.get(r.to)!;
    const fu = laneOf(f, r.from_universe), tu = laneOf(t, r.to_universe);
    if (!fu || !tu || !ys.has(r.from) || !ys.has(r.to)) continue;
    const x1 = lx.get(fu)!, y1 = ys.get(r.from)!, x2 = lx.get(tu)!, y2 = ys.get(r.to)!;
    let d: string;
    if (fu === tu) {
      // same lane: the lane line already shows direct edges; bridged ones arc out (towards the hidden lane if visible)
      if (!r.derived) continue;
      const viaLane = r.via.map((id) => primaryUniverse(data.byId.get(id)!)).find((u) => u !== fu && lx.has(u));
      const vx = viaLane ? lx.get(viaLane)! : x1 + LW * 0.45;
      d = `M${x1} ${y1}C${vx} ${y1 + 24},${vx} ${y2 - 24},${x2} ${y2}`;
    } else {
      const k = (y2 - y1) * 0.55;
      d = `M${x1} ${y1}C${x1} ${y1 + k},${x2} ${y2 - k},${x2} ${y2}`;
    }
    const dash = r.derived ? ' stroke-dasharray="6 5"' : r.type === 'reference' ? ' stroke-dasharray="2 4"' : '';
    const tip = r.derived
      ? `<title>${esc(f.title_de)} → ${esc(t.title_de)}, über ${esc(r.via.map((id) => data.byId.get(id)!.title_de).join(', '))}</title>`
      : '';
    parts.push(`<path class="${r.derived ? 'derived' : ''}" d="${d}" stroke="${data.universeById.get(fu)!.color}" stroke-width="${r.type === 'crossover' ? 2.5 : 1.75}" fill="none" stroke-linecap="round"${dash}>${tip}</path>`);
  }

  const k = Math.min(1, LW / 15); // shrink markers on narrow lanes so neighbours do not overlap
  for (const t of titles) {
    const cy = ys.get(t.id)!;
    for (const a of t.appearances) {
      const cx = lx.get(a.universe);
      if (cx === undefined) continue;
      const c = data.universeById.get(a.universe)!.color;
      parts.push(
        a.role === 'primary' ? `<circle cx="${cx}" cy="${cy}" r="${6.5 * k}" fill="${c}" stroke="${BG}" stroke-width="${2.5 * k}"/>`
        : a.role === 'secondary' ? `<circle cx="${cx}" cy="${cy}" r="${5.5 * k}" fill="${BG}" stroke="${c}" stroke-width="${2.5 * k}"/>`
        : a.role === 'cameo' ? `<circle cx="${cx}" cy="${cy}" r="${6 * k}" fill="${BG}" stroke="${c}" stroke-width="${1.75 * k}" stroke-dasharray="${2.5 * k} ${2.5 * k}"/>`
        : `<circle cx="${cx}" cy="${cy}" r="${2.5 * k}" fill="${c}"/>`,
      );
    }
  }

  const w = X0 + lanes.length * LW;
  return `<div class="lane-graph" style="height:${H}px">
    <svg class="lane-svg" role="img" aria-label="Spuren-Graph: Universen als Spalten, Titel als Zeilen, Verbindungen als Kurven" width="${w}" height="${H}" viewBox="0 0 ${w} ${H}">${parts.join('')}</svg>
    <div class="rows">${rows.join('')}</div>
  </div>`;
}

function rowHtml(t: Title, RH: number, padl: number, selected: boolean, compact: boolean, fsk: string): string {
  const seen = isSeen(t.id);
  const meta = compact ? metaLine(t) : `${metaLine(t)} · spielt ${esc(t.setting.label)}`;
  return `<a class="trow${selected ? ' selected' : ''}" href="#/titel/${esc(t.id)}" data-row="${esc(t.id)}" style="height:${RH}px;padding-left:${padl}px"${selected ? ' aria-current="true"' : ''}>
    <span class="ord">${t.order}</span>
    <span class="tmain"><span class="ttitle">${esc(t.title_de)}${seen ? ' <span class="seen-mark" title="gesehen" aria-label="gesehen">✓</span>' : ''}${t.multiverse_relevant ? ' <span class="mv-tag">Multiversum</span>' : ''}</span>
    <span class="tmeta">${fsk ? `${fsk} ` : ''}${meta}</span></span></a>`;
}

/** Vertical lane labels above the graph. */
export function laneHeaderHtml(data: AppData, lanes: string[], LW: number): string {
  return `<div class="lane-head" aria-hidden="true" style="padding-left:${X0}px">${lanes.map((u) => {
    const un = data.universeById.get(u)!;
    return `<span class="lane-label" style="width:${LW}px;color:${un.color}" title="${esc(un.label)}">${esc(un.label)}</span>`;
  }).join('')}</div>`;
}
