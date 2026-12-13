import type { Relation, Title, Universe, ViewRelation } from '../src/types';

export interface FilterOptions {
  relationTypes?: Relation['type'][];
  contract?: boolean;
  maxHops?: number;
  trackRoles?: string[];
}
export interface FilteredGraph {
  titles: Title[];
  relations: ViewRelation[];
  universes: (Universe & { visible: boolean })[];
  tracks: Record<string, string[]>;
}
export function filterGraph(
  data: { titles: Title[]; relations: Relation[]; universes: Universe[] },
  predicate?: (t: Title) => boolean,
  options?: FilterOptions,
): FilteredGraph;
