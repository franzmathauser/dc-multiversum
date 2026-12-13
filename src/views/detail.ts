import { MECH_DE, ROLE_DE, RTYPE_DE, avatarHtml, esc, fskBadge, metaLine, posterHtml, primaryUniverse, upcoming } from '../labels';
import { prerequisites, type Scope } from '../paths';
import { isSeen } from '../store';
import type { AppData, Relation, Title } from '../types';

export interface DetailCtx { spoilers: boolean; revealed: Set<string>; scope: Scope }

const dot = (color: string) => `<span class="dot" aria-hidden="true" style="background:${esc(color)}"></span>`;
const hidden = (r: Relation, c: DetailCtx) => r.spoiler && !c.spoilers && !c.revealed.has(r.id);
const spoilerBtn = (r: Relation) =>
  `<button class="spoiler-btn" data-action="reveal" data-arg="${esc(r.id)}">Spoiler aufdecken</button>`;

function extLinks(data: AppData, t: Title): string {
  const l = data.links[t.id];
  // data links are rendered as href: only https, anything else (javascript:, http:) falls back to the search
  const https = (u: string | null | undefined) => (u && /^https:\/\//i.test(u) ? u : null);
  const trailerUrl = https(l?.trailer_url);
  const trailer = trailerUrl ?? `https://www.youtube.com/results?search_query=${encodeURIComponent(`${t.title_de} Trailer Deutsch`)}`;
  const imdb = https(l?.imdb_url) ?? `https://www.imdb.com/find/?q=${encodeURIComponent(t.title_original || t.title_de)}`;
  const lang = trailerUrl && l?.trailer_lang === 'en' ? 'EN' : 'DE';
  return `<div class="ext-links">
    <a class="btn" href="${esc(trailer)}" target="_blank" rel="noopener">▶ Trailer (${lang})</a>
    <a class="btn" href="${esc(imdb)}" target="_blank" rel="noopener">IMDb ↗</a></div>`;
}

export const seenToggleHtml = (t: Title, full = true) => {
  if (upcoming(t)) return ''; // nothing to mark before release
  const id = t.id;
  const on = isSeen(id);
  return `<button class="seen-toggle${on ? ' on' : ''}${full ? ' full' : ''}" aria-pressed="${on}" data-action="toggle-seen" data-arg="${esc(id)}">✓ ${on ? 'Gesehen' : 'Als gesehen markieren'}</button>`;
};

function stepper(data: AppData, t: Title, c: DetailCtx): string {
  const { all, must } = prerequisites(data.relations, data.byId, t.id);
  if (!all.length) return `<div><h3>Vorher schauen</h3><p class="muted small">Keine Vorgänger erfasst.</p></div>`;
  const show = c.scope === 'must' ? must : all;
  const items = show.map((r, i) => {
    const p = data.byId.get(r.from)!;
    const done = isSeen(p.id);
    if (hidden(r, c)) return `<li class="step"><span class="step-num">${i + 1}</span><div class="step-body">${spoilerBtn(r)}</div></li>`;
    const why = `<span class="muted small">${metaLine(p)} · ${RTYPE_DE[r.type]} · ${MECH_DE[r.mechanism] ?? r.mechanism}</span>`;
    return `<li class="step${done ? ' done' : ''}">
      ${upcoming(p) ? `<span class="step-num">${i + 1}</span>` : `<button class="step-num" aria-pressed="${done}" aria-label="${esc(p.title_de)}: ${done ? 'gesehen, Haken entfernen' : 'als gesehen markieren'}" data-action="toggle-seen" data-arg="${esc(p.id)}">${done ? '✓' : i + 1}</button>`}
      <div class="step-body"><span class="step-title">${dot(data.universeById.get(primaryUniverse(p))!.color)}<a href="#/titel/${esc(p.id)}">${esc(p.title_de)}</a>${done ? '<span class="seen-chip">✓ gesehen</span>' : ''}</span>${why}</div></li>`;
  }).join('');
  const nSeen = show.filter((r) => isSeen(r.from)).length;
  const seg = (k: Scope, label: string) =>
    `<button aria-pressed="${c.scope === k}" class="${c.scope === k ? 'on' : ''}" data-action="scope" data-arg="${k}">${label}</button>`;
  return `<div class="prereq">
    <div class="row-between"><h3>Vorher schauen</h3><span class="muted small">${nSeen} von ${show.length} gesehen</span></div>
    <div class="segmented" role="group" aria-label="Umfang">${seg('must', `Nur Pflicht · ${must.length}`)}${seg('all', `Mit Empfehlungen · ${all.length}`)}</div>
    ${show.length ? `<ol class="steps">${items}</ol>` : '<p class="muted small">Keine Pflicht-Vorgänger.</p>'}</div>`;
}

function outgoing(data: AppData, t: Title, c: DetailCtx): string {
  const outs = data.relations.filter((r) => r.from === t.id).sort((a, b) => data.byId.get(a.to)!.order - data.byId.get(b.to)!.order);
  if (!outs.length) return '';
  return `<div><h3>Geht weiter in</h3><ul class="rel-list">${outs.map((r) => {
    const o = data.byId.get(r.to)!;
    const must = r.strength === 'essential';
    const badge = `<span class="badge${must ? ' must' : ''}">${must ? 'Pflicht' : 'Hilfreich'}</span>`;
    if (hidden(r, c)) return `<li><span class="rel-body"><span class="rel-meta">${badge}${spoilerBtn(r)}</span></span></li>`;
    const why = `<span>${RTYPE_DE[r.type]} · ${MECH_DE[r.mechanism] ?? r.mechanism}</span>`;
    return `<li>${dot(data.universeById.get(primaryUniverse(o))!.color)}<span class="rel-body"><a href="#/titel/${esc(o.id)}">${esc(o.title_de)}</a>
      <span class="rel-meta">${badge}${why}</span></span></li>`;
  }).join('')}</ul></div>`;
}

function characters(data: AppData, t: Title): string {
  const apps = data.charApps.filter((a) => a.title === t.id && data.characterById.has(a.character));
  if (!apps.length) return '';
  return `<div><h3>Figuren in diesem Titel</h3><div class="chips">${apps.map((a) =>
{
    const ch = data.characterById.get(a.character)!; // name + actor: several Peter Parkers exist
    return `<a class="chip" href="#/figuren?c=${encodeURIComponent(a.character)}"${data.profiles?.[a.character] ? ` title="${esc(data.profiles[a.character].abilities)}"` : ''}>${data.charImages[a.character]?.image_url ? avatarHtml(data.charImages[a.character], ch.name, 'avatar-sm') : ''}${esc(ch.name)}${ch.actor ? ` (${esc(ch.actor)})` : ''}</a>`;
  }).join('')}</div></div>`;
}

/** Detail content shared by the desktop side panel and the mobile full page. */
export function detailHtml(data: AppData, t: Title, c: DetailCtx, mobile: boolean): string {
  const apps = t.appearances.map((a) =>
    `<li>${dot(data.universeById.get(a.universe)!.color)}<strong>${esc(data.universeById.get(a.universe)!.label)}</strong> <span class="muted">${ROLE_DE[a.role]}${a.certainty !== 'confirmed' ? ' ?' : ''}</span></li>`).join('');
  const m = data.media[t.id];
  const head = mobile
    ? `<a class="btn back" href="#/">‹ Zeitleiste</a>${posterHtml(m, t, 'poster-lg')}
       <div class="overline">Nr. ${t.order}${t.multiverse_relevant ? ' · Multiversum-Knoten' : ''}</div><h1 class="detail-title" tabindex="-1">${esc(t.title_de)}</h1>`
    : `<div class="row-between"><div class="overline">Ausgewählt · Nr. ${t.order}</div>
       <a class="icon-btn" href="#/" aria-label="Details schließen">✕</a></div>
       ${posterHtml(m, t, 'poster-lg')}<h2 class="detail-title">${esc(t.title_de)}</h2>`;
  return `${head}
    <div class="muted small">${metaLine(t)} · ${esc(t.studio)}${m?.fsk != null ? ` ${fskBadge(m)}` : ''}<br>Spielt: ${esc(t.setting.label)}${t.title_original !== t.title_de ? `<br>Original: ${esc(t.title_original)}` : ''}</div>
    <ul class="apps">${apps}</ul>
    ${t.note ? `<div class="note">${esc(t.note)}</div>` : ''}
    ${extLinks(data, t)}
    ${seenToggleHtml(t)}
    ${stepper(data, t, c)}
    <a class="btn primary" href="#/pfad/${esc(t.id)}">Ganzen Pfad als Diagramm</a>
    ${outgoing(data, t, c)}
    ${characters(data, t)}`;
}
