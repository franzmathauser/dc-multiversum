import { defaultFilters, type Filters } from './filters';
import type { Scope } from './paths';
import type { AppData } from './types';

/** UI state kept in memory only; "gesehen" lives in store.ts. */
export interface AppState {
  filters: Filters;
  query: string;
  revealed: Set<string>;
  scope: Scope;
  pathScope: Scope;
  pathDepth: number;
  sheet: string | null;
  filterSheet: boolean;
}

export const initialState = (data: AppData): AppState => ({
  filters: defaultFilters(data), query: '', revealed: new Set(), scope: 'must',
  pathScope: 'must', pathDepth: Infinity, sheet: null, filterSheet: false,
});
