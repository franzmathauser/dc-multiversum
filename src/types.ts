// Shared data contract. Source: data/*.json (see data/DATENMODELL.md).
export type Role = 'primary' | 'secondary' | 'cameo' | 'reference';
export type RelationType = 'continuation' | 'crossover' | 'reference';

export interface Appearance { universe: string; role: Role; certainty: string; note?: string }
export interface Title {
  id: string; order: number; section: number; title_de: string; title_original: string;
  type: 'film' | 'series' | 'short' | 'animated_series' | 'special';
  franchise: string; studio: string; platform: string;
  release_year: number | null; release_date: string | null; status: 'released' | 'upcoming';
  setting: { label: string; year_from: number | null; year_to: number | null };
  appearances: Appearance[]; note: string | null; multiverse_relevant: boolean;
}
export interface Universe {
  id: string; label: string; description: string; color: string; kind: string;
  branch: { from_universe: string; at_title: string; event: string } | null; ends_at?: string | null;
}
export interface Section { id: number; title: string; description: string }
export interface Relation {
  id: string; type: RelationType; from: string; to: string; from_universe?: string | null; to_universe?: string | null;
  mechanism: string; strength: 'essential' | 'helpful'; spoiler: boolean; characters?: string[];
  description?: string; certainty: string;
}
/** Output of filterGraph (data/multiverse-filter.js) */
export interface ViewRelation extends Relation { derived: boolean; via: string[] }

export interface Character {
  id: string; name: string; alias?: string | null; actor?: string | null;
  alignment: 'hero' | 'villain' | 'antihero'; home_universe: string | null;
}
export interface CharacterAppearance { character: string; title: string; role: 'lead' | 'supporting' | 'cameo'; certainty: string }
export interface TitleLinks {
  imdb_id: string | null; imdb_url: string | null; trailer_url: string | null;
  trailer_lang: 'de' | 'en' | null; verified?: boolean; note?: string | null;
}

export type Fsk = 0 | 6 | 12 | 16 | 18;
/** data/media-*.json: URLs are null unless https on the allowed host (checked in data.ts) */
export interface TitleMedia {
  tmdb_id: number | null; poster_url: string | null; poster_lang?: 'de' | 'en' | null;
  fsk: Fsk | null; fsk_source?: string | null; note?: string | null;
}
/** data/character-images-*.json */
export interface CharImage { image_url: string | null; page_url: string | null; wiki?: string | null; note?: string | null }

/** data/character-profiles-*.json (only abilities/weaknesses are kept) */
export interface CharProfile { abilities: string; weaknesses: string | null }

export interface AppData {
  sections: Section[]; universes: Universe[]; titles: Title[]; relations: Relation[];
  characters: Character[]; charApps: CharacterAppearance[];
  /** keyed by title id; may be empty while research is incomplete */
  links: Record<string, TitleLinks>;
  media: Record<string, TitleMedia>;
  charImages: Record<string, CharImage>;
  profiles: Record<string, CharProfile>;
  byId: Map<string, Title>;
  universeById: Map<string, Universe>;
  characterById: Map<string, Character>;
}
