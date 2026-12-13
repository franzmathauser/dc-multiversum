import { setLabels } from './labels';
import type { AppData, CharImage, CharProfile, Character, CharacterAppearance, Fsk, Relation, Section, Title, TitleLinks, TitleMedia, Universe } from './types';

interface MainFile { meta?: { labels?: unknown }; sections: Section[]; universes: Universe[]; titles: Title[]; relations: Relation[] }
interface CharactersFile { characters?: Character[]; appearances?: CharacterAppearance[] }

/** Merges all optional files matching `re` (sorted by name, later keys win). */
function mergeFiles<T>(files: Record<string, unknown>, re: RegExp): Record<string, T> {
  const out: Record<string, T> = {};
  for (const name of Object.keys(files).filter((n) => re.test(n)).sort()) Object.assign(out, files[name] ?? {});
  return out;
}

/** Data URLs end up in src/href: only https on the expected host, anything else becomes null. */
export function safeUrl(u: unknown, host: (h: string) => boolean): string | null {
  if (typeof u !== 'string') return null;
  try {
    const x = new URL(u);
    return x.protocol === 'https:' && host(x.hostname) ? x.href : null;
  } catch {
    return null;
  }
}

const FSK = new Set<unknown>([0, 6, 12, 16, 18]);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** files: JSON contents keyed by file name (e.g. "links-a.json"). Optional files may be missing or empty. */
export function buildAppData(files: Record<string, unknown>): AppData {
  const main = files['dc-multiverse.json'] as MainFile | undefined;
  if (!main?.titles) throw new Error('data/dc-multiverse.json fehlt');
  setLabels(main.meta?.labels);
  const chars = (files['characters.json'] ?? {}) as CharactersFile;
  const links = mergeFiles<TitleLinks>(files, /^links-.*\.json$/);
  const media: Record<string, TitleMedia> = {};
  for (const [id, m] of Object.entries(mergeFiles<unknown>(files, /^media-.*\.json$/))) {
    if (!isObj(m)) continue;
    media[id] = {
      tmdb_id: typeof m.tmdb_id === 'number' ? m.tmdb_id : null,
      poster_url: safeUrl(m.poster_url, (h) => h === 'image.tmdb.org'),
      poster_lang: m.poster_lang === 'de' || m.poster_lang === 'en' ? m.poster_lang : null,
      fsk: FSK.has(m.fsk) ? (m.fsk as Fsk) : null,
      fsk_source: typeof m.fsk_source === 'string' ? m.fsk_source : null,
      note: typeof m.note === 'string' ? m.note : null,
    };
  }
  const charImages: Record<string, CharImage> = {};
  for (const [id, c] of Object.entries(mergeFiles<unknown>(files, /^character-images-.*\.json$/))) {
    if (!isObj(c)) continue;
    charImages[id] = {
      image_url: safeUrl(c.image_url, (h) => h === 'static.wikia.nocookie.net'),
      page_url: safeUrl(c.page_url, (h) => h.endsWith('.fandom.com')),
      wiki: typeof c.wiki === 'string' ? c.wiki : null,
      note: typeof c.note === 'string' ? c.note : null,
    };
  }
  const profiles: Record<string, CharProfile> = {};
  const cap = (v: string) => v.trim().slice(0, 400);
  for (const [id, p] of Object.entries(mergeFiles<unknown>(files, /^character-profiles-.*\.json$/))) {
    if (!isObj(p) || typeof p.abilities !== 'string' || !p.abilities.trim()) continue;
    const w = typeof p.weaknesses === 'string' ? cap(p.weaknesses) : '';
    profiles[id] = { abilities: cap(p.abilities), weaknesses: w || null };
  }
  const titles = [...main.titles].sort((a, b) => a.order - b.order);
  // a character without a name (alias-only villains) would break sorting and initials: fall back to alias, then id
  const characters = (chars.characters ?? []).map((c) => (typeof c.name === 'string' && c.name.trim() ? c : { ...c, name: c.alias || c.id }));
  return {
    sections: main.sections,
    universes: main.universes,
    titles,
    relations: main.relations,
    characters,
    charApps: chars.appearances ?? [],
    links,
    media,
    charImages,
    profiles,
    byId: new Map(titles.map((t) => [t.id, t])),
    universeById: new Map(main.universes.map((u) => [u.id, u])),
    characterById: new Map(characters.map((c) => [c.id, c])),
  };
}

export function loadAppData(): AppData {
  // eager glob: files that do not exist yet simply are not in the map, so the build never breaks on them
  const mods = import.meta.glob<{ default: unknown }>('../data/*.json', { eager: true });
  const files: Record<string, unknown> = {};
  for (const [path, mod] of Object.entries(mods)) files[path.split('/').pop()!] = mod.default;
  return buildAppData(files);
}
