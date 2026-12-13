import type { CharImage, Title, TitleMedia } from './types';

type LabelKind = 'type' | 'platform' | 'franchise';
// fallback when data/dc-multiverse.json has no meta.labels entry for an id
const FALLBACK: Record<LabelKind, Record<string, string>> = {
  type: { film: 'Film', series: 'Serie', short: 'Kurzfilm', animated_series: 'Animationsserie', special: 'Special' },
  platform: {
    cinema: 'Kino', the_cw: 'The CW', fox: 'FOX', cbs: 'CBS', abc: 'ABC', wb_network: 'The WB',
    max: 'HBO/Max', dc_universe: 'DC Universe', netflix: 'Netflix', tv_other: 'Sonstiges TV',
  },
  franchise: {},
};
let dataLabels: Record<string, unknown> = {};
/** Set from meta.labels when the data is built (data.ts). */
export const setLabels = (l: unknown) => { dataLabels = typeof l === 'object' && l !== null ? l as Record<string, unknown> : {}; };
/** German display name: meta.labels, then the built-in map, then the raw id. Plain text, escape before use in HTML. */
export function label(kind: LabelKind, id: string): string {
  const v = (dataLabels[kind] as Record<string, unknown> | undefined)?.[id];
  return typeof v === 'string' ? v : FALLBACK[kind][id] ?? id;
}
export const ROLE_DE = { primary: 'Hauptspur', secondary: 'Nebenspur', cameo: 'Cameo', reference: 'Verweis' } as const;
export const RTYPE_DE = { continuation: 'Fortsetzung', crossover: 'Crossover', reference: 'Verweis' } as const;
export const MECH_DE: Record<string, string> = {
  plot: 'Handlung', post_credit: 'Abspann', cameo: 'Cameo', dialogue: 'Dialog',
  archive_footage: 'Archivmaterial', re_release_scene: 'Zusatzszene', indirect: 'indirekt',
};

const deDate = (iso: string | null) => iso ? iso.split('-').reverse().join('.') : 'angekündigt';
export const upcoming = (t: Title) => t.status === 'upcoming';
/** HTML: plain meta text, plus a "Kinostart"/"Start" badge for titles not yet released. */
export const metaLine = (t: Title) => `${esc(label('type', t.type))} · ${t.release_year ?? 'o. J.'} · ${esc(label('platform', t.platform))}` +
  (upcoming(t) ? ` <span class="badge">${t.platform === 'cinema' ? 'Kinostart' : 'Start'} ${deDate(t.release_date)}</span>` : '');

export function primaryUniverse(t: Title): string {
  return (t.appearances.find((a) => a.role === 'primary') ?? t.appearances[0]).universe;
}

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

/** Compact FSK badge, empty when the rating is unknown. */
export const fskBadge = (m: TitleMedia | undefined) =>
  m?.fsk != null ? `<span class="fsk fsk-${m.fsk}" title="Altersfreigabe FSK ${m.fsk}">FSK ${m.fsk}</span>` : '';

// data-fallback: text for the placeholder that main.ts swaps in when the image fails to load
export const posterHtml = (m: TitleMedia | undefined, t: Title, cls = '') => m?.poster_url
  ? `<img class="poster ${cls}" src="${esc(m.poster_url)}" alt="Filmplakat: ${esc(t.title_de)}" width="120" height="180" loading="lazy" decoding="async" data-fallback="">`
  : '';

const initials = (name: string) =>
  name.split(/\s+/).map((w) => w.match(/[\p{L}\p{N}]/u)?.[0] ?? '').join('').slice(0, 2).toUpperCase();

/** Round character image; initials placeholder when there is none. */
export const avatarHtml = (img: CharImage | undefined, name: string, cls: string) => img?.image_url
  ? `<img class="avatar ${cls}" src="${esc(img.image_url)}" alt="${esc(name)}" loading="lazy" decoding="async" referrerpolicy="origin" data-fallback="${esc(initials(name))}">`
  : `<span class="avatar ${cls} ph" aria-hidden="true">${esc(initials(name))}</span>`;
