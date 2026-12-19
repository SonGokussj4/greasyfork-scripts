/*
 * Film profile tabs under the film header (Přehled, Recenze, Zajímavosti, ..., Filmotéka, Diskuze).
 *
 * A film often has more tabs than fit on one line, so ČSFD moves the rest under "další".
 * Hiding the tabs the user never uses makes room for the others. Hiding is done with body
 * classes + CSS generated from FILM_TAB_ITEMS (matched by the tab link's path segment, both
 * csfd.cz and csfd.sk), so it survives ČSFD re-rendering the tabs. No requests are made.
 */
import { FILM_TABS_HIDE_KEY } from './config.js';
import { getFeatureState } from './utils.js';

// `segments`: the last path segment of the tab link on csfd.cz and csfd.sk.
export const FILM_TAB_ITEMS = Object.freeze([
  { id: 'overview', label: 'Přehled', segments: ['prehled', 'prehlad'] },
  { id: 'reviews', label: 'Recenze', segments: ['recenze', 'recenzie'] },
  { id: 'episodes', label: 'Epizody', segments: ['epizody'] },
  { id: 'trivia', label: 'Zajímavosti', segments: ['zajimavosti', 'zaujimavosti'] },
  { id: 'videos', label: 'Videa', segments: ['videa'] },
  { id: 'gallery', label: 'Galerie', segments: ['galerie', 'galeria'] },
  { id: 'cast', label: 'Hrají', segments: ['hraji', 'hraju'] },
  { id: 'awards', label: 'Ocenění', segments: ['oceneni', 'ocenenia'] },
  { id: 'soundtracks', label: 'OST (soundtracky)', segments: ['soundtracky'] },
  { id: 'collection', label: 'Filmotéka', segments: ['filmoteka'] },
  { id: 'discussion', label: 'Diskuze', segments: ['diskuze', 'diskusie'] },
]);

export const FILM_TABS_UPDATED_EVENT = 'cc-film-tabs-updated';
export const getFilmTabStorageKey = (id) => `cc_film_tab_hide_${id}`;

const bodyClass = (id) => `cc-hide-film-tab-${id}`;
const STYLE_ID = 'cc-film-tabs-style';

export function getFilmTabSettingsItems() {
  return FILM_TAB_ITEMS.map((item) => ({
    type: 'toggle',
    id: `cc-film-tab-hide-${item.id}`,
    storageKey: getFilmTabStorageKey(item.id),
    // Unlike the action buttons, nothing is hidden until the user picks it.
    defaultValue: false,
    label: item.label,
    tooltip: '',
    eventName: FILM_TABS_UPDATED_EVENT,
  }));
}

/** CSS hiding each tab (in the tab bar and in the "další" dropdown) while its body class is set. */
export function buildFilmTabsCss() {
  return FILM_TAB_ITEMS.map((item) => {
    const links = item.segments.map((segment) => `> a.tab-link[href$="/${segment}/"]`).join(', ');
    // Only the main bar (and its "další" dropdown): the reviews page has its own sub-tabs inside #film-tabs.
    return `body.${bodyClass(item.id)} #film-tabs > .tab-nav .tab-nav-item:has(${links}) { display: none !important; }`;
  }).join('\n');
}

function ensureStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = buildFilmTabsCss();
  (document.head || document.documentElement).appendChild(style);
}

/** Sync the body classes with the stored settings; returns the ids of the hidden tabs. */
export function applyFilmTabsVisibility() {
  const body = document.body;
  if (!body) return [];

  ensureStyle();
  const masterOn = getFeatureState(FILM_TABS_HIDE_KEY, false);
  const hidden = [];
  for (const item of FILM_TAB_ITEMS) {
    const hide = masterOn && getFeatureState(getFilmTabStorageKey(item.id), false);
    if (body.classList.toggle(bodyClass(item.id), hide)) hidden.push(item.id);
  }

  // ČSFD decides which tabs go under "další" from the bar's width on resize; let it recount.
  if (document.getElementById('film-tabs')) window.dispatchEvent(new Event('resize'));
  return hidden;
}
