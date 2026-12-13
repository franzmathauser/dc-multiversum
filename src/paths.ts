import type { Relation, Title } from './types';

export type Scope = 'must' | 'all';

/** Relations the reader may see: spoiler relations only when "Spoiler zeigen" is on. */
export const spoilerSafe = <R extends Relation>(relations: R[], spoilers: boolean) => relations.filter((r) => spoilers || !r.spoiler);

/** Incoming relations of a title, one per predecessor (essential wins), sorted by watch order. */
export function prerequisites(relations: Relation[], byId: Map<string, Title>, tid: string) {
  const best = new Map<string, Relation>();
  for (const r of relations) {
    if (r.to !== tid) continue;
    const prev = best.get(r.from);
    if (!prev || (prev.strength !== 'essential' && r.strength === 'essential')) best.set(r.from, r);
  }
  const all = [...best.values()].sort((a, b) => byId.get(a.from)!.order - byId.get(b.from)!.order);
  return { all, must: all.filter((r) => r.strength === 'essential') };
}

export interface PathDag {
  /** title id -> column; 0 = target, higher = further back. Longest-path layering, so every edge points to a lower column. */
  column: Map<string, number>;
  edges: Relation[];
}

/** Backward dependency DAG of `target`: titles within `maxDepth` hops (shortest distance), over relations in scope. */
export function pathDag(relations: Relation[], target: string, scope: Scope, maxDepth = Infinity): PathDag {
  const inScope = relations.filter((r) => scope === 'all' || r.strength === 'essential');
  const incoming = new Map<string, Relation[]>();
  for (const r of inScope) incoming.set(r.to, [...(incoming.get(r.to) ?? []), r]);

  const dist = new Map([[target, 0]]);
  const queue = [target];
  while (queue.length) {
    const id = queue.shift()!;
    const d = dist.get(id)!;
    if (d >= maxDepth) continue;
    for (const r of incoming.get(id) ?? []) {
      if (!dist.has(r.from)) { dist.set(r.from, d + 1); queue.push(r.from); }
    }
  }
  const edges = inScope.filter((r) => dist.has(r.from) && dist.has(r.to));

  const column = new Map<string, number>();
  const col = (id: string): number => {
    if (column.has(id)) return column.get(id)!;
    const outs = edges.filter((r) => r.from === id);
    const c = outs.length ? 1 + Math.max(...outs.map((r) => col(r.to))) : 0;
    column.set(id, c);
    return c;
  };
  dist.forEach((_, id) => col(id));
  return { column, edges };
}
