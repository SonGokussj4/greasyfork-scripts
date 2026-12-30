import htmlContent from './settings-button-content.html';
import { initializeRatingsLoader } from './ratings-loader.js';
import { initializeReviewsLoader } from './reviews-loader.js';
import { initializeRatingsSync, performCloudSync } from './ratings-sync.js';
import { clearRatingsCheckReport, initializeRatingsCheckAlerts } from './ratings-check.js';
import { readHiddenReviewers, saveHiddenReviewers } from './hidden-reviewers.js';
import { deleteAllDataFromIndexedDB, trySetItem } from './storage.js';
import {
  ADD_RATINGS_DATE_KEY,
  CLICKABLE_HEADER_BOXES_KEY,
  GALLERY_IMAGE_LINKS_ENABLED_KEY,
  HIDDEN_PANELS_LIST_KEY,
  HOME_PANELS_ORDER_KEY,
  HOME_TRAILERS_WIDE_KEY,
  HIDDEN_PANELS_UPDATED_EVENT,
  HIDE_HOME_PANELS_KEY,
  HIDE_REVIEWS_SECTION_COLLAPSED_KEY,
  HIDE_SELECTED_REVIEWS_KEY,
  HIDE_SELECTED_REVIEWS_LIST_KEY,
  HOVER_PREVIEW_CACHE_HOURS_KEY,
  HOVER_PREVIEW_ENABLED_KEY,
  HOVER_PREVIEW_PIN_HINT_SEEN_KEY,
  HOVER_PREVIEW_SECTION_COLLAPSED_KEY,
  HOVER_PREVIEW_SETTINGS_CHANGED_EVENT,
  INDEXED_DB_NAME,
  RATINGS_STORE_NAME,
  REVIEWS_DB_NAME,
  REVIEWS_STORE_NAME,
  REVIEWS_UPDATED_EVENT,
  FILM_ACTIONS_HIDE_KEY,
  MY_DISCUSSIONS_HIDDEN_LIST_KEY,
  FILM_ACTIONS_SECTION_COLLAPSED_KEY,
  FILM_TABS_HIDE_KEY,
  FILM_TABS_SECTION_COLLAPSED_KEY,
  LINK_ICONS_ENABLED_KEY,
  LINK_ICONS_UPDATED_EVENT,
  LINK_ICONS_POSITION_KEY,
  RATINGS_TABLE_SEARCH_FIELDS_KEY,
  RATINGS_CHECK_REPORT_KEY,
  RATINGS_ESTIMATE_KEY,
  RATINGS_FROM_FAVORITES_KEY,
  SETTINGSNAME,
  SHOW_ALL_CREATOR_TABS_KEY,
  SHOW_RATINGS_IN_DIARIES_KEY,
  SHOW_RATINGS_IN_FOREIGN_REVIEWS_KEY,
  SHOW_RATINGS_IN_REVIEWS_KEY,
  SHOW_RATINGS_KEY,
  SHOW_RATINGS_SECTION_COLLAPSED_KEY,
} from './config.js';
import { hideHomePanelPreview, openHomeEdit, showHomePanelPreview } from './home-layout.js';
import { initializeVersionUi, openInfoModal, openVersionInfoModal } from './settings-version.js';
import { openActivityLogModal } from './activity-log-modal.js';
import { logActivity, logSettingChange } from './activity-log.js';
import { HOVER_CACHE_GROUP, formatItemCount, groupStorageEntries, isIrreplaceableKey } from './storage-groups.js';
import { buildStorageUsageHtml, formatStorageSize, getEntrySize, getStorageUsage } from './storage-usage.js';
import { invalidateRatingsTotalCache, refreshRatingsBadges } from './settings-badges.js';
import { invalidateRatingsModalCache, openRatingsTableModal, refreshRatingsTable } from './settings-ratings-modal.js';
import { initializeSettingsMenuHover } from './settings-hover.js';
import { buildStructuredDetailItems, closeOnEscape, createDetailsModalController } from './ui-utils.js';
import { escapeHtml, extractUserSlug, getFeatureState, getProfileLinkElement } from './utils.js';
import MENU_CONFIG from './settings-config.js';

let infoToastTimeoutId;
const MANAGED_LOCAL_STORAGE_PREFIXES = ['cc_', 'CSFD-Compare'];

// ==========================================
// UTILITY FUNCTIONS
// ==========================================

/** Alias for getFeatureState — reads a boolean from localStorage. */
const getBoolSetting = getFeatureState;

function isUserLoggedIn() {
  return Boolean(getProfileLinkElement());
}

function getCurrentUserSlug() {
  return extractUserSlug(getProfileLinkElement()?.getAttribute('href'));
}

function getMostFrequentUserSlug(records) {
  const counts = new Map();
  for (const record of records) {
    if (!record?.userSlug || !Number.isFinite(record?.movieId)) continue;
    counts.set(record.userSlug, (counts.get(record.userSlug) || 0) + 1);
  }

  let bestSlug,
    bestCount = -1;
  for (const [slug, count] of counts.entries()) {
    if (count > bestCount) {
      bestSlug = slug;
      bestCount = count;
    }
  }
  return bestSlug;
}

function findMenuSettingLabel(id) {
  for (const category of MENU_CONFIG) {
    for (const item of category.items) {
      if (item.id === id) return item.label;
      const child = (item.childrenItems || []).find((childItem) => childItem.id === id);
      if (child) return child.label;
    }
  }
  return '';
}

function findMenuConfigItem(itemId) {
  for (const category of MENU_CONFIG) {
    const match = category.items.find((item) => item.id === itemId);
    if (match) return match;
  }

  return null;
}

function showSettingsInfoToast(message) {
  let toastEl = document.querySelector('#cc-settings-info-toast');
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.id = 'cc-settings-info-toast';
    Object.assign(toastEl.style, {
      position: 'fixed',
      left: '50%',
      top: '70px',
      transform: 'translateX(-50%)',
      zIndex: '10060',
      padding: '8px 12px',
      borderRadius: '8px',
      background: 'rgba(40, 40, 40, 0.94)',
      color: '#fff',
      fontSize: '12px',
      boxShadow: '0 8px 20px rgba(0, 0, 0, 0.28)',
      display: 'none',
    });
    document.body.appendChild(toastEl);
  }

  toastEl.textContent = message;
  toastEl.style.display = 'block';

  clearTimeout(infoToastTimeoutId);
  infoToastTimeoutId = window.setTimeout(() => {
    toastEl.style.display = 'none';
  }, 1800);
}

function getManagedLocalStorageEntries() {
  const entries = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key) continue;
    if (
      key === SETTINGSNAME ||
      MANAGED_LOCAL_STORAGE_PREFIXES.some((prefix) => key.toLowerCase().startsWith(prefix.toLowerCase()))
    ) {
      entries.push({ key, value: localStorage.getItem(key) ?? '' });
    }
  }
  return entries.sort((a, b) => a.key.localeCompare(b.key));
}

function formatLocalStorageValue(value, maxLength = 120) {
  const normalized = String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  return normalized.length <= maxLength ? normalized : `${normalized.slice(0, maxLength - 1)}…`;
}

function getLocalStorageValueDetailRows(value) {
  const rawValue = String(value ?? '');

  try {
    const parsed = JSON.parse(rawValue);
    const rows = buildStructuredDetailItems(parsed);
    if (rows.length > 0) return rows;
  } catch (error) {}

  return [{ key: 'value', value: rawValue }];
}

// ==========================================
// IMAGE MODAL LOGIC
// ==========================================
function getOrCreateImageModal() {
  let overlay = document.getElementById('cc-image-preview-overlay');
  if (overlay) return overlay;

  overlay = document.createElement('div');
  overlay.id = 'cc-image-preview-overlay';
  overlay.className = 'cc-version-info-overlay';

  overlay.innerHTML = `
    <div class="cc-version-info-modal" style="width: fit-content; max-width: 95vw; max-height: 90vh; display: flex; flex-direction: column;">
      <div class="cc-version-info-head">
        <h3 id="cc-image-modal-title">Ukázka funkce</h3>
        <button type="button" class="cc-version-info-close" id="cc-image-modal-close" aria-label="Zavřít">×</button>
      </div>
      <div class="cc-version-info-body" style="padding: 0; background: #242424; overflow: auto;">
        <img id="cc-image-modal-img" src="" alt="Ukázka" style="display: block; margin: 0 auto; max-width: none; max-height: none;" />
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  const close = () => {
    overlay.classList.remove('is-open');
    setTimeout(() => {
      overlay.querySelector('#cc-image-modal-img').src = '';
    }, 200);
  };

  overlay.ccClose = close;
  overlay.querySelector('#cc-image-modal-close').addEventListener('click', close);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });

  return overlay;
}

function getOrCreateSettingsTooltip() {
  let tooltip = document.getElementById('cc-settings-info-tooltip');
  if (tooltip) return tooltip;

  tooltip = document.createElement('div');
  tooltip.id = 'cc-settings-info-tooltip';
  tooltip.className = 'cc-settings-info-tooltip';
  tooltip.innerHTML = '<div class="cc-settings-info-tooltip-body"></div><div class="cc-settings-info-tooltip-arrow"></div>';
  document.body.appendChild(tooltip);

  return tooltip;
}

function showSettingsTooltip(anchor, text) {
  if (!(anchor instanceof Element) || !text) return;

  const tooltip = getOrCreateSettingsTooltip();
  const tooltipBody = tooltip.querySelector('.cc-settings-info-tooltip-body');
  if (!tooltipBody) return;

  tooltipBody.textContent = text;
  tooltip.classList.add('is-open');
  tooltip.style.left = '0px';
  tooltip.style.top = '0px';

  const anchorRect = anchor.getBoundingClientRect();
  const tooltipRect = tooltip.getBoundingClientRect();
  const viewportPadding = 8;
  const preferredTop = anchorRect.top - tooltipRect.height - 10;
  const top = Math.max(viewportPadding, preferredTop);
  const preferredLeft = anchorRect.right - tooltipRect.width + 12;
  const maxLeft = Math.max(viewportPadding, window.innerWidth - tooltipRect.width - viewportPadding);
  const left = Math.min(maxLeft, Math.max(viewportPadding, preferredLeft));
  const anchorCenter = anchorRect.left + anchorRect.width / 2;
  const arrowLeft = Math.min(tooltipRect.width - 14, Math.max(14, anchorCenter - left));

  tooltip.style.left = `${left}px`;
  tooltip.style.top = `${top}px`;
  tooltip.querySelector('.cc-settings-info-tooltip-arrow').style.left = `${arrowLeft}px`;
}

function hideSettingsTooltip() {
  const tooltip = document.getElementById('cc-settings-info-tooltip');
  tooltip?.classList.remove('is-open');
}

// ==========================================
// MAIN INITIALIZATION
// ==========================================
async function addSettingsButton() {
  ('use strict');

  // 1. FIREFOX SHIELD: Wait for the HTML body and header to actually exist!
  if (document.readyState === 'loading') {
    await new Promise((resolve) => window.addEventListener('DOMContentLoaded', resolve));
  }

  const loggedIn = isUserLoggedIn();

  const settingsButton = document.createElement('li');
  settingsButton.className = 'cc-menu-item';
  settingsButton.innerHTML = htmlContent;

  // Disable main actions if the user is not logged in
  if (!loggedIn) {
    // Buttons & Cloud Icon
    ['#cc-load-ratings-btn', '#cc-load-computed-btn', '#cc-open-ratings-table-btn', '#cc-sync-cloud-btn'].forEach((id) => {
      const btn = settingsButton.querySelector(id);
      if (btn) {
        btn.disabled = true;
        btn.title += ' (Vyžaduje přihlášení)';
      }
    });

    // Badges
    ['#cc-badge-red', '#cc-badge-black'].forEach((id) => {
      const badge = settingsButton.querySelector(id);
      if (badge) {
        badge.classList.add('is-disabled');
        badge.title += ' (Vyžaduje přihlášení)';
        badge.removeAttribute('tabindex'); // Prevent keyboard focus
        badge.removeAttribute('role');
      }
    });
  }

  const dropdown = settingsButton.querySelector('.dropdown-content');
  const queryMenu = (selector) => dropdown?.querySelector(selector) || settingsButton.querySelector(selector);
  if (dropdown) {
    const blockEvent = (e) => e.stopPropagation();
    ['pointermove', 'mousemove', 'mouseover', 'mouseenter'].forEach((evt) => {
      dropdown.addEventListener(evt, blockEvent, true);
    });
  }

  const closeSettingsShortcutMenu = () => {
    const controller = settingsButton.__ccSettingsMenuController;
    if (controller?.isPinnedOpen()) {
      controller.closePinned();
      return;
    }

    settingsButton.classList.remove('hovered', 'active');
    document.body.classList.remove('cc-menu-open');
  };

  const toggleSettingsShortcutMenu = () => {
    const controller = settingsButton.__ccSettingsMenuController;
    if (controller?.togglePinned) {
      controller.togglePinned();
      return;
    }

    const opened = !settingsButton.classList.contains('active');
    settingsButton.classList.toggle('hovered', opened);
    settingsButton.classList.toggle('active', opened);
    document.body.classList.toggle('cc-menu-open', opened);
  };

  queryMenu('#cc-settings-pinned-close-btn')?.addEventListener('click', () => {
    closeSettingsShortcutMenu();
  });

  const headerBar = document.querySelector('.header-bar');
  if (headerBar) {
    const searchItem = headerBar.querySelector('li.item-search');
    const languageItem = headerBar.querySelector('li.user-language-switch');
    if (searchItem) searchItem.after(settingsButton);
    else if (languageItem) languageItem.before(settingsButton);
    else headerBar.prepend(settingsButton);
  }

  const updateHoverPreviewUI = () => {
    const enabled = getBoolSetting(HOVER_PREVIEW_ENABLED_KEY, true);
    const groupConfig = findMenuConfigItem('cc-enable-hover-previews');
    const body = queryMenu('#cc-hover-preview-group-body');
    for (const child of groupConfig?.childrenItems || []) {
      const childToggle = queryMenu(`#${child.id}`);
      if (childToggle) childToggle.disabled = !enabled;
    }
    if (body) body.classList.toggle('is-disabled', !enabled);

    const providerStates = Object.fromEntries(
      (groupConfig?.childrenItems || []).map((child) => [
        child.id,
        getBoolSetting(child.storageKey, child.defaultValue ?? true),
      ]),
    );

    window.dispatchEvent(
      new CustomEvent(HOVER_PREVIEW_SETTINGS_CHANGED_EVENT, {
        detail: {
          enabled,
          providerStates,
        },
      }),
    );
  };

  const updateHideReviewsUI = () => {
    const enabled = getBoolSetting(HIDE_SELECTED_REVIEWS_KEY, false);
    const pillInput = queryMenu('#cc-hide-reviews-pill-input');
    const pillContainer = queryMenu('#cc-hide-reviews-pill-container');
    const body = queryMenu('#cc-hide-reviews-group-body');

    if (pillInput) pillInput.disabled = !enabled;
    if (pillContainer) pillContainer.classList.toggle('is-disabled', !enabled);
    if (body) body.classList.toggle('is-disabled', !enabled);
  };

  const updateHidePanelsUI = () => {
    const enabled = getBoolSetting(HIDE_HOME_PANELS_KEY, true);
    const body = queryMenu('#cc-hide-panels-group-body');
    if (body) body.classList.toggle('is-disabled', !enabled);
  };

  const updateShowRatingsUI = () => {
    const enabled = getBoolSetting(SHOW_RATINGS_KEY, true);
    const childToggle = queryMenu('#cc-show-ratings-in-reviews');
    const foreignChildToggle = queryMenu('#cc-show-ratings-in-foreign-reviews');
    const diariesChildToggle = queryMenu('#cc-show-ratings-in-diaries');
    const body = queryMenu('#cc-show-ratings-group-body');

    if (childToggle) childToggle.disabled = !enabled;
    if (foreignChildToggle) foreignChildToggle.disabled = !enabled;
    if (diariesChildToggle) diariesChildToggle.disabled = !enabled;
    if (body) body.classList.toggle('is-disabled', !enabled);
  };

  const updateFilmActionsUI = () => {
    const enabled = getBoolSetting(FILM_ACTIONS_HIDE_KEY, false);
    const groupConfig = findMenuConfigItem('cc-hide-film-actions');
    const body = queryMenu('#cc-film-actions-group-body');

    for (const child of groupConfig?.childrenItems || []) {
      const childToggle = queryMenu(`#${child.id}`);
      if (childToggle) childToggle.disabled = !enabled;
    }
    if (body) body.classList.toggle('is-disabled', !enabled);
  };

  const updateFilmTabsUI = () => {
    const enabled = getBoolSetting(FILM_TABS_HIDE_KEY, false);
    const groupConfig = findMenuConfigItem('cc-hide-film-tabs');
    const body = queryMenu('#cc-film-tabs-group-body');

    for (const child of groupConfig?.childrenItems || []) {
      const childToggle = queryMenu(`#${child.id}`);
      if (childToggle) childToggle.disabled = !enabled;
    }
    if (body) body.classList.toggle('is-disabled', !enabled);
  };

  const updateLinkIconsUI = () => {
    const enabled = getBoolSetting(LINK_ICONS_ENABLED_KEY, true);
    const position = localStorage.getItem(LINK_ICONS_POSITION_KEY) === 'after' ? 'after' : 'before';
    const groupConfig = findMenuConfigItem('cc-enable-link-icons');
    const positionSelect = queryMenu('#cc-link-icons-position');
    const body = queryMenu('#cc-link-icons-group-body');

    for (const child of groupConfig?.childrenItems || []) {
      const childToggle = queryMenu(`#${child.id}`);
      if (childToggle) childToggle.disabled = !enabled;
    }
    if (positionSelect) positionSelect.disabled = !enabled;
    if (body) {
      body.classList.toggle('is-disabled', !enabled);
      body.classList.toggle('cc-link-icons-preview-before', position === 'before');
      body.classList.toggle('cc-link-icons-preview-after', position === 'after');
    }
  };

  const syncSelectControlsFromStorage = () => {
    if (cacheSelect) {
      cacheSelect.value = localStorage.getItem(HOVER_PREVIEW_CACHE_HOURS_KEY) || '24';
    }

    if (linkIconsPositionSelect) {
      linkIconsPositionSelect.value = localStorage.getItem(LINK_ICONS_POSITION_KEY) || 'before';
    }
  };

  // Resolve callback name strings (from settings-config) to the actual functions defined above.
  const CALLBACK_MAP = {
    updateHidePanelsUI,
    updateShowRatingsUI,
    updateLinkIconsUI,
    updateFilmActionsUI,
    updateFilmTabsUI,
    updateHoverPreviewUI,
    updateHideReviewsUI,
  };

  // This allows us to keep the MENU_CONFIG clean and not have to import functions into it, while still supporting callbacks for toggles/groups.
  const resolveCallbacksInConfig = (config) => {
    config.forEach((cat) => {
      cat.items.forEach((item) => {
        if (typeof item.callback === 'string' && CALLBACK_MAP[item.callback]) {
          item.callback = CALLBACK_MAP[item.callback];
        }
        if (item.childrenItems) {
          item.childrenItems.forEach((child) => {
            if (typeof child.callback === 'string' && CALLBACK_MAP[child.callback]) {
              child.callback = CALLBACK_MAP[child.callback];
            }
          });
        }
      });
    });
  };

  resolveCallbacksInConfig(MENU_CONFIG);

  const renderLeadingIconHtml = (item) => {
    if (!item.leadingIconSvg) return '';

    return `
      <span class="cc-setting-leading-icon" aria-hidden="true">
        ${item.leadingIconSvg.trim()}
      </span>`;
  };

  const buildToggleHtml = (item) => {
    const isDisabled = item.requiresLogin && !loggedIn;
    const wrapperClass = isDisabled ? 'cc-requires-login' : '';
    const titleSuffix = isDisabled ? '\n(Vyžaduje přihlášení)' : '';
    const disabledAttr = isDisabled ? 'disabled' : '';

    return `
      <div class="cc-setting-row ${wrapperClass}" title="${escapeHtml((item.tooltip || '') + titleSuffix)}">
          <label class="cc-switch">
              <input type="checkbox" id="${item.id}" ${disabledAttr} />
              <span class="cc-switch-bg"></span>
          </label>
          <label for="${item.id}" class="cc-setting-label ${item.infoIcon ? 'cc-grow' : ''}">
            <span class="cc-setting-label-content ${item.leadingIconSvg ? 'cc-setting-label-content-with-leading-icon' : ''}">
              ${renderLeadingIconHtml(item)}
              <span>${escapeHtml(item.label)}</span>
            </span>
          </label>
          ${
            item.infoIcon
              ? `
              <div class="cc-setting-icons">
                  <div class="cc-info-icon" role="button" tabindex="0" aria-label="${escapeHtml(item.infoIcon.text)}" data-image-url="${escapeHtml(item.infoIcon.url)}">
                      <svg width="14" height="14"><use href="#cc-icon-info"></use></svg>
                  </div>
              </div>`
              : ''
          }
      </div>`;
  };

  const buildGroupHtml = (item) => {
    const isDisabled = item.requiresLogin && !loggedIn;
    const wrapperClass = isDisabled ? 'cc-requires-login' : '';
    const titleSuffix = isDisabled ? '\n(Vyžaduje přihlášení)' : '';
    const disabledAttr = isDisabled ? 'disabled' : '';

    return `
      <div class="cc-setting-group ${wrapperClass}" id="${item.id}-group" style="margin-top: 2px;">
          <div class="cc-setting-row" title="${escapeHtml((item.tooltip || '') + titleSuffix)}">
              <label class="cc-switch">
                  <input type="checkbox" id="${item.id}" aria-label="${escapeHtml(item.label)}" ${disabledAttr} />
                  <span class="cc-switch-bg"></span>
              </label>
              <div class="cc-setting-collapse-trigger" id="${item.groupToggleId}" role="button" tabindex="0" aria-expanded="false">
                  <span class="cc-setting-label cc-grow">${escapeHtml(item.label)}</span>
                  ${
                    item.infoIcon
                      ? `
                      <div class="cc-setting-icons" style="margin-right: 6px;">
                          <div class="cc-info-icon" role="button" tabindex="0" aria-label="${escapeHtml(item.infoIcon.text)}" data-image-url="${escapeHtml(item.infoIcon.url)}">
                              <svg width="14" height="14"><use href="#cc-icon-info"></use></svg>
                          </div>
                      </div>`
                      : ''
                  }
                  <svg class="cc-chevron" width="14" height="14"><use href="#cc-icon-chevron"></use></svg>
              </div>
          </div>
          <div class="cc-setting-sub" id="${item.groupBodyId}" hidden>
              ${(item.childrenItems || []).map(buildToggleHtml).join('')}
              ${item.childrenHtml || ''}
          </div>
      </div>`;
  };

  const dynamicContainer = queryMenu('#cc-dynamic-settings-container');
  if (dynamicContainer) {
    let generatedHtml = '';
    MENU_CONFIG.forEach((cat, idx) => {
      generatedHtml += `<h3 class="cc-category-title ${idx === 0 ? 'cc-category-first' : ''}">${escapeHtml(cat.category)}</h3>`;
      generatedHtml += `<div class="cc-config-list">`;
      cat.items.forEach((item) => {
        if (item.type === 'toggle') generatedHtml += buildToggleHtml(item);
        else if (item.type === 'group') generatedHtml += buildGroupHtml(item);
      });
      generatedHtml += `</div>`;
    });
    dynamicContainer.innerHTML = generatedHtml;
  }

  // A full storage can't save anything: say so and open the window where it can be freed.
  const saveSetting = (key, value) => {
    if (trySetItem(key, value)) return true;
    showSettingsInfoToast('Nastavení se neuložilo, úložiště je plné.');
    ensureLocalStorageModal().dispatchEvent(new CustomEvent('cc-lc-open'));
    return false;
  };

  const togglesTracker = [];
  function bindToggle(selector, storageKey, defaultValue, eventName, toastOn, toastOff, callback = null) {
    const element = queryMenu(selector);
    if (!element) return;

    element.checked = getBoolSetting(storageKey, defaultValue);
    togglesTracker.push({ element, storageKey, defaultValue, eventName });

    const settingName = findMenuSettingLabel(selector.replace(/^#/, '')) || storageKey;
    element.addEventListener('change', () => {
      const before = localStorage.getItem(storageKey) ?? `${defaultValue} (default)`;
      if (!saveSetting(storageKey, String(element.checked))) {
        element.checked = !element.checked;
        return;
      }
      logSettingChange({ name: settingName, storageKey, before, after: element.checked, element });
      // skipSync: true so redraw triggers won't mistakenly try to push cloud updates constantly
      if (eventName)
        window.dispatchEvent(
          new CustomEvent(eventName, {
            detail: { enabled: element.checked, skipSync: true },
          }),
        );
      if (toastOn && toastOff) showSettingsInfoToast(element.checked ? toastOn : toastOff);
      if (callback) callback();
    });
  }

  function bindGroupCollapse(groupId, toggleId, bodyId, storageKey) {
    const group = queryMenu(`#${groupId}`);
    const toggle = queryMenu(`#${toggleId}`);
    const body = queryMenu(`#${bodyId}`);
    if (!toggle || !body) return;

    const syncExpandedHeight = () => {
      const wasHidden = body.hidden;
      if (wasHidden) body.hidden = false;
      body.style.setProperty('--cc-setting-sub-max-height', `${body.scrollHeight}px`);
      if (wasHidden) body.hidden = true;
    };

    const setCollapsed = (collapsed) => {
      if (!collapsed) {
        syncExpandedHeight();
      }
      if (group) group.classList.toggle('is-collapsed', collapsed);
      toggle.setAttribute('aria-expanded', String(!collapsed));
      body.hidden = collapsed;
    };

    setCollapsed(getBoolSetting(storageKey, true));
    toggle.addEventListener('keydown', (e) => {
      if (e.target !== toggle || (e.key !== 'Enter' && e.key !== ' ')) return;
      e.preventDefault();
      toggle.click();
    });
    toggle.addEventListener('click', (e) => {
      // If user click on an info icon, we don't want to toggle the group collapse
      if (e.target.closest('.cc-setting-icons')) return;

      const currently = group?.classList.contains('is-collapsed');
      setCollapsed(!currently);
      trySetItem(storageKey, String(!currently));
    });
  }

  MENU_CONFIG.forEach((cat) => {
    cat.items.forEach((item) => {
      if (item.type === 'toggle' || item.type === 'group') {
        bindToggle(`#${item.id}`, item.storageKey, item.defaultValue, item.eventName, null, null, item.callback);
      }
      if (item.type === 'group') {
        bindGroupCollapse(`${item.id}-group`, item.groupToggleId, item.groupBodyId, item.collapsedKey);
        (item.childrenItems || []).forEach((child) => {
          bindToggle(`#${child.id}`, child.storageKey, child.defaultValue, child.eventName, null, null, child.callback);
        });
      }
    });
  });

  initializeVersionUi(settingsButton).catch(() => undefined);
  initializeRatingsLoader(settingsButton);
  initializeReviewsLoader(settingsButton);
  initializeRatingsSync(settingsButton, getCurrentUserSlug);

  const cacheSelect = queryMenu('#cc-hover-preview-cache-hours');
  if (cacheSelect) {
    cacheSelect.value = localStorage.getItem(HOVER_PREVIEW_CACHE_HOURS_KEY) || '24';
    cacheSelect.addEventListener('change', () => {
      const before = localStorage.getItem(HOVER_PREVIEW_CACHE_HOURS_KEY) || '24';
      if (!saveSetting(HOVER_PREVIEW_CACHE_HOURS_KEY, cacheSelect.value)) {
        cacheSelect.value = before;
        return;
      }
      logSettingChange({
        name: 'Hover preview cache hours',
        storageKey: HOVER_PREVIEW_CACHE_HOURS_KEY,
        before,
        after: cacheSelect.value,
      });
      showSettingsInfoToast('Délka mezipaměti uložena.');
    });
  }

  const linkIconsPositionSelect = queryMenu('#cc-link-icons-position');
  if (linkIconsPositionSelect) {
    linkIconsPositionSelect.value = localStorage.getItem(LINK_ICONS_POSITION_KEY) || 'before';
    updateLinkIconsUI();
    linkIconsPositionSelect.addEventListener('change', () => {
      const before = localStorage.getItem(LINK_ICONS_POSITION_KEY) || 'before';
      if (!saveSetting(LINK_ICONS_POSITION_KEY, linkIconsPositionSelect.value)) {
        linkIconsPositionSelect.value = before;
        return;
      }
      logSettingChange({
        name: 'Link icons position',
        storageKey: LINK_ICONS_POSITION_KEY,
        before,
        after: linkIconsPositionSelect.value,
      });
      updateLinkIconsUI();
      window.dispatchEvent(
        new CustomEvent(LINK_ICONS_UPDATED_EVENT, {
          detail: { position: linkIconsPositionSelect.value, skipSync: true },
        }),
      );
    });
  }

  const pillInput = queryMenu('#cc-hide-reviews-pill-input');
  const pillsWrapper = queryMenu('#cc-hide-reviews-pills');
  const pillContainer = queryMenu('#cc-hide-reviews-pill-container');

  let currentPills = readHiddenReviewers();

  /** The list applies right away, there is no separate save button. */
  const saveReviewerPills = (names) => {
    if (saveHiddenReviewers(names)) return;
    showSettingsInfoToast('Seznam se neuložil, úložiště je plné.');
  };

  const renderPills = () => {
    if (!pillsWrapper) return;
    pillsWrapper.innerHTML = '';
    currentPills.forEach((pill, index) => {
      const pillEl = document.createElement('span');
      pillEl.className = 'cc-pill';
      pillEl.textContent = pill;

      const removeBtn = document.createElement('span');
      removeBtn.className = 'cc-pill-remove';
      removeBtn.innerHTML = '&times;';
      removeBtn.onclick = (e) => {
        e.stopPropagation();
        saveReviewerPills(currentPills.filter((_, i) => i !== index));
      };

      pillEl.appendChild(removeBtn);
      pillsWrapper.appendChild(pillEl);
    });
  };

  const addPill = (value) => {
    const trimmed = value.trim();
    if (trimmed && !currentPills.some((p) => p.toLowerCase() === trimmed.toLowerCase())) {
      saveReviewerPills([...currentPills, trimmed]);
    }
    if (pillInput) pillInput.value = '';
  };

  if (pillInput) {
    pillInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ',') {
        e.preventDefault();
        addPill(pillInput.value);
      }
    });
    pillInput.addEventListener('blur', () => addPill(pillInput.value));
  }

  if (pillContainer) {
    pillContainer.addEventListener('click', () => {
      if (!pillContainer.classList.contains('is-disabled')) pillInput?.focus();
    });
  }

  // Also fired by the icon next to a review.
  window.addEventListener('cc-hide-selected-reviews-updated', (event) => {
    currentPills = readHiddenReviewers();
    renderPills();
    const name = event.detail?.hiddenName;
    if (name) showSettingsInfoToast(`Recenze uživatele ${name} jsou skryté. Vrátíte je v menu CC.`);
  });

  renderPills();
  updateHoverPreviewUI();
  updateHideReviewsUI();
  updateHidePanelsUI();
  updateLinkIconsUI();
  updateFilmActionsUI();
  updateFilmTabsUI();
  updateShowRatingsUI();

  let currentPanelPills = [];
  try {
    const savedPanels = localStorage.getItem(HIDDEN_PANELS_LIST_KEY);
    if (savedPanels) currentPanelPills = JSON.parse(savedPanels);
  } catch (e) {}

  const renderPanelPills = () => {
    const wrapper = queryMenu('#cc-hide-panels-pills');
    const emptyText = queryMenu('#cc-hide-panels-empty');
    if (!wrapper || !emptyText) return;

    wrapper.innerHTML = '';

    if (currentPanelPills.length === 0) {
      emptyText.style.display = 'block';
    } else {
      emptyText.style.display = 'none';
      currentPanelPills.forEach((pill, index) => {
        const pillEl = document.createElement('span');
        pillEl.className = 'cc-pill';
        pillEl.textContent = pill;
        // Not `mouseenter`: the menu does not let that one through (see the handler above).
        pillEl.addEventListener('pointerenter', () => showHomePanelPreview(pill, pillEl));
        pillEl.addEventListener('pointerleave', hideHomePanelPreview);

        const removeBtn = document.createElement('span');
        removeBtn.className = 'cc-pill-remove';
        removeBtn.innerHTML = '&times;';
        removeBtn.onclick = (e) => {
          e.stopPropagation();
          hideHomePanelPreview();
          currentPanelPills.splice(index, 1);
          trySetItem(HIDDEN_PANELS_LIST_KEY, JSON.stringify(currentPanelPills));
          logActivity('settings', `Homepage panel shown again: "${pill}" (${currentPanelPills.length} hidden)`);
          renderPanelPills();
          window.dispatchEvent(new CustomEvent(HIDDEN_PANELS_UPDATED_EVENT));
        };

        pillEl.appendChild(removeBtn);
        wrapper.appendChild(pillEl);
      });
    }
  };

  renderPanelPills();
  window.addEventListener(HIDDEN_PANELS_UPDATED_EVENT, () => {
    try {
      currentPanelPills = JSON.parse(localStorage.getItem(HIDDEN_PANELS_LIST_KEY) || '[]');
    } catch (e) {}
    renderPanelPills();
  });

  queryMenu('#cc-edit-home-btn')?.addEventListener('click', () => {
    closeSettingsShortcutMenu();
    openHomeEdit();
  });

  const restoreAllPanelsBtn = queryMenu('#cc-restore-all-panels-btn');
  if (restoreAllPanelsBtn) {
    restoreAllPanelsBtn.addEventListener('click', () => {
      if (currentPanelPills.length > 0) {
        currentPanelPills = [];
        trySetItem(HIDDEN_PANELS_LIST_KEY, JSON.stringify(currentPanelPills));
        logActivity('settings', 'All homepage panels shown again');
        renderPanelPills();
        window.dispatchEvent(new CustomEvent(HIDDEN_PANELS_UPDATED_EVENT));
        showSettingsInfoToast('Všechny panely byly obnoveny.');
      } else {
        showSettingsInfoToast('Žádné panely k obnovení.');
      }
    });
  }

  const devBtn = queryMenu('#cc-maint-dev-btn');

  const updateDevState = () => {
    // 1. Get the current state
    const isDev = localStorage.getItem('cc_dev_mode') === 'true';

    // 2. Update the button text (safe because devBtn is in memory)
    if (devBtn) {
      devBtn.textContent = isDev ? 'DEV: ON' : 'DEV: OFF';
    }

    // 3. Firefox safety check: Wait for the body to exist before touching it
    if (!document.body) {
      window.addEventListener('DOMContentLoaded', updateDevState, {
        once: true,
      });
      return;
    }

    // 4. Update the body class
    document.body.classList.toggle('cc-dev-mode-active', isDev);
  };

  updateDevState();

  if (devBtn) {
    devBtn.addEventListener('click', () => {
      const isDev = localStorage.getItem('cc_dev_mode') === 'true';
      if (!saveSetting('cc_dev_mode', String(!isDev))) return;
      logSettingChange({ name: 'DEV mode', storageKey: 'cc_dev_mode', before: isDev, after: !isDev });
      updateDevState();
      showSettingsInfoToast(`Vývojářský režim: ${!isDev ? 'ZAPNUT' : 'VYPNUT'}`);
    });
  }

  document.addEventListener('keydown', (event) => {
    if (!event.ctrlKey || !event.altKey || event.shiftKey || event.metaKey) return;
    if (event.repeat) return;

    const controller = settingsButton.__ccSettingsMenuController;
    const isPinnedOpen = controller?.isPinnedOpen?.() === true;

    const activeTag = document.activeElement?.tagName;
    const isTypingContext =
      document.activeElement?.isContentEditable ||
      activeTag === 'INPUT' ||
      activeTag === 'TEXTAREA' ||
      activeTag === 'SELECT';

    const key = (event.key || '').toLowerCase();
    if (key !== 'c') return;

    if (isTypingContext && !isPinnedOpen) return;

    event.preventDefault();
    toggleSettingsShortcutMenu();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;

    // Esc closes one thing at a time: the example image lies over the menu.
    const imageModal = document.querySelector('#cc-image-preview-overlay.is-open');
    if (imageModal) {
      imageModal.ccClose();
      return;
    }

    const controller = settingsButton.__ccSettingsMenuController;
    if (!controller?.isPinnedOpen?.()) return;

    closeSettingsShortcutMenu();
  });

  // --------------------------------------------------------
  // Homepage Panels Visibility Logic
  // --------------------------------------------------------
  const updatePanelsFeatureState = () => {
    // Evaluate the setting. (Default is true, so we check if it's explicitly 'false')
    const isEnabled = localStorage.getItem(HIDE_HOME_PANELS_KEY) !== 'false';

    // Wait for body to exist before toggling the class (Firefox safety)
    if (!document.body) {
      window.addEventListener('DOMContentLoaded', updatePanelsFeatureState, { once: true });
      return;
    }

    document.body.classList.toggle('cc-panels-feature-enabled', isEnabled);
  };

  // 1. Run immediately on load
  updatePanelsFeatureState();

  // 2. Listen for changes from the settings menu toggle
  window.addEventListener(HIDDEN_PANELS_UPDATED_EVENT, updatePanelsFeatureState);

  const syncControlsFromStorage = () => {
    togglesTracker.forEach((t) => (t.element.checked = getBoolSetting(t.storageKey, t.defaultValue)));
    syncSelectControlsFromStorage();
    updateHoverPreviewUI();
    updateHideReviewsUI();
    updateHidePanelsUI();
    updateLinkIconsUI();
    updateFilmActionsUI();
    updateFilmTabsUI();
    updateShowRatingsUI();
    updateDevState();
  };

  settingsButton.querySelector('#cc-maint-reset-btn')?.addEventListener('click', () => {
    if (!confirm('Opravdu chcete vyresetovat všechna nastavení (tlačítka a skryté uživatele) do výchozího stavu?'))
      return;

    logActivity('settings', 'Reset of all settings to defaults');
    togglesTracker.forEach((t) => localStorage.removeItem(t.storageKey));

    localStorage.removeItem(HOVER_PREVIEW_CACHE_HOURS_KEY);
    localStorage.removeItem(HOVER_PREVIEW_SECTION_COLLAPSED_KEY);
    localStorage.removeItem(HOVER_PREVIEW_PIN_HINT_SEEN_KEY);
    localStorage.removeItem(HIDE_REVIEWS_SECTION_COLLAPSED_KEY);
    localStorage.removeItem(FILM_ACTIONS_SECTION_COLLAPSED_KEY);
    localStorage.removeItem(FILM_TABS_SECTION_COLLAPSED_KEY);
    localStorage.removeItem(HIDE_SELECTED_REVIEWS_LIST_KEY);
    localStorage.removeItem(LINK_ICONS_POSITION_KEY);
    localStorage.removeItem(RATINGS_TABLE_SEARCH_FIELDS_KEY);
    if (localStorage.getItem(RATINGS_CHECK_REPORT_KEY) !== null) clearRatingsCheckReport();
    localStorage.removeItem(SHOW_RATINGS_IN_DIARIES_KEY);
    localStorage.removeItem(SHOW_RATINGS_IN_FOREIGN_REVIEWS_KEY);
    localStorage.removeItem(SHOW_RATINGS_IN_REVIEWS_KEY);
    localStorage.removeItem(SHOW_RATINGS_KEY);
    localStorage.removeItem(SHOW_RATINGS_SECTION_COLLAPSED_KEY);
    localStorage.removeItem(HIDE_HOME_PANELS_KEY);
    localStorage.removeItem(HIDDEN_PANELS_LIST_KEY);
    localStorage.removeItem(HOME_PANELS_ORDER_KEY);
    localStorage.removeItem(HOME_TRAILERS_WIDE_KEY);
    localStorage.removeItem(MY_DISCUSSIONS_HIDDEN_LIST_KEY);
    localStorage.removeItem('cc_hide_panels_collapsed');
    localStorage.removeItem('cc_dev_mode');
    localStorage.removeItem('cc_creator_preview_cache_hours');
    localStorage.removeItem('cc_creator_preview_enabled');
    localStorage.removeItem('cc_creator_preview_show_birth');
    localStorage.removeItem('cc_creator_preview_show_photo_from');
    localStorage.removeItem('cc_creator_preview_section_collapsed');

    currentPanelPills = [];
    renderPanelPills();

    syncControlsFromStorage();

    window.dispatchEvent(
      new CustomEvent(LINK_ICONS_UPDATED_EVENT, {
        detail: { position: localStorage.getItem(LINK_ICONS_POSITION_KEY) || 'before', skipSync: true },
      }),
    );

    // Every switch announces its default, so the page changes without a reload.
    // Switches that share an event are read from the storage by its listeners.
    const announced = new Set();
    togglesTracker.forEach(({ eventName, defaultValue }) => {
      if (!eventName || announced.has(eventName)) return;
      announced.add(eventName);
      window.dispatchEvent(new CustomEvent(eventName, { detail: { enabled: defaultValue, skipSync: true } }));
    });
    showSettingsInfoToast('Všechna nastavení byla vrácena na výchozí hodnoty.');
  });

  const bindStoreDeleteButton = (selector, { dbName, storeName, question, deletedEvent, logText, doneText }) => {
    const deleteBtn = settingsButton.querySelector(selector);
    deleteBtn?.addEventListener('click', async () => {
      if (!confirm(question)) return;
      const originalText = deleteBtn.textContent;

      deleteBtn.textContent = 'Mažu...';
      deleteBtn.style.opacity = '0.5';
      deleteBtn.style.pointerEvents = 'none';

      try {
        await deleteAllDataFromIndexedDB(dbName, storeName);
        logActivity('ratings', logText, 'warn');
        invalidateRatingsModalCache();
        window.dispatchEvent(new CustomEvent(deletedEvent, { detail: { skipSync: true } }));
        showSettingsInfoToast(doneText);
      } catch (error) {
        console.error(`[CC] Failed to clear the ${storeName} store:`, error);
        showSettingsInfoToast('Smazání se nepovedlo.');
      } finally {
        deleteBtn.textContent = originalText;
        deleteBtn.style.opacity = '';
        deleteBtn.style.pointerEvents = '';
      }
    });
  };

  bindStoreDeleteButton('#cc-maint-clear-db-btn', {
    dbName: INDEXED_DB_NAME,
    storeName: RATINGS_STORE_NAME,
    question: 'Opravdu smazat uložená hodnocení z tohoto prohlížeče? Na ČSFD zůstanou a půjdou znovu načíst.',
    deletedEvent: 'cc-ratings-updated',
    logText: 'All stored ratings deleted (maintenance)',
    doneText: 'Uložená hodnocení byla smazána.',
  });
  bindStoreDeleteButton('#cc-maint-clear-reviews-btn', {
    dbName: REVIEWS_DB_NAME,
    storeName: REVIEWS_STORE_NAME,
    question:
      'Opravdu smazat uložené recenze z tohoto prohlížeče? Recenze, které už na ČSFD nejsou, tím ztratíte natrvalo. Ostatní půjdou znovu načíst.',
    deletedEvent: REVIEWS_UPDATED_EVENT,
    logText: 'All stored reviews deleted (maintenance)',
    doneText: 'Uložené recenze byly smazány.',
  });

  let localStorageModal;
  const ensureLocalStorageModal = () => {
    if (localStorageModal) return localStorageModal;

    const detailsController = createDetailsModalController({
      overlayClass: 'cc-generic-detail-overlay',
      defaultTitle: 'Detail',
      titleId: 'cc-generic-detail-title',
    });
    const expandedGroups = new Set();

    const overlay = document.createElement('div');
    overlay.className = 'cc-lc-modal-overlay';
    overlay.hidden = true;
    overlay.innerHTML = `
      <div class="cc-lc-modal" role="dialog" aria-modal="true" aria-label="Správa LocalStorage">
        <div class="cc-lc-modal-head">
          <h3>Správa LocalStorage</h3>
          <button type="button" class="cc-lc-modal-close" aria-label="Zavřít">×</button>
        </div>
        <div class="cc-lc-usage"></div>
        <div class="cc-lc-toolbar">
          <input type="search" class="cc-ratings-table-search" placeholder="Hledat název, klíč nebo hodnotu…" aria-label="Hledat v uložených datech" />
          <span class="cc-lc-count" aria-live="polite"></span>
          <button type="button" class="cc-button cc-button-black cc-button-small cc-lc-expand-all"></button>
        </div>
        <div class="cc-lc-modal-body">
          <table class="cc-lc-table">
            <thead><tr><th>Položka</th><th>Hodnota</th><th>Velikost</th><th>Akce</th></tr></thead>
            <tbody id="cc-lc-table-body"></tbody>
          </table>
        </div>
        <div class="cc-lc-modal-actions">
          <button type="button" class="cc-button cc-button-red cc-button-small" id="cc-lc-delete-all-btn">Smazat vše</button>
          <button type="button" class="cc-button cc-button-black cc-button-small" id="cc-lc-close-btn">Zavřít</button>
        </div>
      </div>`;

    const closeModal = () => {
      overlay.classList.remove('is-open');
      overlay.hidden = true;
    };

    const syncAfterLocalStorageChange = () => {
      syncControlsFromStorage();
      window.dispatchEvent(
        new CustomEvent('cc-gallery-image-links-toggled', {
          detail: {
            enabled: getBoolSetting(GALLERY_IMAGE_LINKS_ENABLED_KEY, true),
          },
        }),
      );
    };

    const buildSizeCellHtml = (size, largest) =>
      `<td class="cc-lc-size${size === largest ? ' is-largest' : ''}">${formatStorageSize(size)}</td>`;

    const buildEntryRowHtml = ({ key, value, name }, largest) => {
      return `
        <tr>
          <td class="cc-lc-key cc-lc-key-child" title="${escapeHtml(`${name}\n${key}`.trim())}">
            ${name ? `${escapeHtml(name)}<small>${escapeHtml(key)}</small>` : escapeHtml(key)}
          </td>
          <td class="cc-lc-value" title="${escapeHtml(formatLocalStorageValue(value, 500))}">
            <div class="cc-lc-value-content">
              <span class="cc-lc-value-text">${escapeHtml(formatLocalStorageValue(value))}</span>
              <button type="button" class="cc-lc-value-info" data-key="${escapeHtml(key)}" aria-label="Zobrazit detail hodnoty">
                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
                  <circle cx="12" cy="12" r="8" stroke="currentColor" stroke-width="2" />
                  <path d="M12 11.5V15.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
                  <circle cx="12" cy="8.2" r="1" fill="currentColor" />
                </svg>
              </button>
            </div>
          </td>
          ${buildSizeCellHtml(getEntrySize({ key, value }), largest)}
          <td class="cc-lc-action">
             <button type="button" class="cc-button cc-button-red cc-button-small cc-lc-delete-one" data-key="${escapeHtml(key)}">Smazat</button>
          </td>
        </tr>`;
    };

    const tableBody = overlay.querySelector('#cc-lc-table-body');
    const searchInput = overlay.querySelector('.cc-ratings-table-search');
    const expandAllBtn = overlay.querySelector('.cc-lc-expand-all');
    const getGroupSize = (group) => group.entries.reduce((total, entry) => total + getEntrySize(entry), 0);

    const renderRows = () => {
      const search = searchInput.value.trim();
      const entries = getManagedLocalStorageEntries();
      const groups = groupStorageEntries(entries, search);
      const shown = groups.flatMap((group) => group.entries);
      // Highlighting the biggest of a few search hits would say nothing.
      const largestGroup = !search && Math.max(...groups.map(getGroupSize));
      const largestEntry = !search && Math.max(...shown.map(getEntrySize));

      overlay.querySelector('.cc-lc-count').textContent = search
        ? `${shown.length} z ${entries.length}`
        : formatItemCount(entries.length);
      expandAllBtn.style.display = search ? 'none' : '';
      expandAllBtn.textContent = expandedGroups.size ? 'Sbalit vše' : 'Rozbalit vše';

      // A search opens the groups; deleting a whole group is offered only when all of it is shown.
      tableBody.innerHTML =
        groups
          .map((group) => {
            const label = escapeHtml(group.label);
            const expanded = Boolean(search) || expandedGroups.has(group.label);
            return `
            <tr class="cc-lc-group-row" data-group="${label}">
              <td class="cc-lc-key cc-lc-group-key">
                <button type="button" class="cc-lc-group-toggle" aria-expanded="${expanded}">
                  <span class="cc-lc-group-chevron" aria-hidden="true">${expanded ? '▾' : '▸'}</span>
                  <span>${label}</span>
                </button>
              </td>
              <td class="cc-lc-value cc-lc-group-summary">${formatItemCount(group.entries.length)}</td>
              ${buildSizeCellHtml(getGroupSize(group), largestGroup)}
              <td class="cc-lc-action">
                ${search ? '' : '<button type="button" class="cc-button cc-button-red cc-button-small cc-lc-delete-group">Smazat vše</button>'}
              </td>
            </tr>
            ${expanded ? group.entries.map((entry) => buildEntryRowHtml(entry, largestEntry)).join('') : ''}`;
          })
          .join('') ||
        `<tr><td colspan="4" class="cc-lc-table-empty">${search ? 'Nic nenalezeno. Nezměněná nastavení se neukládají.' : 'Žádné uložené položky.'}</td></tr>`;
    };

    const refreshTable = () => {
      overlay.querySelector('.cc-lc-usage').innerHTML = buildStorageUsageHtml(
        getStorageUsage(getManagedLocalStorageEntries()),
      );
      renderRows();
    };

    searchInput.addEventListener('input', renderRows);
    expandAllBtn.addEventListener('click', () => {
      if (expandedGroups.size) expandedGroups.clear();
      else groupStorageEntries(getManagedLocalStorageEntries()).forEach(({ label }) => expandedGroups.add(label));
      renderRows();
    });

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeModal();
    });
    overlay.querySelector('.cc-lc-modal-close')?.addEventListener('click', closeModal);
    overlay.querySelector('#cc-lc-close-btn')?.addEventListener('click', closeModal);

    overlay.querySelector('#cc-lc-delete-all-btn')?.addEventListener('click', () => {
      if (!confirm('Opravdu smazat všechna nastavení CC, rozepsané recenze i token synchronizace?')) return;
      logActivity('settings', 'All CC localStorage keys deleted (maintenance)', 'warn');
      getManagedLocalStorageEntries().forEach((entry) => localStorage.removeItem(entry.key));
      syncAfterLocalStorageChange();
      detailsController.close();
      refreshTable();
      showSettingsInfoToast('Vše smazáno. Projeví se po obnovení stránky.');
    });

    overlay.querySelector('#cc-lc-table-body')?.addEventListener('click', (e) => {
      const label = e.target.closest('.cc-lc-group-row')?.dataset.group;
      if (label && e.target.closest('.cc-lc-delete-group')) {
        const { entries } = groupStorageEntries(getManagedLocalStorageEntries()).find((group) => group.label === label);
        // The cache refills by itself, anything else would be lost.
        const count = formatItemCount(entries.length);
        if (label !== HOVER_CACHE_GROUP && !confirm(`Opravdu smazat skupinu „${label}“ (${count})?`)) return;
        entries.forEach((entry) => localStorage.removeItem(entry.key));
        logActivity('settings', `localStorage group deleted: ${label} (${entries.length})`);
        syncAfterLocalStorageChange();
        refreshTable();
        searchInput.focus({ preventScroll: true });
        showSettingsInfoToast(`Smazáno: ${label} (${count}). Projeví se po obnovení stránky.`);
        return;
      }

      if (label) {
        if (searchInput.value.trim()) return;
        if (!expandedGroups.delete(label)) expandedGroups.add(label);
        renderRows();
        // The rows were rebuilt: keep the keyboard focus on the same group (a mouse click has detail > 0).
        if (e.detail > 0) return;
        [...tableBody.querySelectorAll('.cc-lc-group-row')]
          .find((row) => row.dataset.group === label)
          ?.querySelector('button')
          .focus();
        return;
      }

      const infoBtn = e.target.closest('.cc-lc-value-info');
      if (infoBtn?.dataset.key) {
        const key = infoBtn.dataset.key;
        detailsController.open(`Hodnota: ${key}`, getLocalStorageValueDetailRows(localStorage.getItem(key) ?? ''));
        return;
      }

      const deleteBtn = e.target.closest('.cc-lc-delete-one');
      // The next row slides under the cursor: the second click of a double-click must not delete it.
      if (!deleteBtn?.dataset.key || e.detail > 1) return;
      const { key } = deleteBtn.dataset;
      if (isIrreplaceableKey(key) && !confirm(`Opravdu smazat ${key}? Nepůjde to vrátit.`)) return;
      localStorage.removeItem(key);
      logActivity('settings', `localStorage key deleted: ${key}`);
      syncAfterLocalStorageChange();
      refreshTable();
      searchInput.focus({ preventScroll: true });
      showSettingsInfoToast(`Smazáno: ${key}. Projeví se po obnovení stránky.`);
    });

    overlay.addEventListener('cc-lc-open', () => {
      searchInput.value = '';
      refreshTable();
      overlay.hidden = false;
      requestAnimationFrame(() => {
        overlay.classList.add('is-open');
        searchInput.focus();
      });
    });
    closeOnEscape(
      () => overlay.classList.contains('is-open') && !detailsController.isOpen(),
      () => {
        if (!searchInput.value) return closeModal();
        searchInput.value = '';
        renderRows();
      },
    );

    document.body.appendChild(overlay);
    document.body.appendChild(detailsController.overlay);
    return (localStorageModal = overlay);
  };

  settingsButton.querySelector('#cc-maint-clear-lc-btn')?.addEventListener('click', () => {
    ensureLocalStorageModal().dispatchEvent(new CustomEvent('cc-lc-open'));
  });

  settingsButton.querySelector('#cc-sync-cloud-btn')?.addEventListener(
    'click',
    (e) => {
      if (isUserLoggedIn()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      showSettingsInfoToast('Cloud sync je dostupný až po přihlášení.');
    },
    true,
  );

  settingsButton.querySelector('#cc-maint-log-btn')?.addEventListener('click', (e) => {
    e.preventDefault();
    openActivityLogModal(openInfoModal, { loggedIn: isUserLoggedIn() });
  });

  settingsButton.querySelector('#cc-version-info-btn')?.addEventListener('click', (e) => {
    e.preventDefault();
    openVersionInfoModal(settingsButton).catch((err) => console.error('[CC] Failed to open version info modal:', err));
  });

  const ratingsModalOptions = { getCurrentUserSlug, getMostFrequentUserSlug };
  const listBtn = settingsButton.querySelector('#cc-open-ratings-table-btn');
  if (listBtn) {
    initializeRatingsCheckAlerts(settingsButton);
    const handler = (e) => {
      if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
      if (e.type === 'keydown') e.preventDefault();

      if (!isUserLoggedIn()) {
        showSettingsInfoToast('Pro zobrazení hodnocení se prosím přihlaste.');
        return;
      }
      openRatingsTableModal(settingsButton, 'all', ratingsModalOptions).catch((err) =>
        console.error(`[CC] Failed to open ratings table via icon button:`, err),
      );
    };

    listBtn.addEventListener('click', handler);
    listBtn.addEventListener('keydown', handler);
  }

  const badgeRefreshOptions = {
    isUserLoggedIn,
    getCurrentUserSlug,
    getMostFrequentUserSlug,
  };
  const refreshBadgesSafely = () =>
    refreshRatingsBadges(settingsButton, badgeRefreshOptions).catch((err) =>
      console.error('[CC] Failed to refresh badges:', err),
    );

  refreshBadgesSafely();
  window.setTimeout(refreshBadgesSafely, 1200);

  const handleInfoIconMouseOver = (e) => {
    const infoIcon = e.target.closest('.cc-info-icon');
    if (!infoIcon || !dropdown.contains(infoIcon)) return;

    const tooltipText = infoIcon.getAttribute('aria-label') || '';
    showSettingsTooltip(infoIcon, tooltipText);
  };

  const handleInfoIconMouseOut = (e) => {
    const infoIcon = e.target.closest('.cc-info-icon');
    if (!infoIcon || !dropdown.contains(infoIcon)) return;
    if (infoIcon.contains(e.relatedTarget)) return;

    hideSettingsTooltip();
  };

  dropdown?.addEventListener('mouseover', handleInfoIconMouseOver, true);
  dropdown?.addEventListener('mouseout', handleInfoIconMouseOut, true);
  dropdown?.addEventListener('focusin', (e) => {
    if (e.target.matches('.cc-info-icon:focus-visible')) handleInfoIconMouseOver(e);
  });
  dropdown?.addEventListener('focusout', hideSettingsTooltip);
  dropdown?.addEventListener('keydown', (e) => {
    if (!e.target.matches('.cc-info-icon') || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    e.target.click();
  });

  queryMenu('.cc-settings-scroll-region')?.addEventListener('scroll', () => {
    hideSettingsTooltip();
  });

  window.addEventListener('resize', hideSettingsTooltip);

  dropdown?.addEventListener('click', (e) => {
    const infoIcon = e.target.closest('.cc-info-icon[data-image-url]');
    if (!infoIcon) return;

    e.preventDefault();
    e.stopPropagation();

    hideSettingsTooltip();

    const url = infoIcon.getAttribute('data-image-url');
    const titleText =
      infoIcon.closest('.cc-setting-row')?.querySelector('.cc-setting-label')?.textContent || 'Ukázka funkce';

    if (url) {
      const modal = getOrCreateImageModal();
      modal.querySelector('#cc-image-modal-title').textContent = titleText;
      modal.querySelector('#cc-image-modal-img').src = url;
      modal.classList.add('is-open');
    }
  });

  initializeSettingsMenuHover(settingsButton);

  window.addEventListener(REVIEWS_UPDATED_EVENT, () => {
    refreshRatingsTable().catch((err) => console.error('[CC] Failed to refresh the ratings table:', err));
  });

  let autoSyncTimeout;
  window.addEventListener('cc-ratings-updated', (e) => {
    refreshRatingsTable().catch((err) => console.error('[CC] Failed to refresh the ratings table:', err));
    invalidateRatingsTotalCache();
    refreshBadgesSafely();

    if (e && e.detail && e.detail.skipSync) {
      return;
    }

    clearTimeout(autoSyncTimeout);
    autoSyncTimeout = setTimeout(() => {
      performCloudSync();
    }, 3000);
  });

  const SYNC_COOLDOWN_MS = 1000 * 60 * 60 * 2;
  const lastAutoSync = Number.parseInt(localStorage.getItem('cc_last_startup_sync') || '0', 10);

  if (Date.now() - lastAutoSync > SYNC_COOLDOWN_MS) {
    console.log('☁️ [CC Sync] Running startup background sync...');
    trySetItem('cc_last_startup_sync', String(Date.now()));
    setTimeout(() => {
      performCloudSync();
    }, 2500);
  }

  // ==========================================
  // GLOBAL KEYBOARD SHORTCUTS
  // ==========================================
  document.addEventListener('keydown', (e) => {
    // CTRL + ALT + R ==> "Zobrazit hodnocení"
    if (e.ctrlKey && e.altKey && e.key.toLowerCase() === 'r') {
      // Prevent default ctrl+alt+r behaviour if any
      e.preventDefault();

      const showRatingsToggle = settingsButton.querySelector('#cc-show-ratings');
      if (showRatingsToggle && !showRatingsToggle.disabled) {
        // Virtual click on the toggle like the user would.
        // This ensures all the proper event handlers run and state is consistent.
        showRatingsToggle.click();

        const isEnabled = showRatingsToggle.checked;
        showSettingsInfoToast(`Zobrazení hodnocení: ${isEnabled ? 'ZAPNUTO' : 'VYPNUTO'}`);
      }
    }
  });
}

export { addSettingsButton };
