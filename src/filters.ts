import { filterGraph } from '../data/multiverse-filter.js';
import { RTYPE_DE, esc, label } from './labels';
import { spoilerSafe } from './paths';
import { isSeen } from './store';
import type { AppData, RelationType, Title } from './types';

export interface Filters {
  seen: 'all' | 'seen' | 'unseen';
  types: Set<Title['type']>;
  platforms: Set<Title['platform']>;
  universes: Set<string>;
  relTypes: Set<RelationType>;
  character: string;
  contract: boolean;
  spoilers: boolean;
  multiverseOnly: boolean;
  /** hide titles rated above this FSK; null = all. Unknown ratings always stay visible. */
  maxFsk: number | null;
}

export function defaultFilters(data: AppData): Filters {
  return {
    seen: 'all',
    types: new Set(data.titles.map((t) => t.type)),
    platforms: new Set(data.titles.map((t) => t.platform)),
    universes: new Set(data.universes.map((u) => u.id)),
    relTypes: new Set(['continuation', 'crossover', 'reference']),
    character: '',
    contract: true,
    spoilers: false,
    multiverseOnly: false,
    maxFsk: null,
  };
}

export function applyFilters(data: AppData, f: Filters, query: string) {
  const q = query.trim().toLowerCase();
  const withChar = f.character ? new Set(data.charApps.filter((a) => a.character === f.character).map((a) => a.title)) : null;
  const pred = (t: Title) =>
    f.types.has(t.type) && f.platforms.has(t.platform) &&
    (f.seen === 'all' || (f.seen === 'seen') === isSeen(t.id)) &&
    (!f.multiverseOnly || t.multiverse_relevant) &&
    (f.maxFsk == null || (data.media[t.id]?.fsk ?? 0) <= f.maxFsk) &&
    t.appearances.some((a) => a.role !== 'reference' && f.universes.has(a.universe)) &&
    (!withChar || withChar.has(t.id)) &&
    (!q || t.title_de.toLowerCase().includes(q) || t.title_original.toLowerCase().includes(q));
  const view = filterGraph(data, pred, { relationTypes: [...f.relTypes], contract: f.contract });
  return { titles: view.titles, relations: spoilerSafe(view.relations, f.spoilers) };
}

/** Toggles a value in a set-valued filter; keeps at least one value so the view never goes silently empty. */
export function toggleIn<T>(set: Set<T>, v: T) {
  if (set.has(v) && set.size > 1) set.delete(v);
  else set.add(v);
}

const chip = (label: string, on: boolean, action: string, arg: string, color?: string) =>
  `<button class="chip${on ? ' on' : ''}" aria-pressed="${on}" data-action="${action}" data-arg="${esc(arg)}">` +
  (color ? `<span class="dot" style="background:${esc(color)}"></span>` : '') + `${esc(label)}</button>`;

const group = (label: string, items: string[]) =>
  `<div class="fgroup" role="group" aria-label="${esc(label)}"><div class="overline faint">${esc(label)}</div><div class="chips">${items.join('')}</div></div>`;

const switchHtml = (label: string, on: boolean, action: string) =>
  `<button class="switch" role="switch" aria-checked="${on}" data-action="${action}"><span>${esc(label)}</span><span class="track" aria-hidden="true"></span></button>`;

function count<K extends string>(titles: Title[], key: (t: Title) => K) {
  const m = new Map<K, number>();
  for (const t of titles) m.set(key(t), (m.get(key(t)) ?? 0) + 1);
  return m;
}

export function filtersHtml(data: AppData, f: Filters, summary: string): string {
  const types = count(data.titles, (t) => t.type);
  const plats = count(data.titles, (t) => t.platform);
  const charSelect = data.characters.length
    ? `<label class="fgroup"><span class="overline faint">Figur</span><select data-change="character">
        <option value="">Alle Figuren</option>
        ${([['hero', 'Helden'], ['villain', 'Schurken'], ['antihero', 'Antihelden']] as const).map(([al, label]) => {
          const opts = data.characters.filter((c) => c.alignment === al).sort((a, b) => a.name.localeCompare(b.name, 'de'))
            .map((c) => `<option value="${esc(c.id)}"${c.id === f.character ? ' selected' : ''}>${esc(c.name)}${c.actor ? ` (${esc(c.actor)})` : ''}</option>`).join('');
          return opts ? `<optgroup label="${label}">${opts}</optgroup>` : '';
        }).join('')}
      </select></label>`
    : '';
  return `
    <div class="fhead"><h2>Filter</h2><button class="link" data-action="reset">Zurücksetzen</button></div>
    <div class="summary" aria-live="polite">${summary}</div>
    ${group('Gesehen', ([['all', 'Alle'], ['seen', 'Gesehen'], ['unseen', 'Noch nicht gesehen']] as const)
      .map(([k, l]) => chip(l, f.seen === k, 'seen-filter', k)))}
    ${group('Typ', [...types].map(([k, n]) => chip(`${label('type', k)} ${n}`, f.types.has(k), 'type', k)))}
    ${group('Plattform', [...plats].map(([k, n]) => chip(`${label('platform', k)} ${n}`, f.platforms.has(k), 'platform', k)))}
    ${group('Universen', data.universes.map((u) => chip(u.label, f.universes.has(u.id), 'universe', u.id, u.color)))}
    ${group('Verbindungen', (Object.keys(RTYPE_DE) as RelationType[]).map((k) => chip(RTYPE_DE[k], f.relTypes.has(k), 'reltype', k)))}
    ${Object.values(data.media).some((m) => m.fsk != null) ? group('Bis FSK', ([[null, 'Alle'], [6, '6'], [12, '12'], [16, '16']] as const)
      .map(([k, l]) => chip(l, f.maxFsk === k, 'max-fsk', String(k ?? '')))) : ''}
    ${charSelect}
    <div class="switches">
      ${switchHtml('Lücken überbrücken', f.contract, 'contract')}
      ${switchHtml('Spoiler zeigen', f.spoilers, 'spoilers')}
      ${switchHtml('Nur Multiversum-Knoten', f.multiverseOnly, 'multiverse')}
    </div>`;
}
