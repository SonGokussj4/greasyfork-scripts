/*
 * Homepage panel hiding — lets the user hide individual boxes (TV tips,
 * trailers, banners, …) on the ČSFD homepage via small "skrýt" buttons.
 *
 * The hidden-panel list lives in localStorage (HIDDEN_PANELS_LIST_KEY).
 * Order of panels, edit mode and the start without a flash: home-layout.js.
 */
import { HIDDEN_PANELS_LIST_KEY, HIDDEN_PANELS_UPDATED_EVENT, HIDE_HOME_PANELS_KEY } from './config.js';
import { logActivity } from './activity-log.js';
import { trySetItem } from './storage.js';
import { showSettingsInfoToast } from './ui-utils.js';
import { getFeatureState } from './utils.js';

/**
 * Some panel titles change every day (e.g. "TV tipy dne - neděle").
 * These rules collapse them onto one stable storage key so hiding the panel
 * on Sunday keeps it hidden on Monday too.
 */
const HOME_PAGE_PANEL_TITLE_NORMALIZERS = Object.freeze([
  {
    pattern: /^tv tipy d(?:ne|ňa)\s*-/i,
    storageTitle: 'TV tipy dne -',
  },
]);

/** Collapse whitespace and map day-specific titles onto their stable storage key. */
export function normalizeHomePanelTitle(title) {
  const normalizedTitle = String(title || '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalizedTitle) return '';

  const matchedRule = HOME_PAGE_PANEL_TITLE_NORMALIZERS.find(({ pattern }) => pattern.test(normalizedTitle));
  return matchedRule?.storageTitle || normalizedTitle;
}

/** True when the hidden list contains the given panel title (after normalization). */
export function homePanelsListIncludes(hiddenList, title) {
  const normalizedTitle = normalizeHomePanelTitle(title);
  if (!normalizedTitle) return false;

  return hiddenList.some((hiddenTitle) => normalizeHomePanelTitle(hiddenTitle) === normalizedTitle);
}

export function readHiddenHomePanels() {
  try {
    const list = JSON.parse(localStorage.getItem(HIDDEN_PANELS_LIST_KEY) || '[]');
    return Array.isArray(list) ? list.filter((title) => typeof title === 'string' && title) : [];
  } catch {
    return [];
  }
}

/** Stores a change of the homepage and tells the user when it does not fit. */
export function storeHomeSetting(key, value) {
  const isStored = trySetItem(key, value);
  if (!isStored) showSettingsInfoToast('Změna se neuložila, úložiště je plné.');
  return isStored;
}

/** Hides the panel or shows it again and tells the page and the menu. Returns false when it was not stored. */
export function setHomePanelHidden(key, isHidden) {
  const list = readHiddenHomePanels();
  if (homePanelsListIncludes(list, key) === isHidden) return true;

  const next = isHidden ? [...list, key] : list.filter((title) => !homePanelsListIncludes([title], key));
  const isStored = storeHomeSetting(HIDDEN_PANELS_LIST_KEY, JSON.stringify(next));
  if (isStored) logActivity('settings', `Homepage panel ${isHidden ? 'hidden' : 'shown again'}: "${key}" (${next.length} hidden)`);
  window.dispatchEvent(new CustomEvent(HIDDEN_PANELS_UPDATED_EVENT));
  return isStored;
}

const PANEL_HEADERS_SELECTOR = `
  .page-content .box-header > h2,
  .page-content .updated-box-header > h2,
  .page-content .updated-box-header > p,
  .page-content .updated-box-header-with-checkbox > h2,
  .page-content .updated-box-homepage-video,
  .page-content .updated-box-banner p,
  .page-content .updated-box-banner-mobile p
`;

// Picture ČSFD sometimes puts at the top (Christmas, anniversaries). One key for all of them.
const BANNER_TITLE = 'Banner nahoře';

function findBanner() {
  const known = document.querySelector('.main-homepage .hp-image-box');
  if (known) return known;
  // Should ČSFD rename it: a picture without a heading in a row of its own above the trailers.
  const above = document.querySelector('.main-homepage > .row-fixheight-first')?.previousElementSibling;
  const isPicture = above?.matches('.row') && above.querySelector('img') && !above.querySelector('h2, header, section');
  return isPicture ? above.querySelector('.column > *') : null;
}

const WITHOUT_HEADING_SELECTOR = `
  .page-content .updated-box-header,
  .page-content .box-header,
  .page-content .row-fixheight-first > .column-30 > *
`;

function getOwnText(element) {
  return [...element.childNodes]
    .filter((node) => node.nodeType === Node.TEXT_NODE)
    .map((node) => node.textContent)
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

/** The whole text of a heading, for those with all of it in a link or built in another way. */
function getWholeText(element) {
  const copy = element.cloneNode(true);
  copy
    .querySelectorAll('button, script, style, .hidden, .tooltip, .updated-box-header-action, .cc-home-cover')
    .forEach((child) => child.remove());
  return copy.textContent.replace(/\s+/g, ' ').trim();
}

/** Headings of panels; every box has to be found, also the ones only shown when logged out ("Registruj se"). */
function findPanelHeaders(banner) {
  const headers = [...document.querySelectorAll(PANEL_HEADERS_SELECTOR)].filter(
    (header) => header.matches('.updated-box-homepage-video') || getWholeText(header),
  );
  document.querySelectorAll(WITHOUT_HEADING_SELECTOR).forEach((box) => {
    if (headers.some((header) => box.contains(header) || header.contains(box))) return;
    const heading = box.querySelector('h1, h2, h3, header, [class*="header"]') || box;
    if (getWholeText(heading)) headers.push(heading);
  });
  if (banner) headers.unshift(banner);
  return headers;
}

/** Panels that can be hidden: { header, wrapper (what gets hidden), title, label, key (stable title), isVideo, isBanner } */
export function findHomePanels() {
  const banner = findBanner();
  const panels = findPanelHeaders(banner).flatMap((header) => {
    const isVideo = header.classList.contains('updated-box-homepage-video');
    const ownText = getOwnText(header);
    const isBanner = header === banner;
    let title = ownText || getWholeText(header);
    if (isVideo) title = 'Trailery a Videa';
    if (isBanner) title = BANNER_TITLE;
    if (!title || title.length > 60) return [];

    const box = header.closest('.box') || header.closest('.updated-box') || header;
    const column = header.closest('.column');
    const isAlone = column && column.querySelectorAll(':scope > :not(.cc-home-cover)').length <= 1;
    const key = normalizeHomePanelTitle(title);
    // "Nenechte si ujít na" + the link "prima+"
    const linkText = isVideo || isBanner || !ownText ? '' : [...header.querySelectorAll(':scope > a')].map((a) => a.textContent.trim()).join(' ');
    const label = `${title} ${linkText}`.trim();
    return [{ header, wrapper: isAlone ? column : box, title, label, key, sharedKey: key, isVideo, isBanner }];
  });

  // "Nové recenze <mých oblíbenců>" and "Nové recenze <spřízněných duší>" differ only in the link:
  // panels sharing a title are told apart by the whole text.
  const counts = new Map();
  panels.forEach(({ key }) => counts.set(key, (counts.get(key) || 0) + 1));
  return panels.map((panel) => {
    if (panel.isVideo || counts.get(panel.key) === 1) return panel;
    const title = getWholeText(panel.header);
    return title && title.length <= 60 ? { ...panel, title, key: normalizeHomePanelTitle(title) } : panel;
  });
}

/** Lists from older versions hold the shared title of such panels, which hid all of them. */
export function isHomePanelHidden(hiddenList, { key, sharedKey }) {
  return homePanelsListIncludes(hiddenList, key) || homePanelsListIncludes(hiddenList, sharedKey);
}

/** Replaces a shared title in the stored list by the panels it stood for. Needs the whole page. */
export function migrateHiddenHomePanels() {
  localStorage.removeItem('cc_hide_panels_collapsed'); // the list used to be in the menu
  const list = readHiddenHomePanels();
  const panels = findHomePanels();
  const next = list.flatMap((title) => {
    const sharing = panels.filter(({ key, sharedKey }) => sharedKey === title && key !== sharedKey);
    return sharing.length > 0 ? sharing.map(({ key }) => key) : [title];
  });
  if (next.length !== list.length) trySetItem(HIDDEN_PANELS_LIST_KEY, JSON.stringify([...new Set(next)]));
}

function createPanelButton(className, text, title, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.title = title;
  button.textContent = text;
  button.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    onClick();
  });
  return button;
}

/**
 * Build the visibility-sync routine for homepage panel hiding.
 *
 * @param {object} options
 * @param {() => string[]} options.getHiddenList - returns the live array of hidden panel titles
 * @param {(panel: object) => void} [options.onHidePanel] - the hide button was clicked; no buttons without it
 * @param {() => void} [options.onEdit] - the edit button was clicked
 * @returns {() => object[]} routine that shows/hides panels, injects the buttons and returns findHomePanels();
 *   safe to call repeatedly
 */
export function createHomePanelsVisibilitySync({ getHiddenList, onHidePanel, onEdit }) {
  return () => {
    const enabled = getFeatureState(HIDE_HOME_PANELS_KEY, true);
    const hiddenList = getHiddenList();

    const panels = findHomePanels();
    panels.forEach((panel) => {
      const { header, wrapper, isVideo, isBanner } = panel;
      const isHidden = enabled && isHomePanelHidden(hiddenList, panel);
      wrapper.style.display = isHidden ? 'none' : '';

      const btnClass = isVideo || isBanner ? 'cc-hide-video-btn' : 'cc-hide-panel-btn';
      if (!onHidePanel || header.querySelector(`.${btnClass}`)) return;
      let [label, tooltip] = ['skrýt', 'Skrýt tento panel'];
      if (isVideo) [label, tooltip] = ['skrýt trailery', 'Skrýt Trailery'];
      if (isBanner) {
        [label, tooltip] = ['skrýt banner', 'Skrýt tento i příští bannery na tomto místě'];
        header.classList.add('cc-home-banner');
      }
      const buttons = [createPanelButton(btnClass, label, tooltip, () => onHidePanel(panel))];
      if (onEdit) {
        buttons.push(createPanelButton(`${btnClass} cc-home-edit-btn`, '⠿', 'Upravit stránku: přesunout a skrýt panely', onEdit));
      }
      header.append(...buttons);
    });

    // GROUP & ROW COLLAPSE ENGINE — hide wrappers whose every child panel is hidden
    document.querySelectorAll('.page-content .updated-box-group').forEach((group) => {
      const items = Array.from(group.querySelectorAll(':scope > section, :scope > div.updated-box'));
      if (items.length > 0) {
        const allHidden = items.every((item) => item.style.display === 'none');
        group.style.display = allHidden ? 'none' : '';
      }
    });

    document.querySelectorAll('.page-content .row').forEach((row) => {
      const cols = Array.from(row.querySelectorAll(':scope > .column'));
      if (cols.length === 0) return;

      const allHidden = cols.every((col) => {
        if (col.style.display === 'none') return true;
        const sections = Array.from(
          col.querySelectorAll(':scope > section, :scope > div.updated-box, :scope > div.updated-box-group'),
        );
        if (sections.length === 0) return false;

        return sections.every((sec) => sec.style.display === 'none');
      });

      row.style.display = allHidden ? 'none' : '';
    });
    return panels;
  };
}
