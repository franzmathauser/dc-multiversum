import './characters.css';
import type { AppData, Character, CharacterAppearance, Title } from '../types';
import { isSeen, onSeenChange } from '../store';
import { avatarHtml } from '../labels';

type Align = Character['alignment'];
type AlignFilter = 'all' | Align;

const ALIGN_LABEL: Record<Align, string> = { hero: 'Held', villain: 'Schurke', antihero: 'Antiheld' };
const ROLE_LABEL: Record<CharacterAppearance['role'], string> = { lead: 'Hauptrolle', supporting: 'Nebenrolle', cameo: 'Cameo' };
const FILTERS: [AlignFilter, string][] = [['all', 'Alle'], ['hero', 'Helden'], ['villain', 'Schurken'], ['antihero', 'Antihelden']];
const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', '#'];

interface Entry {
  c: Character;
  display: string;
  key: string;
  letter: string;
  haystack: string;
  apps: { app: CharacterAppearance; title: Title }[];
}

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]!);
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function buildEntries(data: AppData): Entry[] {
  const appsByChar = new Map<string, Entry['apps']>();
  for (const app of data.charApps ?? []) {
    const title = data.byId.get(app.title);
    if (!title) continue; // stale reference: skip rather than render a dead link
    const list = appsByChar.get(app.character) ?? [];
    list.push({ app, title });
    appsByChar.set(app.character, list);
  }
  return (data.characters ?? [])
    .map((c) => {
      const display = c.alias && c.alias !== c.name ? `${c.alias} · ${c.name}` : c.name;
      const key = display.replace(/^[^\p{L}\p{N}]+/u, ''); // '"Ned"' sorts under N, not before A
      const first = fold(key).charAt(0).toUpperCase();
      return {
        c,
        display,
        key,
        letter: /[A-Z]/.test(first) ? first : '#',
        haystack: fold([c.name, c.alias, c.actor, data.profiles?.[c.id]?.abilities].filter(Boolean).join(' ')),
        apps: (appsByChar.get(c.id) ?? []).sort((a, b) => a.title.order - b.title.order),
      };
    })
    .sort((a, b) => a.key.localeCompare(b.key, 'de'));
}

let offSeen: (() => void) | undefined; // one listener at a time, however often the view is opened

export function renderCharacters(root: HTMLElement, data: AppData): void {
  offSeen?.();
  offSeen = undefined;
  const entries = buildEntries(data);
  const state = { q: '', align: 'all' as AlignFilter, seenOnly: false };

  root.innerHTML = `
    <div class="ch-page">
      <header class="ch-head">
        <div class="ch-intro">
          <p class="ch-overline">Figuren · A bis Z</p>
          <h1 class="ch-h1">Wer spielt wo mit?</h1>
          <p class="ch-lead" aria-live="polite"></p>
        </div>
        <div class="ch-search">
          <label for="ch-q" class="ch-search-label">Figur, Darsteller oder Fähigkeit suchen</label>
          <input id="ch-q" class="ch-input" type="search" placeholder="Figur, Darsteller oder Fähigkeit …" autocomplete="off">
        </div>
      </header>
      <div class="ch-filters" role="group" aria-label="Filter">
        ${FILTERS.map(([k, l]) => `<button type="button" class="ch-chip" data-align="${k}" aria-pressed="${k === 'all'}">${l}</button>`).join('')}
        <span class="ch-gap" aria-hidden="true"></span>
        <button type="button" class="ch-chip" data-seen aria-pressed="false">Nur gesehene Titel</button>
      </div>
      <nav class="ch-index" aria-label="Alphabet"></nav>
      <div class="ch-list"></div>
    </div>`;

  const page = root.querySelector<HTMLElement>('.ch-page')!;
  const lead = page.querySelector<HTMLElement>('.ch-lead')!;
  const index = page.querySelector<HTMLElement>('.ch-index')!;
  const list = page.querySelector<HTMLElement>('.ch-list')!;
  const input = page.querySelector<HTMLInputElement>('#ch-q')!;

  if (!entries.length) {
    lead.textContent = 'Ein Klick auf einen Titel öffnet ihn in der Zeitleiste.';
    page.querySelector('.ch-filters')!.remove();
    page.querySelector('.ch-search')!.remove();
    index.remove();
    list.innerHTML = `<div class="ch-empty"><h2 class="ch-empty-h">Figurenliste wird noch ergänzt</h2><p>Die Recherche zu den Figuren läuft noch. Schau bald wieder vorbei.</p></div>`;
    return;
  }

  const card = (e: Entry, apps: Entry['apps']) => {
    const u = e.c.home_universe ? data.universeById.get(e.c.home_universe) : undefined;
    const img = data.charImages[e.c.id];
    const prof = data.profiles?.[e.c.id];
    const chips = apps
      .map(({ app, title }) => {
        const main = title.appearances.find((a) => a.role === 'primary') ?? title.appearances[0];
        const uni = data.universeById.get(main?.universe ?? '');
        const seen = isSeen(title.id);
        return `<li><a class="ch-tchip" href="#/titel/${encodeURIComponent(title.id)}">
          <span class="ch-dot" style="background:${esc(uni?.color ?? 'var(--faint)')}" aria-hidden="true"></span>
          <span class="ch-ord">${esc(title.order)}</span>
          <span class="ch-tname">${esc(title.title_de)}</span>
          <span class="ch-role">${ROLE_LABEL[app.role] ?? esc(app.role)}</span>
          ${app.certainty === 'announced' ? '<span class="ch-ann">angekündigt</span>' : ''}
          ${seen ? '<span class="ch-check" aria-hidden="true">✓</span><span class="ch-sr">gesehen</span>' : ''}
        </a></li>`;
      })
      .join('');
    return `<li class="ch-card" id="ch-${esc(e.c.id)}" tabindex="-1">
      <div class="ch-card-top">
        ${avatarHtml(img, e.c.name, 'ch-portrait')}
        <div class="ch-info">
          <h3 class="ch-name">${esc(e.display)}</h3>
          ${e.c.actor ? `<span class="ch-actor">${esc(e.c.actor)}</span>` : ''}
          <div class="ch-meta">
            <span class="ch-badge ch-badge--${esc(e.c.alignment)}">${ALIGN_LABEL[e.c.alignment] ?? esc(e.c.alignment)}</span>
            ${u ? `<span class="ch-home"><span class="ch-dot" style="background:${esc(u.color)}" aria-hidden="true"></span>${esc(u.label)}</span>` : ''}
          </div>
          <div class="ch-meta">
            <span class="ch-count">${apps.length} Titel</span>
            ${img?.page_url ? `<a class="ch-wiki" href="${esc(img.page_url)}" target="_blank" rel="noopener" aria-label="${esc(e.c.name)} im Fandom-Wiki (neues Fenster)">Wiki ↗</a>` : ''}
          </div>
        </div>
      </div>
      ${prof ? `<div class="ch-profile">
        <p class="ch-prof"><span class="ch-prof-label">Fähigkeiten</span>${esc(prof.abilities)}</p>
        ${prof.weaknesses ? `<p class="ch-prof"><span class="ch-prof-label">Schwächen</span>${esc(prof.weaknesses)}</p>` : ''}
      </div>` : ''}
      ${chips ? `<ul class="ch-titles" aria-label="Titel">${chips}</ul>` : ''}
    </li>`;
  };

  function render() {
    const q = fold(state.q.trim());
    const groups = new Map<string, string[]>();
    let n = 0;
    for (const e of entries) {
      if (state.align !== 'all' && e.c.alignment !== state.align) continue;
      if (q && !e.haystack.includes(q)) continue;
      const apps = state.seenOnly ? e.apps.filter((a) => isSeen(a.title.id)) : e.apps;
      if (state.seenOnly && !apps.length) continue;
      n++;
      const g = groups.get(e.letter) ?? [];
      g.push(card(e, apps));
      groups.set(e.letter, g);
    }
    const filtered = q || state.align !== 'all' || state.seenOnly;
    lead.textContent = `${filtered ? `${n} von ${entries.length}` : n} Figuren, alphabetisch. Ein Klick auf einen Titel öffnet ihn in der Zeitleiste.`;
    index.innerHTML = LETTERS.filter((l) => l !== '#' || groups.has('#'))
      .map((l) =>
        groups.has(l)
          ? `<button type="button" class="ch-letter" data-letter="${l}" aria-label="Buchstabe ${l}">${l}</button>`
          : `<span class="ch-letter ch-letter--off" aria-hidden="true">${l}</span>`,
      )
      .join('');
    list.innerHTML = n
      ? LETTERS.filter((l) => groups.has(l))
          .map((l) => [l, groups.get(l)!] as const)
          .map(([l, cards]) => `<section class="ch-group" id="ch-letter-${l === '#' ? 'other' : l}" aria-labelledby="ch-h-${l === '#' ? 'other' : l}">
            <h2 class="ch-letter-h" id="ch-h-${l === '#' ? 'other' : l}">${l}</h2>
            <ul class="ch-cards">${cards.join('')}</ul>
          </section>`)
          .join('')
      : `<p class="ch-none">Keine Figur passt zu deiner Auswahl.</p>`;
  }

  input.addEventListener('input', () => { state.q = input.value; render(); });
  page.querySelector('.ch-filters')!.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement).closest<HTMLButtonElement>('button.ch-chip');
    if (!btn) return;
    if (btn.dataset.align) {
      state.align = btn.dataset.align as AlignFilter;
      page.querySelectorAll<HTMLButtonElement>('[data-align]').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    } else {
      state.seenOnly = !state.seenOnly;
      btn.setAttribute('aria-pressed', String(state.seenOnly));
    }
    render();
  });
  // Letters are buttons, not href="#A": the hash is owned by the router.
  index.addEventListener('click', (ev) => {
    const l = (ev.target as HTMLElement).closest<HTMLElement>('[data-letter]')?.dataset.letter;
    if (!l) return;
    const h = list.querySelector<HTMLElement>(`#ch-h-${l === '#' ? 'other' : l}`);
    h?.scrollIntoView({ block: 'start' });
  });

  offSeen = onSeenChange(() => (page.isConnected ? render() : offSeen?.()));
  render();

  const target = new URLSearchParams(location.hash.split('?')[1] ?? '').get('c');
  if (target) {
    const el = list.querySelector<HTMLElement>(`#${CSS.escape(`ch-${target}`)}`);
    if (el) {
      el.classList.add('ch-card--hl');
      requestAnimationFrame(() => {
        el.scrollIntoView({ block: 'center' });
        el.focus({ preventScroll: true });
      });
    }
  }
}
