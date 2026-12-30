import {
  HOVER_PREVIEW_CACHE_GROUP_PREFIX,
  HOVER_PREVIEW_CACHE_HOURS_KEY,
  HOVER_PREVIEW_CACHE_PREFIX,
  HOVER_PREVIEW_ENABLED_KEY,
  HOVER_PREVIEW_PIN_HINT_SEEN_KEY,
  HOVER_PREVIEW_SETTINGS_CHANGED_EVENT,
  LINK_ICONS_ENABLED_KEY,
  LINK_ICONS_POSITION_KEY,
} from './config.js';
import { logActivity } from './activity-log.js';
import { applyConfiguredLinkIcons } from './link-icons.js';
import { trySetItem } from './storage.js';
import { getFeatureState } from './utils.js';
import { HOVER_PREVIEW_PROVIDERS } from './hover-preview-providers.js';

// One card belongs to the link on the page ("primary"), one to a link inside another card ("secondary").
//   root      the card element, null until first needed or once it was pinned
//   anchor    link whose card is shown
//   candidate link under the mouse whose card is about to be shown
//   token     changes whenever the candidate does, so a late response is thrown away
const createLevel = (className) => ({
  className,
  root: null,
  anchor: null,
  candidate: null,
  token: 0,
  showTimer: null,
  hideTimer: null,
  pendingShow: null,
  opening: null,
});
let primary = createLevel('cc-hover-preview');
let secondary = createLevel('cc-hover-preview cc-hover-preview-secondary');
const LEVELS = () => [primary, secondary];
let mouseX = 0;
let mouseY = 0;
const suppressedTitles = [];
const frozenPreviewRoots = [];
let dragState = null;
let loadingIndicator;
let pendingLoadingIndicators = 0;
let longPressState = null;
let suppressNextClick = false;

const LONG_PRESS_MS = 450;
const SHOW_DELAY_MS = 120;
// Time to get from the link into the card without losing it.
const HIDE_DELAY_MS = 250;
const LONG_PRESS_MOVE_TOLERANCE_PX = 12;
const DRAG_INTENT_MS = 150;
const LINK_GAP_PX = 8;
const VIEWPORT_MARGIN_PX = 10;
// On a long link the card opens this far from the mouse at most, over the rest of the link.
const MAX_CARD_DISTANCE_PX = 240;
const PIN_HINT_HTML =
  '<div class="cc-hover-preview-hint">Připnout: <kbd>Ctrl</kbd> nebo špendlík v rohu</div>';
const PIN_BUTTON_HTML =
  '<button type="button" class="cc-hover-preview-corner-btn" data-cc-hover-pin title="Připnout (Ctrl)" aria-label="Připnout náhled"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M15 3l6 6-2 1-1-.5-4 4 .5 4.5-1.5 1.5-4.5-4.5L3 20.5 3.5 21 3 21v-.5L8.5 15 4 10.5 5.5 9l4.5.5 4-4L13.5 4.5z"/></svg></button>';
const CLOSE_BUTTON_HTML =
  '<button type="button" class="cc-hover-preview-corner-btn" data-cc-hover-close title="Zavřít (Esc zavře všechny)" aria-label="Zavřít náhled">×</button>';

/**
 * Detects a lone tap of a modifier key (press + release with nothing else in between),
 * so Ctrl+C, Ctrl+click and other shortcuts never pin a preview by accident.
 */
export function createModifierTapDetector(key = 'Control') {
  let armed = false;
  return {
    keydown(event) {
      armed = event.key === key && !event.repeat && !event.altKey && !event.shiftKey && !event.metaKey;
    },
    keyup(event) {
      const isTap = armed && event.key === key;
      armed = false;
      return isTap;
    },
    cancel() {
      armed = false;
    },
  };
}

const inflightRequests = new Map();

function ensureRoot(level) {
  if (!level.root) {
    level.root = document.createElement('div');
    level.root.className = level.className;
    level.root.setAttribute('aria-hidden', 'true');
    document.body.appendChild(level.root);
  }

  return level.root;
}

function isShown(level) {
  return Boolean(level.root?.classList.contains('is-visible'));
}

function ensureLoadingIndicator() {
  if (!loadingIndicator) {
    loadingIndicator = document.createElement('div');
    loadingIndicator.className = 'cc-hover-preview-loading';
    loadingIndicator.setAttribute('aria-hidden', 'true');
    loadingIndicator.innerHTML = '<span class="cc-hover-preview-loading-dot"></span>';
    document.body.appendChild(loadingIndicator);
  }

  return loadingIndicator;
}

function hidePreview(root) {
  if (!root) return;
  root.classList.remove('is-visible');
  root.classList.remove('is-frozen');
  root.dataset.provider = '';
  root.setAttribute('aria-hidden', 'true');
  root.innerHTML = '';
  root.__ccPreviewData = null;
  root.__ccPreviewMeta = null;
  root.__ccDeferredPromise = null;
  root.style.zIndex = '';
}

function showLoadingIndicator() {
  pendingLoadingIndicators += 1;
  const indicator = ensureLoadingIndicator();
  indicator.classList.add('is-visible');
  indicator.setAttribute('aria-hidden', 'false');
  indicator.style.left = `${Math.max(8, mouseX + 14)}px`;
  indicator.style.top = `${Math.max(8, mouseY + 14)}px`;
}

function hideLoadingIndicator({ force = false } = {}) {
  pendingLoadingIndicators = force ? 0 : Math.max(0, pendingLoadingIndicators - 1);
  if (pendingLoadingIndicators > 0) return;
  if (!loadingIndicator) return;
  loadingIndicator.classList.remove('is-visible');
  loadingIndicator.setAttribute('aria-hidden', 'true');
}

function isFrozenRoot(root) {
  return frozenPreviewRoots.includes(root);
}

function getTopFrozenRoot() {
  return frozenPreviewRoots[frozenPreviewRoots.length - 1] || null;
}

/** Later cards lie over earlier ones, the unpinned ones over all pinned. */
function refreshStacking() {
  frozenPreviewRoots.forEach((root, index) => {
    root.style.zIndex = String(10030 + index);
  });
  const top = 10030 + frozenPreviewRoots.length;
  if (primary.root) primary.root.style.zIndex = String(top);
  if (secondary.root) secondary.root.style.zIndex = String(top + 1);
}

function bringToFront(root) {
  const index = frozenPreviewRoots.indexOf(root);
  if (index === -1 || index === frozenPreviewRoots.length - 1) return;
  frozenPreviewRoots.push(...frozenPreviewRoots.splice(index, 1));
  refreshStacking();
}

function getPreviewRootFromTarget(target) {
  return target instanceof Element ? target.closest('.cc-hover-preview') : null;
}

function restoreSuppressedTitles() {
  while (suppressedTitles.length > 0) {
    const item = suppressedTitles.pop();
    if (item?.element?.isConnected) {
      item.element.setAttribute('title', item.title);
    }
  }
}

function suppressNativeTitles(target) {
  restoreSuppressedTitles();

  let element = target instanceof Element ? target : target?.parentElement || null;
  while (element && element !== document.body) {
    if (element.hasAttribute('title')) {
      suppressedTitles.push({ element, title: element.getAttribute('title') || '' });
      element.removeAttribute('title');
    }
    element = element.parentElement;
  }
}

function getAnchorFromTarget(target) {
  let element = target instanceof Element ? target : target?.parentElement || null;
  while (element) {
    if (element.matches?.('a[href]')) return element;
    if (element.hasAttribute?.('title')) {
      const titledAnchor = element.querySelector?.('a[href]');
      if (titledAnchor) return titledAnchor;
    }
    element = element.parentElement;
  }

  return null;
}

async function updateFrozenFilmPoster(root, direction) {
  if (!root?.__ccPreviewData) return;

  if (!root.__ccPreviewData.posters || root.__ccPreviewData.posters.length <= 1) {
    await ensureDeferredPreviewData(root);
  }

  if (!root?.__ccPreviewData?.posters?.length || root.__ccPreviewData.posters.length <= 1) return;

  const posters = root.__ccPreviewData.posters;
  const nextIndex = (Number(root.__ccPreviewData.posterIndex || 0) + direction + posters.length) % posters.length;

  root.__ccPreviewData.posterIndex = nextIndex;

  const image = root.querySelector('.cc-hover-preview-image');
  const index = root.querySelector('.cc-hover-preview-poster-index');
  if (image) {
    image.src = posters[nextIndex].imageUrl;
    image.classList.remove('empty-image');
  }
  if (index) {
    index.textContent = `${nextIndex + 1}/${posters.length}`;
  }
}

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/** Moves the card so that all of it is on the screen. */
function placeCard(root, left, top) {
  const { width, height } = root.getBoundingClientRect();
  root.style.left = `${clamp(left, VIEWPORT_MARGIN_PX, window.innerWidth - width - VIEWPORT_MARGIN_PX)}px`;
  root.style.top = `${clamp(top, VIEWPORT_MARGIN_PX, window.innerHeight - height - VIEWPORT_MARGIN_PX)}px`;
}

/**
 * Where the card of a link opens: beside it, so the way into the card is straight and the
 * links above and below stay reachable. Under or over the link only when neither side has room.
 */
export function getCardPosition(link, card, pointerX, viewport) {
  const right = Math.min(link.right, pointerX + MAX_CARD_DISTANCE_PX) + LINK_GAP_PX;
  const left = Math.max(link.left, pointerX - MAX_CARD_DISTANCE_PX) - LINK_GAP_PX - card.width;
  const beside = link.top - 12;

  if (right + card.width + VIEWPORT_MARGIN_PX <= viewport.width) return { left: right, top: beside };
  if (left >= VIEWPORT_MARGIN_PX) return { left, top: beside };

  const under = link.bottom + LINK_GAP_PX;
  const over = link.top - LINK_GAP_PX - card.height;
  const fitsUnder = under + card.height + VIEWPORT_MARGIN_PX <= viewport.height;
  return { left: pointerX - card.width / 2, top: fitsUnder || over < VIEWPORT_MARGIN_PX ? under : over };
}

function placeCardByLink(root, anchor) {
  // A link broken into lines has one rectangle for each, take the one under the mouse.
  const link =
    [...anchor.getClientRects()].find((rect) => mouseY >= rect.top - 2 && mouseY <= rect.bottom + 2) ||
    anchor.getBoundingClientRect();
  const viewport = { width: window.innerWidth, height: window.innerHeight };
  const { left, top } = getCardPosition(link, root.getBoundingClientRect(), mouseX, viewport);
  placeCard(root, left, top);
}

function keepOnScreen(root) {
  const { left, top } = root.getBoundingClientRect();
  placeCard(root, left, top);
}

function moveLoadingIndicator() {
  if (!loadingIndicator?.classList.contains('is-visible')) return;
  loadingIndicator.style.left = `${Math.max(8, mouseX + 14)}px`;
  loadingIndicator.style.top = `${Math.max(8, mouseY + 14)}px`;
}

function getMaxCacheAgeMs() {
  return Number.parseInt(localStorage.getItem(HOVER_PREVIEW_CACHE_HOURS_KEY) || '24', 10) * 60 * 60 * 1000;
}

function cleanExpiredCache() {
  const now = Date.now();
  const maxAgeMs = getMaxCacheAgeMs();

  for (let index = localStorage.length - 1; index >= 0; index--) {
    const key = localStorage.key(index);
    if (!key) continue;

    if (key.startsWith('cc_creator_')) {
      localStorage.removeItem(key);
      continue;
    }

    if (!key.startsWith(HOVER_PREVIEW_CACHE_GROUP_PREFIX)) continue;
    if (!key.startsWith(HOVER_PREVIEW_CACHE_PREFIX)) {
      localStorage.removeItem(key);
      continue;
    }

    try {
      const cachedItem = JSON.parse(localStorage.getItem(key));
      if (!cachedItem?.timestamp || now - cachedItem.timestamp > maxAgeMs) {
        localStorage.removeItem(key);
      }
    } catch {
      localStorage.removeItem(key);
    }
  }
}

function writePreviewCache(cacheKey, value) {
  trySetItem(cacheKey, JSON.stringify(value));
}

function isHoverPreviewEnabled() {
  return getFeatureState(HOVER_PREVIEW_ENABLED_KEY, true);
}

function isProviderEnabled(provider) {
  return isHoverPreviewEnabled() && getFeatureState(provider.storageKey, true);
}

function getProviderForAnchor(anchor) {
  return HOVER_PREVIEW_PROVIDERS.find((provider) => provider.matches(anchor));
}

function shouldIgnoreAnchor(anchor) {
  if (!(anchor instanceof Element)) return true;

  if (
    anchor.closest(
      '.tabs-review-content nav.tab-nav, .tabs-review-content .box-more-bar, .tabs-review-content .pagination',
    )
  ) {
    return true;
  }

  const reviewArticle = anchor.closest('article[data-film-review]');
  if (!reviewArticle) return false;

  if (anchor.closest('.article-header-review-action')) return true;
  if (anchor.matches('.a-edit-review, [data-open-review-form], .permanent-link')) return true;

  return false;
}

function getProviderById(providerId) {
  return HOVER_PREVIEW_PROVIDERS.find((provider) => provider.id === providerId) || null;
}

function applyPreviewLinkIcons(root) {
  if (!root) return;

  applyConfiguredLinkIcons(root, {
    iconsEnabled: getFeatureState(LINK_ICONS_ENABLED_KEY, true),
    position: localStorage.getItem(LINK_ICONS_POSITION_KEY) === 'after' ? 'after' : 'before',
    isProviderEnabled: (provider) => getFeatureState(provider.storageKey, true),
    selectors: '.cc-hover-preview-review-body a[href]',
    blockedClosestSelectors: '.cc-hover-preview-review-no-block',
  });
}

async function loadProviderData(provider, url) {
  if (typeof provider.fetchData === 'function') {
    return provider.fetchData({ url });
  }

  const response = await fetch(url);
  if (!response.ok) {
    logActivity('hover', `Preview request failed: ${provider.id} ${url} (HTTP ${response.status})`, 'warn');
    return null;
  }

  const html = await response.text();
  const documentNode = new DOMParser().parseFromString(html, 'text/html');
  return provider.parseDocument(documentNode, { url });
}

async function fetchPreviewData(provider, normalizedUrl) {
  const entityKey = provider.getEntityKey(normalizedUrl);
  if (!entityKey) return null;

  const cacheKey = `${HOVER_PREVIEW_CACHE_PREFIX}${provider.id}_${entityKey}`;
  const requestKey = `${provider.id}:${entityKey}`;
  const maxAgeMs = getMaxCacheAgeMs();

  try {
    const cached = JSON.parse(localStorage.getItem(cacheKey));
    // `isCacheCurrent` lets a provider drop entries cached before it learned a new field.
    const isCurrent = provider.isCacheCurrent ? provider.isCacheCurrent(cached?.data) : true;
    if (cached?.timestamp && isCurrent && Date.now() - cached.timestamp < maxAgeMs) {
      logActivity('hover', `Preview from cache: ${provider.id} ${normalizedUrl}`, 'debug');
      return cached.data;
    }
  } catch {}

  if (inflightRequests.has(requestKey)) {
    return inflightRequests.get(requestKey);
  }

  const request = (async () => {
    try {
      const started = Date.now();
      const data = await loadProviderData(provider, normalizedUrl);
      if (!data) {
        logActivity('hover', `Preview has no data: ${provider.id} ${normalizedUrl}`, 'warn');
        return null;
      }
      logActivity('hover', `Preview loaded: ${provider.id} ${normalizedUrl} ${Date.now() - started} ms`, 'debug');

      writePreviewCache(cacheKey, { timestamp: Date.now(), data });
      if (Math.random() < 0.1) cleanExpiredCache();
      return data;
    } catch (error) {
      logActivity(
        'hover',
        `Preview failed to load: ${provider.id} ${normalizedUrl}: ${error?.message || error}`,
        'warn',
      );
      return null;
    } finally {
      inflightRequests.delete(requestKey);
    }
  })();

  inflightRequests.set(requestKey, request);
  return request;
}

/** Opens the card after a short rest on the link, so a mouse that only passes over it opens nothing. */
function setCandidate(level, anchor, provider) {
  dropCandidate(level);
  level.candidate = anchor;
  const { token } = level;
  level.pendingShow = () => showCard(level, anchor, provider, token);
  level.showTimer = setTimeout(() => openCandidate(level), SHOW_DELAY_MS);
}

function dropCandidate(level) {
  if (!level.candidate) return;
  clearTimeout(level.showTimer);
  level.pendingShow = null;
  level.candidate = null;
  level.token++;
  hideLoadingIndicator({ force: true });
}

/** Opens the waiting card now; resolves once it is shown. */
async function openCandidate(level) {
  clearTimeout(level.showTimer);
  if (level.pendingShow) {
    level.opening = level.pendingShow();
    level.pendingShow = null;
  }
  await level.opening;
}

async function ensureDeferredPreviewData(root) {
  const previewData = root?.__ccPreviewData;
  const previewMeta = root?.__ccPreviewMeta;
  const provider = getProviderById(previewMeta?.providerId);

  if (!root || !previewData || !provider || typeof provider.loadDeferredData !== 'function') {
    return previewData || null;
  }

  if (previewData.deferredLoaded) return previewData;
  if (root.__ccDeferredPromise) return root.__ccDeferredPromise;

  root.__ccDeferredPromise = (async () => {
    const currentData = root.__ccPreviewData;
    const deferredData = await provider.loadDeferredData({
      url: previewMeta.normalizedUrl,
      data: currentData,
    });

    const nextData = {
      ...(deferredData || currentData),
      posterIndex: Number(currentData?.posterIndex || 0),
      deferredLoaded: true,
    };

    const posters = Array.isArray(nextData.posters) ? nextData.posters : [];
    if (posters.length > 0) {
      nextData.posterIndex = Math.min(nextData.posterIndex, posters.length - 1);
    }

    if (!root.isConnected) return nextData;

    root.innerHTML = provider.render(nextData);
    root.insertAdjacentHTML('afterbegin', isFrozenRoot(root) ? CLOSE_BUTTON_HTML : PIN_BUTTON_HTML);
    root.__ccPreviewData = nextData;
    root.dataset.provider = provider.id;
    root.setAttribute('aria-hidden', root.classList.contains('is-visible') ? 'false' : 'true');
    applyPreviewLinkIcons(root);
    keepOnScreen(root);
    return nextData;
  })().finally(() => {
    if (root) root.__ccDeferredPromise = null;
  });

  return root.__ccDeferredPromise;
}

async function showCard(level, anchor, provider, token) {
  if (!isProviderEnabled(provider)) return;

  const normalizedUrl = provider.normalizeUrl(anchor.href);
  if (!normalizedUrl) return;

  showLoadingIndicator();
  const data = await fetchPreviewData(provider, normalizedUrl);
  if (token !== level.token) return;
  hideLoadingIndicator({ force: true });
  if (!data) return;

  if (level === primary) hideLevel(secondary);
  clearTimeout(level.hideTimer);
  level.hideTimer = null;
  level.candidate = null;
  level.anchor = anchor;

  const root = ensureRoot(level);
  root.innerHTML = provider.render(data);
  root.__ccPreviewData = {
    ...data,
    posterIndex: 0,
    deferredLoaded: typeof provider.loadDeferredData !== 'function',
  };
  root.__ccPreviewMeta = {
    providerId: provider.id,
    normalizedUrl,
  };
  if (localStorage.getItem(HOVER_PREVIEW_PIN_HINT_SEEN_KEY) !== '1') {
    root.insertAdjacentHTML('beforeend', PIN_HINT_HTML);
  }
  root.insertAdjacentHTML('afterbegin', PIN_BUTTON_HTML);
  root.dataset.provider = provider.id;
  root.classList.add('is-visible');
  root.setAttribute('aria-hidden', 'false');
  applyPreviewLinkIcons(root);
  refreshStacking();
  placeCardByLink(root, anchor);
}

function hideLevel(level) {
  dropCandidate(level);
  clearTimeout(level.hideTimer);
  level.hideTimer = null;
  level.anchor = null;
  hidePreview(level.root);
}

function clearActivePreview() {
  LEVELS().forEach(hideLevel);
  restoreSuppressedTitles();
  hideLoadingIndicator({ force: true });
}

/**
 * Keeps a card while the mouse is on its link, on the card itself or on a card opened from it,
 * or while text in it is selected;
 * hides it a moment after the mouse went elsewhere.
 */
function updateHiding(target) {
  const selection = window.getSelection();
  const hasSelection = (root) => !selection.isCollapsed && root.contains(selection.anchorNode);
  const isOver = (level) =>
    isShown(level) &&
    (level.root.contains(target) || Boolean(level.anchor?.contains(target)) || hasSelection(level.root));
  const overSecondary = isOver(secondary);
  const keep = new Map([
    [secondary, overSecondary],
    [primary, isOver(primary) || (overSecondary && primary.root?.contains(secondary.anchor))],
  ]);

  for (const [level, isKept] of keep) {
    if (isKept) {
      clearTimeout(level.hideTimer);
      level.hideTimer = null;
    } else if (isShown(level) && !level.hideTimer) {
      level.hideTimer = setTimeout(() => {
        const candidate = level.candidate;
        if (!candidate) {
          hideLevel(level);
          return;
        }
        // The next card is still loading.
        level.hideTimer = null;
        level.anchor = null;
        hidePreview(level.root);
      }, HIDE_DELAY_MS);
    }
  }
}

function clearAllPreviews() {
  clearActivePreview();
  frozenPreviewRoots.splice(0).forEach((root) => {
    hidePreview(root);
    root.remove();
  });
  refreshStacking();
}

function closeFrozenPreview(root) {
  const index = frozenPreviewRoots.indexOf(root);
  if (index === -1) return;

  frozenPreviewRoots.splice(index, 1);
  hidePreview(root);
  root.remove();
  restoreSuppressedTitles();
  hideLevel(secondary);
  refreshStacking();
}

function pinPreviewRoot(root) {
  root.classList.add('is-frozen');
  root.querySelector('.cc-hover-preview-hint')?.remove();
  root.querySelector('[data-cc-hover-pin]')?.remove();
  root.insertAdjacentHTML('afterbegin', CLOSE_BUTTON_HTML);
  frozenPreviewRoots.push(root);
  refreshStacking();
  restoreSuppressedTitles();
  trySetItem(HOVER_PREVIEW_PIN_HINT_SEEN_KEY, '1');
  void ensureDeferredPreviewData(root);
}

/** Pins the card currently shown (a nested one takes precedence). Returns whether anything was pinned. */
function pinVisiblePreview() {
  const level = [secondary, primary].find(isShown);
  if (!level) return false;
  pinLevel(level);
  return true;
}

/** The card stays where it is, the next one gets an element of its own. */
function pinLevel(level) {
  const { root } = level;
  level.root = null;
  hideLevel(level);
  pinPreviewRoot(root);
}

function cancelLongPress() {
  if (!longPressState) return;
  clearTimeout(longPressState.timer);
  longPressState = null;
}

/** The preview settings changed: what was switched off must not stay on the page. */
function refreshActivePreview() {
  LEVELS().forEach((level) => {
    const provider = getProviderById(level.root?.__ccPreviewMeta?.providerId);
    if (!isHoverPreviewEnabled() || (provider && !isProviderEnabled(provider))) hideLevel(level);
  });
}

function resetHoverPreviewStateForTests() {
  restoreSuppressedTitles();
  LEVELS().forEach(hideLevel);
  [primary.root, secondary.root, loadingIndicator, ...frozenPreviewRoots].forEach((root) => root?.remove());

  primary = createLevel(primary.className);
  secondary = createLevel(secondary.className);
  mouseX = 0;
  mouseY = 0;
  suppressedTitles.length = 0;
  frozenPreviewRoots.length = 0;
  dragState = null;
  loadingIndicator = null;
  pendingLoadingIndicators = 0;
  cancelLongPress();
  suppressNextClick = false;
  inflightRequests.clear();
}

export const __hoverPreviewTestApi = {
  clearActivePreview,
  closeFrozenPreview,
  ensureLoadingIndicator,
  ensurePreviewRoot: () => ensureRoot(primary),
  pinVisiblePreview,
  getFrozenPreviewRoots() {
    return [...frozenPreviewRoots];
  },
  shouldIgnoreAnchor,
  writePreviewCache,
  hideLoadingIndicator,
  resetHoverPreviewStateForTests,
  showLoadingIndicator,
  getPendingLoadingIndicators() {
    return pendingLoadingIndicators;
  },
};

export function initializeHoverPreviews() {
  document.addEventListener(
    'mousemove',
    (event) => {
      mouseX = event.clientX;
      mouseY = event.clientY;
      moveLoadingIndicator();
    },
    true,
  );

  document.addEventListener(
    'mouseover',
    (event) => {
      const card = getPreviewRootFromTarget(event.target);
      // With a button held the mouse is selecting text, it may leave the card.
      if (!event.buttons) updateHiding(event.target);

      // Links in a card open their card beside it, except in a card opened that way: pin that one first.
      const level = card ? secondary : primary;
      if (card) dropCandidate(primary);
      if (card && card === secondary.root) return;

      const anchor = getAnchorFromTarget(event.target);
      if (!anchor || anchor.closest('[data-cc-no-preview]')) return;
      if (!card && shouldIgnoreAnchor(anchor)) return;

      const provider = getProviderForAnchor(anchor);
      if (!provider || !isProviderEnabled(provider)) return;

      suppressNativeTitles(event.target);
      if (level.candidate === anchor) return;
      if (level.anchor === anchor && isShown(level)) {
        dropCandidate(level);
        return;
      }
      setCandidate(level, anchor, provider);
    },
    true,
  );

  document.addEventListener(
    'mouseout',
    (event) => {
      LEVELS().forEach((level) => {
        if (level.candidate && !level.candidate.contains(event.relatedTarget)) dropCandidate(level);
      });
      const anchor = getAnchorFromTarget(event.target);
      if (anchor && !anchor.contains(event.relatedTarget)) restoreSuppressedTitles();
      // Out of the window: nothing else will be hovered.
      if (!event.relatedTarget && !event.buttons) updateHiding(null);
    },
    true,
  );

  // The end of a text selection that went out of the card.
  // A click on selected text clears the selection only after `mouseup`.
  document.addEventListener('mouseup', (event) => setTimeout(() => updateHiding(event.target)), true);

  // Tap Ctrl alone: pin the shown preview, or close the last pinned one when nothing is shown.
  const pinKeyTap = createModifierTapDetector('Control');
  document.addEventListener(
    'keydown',
    (event) => {
      pinKeyTap.keydown(event);
      if (event.key === 'Escape') {
        clearAllPreviews();
      }
    },
    true,
  );
  document.addEventListener(
    'keyup',
    (event) => {
      if (!pinKeyTap.keyup(event)) return;
      const waiting = LEVELS().find((level) => level.candidate);
      if (waiting) {
        const { token } = waiting;
        // Not opened yet: open it right away and pin it, unless the mouse leaves meanwhile.
        openCandidate(waiting).then(() => {
          if (waiting.token === token && isShown(waiting)) pinLevel(waiting);
        });
        return;
      }
      if (!pinVisiblePreview()) closeFrozenPreview(getTopFrozenRoot());
    },
    true,
  );
  document.addEventListener('wheel', () => pinKeyTap.cancel(), { capture: true, passive: true });
  window.addEventListener('blur', () => pinKeyTap.cancel());

  // Mouse-only pinning: hold the left button on a link whose preview is shown.
  document.addEventListener(
    'pointerdown',
    (event) => {
      pinKeyTap.cancel();
      cancelLongPress();
      suppressNextClick = false;
      if (event.button !== 0 || (event.pointerType && event.pointerType !== 'mouse')) return;

      const anchor = getAnchorFromTarget(event.target);
      if (!anchor || !getProviderForAnchor(anchor)) return;

      longPressState = {
        startedAt: performance.now(),
        x: event.clientX,
        y: event.clientY,
        timer: setTimeout(() => {
          longPressState = null;
          if (pinVisiblePreview()) suppressNextClick = true;
        }, LONG_PRESS_MS),
      };
    },
    true,
  );
  document.addEventListener(
    'pointermove',
    (event) => {
      if (!longPressState) return;
      const distance = Math.hypot(event.clientX - longPressState.x, event.clientY - longPressState.y);
      if (distance > LONG_PRESS_MOVE_TOLERANCE_PX) cancelLongPress();
    },
    true,
  );
  ['pointerup', 'pointercancel'].forEach((type) => document.addEventListener(type, cancelLongPress, true));
  // A held hand is never quite still and the browser would start dragging the link after a few pixels.
  // Only a drag right after the press is meant as one.
  document.addEventListener(
    'dragstart',
    (event) => {
      if (longPressState && performance.now() - longPressState.startedAt > DRAG_INTENT_MS) event.preventDefault();
      else cancelLongPress();
    },
    true,
  );

  document.addEventListener(
    'click',
    (event) => {
      if (suppressNextClick) {
        suppressNextClick = false;
        event.preventDefault();
        event.stopPropagation();
        return;
      }

      const closeButton = event.target instanceof Element ? event.target.closest('[data-cc-hover-close]') : null;
      if (closeButton) {
        event.preventDefault();
        event.stopPropagation();
        closeFrozenPreview(getPreviewRootFromTarget(closeButton));
        return;
      }

      if (event.target instanceof Element && event.target.closest('[data-cc-hover-pin]')) {
        event.preventDefault();
        event.stopPropagation();
        const card = getPreviewRootFromTarget(event.target);
        const level = LEVELS().find(({ root }) => root === card);
        if (level) pinLevel(level);
        return;
      }

      const button = event.target instanceof Element ? event.target.closest('[data-cc-hover-poster-dir]') : null;
      const root = getPreviewRootFromTarget(button);
      if (!button || !root) return;

      event.preventDefault();
      event.stopPropagation();
      void updateFrozenFilmPoster(root, Number(button.getAttribute('data-cc-hover-poster-dir') || '0'));
    },
    true,
  );

  document.addEventListener(
    'pointerdown',
    (event) => {
      const root = getPreviewRootFromTarget(event.target);
      const handle =
        event.target instanceof Element
          ? event.target.closest(
              '.cc-hover-preview-top, .cc-hover-preview-card:not(:has(.cc-hover-preview-top)) > .cc-hover-preview-title',
            )
          : null;
      bringToFront(root);
      if (!root || !handle || !isFrozenRoot(root)) return;
      if (event.target instanceof Element && event.target.closest('a, button')) return;

      const rect = root.getBoundingClientRect();
      dragState = {
        root,
        offsetX: event.clientX - rect.left,
        offsetY: event.clientY - rect.top,
      };
      root.classList.add('is-dragging');
      event.preventDefault();
    },
    true,
  );

  document.addEventListener(
    'pointermove',
    (event) => {
      if (!dragState?.root?.isConnected) return;

      const rect = dragState.root.getBoundingClientRect();
      const nextLeft = Math.min(window.innerWidth - rect.width - 8, Math.max(8, event.clientX - dragState.offsetX));
      const nextTop = Math.min(window.innerHeight - rect.height - 8, Math.max(8, event.clientY - dragState.offsetY));

      dragState.root.style.left = `${nextLeft}px`;
      dragState.root.style.top = `${nextTop}px`;
    },
    true,
  );

  document.addEventListener(
    'pointerup',
    () => {
      if (!dragState?.root) return;
      dragState.root.classList.remove('is-dragging');
      dragState = null;
    },
    true,
  );

  // The link moved away from under the mouse; a card under the mouse and the pinned ones stay.
  window.addEventListener(
    'scroll',
    (event) => {
      if (event.target !== document) return;
      if (LEVELS().some((level) => isShown(level) && level.root.matches(':hover'))) return;
      clearActivePreview();
    },
    true,
  );
  window.addEventListener(HOVER_PREVIEW_SETTINGS_CHANGED_EVENT, refreshActivePreview);

  cleanExpiredCache();
}
