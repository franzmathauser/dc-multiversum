import '@fontsource/bebas-neue';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import './styles.css';
import { loadAppData } from './data';
import { defaultFilters, toggleIn } from './filters';
import { initialState } from './state';
import { onSeenChange, toggleSeen } from './store';
import type { RelationType, Title } from './types';
import { renderCharacters } from './views/characters';
import { detailHtml } from './views/detail';
import { pathOverlayHtml } from './views/path';
import { timelineHtml } from './views/timeline';

const data = loadAppData();
const state = initialState(data);
const view = document.getElementById('view')!;
const overlay = document.getElementById('overlay')!;
const search = document.getElementById('search') as HTMLInputElement;
const mq = matchMedia('(max-width: 899px)');
const topbar = document.querySelector<HTMLElement>('.topbar')!;
const footer = document.querySelector<HTMLElement>('.footer')!;
const skip = document.querySelector<HTMLElement>('.skip-link')!;
const SCROLLERS = ['.filters', '.detail', '.sheet', '.path-dialog'];
let wasModal = false;
let lastId: string | undefined; // title the user last looked at, to put focus back on its row
let pathFromSheet = false; // mobile: path dialog was opened from the bottom sheet, not the detail page
let reopenSheet: string | null = null;
let keyNav = false; // selection was moved with the arrow keys: scroll the new row into view

type Route = { name: 'timeline' | 'titel' | 'pfad' | 'figuren'; id?: string };
function route(): Route {
  const [, name, id] = location.hash.split('?')[0].split('/');
  if (name === 'figuren') return { name };
  if ((name === 'titel' || name === 'pfad') && id && data.byId.has(decodeURIComponent(id))) return { name, id: decodeURIComponent(id) };
  return { name: 'timeline' };
}

function render(routeChanged = false) {
  const r = route();
  const mobile = mq.matches;
  // re-rendering replaces the DOM; remember which control had focus so keyboard users keep their place
  const a = document.activeElement as HTMLElement | null;
  const focusKey = a?.dataset.action ? [a.dataset.action, a.dataset.arg ?? ''] : null;

  document.querySelectorAll<HTMLElement>('[data-nav]').forEach((el) => {
    const on = el.dataset.nav === (r.name === 'figuren' ? 'figuren' : 'timeline');
    el.classList.toggle('active', on);
    on ? el.setAttribute('aria-current', 'page') : el.removeAttribute('aria-current');
  });
  document.body.dataset.route = r.name;

  if (r.name === 'figuren') {
    overlay.innerHTML = '';
    setModal(null);
    renderCharacters(view, data);
    return;
  }
  // innerHTML resets scroll of inner panels; keep it unless the content is a different title now
  const keep = routeChanged ? ['.filters'] : SCROLLERS;
  const scroll = keep.map((sel) => document.querySelector(sel)?.scrollTop ?? 0);
  const ctx = { spoilers: state.filters.spoilers, revealed: state.revealed, scope: state.scope };
  view.innerHTML = mobile && r.name === 'titel'
    ? `<article class="mobile-detail">${detailHtml(data, data.byId.get(r.id!)!, ctx, true)}</article>`
    : timelineHtml(data, state, r.id, mobile);
  overlay.innerHTML = r.name === 'pfad'
    ? pathOverlayHtml(data, data.byId.get(r.id!)!, { scope: state.pathScope, depth: state.pathDepth, spoilers: state.filters.spoilers })
    : '';
  keep.forEach((sel, i) => { const el = document.querySelector(sel); if (el) el.scrollTop = scroll[i]; });

  const dialog = overlay.querySelector<HTMLElement>('.path-dialog') ?? (mobile ? view.querySelector<HTMLElement>('.sheet') : null);
  const opened = !!dialog && !wasModal, closed = !dialog && wasModal;
  setModal(dialog);
  if (r.id || state.sheet) lastId = r.id ?? state.sheet!;

  if (focusKey) {
    const sel = `[data-action="${CSS.escape(focusKey[0])}"]` + (focusKey[1] ? `[data-arg="${CSS.escape(focusKey[1])}"]` : '');
    (overlay.querySelector<HTMLElement>(sel) ?? view.querySelector<HTMLElement>(sel))?.focus();
  }
  if (dialog && (opened || !dialog.contains(document.activeElement))) {
    dialog.querySelector<HTMLElement>('button[data-action^="close-"]')?.focus({ preventScroll: true });
  } else if (!dialog && (routeChanged || closed) && (!document.activeElement || document.activeElement === document.body)) {
    // the focused link/row was replaced: put keyboard users back where they were
    const to = mobile && r.name === 'titel' ? view.querySelector<HTMLElement>('.detail-title')
      : lastId ? view.querySelector<HTMLElement>(`[data-row="${CSS.escape(lastId)}"]`) : null;
    to?.focus({ preventScroll: true });
  }
}

/** Modal open: everything behind it is inert and the page does not scroll. */
function setModal(dialog: HTMLElement | null) {
  const pathOpen = !!dialog && overlay.contains(dialog);
  view.inert = pathOpen;
  topbar.inert = footer.inert = skip.inert = !!dialog;
  // bottom sheets live inside #view, so inert their siblings instead
  if (dialog && !pathOpen) dialog.parentElement!.querySelectorAll<HTMLElement>(':scope > :not(.sheet, .scrim)').forEach((el) => { el.inert = true; });
  document.body.style.overflow = dialog ? 'hidden' : '';
  wasModal = !!dialog;
}

const f = () => state.filters;
const actions: Record<string, (arg: string) => void> = {
  'toggle-seen': (id) => toggleSeen(id), // re-render via onSeenChange
  'seen-filter': (v) => { f().seen = v as typeof state.filters.seen; },
  type: (v) => toggleIn(f().types, v as Title['type']),
  platform: (v) => toggleIn(f().platforms, v as Title['platform']),
  universe: (v) => toggleIn(f().universes, v),
  reltype: (v) => toggleIn(f().relTypes, v as RelationType),
  contract: () => { f().contract = !f().contract; },
  spoilers: () => { f().spoilers = !f().spoilers; },
  multiverse: () => { f().multiverseOnly = !f().multiverseOnly; },
  'max-fsk': (v) => { f().maxFsk = v ? Number(v) : null; },
  'only-films': () => {
    const only = f().types.size === 1 && f().types.has('film');
    f().types = only ? defaultFilters(data).types : new Set(['film']);
  },
  reset: () => { state.filters = defaultFilters(data); state.query = search.value = ''; },
  reveal: (id) => state.revealed.add(id),
  scope: (v) => { state.scope = v as typeof state.scope; },
  'path-scope': (v) => { state.pathScope = v as typeof state.pathScope; },
  'path-depth': (v) => { state.pathDepth = v === 'all' ? Infinity : Number(v); },
  'close-path': () => closePath(),
  'close-sheet': () => { state.sheet = null; },
  'open-filters': () => {
    state.filterSheet = true; // the sheet lives on the timeline, so jump there first
    if (route().name !== 'timeline') location.hash = '#/';
  },
  'close-filters': () => { state.filterSheet = false; },
};

// replace, not push: closing must not add a history entry (Back would reopen the dialog)
function closePath() {
  const id = route().id!;
  if (mq.matches && pathFromSheet) { reopenSheet = id; location.replace('#/'); }
  else location.replace(`#/titel/${encodeURIComponent(id)}`);
}

document.addEventListener('click', (e) => {
  const target = e.target as HTMLElement;
  if (target.closest('.skip-link')) { e.preventDefault(); view.focus(); return; } // href="#view" would hit the router
  const row = target.closest<HTMLElement>('[data-row]');
  if (row && mq.matches) {
    e.preventDefault(); // mobile: a tap opens the bottom sheet, "Details" leads to the full page
    state.sheet = row.dataset.row!;
    render();
    return;
  }
  const el = target.closest<HTMLElement>('[data-action]');
  const fn = el && actions[el.dataset.action!];
  if (!fn) return;
  e.preventDefault();
  fn(el.dataset.arg ?? '');
  if (el.dataset.action !== 'toggle-seen' && el.dataset.action !== 'close-path') render();
});

// one capture listener for every data image (error does not bubble): a broken poster/avatar becomes a placeholder box
document.addEventListener('error', (e) => {
  const img = e.target;
  if (!(img instanceof HTMLImageElement) || img.dataset.fallback === undefined) return;
  const ph = document.createElement('span');
  ph.className = `${img.className} ph`;
  ph.textContent = img.dataset.fallback;
  if (img.alt) { ph.setAttribute('role', 'img'); ph.setAttribute('aria-label', img.alt); }
  img.replaceWith(ph);
}, true);

document.addEventListener('change', (e) => {
  const el = e.target as HTMLSelectElement;
  if (el.dataset.change === 'character') { f().character = el.value; render(); }
});

document.addEventListener('keydown', (e) => {
  if (e.key === '/') return focusSearch(e);
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') return stepTitle(e);
  if (e.key !== 'Escape') return;
  if (route().name === 'pfad') closePath();
  else if (state.sheet || state.filterSheet) { state.sheet = null; state.filterSheet = false; render(); }
});

/** "/" jumps to the search of the current page (top bar, or the Figuren page's own field) with its text selected. */
function focusSearch(e: KeyboardEvent) {
  if (e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest('input, select, textarea, [contenteditable]')) return;
  if (route().name === 'pfad' || state.sheet || state.filterSheet) return; // dialogs keep the background inert
  const field = route().name === 'figuren' ? view.querySelector<HTMLInputElement>('#ch-q') : search;
  if (!field) return;
  e.preventDefault();
  field.focus();
  field.select();
}

// Clicking into a search field selects its text, so a new search replaces the old one.
let selectOnMouseUp = false;
document.addEventListener('mousedown', (e) => {
  const el = e.target as HTMLElement;
  selectOnMouseUp = el.matches('input[type="search"]') && document.activeElement !== el;
});
document.addEventListener('mouseup', (e) => {
  if (!selectOnMouseUp) return;
  selectOnMouseUp = false;
  e.preventDefault(); // otherwise the click places the caret and drops the selection
  (e.target as HTMLInputElement).select?.();
});

/** Desktop shortcut: ↑/↓ move the selection through the visible timeline rows. */
function stepTitle(e: KeyboardEvent) {
  const r = route();
  if (mq.matches || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || (r.name !== 'timeline' && r.name !== 'titel')) return;
  if ((e.target as HTMLElement).closest('input, select, textarea, [contenteditable]')) return; // keep native arrow behaviour there
  const rows = [...view.querySelectorAll<HTMLElement>('[data-row]')];
  if (!rows.length) return;
  e.preventDefault();
  const down = e.key === 'ArrowDown';
  const i = rows.findIndex((el) => el.dataset.row === r.id);
  const next = rows[i < 0 ? (down ? 0 : rows.length - 1) : Math.min(rows.length - 1, Math.max(0, i + (down ? 1 : -1)))];
  if (next.dataset.row === r.id) return;
  lastId = next.dataset.row;
  keyNav = true;
  location.replace('#/titel/' + encodeURIComponent(next.dataset.row!)); // replace: arrow steps must not flood the history
}

search.addEventListener('input', () => {
  state.query = search.value;
  if (route().name !== 'timeline') location.hash = '#/'; // results only show on the timeline
  else render();
});

window.addEventListener('hashchange', (e) => {
  state.sheet = reopenSheet;
  reopenSheet = null;
  if (route().name === 'pfad') pathFromSheet = !new URL(e.oldURL).hash.startsWith('#/titel/');
  render(true);
  if (keyNav) {
    keyNav = false;
    const row = view.querySelector<HTMLElement>(`[data-row="${CSS.escape(lastId ?? '')}"]`);
    row?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: 'nearest' });
  }
  const r = route();
  if (r.name === 'figuren' || (mq.matches && r.name === 'titel')) window.scrollTo(0, 0);
});
mq.addEventListener('change', () => route().name !== 'figuren' && render());
onSeenChange(() => route().name !== 'figuren' && render());
render();
