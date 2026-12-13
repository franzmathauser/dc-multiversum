import { applyFilters, filtersHtml } from '../filters';
import { X0, laneGraphHtml, laneHeaderHtml } from '../graph';
import { esc, fskBadge, primaryUniverse } from '../labels';
import { pathDag, spoilerSafe } from '../paths';
import type { AppState } from '../state';
import type { AppData, ViewRelation } from '../types';
import { detailHtml, seenToggleHtml } from './detail';

const LEGEND = `<div class="legend" aria-label="Legende">
  <span><svg width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="#a9b3c6"/></svg>Hauptspur</span>
  <span><svg width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="5" fill="none" stroke="#a9b3c6" stroke-width="2.5"/></svg>Nebenspur</span>
  <span><svg width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="#a9b3c6" stroke-width="1.75" stroke-dasharray="2.5 2.5"/></svg>Cameo</span>
  <span><svg width="26" height="16" aria-hidden="true"><path d="M2 8H24" stroke="#a9b3c6" stroke-width="2" stroke-dasharray="6 5"/></svg>überbrückt</span>
  <span><svg width="26" height="16" aria-hidden="true"><path d="M2 8H24" stroke="#a9b3c6" stroke-width="2" stroke-dasharray="2 4" stroke-linecap="round"/></svg><svg width="10" height="16" aria-hidden="true"><circle cx="5" cy="8" r="2.5" fill="#a9b3c6"/></svg>Verweis</span>
  <span class="kbd-hint"><kbd>↑</kbd><kbd>↓</kbd> Titel wechseln</span>
</div>`;

/** Visible text for bridged edges (the SVG <title> tooltip is mouse-only). */
function bridgedHtml(data: AppData, relations: ViewRelation[]): string {
  const d = relations.filter((r) => r.derived);
  if (!d.length) return '';
  const name = (id: string) => esc(data.byId.get(id)!.title_de);
  const li = d.slice(0, 4).map((r) => `<li>${name(r.from)} → ${name(r.to)} über ${r.via.map(name).join(', ')} (ausgeblendet)</li>`);
  if (d.length > 4) li.push(`<li>+${d.length - 4} weitere</li>`);
  return `<ul class="bridged small muted" aria-label="Überbrückte Verbindungen">${li.join('')}</ul>`;
}

export function timelineHtml(data: AppData, s: AppState, selected: string | undefined, mobile: boolean): string {
  const { titles, relations } = applyFilters(data, s.filters, s.query);
  const summary = `<strong>${titles.length} Titel</strong> · ${relations.length} Verbindungen · ${relations.filter((r) => r.derived).length} überbrückt`;
  const empty = titles.length ? '' : '<p class="empty">Keine Titel passen zu diesen Filtern.</p>';
  const ctx = { spoilers: s.filters.spoilers, revealed: s.revealed, scope: s.scope };

  if (!mobile) {
    const lanes = data.universes.filter((u) => s.filters.universes.has(u.id)).map((u) => u.id);
    // DC has ~27 universes (Marvel 10): narrow the lanes so the block stays ~420px and the titles keep room
    const LW = Math.max(15, Math.min(28, Math.floor(420 / lanes.length)));
    const sel = selected ? data.byId.get(selected) : undefined;
    return `<div class="timeline">
      <aside class="filters" aria-label="Filter">${filtersHtml(data, s.filters, summary)}</aside>
      <section class="graph-col" aria-label="Zeitleiste">${LEGEND}${bridgedHtml(data, relations)}${laneHeaderHtml(data, lanes, LW)}
        ${empty}${laneGraphHtml(data, titles, relations, { lanes, laneWidth: LW, rowHeight: 58, selected })}</section>
      <aside class="detail" aria-label="Details">${sel ? detailHtml(data, sel, ctx, false)
        : '<div class="overline">Details</div><p class="muted">Wähle links einen Titel, um zu sehen, was du vorher schauen solltest und wie es weitergeht.</p>'}</aside>
    </div>`;
  }

  const used = new Set(titles.flatMap((t) => t.appearances.map((a) => a.universe)));
  const lanes = data.universes.filter((u) => used.has(u.id) && s.filters.universes.has(u.id)).map((u) => u.id);
  const LW = Math.max(6, Math.min(15, Math.floor(150 / lanes.length))); // many universes: keep ~150px for lanes on phones
  const f = s.filters;
  const quick = [
    `<button class="chip${f.seen === 'unseen' ? ' on' : ''}" aria-pressed="${f.seen === 'unseen'}" data-action="seen-filter" data-arg="${f.seen === 'unseen' ? 'all' : 'unseen'}">Noch nicht gesehen</button>`,
    `<button class="chip${f.multiverseOnly ? ' on' : ''}" aria-pressed="${f.multiverseOnly}" data-action="multiverse">Nur Multiversum</button>`,
    `<button class="chip${f.spoilers ? ' on' : ''}" aria-pressed="${f.spoilers}" data-action="spoilers">Spoiler zeigen</button>`,
    `<button class="chip${f.types.size === 1 && f.types.has('film') ? ' on' : ''}" aria-pressed="${f.types.size === 1 && f.types.has('film')}" data-action="only-films">Nur Filme</button>`,
  ].join('');
  const dots = lanes.map((u) => `<span class="lane-dot" style="flex:0 0 ${LW}px" title="${esc(data.universeById.get(u)!.label)}"><span class="dot" style="background:${data.universeById.get(u)!.color}"></span></span>`).join('');
  return `<div class="m-timeline">
    <div class="m-chips" role="group" aria-label="Schnellfilter">${quick}</div>
    <div class="m-summary small muted">${summary}${bridgedHtml(data, relations)}</div>
    <div class="m-lanes" style="padding-left:${X0}px">${dots}<span class="small faint">${lanes.length} von ${data.universes.length} Welten sichtbar</span></div>
    ${empty}${laneGraphHtml(data, titles, relations, { lanes, laneWidth: LW, rowHeight: 54, selected: s.sheet ?? undefined, compact: true })}
    ${s.sheet ? sheetHtml(data, s.sheet, f.spoilers) : ''}
    ${s.filterSheet ? `<div class="scrim" data-action="close-filters"></div>
      <section class="sheet filter-sheet" role="dialog" aria-modal="true" aria-label="Filter">
        ${filtersHtml(data, s.filters, summary)}<button class="btn primary full" data-action="close-filters">Fertig</button></section>` : ''}
  </div>`;
}

function sheetHtml(data: AppData, id: string, spoilers: boolean): string {
  const t = data.byId.get(id)!;
  // same count as the path dialog it opens: the whole required chain, spoiler-filtered
  const must = pathDag(spoilerSafe(data.relations, spoilers), id, 'must').column.size - 1;
  const spoilerHidden = !must && !spoilers && data.relations.some((r) => r.to === id && r.spoiler);
  const cameos = t.appearances.filter((a) => a.role !== 'primary').map((a) => data.universeById.get(a.universe)!.label);
  return `<div class="scrim" data-action="close-sheet"></div>
  <section class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
    <div class="grip" aria-hidden="true"></div>
    <div class="row-between"><div class="overline">Nr. ${t.order}${t.multiverse_relevant ? ' · Multiversum-Knoten' : ''}</div>
      <button class="icon-btn" data-action="close-sheet" aria-label="Schließen">✕</button></div>
    <div id="sheet-title" class="sheet-title">${esc(t.title_de)}</div>
    <div class="small muted">${esc(data.universeById.get(primaryUniverse(t))!.label)}${cameos.length ? ` · auch: ${esc(cameos.join(', '))}` : ''}${data.media[id]?.fsk != null ? ` ${fskBadge(data.media[id])}` : ''}</div>
    ${seenToggleHtml(t)}
    <div class="sheet-actions"><a class="btn" href="#/pfad/${esc(id)}">${spoilerHidden ? 'Pfad · Vorgänger als Spoiler ausgeblendet' : `Pfad · ${must} Pflicht-Titel davor`}</a><a class="btn primary" href="#/titel/${esc(id)}">Details</a></div>
  </section>`;
}

