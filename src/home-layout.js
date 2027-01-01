/*
 * Homepage layout: the user's own order of panels, the edit mode and the start without a flash.
 *
 * Nothing in ČSFD's page is moved. `.main-homepage` becomes a grid (class `cc-home-grid`), its rows
 * and groups dissolve into it (`display: contents`) and the panels get a CSS `order`, so gaps left by
 * hidden panels close by themselves. An untouched page keeps ČSFD's own layout.
 *
 * A "unit" is what the grid places: a column, a section of a group or a small box beside the trailers.
 * Its key is the title of its panel; units without a title (ads) stay behind the unit they follow on
 * the page and are left out of the edit mode. Widths and places are computed in home-grid.js.
 */
import {
  HIDDEN_PANELS_LIST_KEY,
  HIDDEN_PANELS_UPDATED_EVENT,
  HIDE_HOME_PANELS_KEY,
  HOME_PANELS_ORDER_KEY,
  HOME_TRAILERS_WIDE_KEY,
} from './config.js';
import { logActivity } from './activity-log.js';
import {
  GRID_COLUMNS,
  TRAILERS_COLUMNS,
  countSideBoxes,
  findDropOrder,
  listMoves,
  mergeOrder,
  packItems,
  sizeItems,
  toVisualOrder,
} from './home-grid.js';
import {
  createHomePanelsVisibilitySync,
  findHomePanels,
  isHomePanelHidden,
  readHiddenHomePanels,
  setHomePanelHidden,
  storeHomeSetting,
} from './home-panels.js';
import { trySetItem } from './storage.js';
import { getFeatureState } from './utils.js';

const EDIT_CLASS = 'cc-home-edit';
const EDIT_HASH = '#cc-upravit';
const STORED_KEYS = [HOME_PANELS_ORDER_KEY, HIDDEN_PANELS_LIST_KEY, HOME_TRAILERS_WIDE_KEY];
// The page is held back at most this long while its panels are being put in place.
const MAX_HOLD_MS = 500;
const DRAG_THRESHOLD_PX = 5;
const SCROLL_EDGE_PX = 70;
const REFLOW_MS = 140;
// Height of a panel in the edit mode with the space under it, see .cc-home-unit in style.css.
const EDIT_ROW_PX = 166;
const DRAWER_CLASS = 'cc-home-has-drawer';
// Cards of the hidden panels, width as .cc-home-card in style.css.
const CARD_PX = 232;
const CARD_SCALE = 0.47;
const SIDE_BOX_PX = 289;
const CARD_HEADER_PX = 36;
// After hiding a panel the next one slides under the mouse, a double click must not hide it too.
const TOGGLE_PAUSE_MS = 300;

const svg = (paths) =>
  `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICONS = Object.freeze({
  move: svg('<path d="M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3"/>'),
  eye: svg('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  eyeOff: svg(
    '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path d="M4 20L20 4"/>',
  ),
  width: svg('<path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/>'),
  zoom: svg('<circle cx="11" cy="11" r="7"/><path d="M16 16l5 5M11 8v6M8 11h6"/>'),
  chevron: svg('<path d="M6 9l6 6 6-6"/>'),
  undo: svg('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'),
});

let undoStack = [];
let dragState = null;
let lastToggleAt = -Infinity;
let isDrawerCollapsed = false;
let lastTrailersSpan = TRAILERS_COLUMNS;

export function isOnHomepage() {
  return location.pathname === '/' || location.pathname === '';
}

export function isEditingHome() {
  return Boolean(document.body?.classList.contains(EDIT_CLASS));
}

export function readHomeOrder() {
  try {
    const order = JSON.parse(localStorage.getItem(HOME_PANELS_ORDER_KEY) || '[]');
    return Array.isArray(order) ? order.filter((key) => typeof key === 'string' && key) : [];
  } catch {
    return [];
  }
}

// 'true' and 'false' are the user's choice, without it the width depends on the boxes beside the trailers.
const readTrailersChoice = () => localStorage.getItem(HOME_TRAILERS_WIDE_KEY);
// ČSFD stacks its columns from this width down.
const NARROW_QUERY = '(max-width: 750px)';
const isNarrow = () => Boolean(window.matchMedia?.(NARROW_QUERY).matches);
const getLayoutOptions = () => ({
  isWide: readTrailersChoice() === 'true',
  isKeptNarrow: readTrailersChoice() === 'false',
  isNarrow: isNarrow(),
  isEditing: isEditingHome(),
});

function isCustomized() {
  return readHomeOrder().length > 0 || readHiddenHomePanels().length > 0 || readTrailersChoice() !== null;
}

/** Units in page order. */
function getUnits(panels = findHomePanels()) {
  const main = document.querySelector('.main-homepage');
  if (!main) return [];

  const elements = [...main.children].flatMap((child) => {
    if (child.matches('script, style, link, .cc-home-width')) return [];
    if (!child.matches('.row, .updated-box-group')) return [child];
    return [...child.children].flatMap((column) =>
      child.matches('.row-fixheight-first') && column.matches('.column-30') ? [...column.children] : [column],
    );
  });

  const seen = new Set();
  return elements.map((element) => {
    const panel = element.matches('.updated-box-banner, .updated-box-banner-mobile')
      ? null
      : panels.find(({ wrapper }) => element.contains(wrapper) || wrapper.contains(element));
    const key = panel && !seen.has(panel.key) ? panel.key : null;
    if (key) seen.add(key);

    let kind = element.matches('.column-half') ? 'half' : 'full';
    if (panel?.isVideo) kind = 'trailers';
    else if (element.parentElement.matches('.row-fixheight-first > .column-30')) kind = 'side';
    return { element, key, kind, panel: key ? panel : null };
  });
}

/** All units with a title in the order to be shown, hidden ones included. */
function getOrderedUnits(units) {
  const titled = units.filter(({ key }) => key);
  const pageKeys = titled.map(({ key }) => key);
  const stored = dragState?.order || (getFeatureState(HIDE_HOME_PANELS_KEY, true) ? readHomeOrder() : []);
  const order = stored.length > 0 ? mergeOrder(stored, pageKeys) : pageKeys;
  return titled.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
}

function isUnitShown({ element, panel }) {
  return panel?.wrapper.style.display !== 'none' && getComputedStyle(element).display !== 'none';
}

function getShownItems() {
  return getOrderedUnits(getUnits())
    .filter(isUnitShown)
    .map(({ key, kind }) => ({ key, kind }));
}

/** Puts the panels in the stored order. Safe to call repeatedly, also on a page still being loaded. */
export function applyHomeLayout(panels) {
  const main = document.querySelector('.main-homepage');
  if (!main) return;

  const isEnabled = getFeatureState(HIDE_HOME_PANELS_KEY, true);
  // Switched off in the menu while editing: closing comes back here.
  if (isEditingHome() && !isEnabled) {
    closeHomeEdit();
    return;
  }
  const isGrid = isEditingHome() || (isEnabled && isCustomized());
  main.classList.toggle('cc-home-grid', isGrid);

  const units = getUnits(panels);
  const ordered = getOrderedUnits(units);
  let previous = null;
  units.forEach((unit) => {
    if (unit.key) previous = unit;
    unit.element.style.order = isGrid ? String(ordered.indexOf(previous) + 1) : '';
  });

  // Everything but the trailers with their boxes is placed by the grid itself.
  const placed = isGrid
    ? packItems(
        sizeItems(
          // Units without a title are not shown in the edit mode, see renderEditControls().
          units
            .filter((unit) => (unit.key || !isEditingHome()) && isUnitShown(unit))
            .sort((a, b) => a.element.style.order - b.element.style.order),
          getLayoutOptions(),
        ),
      )
    : [];
  const trailers = placed.find(({ kind }) => kind === 'trailers');
  units.forEach(({ element, kind }) => {
    if (kind !== 'trailers' && kind !== 'side') return;
    const item = placed.find((candidate) => candidate.element === element);
    const isFixed = item && trailers?.span < GRID_COLUMNS && (item === trailers || item.isDocked);
    element.classList.toggle('cc-home-side', kind === 'side');
    element.style.gridColumn = item ? `${isFixed ? `${item.column + 1} / ` : ''}span ${item.span}` : '';
    element.style.gridRow = item ? `${isFixed ? `${item.row + 1} / ` : ''}span ${item.rows}` : '';
    element.dataset.ccRows = item ? String(item.rows) : '';
    element.dataset.ccKind = kind;
  });
  refreshTrailersSlider(trailers?.span ?? TRAILERS_COLUMNS);

  if (isEditingHome()) renderEditControls(units, ordered.filter(isUnitShown));
}

/** ČSFD's slider (slick) ignores a resize without a new window width, this event makes it measure itself. */
function refreshTrailersSlider(span) {
  if (dragState || span === lastTrailersSpan) return;
  lastTrailersSpan = span;
  requestAnimationFrame(() => window.dispatchEvent(new Event('orientationchange')));
}

function saveOrder(order) {
  const pageKeys = getUnits()
    .map(({ key }) => key)
    .filter(Boolean);
  const full = mergeOrder(order, mergeOrder(readHomeOrder(), pageKeys));
  const isOriginal = pageKeys.join('\n') === full.filter((key) => pageKeys.includes(key)).join('\n');
  if (isOriginal) localStorage.removeItem(HOME_PANELS_ORDER_KEY);
  else storeHomeSetting(HOME_PANELS_ORDER_KEY, JSON.stringify(full));
}

/** Stores the order of the shown panels; hidden and absent ones keep their neighbours. */
export function setHomeOrder(keys, movedKey = '') {
  remember();
  saveOrder(keys);
  if (movedKey) logActivity('settings', `Homepage panel moved: "${movedKey}" to position ${keys.indexOf(movedKey) + 1}`);
  applyHomeLayout();
}

// ── Start without a flash ────────────────────────────────────────────────────

/** Hides and orders the panels while the page is still coming, before it is painted. */
export function startHomeLayoutEarly() {
  if (!isOnHomepage()) return;
  window.matchMedia?.(NARROW_QUERY).addEventListener?.('change', () => applyHomeLayout());
  // Another tab changed the homepage: taking back older steps here would wipe that change.
  window.addEventListener('storage', ({ key }) => {
    if (!STORED_KEYS.includes(key)) return;
    endDrag();
    undoStack = [];
    notifyPanelsChanged();
  });
  if (document.readyState !== 'loading' || !getFeatureState(HIDE_HOME_PANELS_KEY, true)) return;
  if (!isCustomized()) return;

  const hold = document.createElement('style');
  hold.textContent = '.main-homepage { visibility: hidden !important; }';
  document.documentElement.appendChild(hold);

  const sync = createHomePanelsVisibilitySync({ getHiddenList: readHiddenHomePanels });
  const apply = () => applyHomeLayout(sync());

  // At every change, although the page is held: laying it out once at the end was measured to be slower
  // (the browser first lays out the panels in ČSFD's order), waiting for the next frame made them flash.
  let holdTimer = null;
  const release = () => {
    clearTimeout(holdTimer);
    hold.remove();
  };
  const observer = new MutationObserver(() => {
    if (!document.querySelector('.main-homepage')) return;
    if (holdTimer === null) holdTimer = setTimeout(release, MAX_HOLD_MS);
    apply();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });

  document.addEventListener(
    'DOMContentLoaded',
    () => {
      observer.disconnect();
      try {
        apply();
      } finally {
        release();
      }
    },
    { once: true },
  );
}

// ── Edit mode ────────────────────────────────────────────────────────────────

const takeSnapshot = () => STORED_KEYS.map((key) => localStorage.getItem(key));

/** To be called before every change that "Zpět" takes back. */
function remember() {
  if (isEditingHome()) undoStack.push(takeSnapshot());
}

function undo() {
  if (undoStack.length > 0) animateReflow(restoreLastSnapshot);
}

function restoreLastSnapshot() {
  const snapshot = undoStack.pop();
  if (!snapshot) return;
  STORED_KEYS.forEach((key, index) => {
    if (snapshot[index] === null) localStorage.removeItem(key);
    else trySetItem(key, snapshot[index]);
  });
  notifyPanelsChanged();
}

function notifyPanelsChanged() {
  window.dispatchEvent(new CustomEvent(HIDDEN_PANELS_UPDATED_EVENT));
}

/** Opens the edit mode; from another page goes to the homepage first. */
export function openHomeEdit() {
  if (!isOnHomepage()) {
    location.href = `/${EDIT_HASH}`;
    return;
  }
  if (isEditingHome() || !getFeatureState(HIDE_HOME_PANELS_KEY, true)) return;

  const isByKeyboard = document.activeElement?.matches('button:focus-visible');
  undoStack = [];
  document.body.classList.add(EDIT_CLASS);
  const bar = document.createElement('div');
  bar.className = 'cc-home-edit-bar';
  bar.innerHTML = `
    <div class="cc-home-drawer" hidden>
      <div class="cc-home-drawer-header">
        <button type="button" data-cc-home-collapse>${ICONS.chevron}<span></span></button>
        <button type="button" data-cc-home-show-all title="Vrátit na stránku všechny skryté panely">Vrátit vše</button>
      </div>
      <div class="cc-home-cards"></div>
    </div>
    <div class="cc-home-edit-actions">
      <span class="cc-home-edit-hint">Panely lze přetáhnout, oko je skryje</span>
      <button type="button" data-cc-home-undo title="Vzít zpět poslední změnu (Ctrl+Z)">${ICONS.undo}Zpět</button>
      <button type="button" data-cc-home-original title="Rozložení podle ČSFD, skryté panely zůstanou skryté">Původní pořadí</button>
      <button type="button" class="is-primary" data-cc-home-done>Hotovo</button>
    </div>
    <div class="cc-home-live" aria-live="polite"></div>`;
  bar.querySelector('[data-cc-home-done]').addEventListener('click', closeHomeEdit);
  bar.querySelector('[data-cc-home-undo]').addEventListener('click', undo);
  bar.querySelector('[data-cc-home-original]').addEventListener('click', () => {
    remember();
    localStorage.removeItem(HOME_PANELS_ORDER_KEY);
    localStorage.removeItem(HOME_TRAILERS_WIDE_KEY);
    animateReflow(applyHomeLayout);
  });
  bar.querySelector('[data-cc-home-show-all]').addEventListener('click', () => {
    remember();
    localStorage.removeItem(HIDDEN_PANELS_LIST_KEY);
    logActivity('settings', 'All homepage panels shown again');
    animateReflow(notifyPanelsChanged);
  });
  isDrawerCollapsed = isNarrow();
  bar.querySelector('[data-cc-home-collapse]').addEventListener('click', () => {
    isDrawerCollapsed = !isDrawerCollapsed;
    updateDrawer();
  });
  // A mouse wheel only scrolls up and down, the cards lie side by side.
  const cards = bar.querySelector('.cc-home-cards');
  cards.addEventListener('touchmove', hideZoom, { passive: true });
  cards.addEventListener(
    'wheel',
    (event) => {
      if (cards.scrollWidth <= cards.clientWidth || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      event.preventDefault();
      hideZoom();
      cards.scrollLeft += event.deltaY;
    },
    { passive: false },
  );
  document.body.appendChild(bar);
  document.addEventListener('keydown', handleEditKeydown, true);

  notifyPanelsChanged();
  document.querySelector('.main-homepage')?.scrollIntoView({ block: 'start' });
  if (isByKeyboard) document.querySelector('.cc-home-handle')?.focus({ preventScroll: true });
}

export function closeHomeEdit() {
  if (!isEditingHome()) return;
  endDrag();
  hideZoom();
  undoStack = [];
  document.body.classList.remove(EDIT_CLASS, DRAWER_CLASS);
  document.querySelectorAll('.cc-home-edit-bar, .cc-home-cover, .cc-home-width').forEach((element) => element.remove());
  document.querySelectorAll('.cc-home-unit, .cc-home-unnamed').forEach((element) => {
    element.classList.remove('cc-home-unit', 'cc-home-unnamed');
    setContentInert(element, false);
  });
  document.removeEventListener('keydown', handleEditKeydown, true);
  notifyPanelsChanged();
}

/** Called once the panels are ready: the edit mode asked for from another page. */
export function openHomeEditFromUrl() {
  if (!isOnHomepage() || location.hash !== EDIT_HASH) return;
  history.replaceState(history.state, '', location.pathname + location.search);
  openHomeEdit();
}

/** Links under the cover must not be reachable by Tab. */
function setContentInert(unit, isInert) {
  [...unit.children].forEach((child) => {
    if (!child.matches('.cc-home-cover')) child.inert = isInert;
  });
}

/** A window (table of ratings, …) opened from the menu lies over the edit mode. */
function isUnderWindow() {
  const bar = document.querySelector('.cc-home-edit-bar');
  const { left, width, bottom } = bar.getBoundingClientRect();
  const top = document.elementFromPoint?.(left + width / 2, bottom - 4);
  return Boolean(top) && !bar.contains(top) && !top.closest('.cc-home-ghost');
}

function handleEditKeydown(event) {
  const isUndo = event.key.toLowerCase() === 'z' && (event.ctrlKey || event.metaKey) && !event.shiftKey;
  if ((event.key !== 'Escape' && !isUndo) || isUnderWindow()) return;
  if (isUndo && event.target.matches?.('input, textarea')) return;
  event.preventDefault();
  event.stopPropagation();
  if (dragState) cancelDrag();
  else if (isUndo) undo();
  else closeHomeEdit();
}

function createIconButton(className, icon, title, label) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.innerHTML = icon;
  button.title = title;
  button.setAttribute('aria-label', label);
  return button;
}

function toggleHidden(key, isHidden, event) {
  if (performance.now() - lastToggleAt < TOGGLE_PAUSE_MS) return;
  lastToggleAt = performance.now();
  remember();
  animateReflow(() => setHomePanelHidden(key, isHidden));
  // The button is gone with its panel; keyboard users continue from "Zpět".
  if (event.detail === 0) document.querySelector('[data-cc-home-undo]')?.focus();
}

function renderEditControls(units, shown) {
  units.forEach(({ element, key, panel }) => {
    element.classList.toggle('cc-home-unit', Boolean(key));
    element.classList.toggle('cc-home-unnamed', !key);
    if (!key || element.querySelector(':scope > .cc-home-cover')) return;

    const cover = document.createElement('div');
    cover.className = 'cc-home-cover';
    cover.dataset.ccKey = key;
    cover.addEventListener('pointerdown', startDrag);
    const header = document.createElement('div');
    header.className = 'cc-home-cover-header';
    const title = document.createElement('span');
    title.textContent = panel.label;
    const handle = createIconButton('cc-home-handle', ICONS.move, 'Přesunout', `Přesunout ${panel.label}, šipkami`);
    handle.addEventListener('keydown', moveByKey);
    const eye = createIconButton('cc-home-toggle', ICONS.eye, 'Skrýt', `Skrýt ${panel.label}`);
    eye.addEventListener('click', (event) => toggleHidden(key, true, event));
    header.append(handle, title, eye);
    cover.append(header);
    setContentInert(element, true);
    element.append(cover);
  });

  if (!dragState) renderHiddenCards(units);
  renderWidthHandle(shown);
  const isChanged = readHomeOrder().length > 0 || readTrailersChoice() !== null;
  const setDisabled = (selector, isDisabled) => {
    const button = document.querySelector(selector);
    if (button) button.disabled = isDisabled;
  };
  // A change that was not stored (full storage) leaves nothing to take back.
  const current = JSON.stringify(takeSnapshot());
  while (undoStack.length > 0 && JSON.stringify(undoStack.at(-1)) === current) undoStack.pop();
  setDisabled('[data-cc-home-original]', !isChanged);
  setDisabled('[data-cc-home-undo]', undoStack.length === 0);
}

/** Drawer with a card for each hidden panel, also for those ČSFD does not show today. */
function renderHiddenCards(units) {
  const cards = document.querySelector('.cc-home-cards');
  if (!cards) return;
  const hiddenList = readHiddenHomePanels();
  const hidden = units.filter(({ panel }) => panel && isHomePanelHidden(hiddenList, panel));
  const absent = hiddenList.filter((title) => !units.some(({ panel }) => panel && isHomePanelHidden([title], panel)));

  const existing = new Map([...cards.children].map((card) => [card.dataset.ccKey, card]));
  const next = [
    ...hidden.map(({ key, panel }) => existing.get(key) || createHiddenCard(key, panel)),
    ...absent.map((title) => existing.get(title) || createHiddenCard(title, null)),
  ];
  // Cards are left alone when nothing changed: moving them would reset the scroll position.
  if (next.length !== cards.children.length || next.some((card, index) => card !== cards.children[index])) {
    hideZoom();
    cards.replaceChildren(...next);
  }
  updateDrawer();
}

function updateDrawer() {
  const drawer = document.querySelector('.cc-home-drawer');
  const count = drawer.querySelector('.cc-home-cards').children.length;
  drawer.hidden = count === 0;
  drawer.classList.toggle('is-collapsed', isDrawerCollapsed);
  document.body.classList.toggle(DRAWER_CLASS, count > 0 && !isDrawerCollapsed);
  // Heights can be measured only while the cards are visible.
  if (!isDrawerCollapsed) drawer.querySelectorAll('.cc-home-card').forEach(placeCardContent);
  const collapse = drawer.querySelector('[data-cc-home-collapse]');
  collapse.querySelector('span').textContent = `Skryté panely (${count})`;
  collapse.title = isDrawerCollapsed ? 'Rozbalit' : 'Sbalit';
  collapse.setAttribute('aria-expanded', String(!isDrawerCollapsed));
}

function createHiddenCard(key, panel) {
  const label = panel?.label || key;
  const card = document.createElement('div');
  card.className = 'cc-home-card';
  card.dataset.ccKey = key;
  const header = document.createElement('div');
  header.className = 'cc-home-card-header';
  const title = document.createElement('span');
  title.textContent = label;
  title.title = label;
  const eye = createIconButton('', ICONS.eyeOff, 'Vrátit na stránku', `Vrátit ${label}`);
  eye.addEventListener('click', (event) => toggleHidden(key, false, event));
  header.append(title, eye);

  let content = document.createElement('div');
  if (panel) {
    content = createPanelCopy(panel);
    const zoom = createIconButton('cc-home-card-zoom', ICONS.zoom, '', `Zvětšit ${label}`);
    zoom.addEventListener('pointerenter', () => showZoom(panel, card));
    zoom.addEventListener('pointerleave', hideZoom);
    // Keyboard and touch
    zoom.addEventListener('focus', () => showZoom(panel, card));
    zoom.addEventListener('blur', hideZoom);
    eye.before(zoom);
    card.addEventListener('pointerdown', startDrag);
    card.classList.add('is-draggable');
  } else {
    content.classList.add('is-empty');
    content.textContent = 'Dnes na stránce není';
  }
  content.classList.add('cc-home-card-content');
  card.append(content, header);
  return card;
}

/** Look of the panel in its real width. */
function createPanelCopy({ header, wrapper, isVideo }) {
  const box = header.closest('.updated-box, .box, .updated-box-homepage-video') || wrapper;
  const isWide = isVideo || Boolean(box.closest('.column-100, .updated-box-group'));
  const copy = document.createElement('div');
  const isSide = Boolean(box.closest('.row-fixheight-first > .column-30'));
  copy.style.width = `${isWide ? 1000 : isSide ? SIDE_BOX_PX : 492}px`;
  copy.inert = true;
  copy.append(copyWithoutBehavior(box));
  return copy;
}

function hideZoom() {
  document.querySelector('.cc-home-zoom')?.remove();
}

/** The panel in its real size above its card. */
function showZoom(panel, card) {
  hideZoom();
  if (dragState) return;
  const zoom = document.createElement('div');
  zoom.className = 'cc-home-zoom';
  zoom.setAttribute('aria-hidden', 'true');
  const copy = createPanelCopy(panel);
  zoom.append(copy);
  document.body.append(zoom);

  const margin = 12;
  const barTop = document.querySelector('.cc-home-edit-bar').getBoundingClientRect().top;
  const scale = Math.min(1, (window.innerWidth - 2 * margin) / copy.offsetWidth);
  const width = copy.offsetWidth * scale;
  copy.style.transform = `scale(${scale})`;
  zoom.style.width = `${width}px`;
  zoom.style.height = `${Math.min(copy.offsetHeight * scale, barTop - 2 * margin)}px`;
  const { left, width: cardWidth } = card.getBoundingClientRect();
  const centered = left + cardWidth / 2 - width / 2;
  zoom.style.left = `${Math.max(margin, Math.min(centered, window.innerWidth - width - margin))}px`;
  zoom.style.bottom = `${window.innerHeight - barTop + margin}px`;
}

/** The panel's own header hides under the header of the card. */
function placeCardContent(card) {
  const content = card.querySelector('.cc-home-card-content:not(.is-empty)');
  if (!content) return;
  const ownHeader = content.querySelector('.updated-box-header, .box-header');
  // Narrow panels fill the whole card.
  const scale = Math.max(CARD_SCALE, CARD_PX / content.offsetWidth);
  const top = CARD_HEADER_PX - (ownHeader?.offsetHeight || 0) * scale;
  content.style.transform = `translateY(${top}px) scale(${scale})`;
}

function announce(text) {
  const live = document.querySelector('.cc-home-live');
  if (live) live.textContent = text;
}

/** Lets the panels slide to where `change` puts them. */
function animateReflow(change) {
  const covers = [...document.querySelectorAll('.cc-home-cover')];
  const canAnimate = covers[0]?.animate && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (!canAnimate) {
    change();
    return;
  }
  const getPlace = (cover) => cover.parentElement.getBoundingClientRect();
  const before = covers.map(getPlace);
  covers.forEach((cover) => cover.parentElement.getAnimations().forEach((animation) => animation.cancel()));
  change();
  covers.forEach((cover, index) => {
    const now = getPlace(cover);
    const x = before[index].left - now.left;
    const y = before[index].top - now.top;
    if (!now.width || !before[index].width || (!x && !y)) return;
    cover.parentElement.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], {
      duration: REFLOW_MS,
      easing: 'ease-out',
    });
  });
}

function moveByKey(event) {
  const step = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[event.key];
  if (!step) return;
  event.preventDefault();
  const handle = event.currentTarget;
  const key = handle.closest('.cc-home-cover').dataset.ccKey;
  const options = getLayoutOptions();
  const items = toVisualOrder(getShownItems(), options);
  const getPosition = (order) => order.findIndex((item) => item.key === key);
  // Dense packing may put the panel back where it was, take the first move that is seen.
  const order = listMoves(items, key, options)
    .filter(({ shift }) => shift * step > 0)
    .sort((a, b) => Math.abs(a.shift) - Math.abs(b.shift))
    .map((move) => toVisualOrder(move.order, options))
    .find((candidate) => (getPosition(candidate) - getPosition(items)) * step > 0);
  if (!order) return;

  animateReflow(() => setHomeOrder(order.map((item) => item.key), key));
  handle.focus();
  handle.scrollIntoView({ block: 'nearest' });
  announce(`${key}, pozice ${getPosition(order) + 1} z ${order.length}`);
}

// ── Dragging ─────────────────────────────────────────────────────────────────

function startDrag(event) {
  if (event.button !== 0 || dragState || event.target.closest('.cc-home-toggle, .cc-home-card button')) return;
  // A finger on the panel scrolls the page, on the arrows it drags.
  if (event.pointerType === 'touch' && !event.target.closest('.cc-home-handle')) return;

  const source = event.currentTarget;
  const { clientX: x, clientY: y } = event;
  const isFromDrawer = source.matches('.cc-home-card');
  dragState = { source, isFromDrawer, key: source.dataset.ccKey, x, y, startX: x, startY: y, order: null };
  source.setPointerCapture?.(event.pointerId);
  source.addEventListener('pointermove', drag);
  source.addEventListener('pointerup', drop);
  source.addEventListener('pointercancel', cancelDrag);
}

function drag(event) {
  if (!dragState) return;
  dragState.x = event.clientX;
  dragState.y = event.clientY;
  if (!dragState.ghost) {
    if (Math.hypot(dragState.x - dragState.startX, dragState.y - dragState.startY) < DRAG_THRESHOLD_PX) return;
    liftCard();
  }
  updateDrag();
}

/** The card under the mouse is a copy, the panel itself becomes the marked place where it will land. */
function liftCard() {
  const { source, isFromDrawer, key, startX, startY } = dragState;
  if (isFromDrawer) {
    // The panel goes to its old place on the page and is dragged from there.
    remember();
    animateReflow(() => setHomePanelHidden(key, false));
    source.classList.add('is-lifted');
  }
  const cover = isFromDrawer
    ? [...document.querySelectorAll('.cc-home-cover')].find((element) => element.dataset.ccKey === key)
    : source;
  const unit = cover.parentElement;
  const rect = cover.getBoundingClientRect();
  const ghost = document.createElement('div');
  ghost.className = 'cc-home-ghost';
  ghost.style.width = `${rect.width}px`;
  ghost.style.height = `${rect.height}px`;
  const copy = copyWithoutBehavior(unit.matches('.column') ? unit.firstElementChild : unit);
  ghost.append(copy, cover.cloneNode(true));
  document.body.append(ghost);

  const items = toVisualOrder(getShownItems(), getLayoutOptions());
  Object.assign(dragState, {
    unit,
    ghost,
    items,
    startItems: items,
    order: items.map(({ key }) => key),
    width: rect.width,
    height: rect.height,
    grabX: isFromDrawer ? rect.width / 2 : startX - rect.left,
    grabY: isFromDrawer ? CARD_HEADER_PX / 2 : startY - rect.top,
    scrollTimer: setInterval(scrollAtEdge, 16),
  });
  unit.classList.add('is-slot');
}

function updateDrag() {
  const { ghost, x, y, grabX, grabY, width, height, items, key } = dragState;
  const left = x - grabX;
  const top = y - grabY;
  ghost.style.transform = `translate(${left}px, ${top}px)`;

  const main = document.querySelector('.main-homepage').getBoundingClientRect();
  const next = findDropOrder(
    items,
    key,
    { x: left + width / 2 - main.left, y: top + height / 2 - main.top },
    { width: main.width, rowHeight: EDIT_ROW_PX, ...getLayoutOptions() },
  );
  if (next === items) return;
  dragState.items = next;
  dragState.order = next.map((item) => item.key);
  animateReflow(applyHomeLayout);
}

function isOverDrawer() {
  return dragState.y >= document.querySelector('.cc-home-edit-bar').getBoundingClientRect().top;
}

function scrollAtEdge() {
  const { y } = dragState;
  if (dragState.isFromDrawer && isOverDrawer()) return;
  const drawer = document.querySelector(`.${DRAWER_CLASS} .cc-home-edit-bar`);
  const bottom = drawer ? drawer.getBoundingClientRect().top : window.innerHeight;
  const fromBottom = Math.max(0, bottom - y);
  const speed = y < SCROLL_EDGE_PX ? y - SCROLL_EDGE_PX : Math.max(0, SCROLL_EDGE_PX - fromBottom);
  if (!speed) return;
  window.scrollBy(0, speed / 4);
  updateDrag();
}

function drop() {
  const { items, startItems, key, isFromDrawer } = dragState;
  if (items && isFromDrawer && isOverDrawer()) {
    cancelDrag();
    return;
  }
  endDrag();
  if (!items) return;
  const keys = toVisualOrder(items, getLayoutOptions()).map((item) => item.key);
  if (isFromDrawer) {
    // Returning the panel and its place are one step for "Zpět", remembered in liftCard().
    saveOrder(keys);
    applyHomeLayout();
  } else if (keys.every((item, index) => item === startItems[index].key)) applyHomeLayout();
  else setHomeOrder(keys, key);
}

function cancelDrag() {
  if (!dragState) return;
  const isReturned = dragState.isFromDrawer && dragState.ghost;
  animateReflow(() => {
    endDrag();
    if (isReturned) restoreLastSnapshot();
    else applyHomeLayout();
  });
}

function endDrag() {
  if (!dragState) return;
  const { source, unit, ghost, scrollTimer } = dragState;
  clearInterval(scrollTimer);
  ghost?.remove();
  unit?.classList.remove('is-slot');
  source.classList.remove('is-lifted');
  source.removeEventListener('pointermove', drag);
  source.removeEventListener('pointerup', drop);
  source.removeEventListener('pointercancel', cancelDrag);
  dragState = null;
}

// ── Width of the trailers ────────────────────────────────────────────────────

function areTrailersWide(items) {
  return sizeItems(items, getLayoutOptions()).some(({ kind, span }) => kind === 'trailers' && span === GRID_COLUMNS);
}

function setTrailersWide(isWide) {
  const items = getShownItems();
  if (isWide === areTrailersWide(items)) return;
  remember();
  const isDefault = isWide === (countSideBoxes(items) === 0);
  if (isDefault) localStorage.removeItem(HOME_TRAILERS_WIDE_KEY);
  else storeHomeSetting(HOME_TRAILERS_WIDE_KEY, String(isWide));
  logActivity('settings', `Homepage trailers: ${isWide ? 'full' : 'original'} width`);
  animateReflow(applyHomeLayout);
}

/** Handle on the right edge of the trailers: original or full width. */
function renderWidthHandle(shown) {
  const main = document.querySelector('.main-homepage');
  let handle = main.querySelector(':scope > .cc-home-width');
  if (!shown.some(({ kind }) => kind === 'trailers') || isNarrow() || dragState) {
    handle?.remove();
    return;
  }

  if (!handle) {
    handle = createIconButton('cc-home-width', ICONS.width, '', '');
    let isDragged = false;
    handle.addEventListener('pointerdown', (event) => {
      isDragged = false;
      handle.setPointerCapture?.(event.pointerId);
      const startX = event.clientX;
      const move = (moveEvent) => {
        if (Math.abs(moveEvent.clientX - startX) < DRAG_THRESHOLD_PX) return;
        isDragged = true;
        const rect = main.getBoundingClientRect();
        setTrailersWide((moveEvent.clientX - rect.left) / rect.width > 0.85);
      };
      const end = () => {
        handle.removeEventListener('pointermove', move);
        handle.removeEventListener('pointerup', end);
        handle.removeEventListener('pointercancel', end);
      };
      handle.addEventListener('pointermove', move);
      handle.addEventListener('pointerup', end);
      handle.addEventListener('pointercancel', end);
    });
    handle.addEventListener('click', () => {
      if (!isDragged) setTrailersWide(!areTrailersWide(getShownItems()));
      isDragged = false;
    });
    handle.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') setTrailersWide(false);
      if (event.key === 'ArrowRight') setTrailersWide(true);
    });
    main.append(handle);
  }

  const isWide = areTrailersWide(shown);
  handle.title = isWide ? 'Trailery v původní šířce' : 'Trailery na celou šířku';
  handle.setAttribute('aria-label', handle.title);
  handle.classList.toggle('is-wide', isWide);
  const trailers = main.querySelector('.cc-home-unit[data-cc-kind="trailers"]');
  handle.style.left = `${trailers.offsetLeft + trailers.offsetWidth}px`;
  handle.style.top = `${trailers.offsetTop}px`;
  handle.style.height = `${trailers.offsetHeight}px`;
}

/** ČSFD's slider gives its slides no width in a hidden panel: the visible ones share the row instead. */
function repairSlider(track) {
  if (parseFloat(track.style.width) !== 0) return;
  const slides = [...track.children];
  const active = slides.filter((slide) => slide.matches('.slick-active'));
  const visible = active.length > 0 ? active : slides.slice(0, 1);
  slides.filter((slide) => !visible.includes(slide)).forEach((slide) => slide.remove());
  track.style.cssText = 'display: flex; width: 100%;';
  visible.forEach((slide) => {
    slide.style.cssText = `width: ${100 / visible.length}%;`;
  });
}

/** Copy of a panel for looking at only. */
function copyWithoutBehavior(element) {
  const copy = element.cloneNode(true);
  copy
    .querySelectorAll('script, iframe, video, .cc-home-cover, .cc-hide-panel-btn, .cc-hide-video-btn')
    .forEach((child) => child.remove());
  [copy, ...copy.querySelectorAll('[id]')].forEach((child) => child.removeAttribute('id'));
  copy.querySelectorAll('.slick-track').forEach(repairSlider);
  copy.classList.remove('cc-home-unit', 'is-slot');
  copy.style.display = '';
  return copy;
}
