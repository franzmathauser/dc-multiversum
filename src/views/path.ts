import { esc, metaLine } from '../labels';
import { pathDag, spoilerSafe, type Scope } from '../paths';
import { isSeen } from '../store';
import type { AppData, Title } from '../types';

export interface PathCtx { scope: Scope; depth: number; spoilers: boolean }

const W = 200, H = 72, GX = 64, GY = 14, TOP = 24;

/** Modal "what must I watch before X": backward DAG, deepest left, target right. */
export function pathOverlayHtml(data: AppData, target: Title, c: PathCtx): string {
  const rels = spoilerSafe(data.relations, c.spoilers);
  const { column, edges } = pathDag(rels, target.id, c.scope, c.depth);
  // the ordered list is always the full chain; "Tiefe" only trims the diagram
  const must = pathDag(rels, target.id, 'must').column;
  const maxCol = Math.max(...column.values());
  const cols: Title[][] = Array.from({ length: maxCol + 1 }, () => []);
  column.forEach((col, id) => cols[col].push(data.byId.get(id)!));
  cols.forEach((list) => list.sort((a, b) => a.order - b.order));

  const pos = new Map<string, { x: number; y: number }>();
  cols.forEach((list, col) => list.forEach((t, i) => pos.set(t.id, { x: (maxCol - col) * (W + GX), y: TOP + i * (H + GY) })));
  const width = (maxCol + 1) * (W + GX) - GX;
  const height = TOP + Math.max(...cols.map((l) => l.length)) * (H + GY);

  const lines = edges.map((r) => {
    const a = pos.get(r.from)!, b = pos.get(r.to)!;
    const x1 = a.x + W, y1 = a.y + H / 2, x2 = b.x, y2 = b.y + H / 2, mx = (x1 + x2) / 2;
    const ess = r.strength === 'essential';
    return `<path d="M${x1} ${y1}C${mx} ${y1},${mx} ${y2},${x2 - 6} ${y2}" fill="none" stroke="${ess ? '#2b7fff' : '#8a94a8'}" stroke-width="2"${ess ? '' : ' stroke-dasharray="5 5"'} marker-end="url(#arrow-${ess ? 'm' : 'h'})"/>`;
  }).join('');
  const labels = cols.map((_, col) => col === 0 ? '' :
    `<div class="depth-label" style="left:${(maxCol - col) * (W + GX)}px">Ebene ${col}</div>`).join('');
  const cards = [...pos].map(([id, p]) => {
    const t = data.byId.get(id)!;
    const cls = id === target.id ? 'target' : must.has(id) ? 'must' : 'helpful';
    return `<a class="pcard ${cls}${isSeen(id) ? ' seen' : ''}" href="#/titel/${esc(id)}" style="left:${p.x}px;top:${p.y}px;width:${W}px;height:${H}px">
      <strong>${esc(t.title_de)}</strong><span class="small muted">${isSeen(id) ? '✓ gesehen · ' : ''}${metaLine(t)}</span></a>`;
  }).join('');

  const order = [...must.keys()].map((id) => data.byId.get(id)!).sort((a, b) => a.order - b.order);
  const nSeen = order.filter((t) => t.id !== target.id && isSeen(t.id)).length;
  const steps = order.map((t, i) => {
    const last = t.id === target.id;
    return `<li class="pstep${last ? ' target' : ''}${isSeen(t.id) ? ' seen' : ''}"><span class="small">${last ? 'Ziel' : isSeen(t.id) ? '✓ Gesehen' : `Schritt ${i + 1}`}</span>
      <a href="#/titel/${esc(t.id)}">${esc(t.title_de)}</a><span class="small muted">${metaLine(t)}</span></li>`;
  }).join('');

  const chip = (label: string, on: boolean, action: string, arg: string) =>
    `<button class="chip${on ? ' on' : ''}" aria-pressed="${on}" data-action="${action}" data-arg="${arg}">${label}</button>`;
  return `<div class="scrim" data-action="close-path"></div>
  <section class="path-dialog" role="dialog" aria-modal="true" aria-labelledby="pfad-titel">
    <div class="row-between"><div><div class="overline">Pfad-Finder · Nr. ${target.order}</div>
      <h2 id="pfad-titel">Was muss ich vor ${esc(target.title_de)} sehen?</h2>
      <p class="muted small">Rückwärts vom Ziel: durchgezogen ist Pflicht, gestrichelt hilfreich. Die Filter der Zeitleiste gelten hier nicht.</p></div>
      <button class="icon-btn" data-action="close-path" aria-label="Pfad schließen">✕</button></div>
    <div class="path-controls">
      <div role="group" aria-label="Umfang"><span class="muted small">Umfang</span>${chip('Nur Pflicht', c.scope === 'must', 'path-scope', 'must')}${chip('Mit Empfehlungen', c.scope === 'all', 'path-scope', 'all')}</div>
      <div role="group" aria-label="Tiefe"><span class="muted small">Tiefe</span>${[1, 2, 3].map((d) => chip(String(d), c.depth === d, 'path-depth', String(d))).join('')}${chip('Alles', c.depth === Infinity, 'path-depth', 'all')}</div>
      <div role="group" aria-label="Spoiler">${chip('Spoiler zeigen', c.spoilers, 'spoilers', '')}</div>
    </div>
    <div class="path-canvas">${column.size > 1 ? `<div class="path-host" style="width:${width}px;height:${height}px">
      <svg width="${width}" height="${height}" aria-hidden="true"><defs>
        <marker id="arrow-m" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#2b7fff"/></marker>
        <marker id="arrow-h" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#8a94a8"/></marker>
      </defs>${lines}</svg>${labels}${cards}</div>` : `<p class="muted">${!c.spoilers && data.relations.some((r) => r.to === target.id && r.spoiler) ? 'Die Vorgänger dieses Titels sind als Spoiler ausgeblendet. „Spoiler zeigen“ blendet sie ein.' : 'Für diesen Titel sind keine Vorgänger erfasst.'}</p>`}</div>
    <h3>Reihenfolge der Pflicht-Titel · ${order.length - 1} bis zum Ziel, ${nSeen} davon gesehen</h3>
    <ol class="psteps">${steps}</ol>
  </section>`;
}
