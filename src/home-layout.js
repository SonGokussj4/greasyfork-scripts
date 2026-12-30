/*
 * Homepage layout: the user's own order of panels, the edit mode and the start without a flash.
 *
 * Nothing in ČSFD's page is moved. `.main-homepage` becomes a grid (class `cc-home-grid`), its rows
 * and groups dissolve into it (`display: contents`) and the panels get a CSS `order`, so gaps left by
 * hidden panels close by themselves. An untouched page keeps ČSFD's own layout.
 *
 * A "unit" is what the grid places: a column, a section of a group, or the whole first row (trailers
 * with the boxes beside them, which ČSFD positions together). Its key is the title of its first panel;
 * units without a title (ads) stay behind the unit they follow on the page.
 */
import { HIDDEN_PANELS_UPDATED_EVENT, HIDE_HOME_PANELS_KEY, HOME_PANELS_ORDER_KEY } from './config.js';
import { logActivity } from './activity-log.js';
import {
  createHomePanelsVisibilitySync,
  findHomePanels,
  homePanelsListIncludes,
  isHomePanelHidden,
  readHiddenHomePanels,
  setHomePanelHidden,
} from './home-panels.js';
import { trySetItem } from './storage.js';
import { getFeatureState } from './utils.js';

const EDIT_CLASS = 'cc-home-edit';
const EDIT_HASH = '#cc-upravit';
// The page is held back at most this long while its panels are being put in place.
const MAX_HOLD_MS = 500;
const DRAG_THRESHOLD_PX = 5;
const SCROLL_EDGE_PX = 70;

let previousOrder = null;
let dragState = null;

export function isOnHomepage() {
  return location.pathname === '/' || location.pathname === '';
}

export function isEditingHome() {
  return Boolean(document.body?.classList.contains(EDIT_CLASS));
}

export function readHomeOrder() {
  try {
    const order = JSON.parse(localStorage.getItem(HOME_PANELS_ORDER_KEY) || '[]');
    return Array.isArray(order) ? order : [];
  } catch {
    return [];
  }
}

/** `order` completed with the keys only `others` has, each behind the key it follows there. */
export function mergeOrder(order, others) {
  const merged = [...order];
  let previous = null;
  others.forEach((key) => {
    if (!merged.includes(key)) merged.splice(previous === null ? 0 : merged.indexOf(previous) + 1, 0, key);
    previous = key;
  });
  return merged;
}

/** Units in page order. */
function getUnits() {
  const main = document.querySelector('.main-homepage');
  if (!main) return [];

  const elements = [...main.children].flatMap((child) => {
    if (child.matches('script, style, link')) return [];
    const isDissolved = child.matches('.row:not(.row-fixheight-first), .updated-box-group');
    return isDissolved ? [...child.children] : [child];
  });

  const panels = findHomePanels();
  const seen = new Set();
  return elements.map((element) => {
    const ownPanels = element.matches('.updated-box-banner, .updated-box-banner-mobile')
      ? []
      : panels.filter(({ wrapper }) => element.contains(wrapper));
    const candidate = ownPanels[0]?.key;
    const key = candidate && !seen.has(candidate) ? candidate : null;
    if (key) seen.add(key);
    return { element, key, panels: ownPanels };
  });
}

/** Puts the panels in the stored order. Safe to call repeatedly, also on a page still being loaded. */
export function applyHomeLayout() {
  const main = document.querySelector('.main-homepage');
  if (!main) return;

  const order = readHomeOrder();
  const isEnabled = getFeatureState(HIDE_HOME_PANELS_KEY, true);
  const isCustom = isEnabled && (order.length > 0 || readHiddenHomePanels().length > 0);
  main.classList.toggle('cc-home-grid', isCustom || isEditingHome());

  const units = getUnits();
  const pageKeys = units.map(({ key }) => key).filter(Boolean);
  const finalOrder = isEnabled && order.length > 0 ? mergeOrder(order, pageKeys) : pageKeys;

  let previousKey = null;
  units.forEach(({ element, key, panels }) => {
    if (key) previousKey = key;
    element.style.order = String(finalOrder.indexOf(previousKey) + 1);
    if (element.matches('.row-fixheight-first')) {
      const trailers = panels.find(({ isVideo }) => isVideo);
      const isWithout = trailers?.wrapper.style.display === 'none';
      const wasWithout = element.classList.contains('cc-home-without-trailers');
      element.classList.toggle('cc-home-without-trailers', isWithout);
      // ČSFD's slider measures itself only on resize; one that started hidden has no width yet.
      if (wasWithout && !isWithout) window.dispatchEvent(new Event('resize'));
    }
  });

  if (isEditingHome()) renderEditControls(units);
}

function saveOrder(order) {
  if (order.length > 0) trySetItem(HOME_PANELS_ORDER_KEY, JSON.stringify(order));
  else localStorage.removeItem(HOME_PANELS_ORDER_KEY);
}

/** Moves the panel in front of or behind another one. */
export function moveHomePanel(key, targetKey, isAfter) {
  if (key === targetKey) return;
  const pageKeys = getUnits()
    .map((unit) => unit.key)
    .filter(Boolean);
  const order = mergeOrder(readHomeOrder(), pageKeys).filter((item) => item !== key);
  order.splice(order.indexOf(targetKey) + (isAfter ? 1 : 0), 0, key);

  const isOriginal = pageKeys.join('\n') === order.filter((item) => pageKeys.includes(item)).join('\n');
  previousOrder = null;
  saveOrder(isOriginal ? [] : order);
  logActivity('settings', `Homepage panel moved: "${key}" ${isAfter ? 'after' : 'before'} "${targetKey}"`);
  applyHomeLayout();
  updateEditBar();
}

// ── Start without a flash ────────────────────────────────────────────────────

/** Hides and orders the panels while the page is still coming, before it is painted. */
export function startHomeLayoutEarly() {
  if (!isOnHomepage() || document.readyState !== 'loading' || !getFeatureState(HIDE_HOME_PANELS_KEY, true)) return;
  if (readHomeOrder().length === 0 && readHiddenHomePanels().length === 0) return;

  const hold = document.createElement('style');
  hold.textContent = '.main-homepage { visibility: hidden !important; }';
  document.documentElement.appendChild(hold);

  const sync = createHomePanelsVisibilitySync({ getHiddenList: readHiddenHomePanels });
  const apply = () => {
    sync();
    applyHomeLayout();
  };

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

/** Opens the edit mode; from another page goes to the homepage first. */
export function openHomeEdit() {
  if (!isOnHomepage()) {
    location.href = `/${EDIT_HASH}`;
    return;
  }
  if (isEditingHome() || !getFeatureState(HIDE_HOME_PANELS_KEY, true)) return;

  document.body.classList.add(EDIT_CLASS);
  previousOrder = null;
  const bar = document.createElement('div');
  bar.className = 'cc-home-edit-bar';
  bar.innerHTML = `
    <span class="cc-home-edit-hint">Panely lze přetáhnout, skrýt i vrátit</span>
    <button type="button" data-cc-home-original></button>
    <button type="button" class="is-primary" data-cc-home-done>Hotovo</button>`;
  bar.querySelector('[data-cc-home-done]').addEventListener('click', closeHomeEdit);
  bar.querySelector('[data-cc-home-original]').addEventListener('click', () => {
    const order = readHomeOrder();
    saveOrder(previousOrder || []);
    previousOrder = previousOrder ? null : order;
    applyHomeLayout();
    updateEditBar();
  });
  document.body.appendChild(bar);
  updateEditBar();
  document.addEventListener('keydown', handleEditKeydown, true);

  window.dispatchEvent(new CustomEvent(HIDDEN_PANELS_UPDATED_EVENT));
  document.querySelector('.main-homepage')?.scrollIntoView({ block: 'start' });
}

export function closeHomeEdit() {
  if (!isEditingHome()) return;
  endDrag();
  document.body.classList.remove(EDIT_CLASS);
  document.querySelector('.cc-home-edit-bar')?.remove();
  document.querySelectorAll('.cc-home-cover').forEach((cover) => cover.remove());
  document.querySelectorAll('.cc-home-unit').forEach((unit) => unit.classList.remove('cc-home-unit'));
  document.removeEventListener('keydown', handleEditKeydown, true);
  window.dispatchEvent(new CustomEvent(HIDDEN_PANELS_UPDATED_EVENT));
}

/** Called once the panels are ready: the edit mode asked for from another page. */
export function openHomeEditFromUrl() {
  if (!isOnHomepage() || location.hash !== EDIT_HASH) return;
  history.replaceState(history.state, '', location.pathname + location.search);
  openHomeEdit();
}

function handleEditKeydown(event) {
  if (event.key !== 'Escape') return;
  event.stopPropagation();
  if (dragState) endDrag();
  else closeHomeEdit();
}

function updateEditBar() {
  const button = document.querySelector('[data-cc-home-original]');
  if (!button) return;
  button.textContent = previousOrder ? 'Vrátit moje pořadí' : 'Původní pořadí';
  button.disabled = !previousOrder && readHomeOrder().length === 0;
}

function createButton(className, text, title) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.textContent = text;
  button.title = title;
  return button;
}

function renderEditControls(units) {
  const hiddenList = readHiddenHomePanels();

  units.forEach(({ element, key, panels }) => {
    if (!key) return;
    element.classList.add('cc-home-unit');

    let cover = element.querySelector(':scope > .cc-home-cover');
    if (!cover) {
      cover = document.createElement('div');
      cover.className = 'cc-home-cover';
      cover.addEventListener('pointerdown', startDrag);
      const handle = createButton('cc-home-handle', '⠿ přesunout', 'Přetáhnout myší nebo posunout šipkami');
      handle.addEventListener('keydown', moveByKey);
      cover.append(handle);
      element.append(cover);
    }
    cover.dataset.ccKey = key;

    // Kept while nothing changes, so that a click does not lose the focused button.
    const state = panels.map((panel) => `${panel.key}:${isHomePanelHidden(hiddenList, panel)}`).join('|');
    if (cover.dataset.ccState === state) return;
    cover.dataset.ccState = state;
    cover.querySelectorAll('.cc-home-toggle').forEach((button) => button.remove());
    panels.forEach((panel) => {
      const isHidden = isHomePanelHidden(hiddenList, panel);
      const action = isHidden ? 'vrátit' : 'skrýt';
      const button = createButton(
        'cc-home-toggle',
        `${isHidden ? '↩' : '✕'} ${panels.length > 1 ? `${action}: ${panel.title}` : action}`,
        '',
      );
      button.classList.toggle('is-hidden', isHidden);
      button.addEventListener('click', () => setHomePanelHidden(panel.key, !isHidden));
      cover.append(button);
    });
  });
}

/** Keys in the order seen on the screen. */
function getVisibleKeys() {
  return getUnits()
    .filter(({ key }) => key)
    .sort((a, b) => Number(a.element.style.order) - Number(b.element.style.order))
    .map(({ key }) => key);
}

function moveByKey(event) {
  const step = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[event.key];
  if (!step) return;
  event.preventDefault();
  const { ccKey } = event.currentTarget.parentElement.dataset;
  const keys = getVisibleKeys();
  const target = keys[keys.indexOf(ccKey) + step];
  if (!target) return;
  moveHomePanel(ccKey, target, step > 0);
  event.currentTarget.scrollIntoView({ block: 'nearest' });
}

function startDrag(event) {
  if (event.button !== 0 || event.target.closest('.cc-home-toggle')) return;
  // A finger on the panel scrolls the page, on the handle it drags.
  if (event.pointerType === 'touch' && !event.target.closest('.cc-home-handle')) return;

  const cover = event.currentTarget;
  const { clientX: x, clientY: y } = event;
  dragState = { cover, key: cover.dataset.ccKey, x, y, startX: x, startY: y };
  cover.setPointerCapture?.(event.pointerId);
  cover.addEventListener('pointermove', drag);
  cover.addEventListener('pointerup', drop);
  cover.addEventListener('pointercancel', endDrag);
}

function drag(event) {
  if (!dragState) return;
  dragState.x = event.clientX;
  dragState.y = event.clientY;
  if (!dragState.label) {
    if (Math.hypot(event.clientX - dragState.startX, event.clientY - dragState.startY) < DRAG_THRESHOLD_PX) return;
    dragState.cover.parentElement.classList.add('is-dragged');
    dragState.label = document.createElement('div');
    dragState.label.className = 'cc-home-drag-label';
    dragState.label.textContent = dragState.key.replace(/\s*-$/, '');
    dragState.line = document.createElement('div');
    dragState.line.className = 'cc-home-drop-line';
    document.body.append(dragState.label, dragState.line);
    dragState.scrollTimer = setInterval(scrollAtEdge, 16);
  }
  updateDropTarget();
}

function scrollAtEdge() {
  const { y } = dragState;
  const fromBottom = window.innerHeight - y;
  const speed = y < SCROLL_EDGE_PX ? y - SCROLL_EDGE_PX : Math.max(0, SCROLL_EDGE_PX - fromBottom);
  if (!speed) return;
  window.scrollBy(0, speed / 4);
  updateDropTarget();
}

function updateDropTarget() {
  const { x, y, label, line, cover } = dragState;
  label.style.left = `${x + 14}px`;
  label.style.top = `${y + 10}px`;

  const target = document.elementsFromPoint(x, y).find((element) => element.matches('.cc-home-cover'));
  dragState.target = target && target !== cover ? target : null;
  line.hidden = !dragState.target;
  if (!dragState.target) return;

  const rect = target.getBoundingClientRect();
  const isWide = rect.width > target.closest('.main-homepage').clientWidth * 0.6;
  dragState.isAfter = isWide ? y > rect.top + rect.height / 2 : x > rect.left + rect.width / 2;
  const { isAfter } = dragState;
  const box = isWide
    ? { left: rect.left, top: (isAfter ? rect.bottom : rect.top) - 2, width: rect.width, height: 4 }
    : { left: (isAfter ? rect.right : rect.left) - 2, top: rect.top, width: 4, height: rect.height };
  Object.entries(box).forEach(([name, value]) => {
    line.style[name] = `${value}px`;
  });
}

function drop() {
  const { key, target, isAfter } = dragState || {};
  endDrag();
  if (target) moveHomePanel(key, target.dataset.ccKey, isAfter);
}

function endDrag() {
  if (!dragState) return;
  const { cover, label, line, scrollTimer } = dragState;
  clearInterval(scrollTimer);
  label?.remove();
  line?.remove();
  cover.parentElement?.classList.remove('is-dragged');
  cover.removeEventListener('pointermove', drag);
  cover.removeEventListener('pointerup', drop);
  cover.removeEventListener('pointercancel', endDrag);
  dragState = null;
}

// ── Preview for the list of hidden panels in the menu ────────────────────────

const PREVIEW_SCALE = 0.55;

export function hideHomePanelPreview() {
  document.querySelector('.cc-home-preview')?.remove();
}

/** Small copy of the panel beside the menu; the page has to have the panel, elsewhere nothing shows. */
export function showHomePanelPreview(title, anchor) {
  hideHomePanelPreview();
  const panel = findHomePanels().find(({ key }) => homePanelsListIncludes([title], key));
  if (!panel) return;

  const box = panel.header.closest('.updated-box, .box, .updated-box-homepage-video') || panel.wrapper;
  const isWide = Boolean(box.closest('.column-100, .updated-box-group'));
  const width = isWide ? 1000 : 492;
  const scale = isWide ? PREVIEW_SCALE / 1.6 : PREVIEW_SCALE;

  const copy = box.cloneNode(true);
  copy
    .querySelectorAll('script, iframe, video, .cc-home-cover, .cc-hide-panel-btn, .cc-hide-video-btn')
    .forEach((element) => element.remove());
  [copy, ...copy.querySelectorAll('[id]')].forEach((element) => element.removeAttribute('id'));
  copy.style.display = '';

  const preview = document.createElement('div');
  preview.className = 'cc-home-preview';
  preview.setAttribute('aria-hidden', 'true');
  const scaled = document.createElement('div');
  scaled.style.cssText = `width: ${width}px; transform: scale(${scale}); transform-origin: 0 0;`;
  scaled.append(copy);
  preview.append(scaled);
  document.body.append(preview);

  const height = Math.min(scaled.offsetHeight * scale, 320);
  preview.style.width = `${width * scale}px`;
  preview.style.height = `${height}px`;
  const menu = (anchor.closest('.dropdown-content') || anchor).getBoundingClientRect();
  const left = menu.left - width * scale - 14;
  preview.style.left = `${left >= 8 ? left : Math.min(menu.right + 12, window.innerWidth - width * scale - 14)}px`;
  preview.style.top = `${Math.max(8, Math.min(anchor.getBoundingClientRect().top - 20, window.innerHeight - height - 14))}px`;
}
