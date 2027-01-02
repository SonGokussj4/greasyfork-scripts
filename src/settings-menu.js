/**
 * Categories of the CC menu: opening and closing (remembered), "open / close all", counts of the switches
 * that are on, and the search.
 */
import { MENU_OPEN_CATEGORIES_KEY } from './config.js';
import { trySetItem } from './storage.js';
import { escapeHtml, normalizeSearch } from './utils.js';

const TOGGLE_ALL_ICONS = {
  collapse: 'M7 4l5 5 5-5M7 20l5-5 5 5',
  expand: 'M7 9l5-5 5 5M7 15l5 5 5-5',
};

/** The end of a longer Czech word depends on its case: "recenze" finds "recenzí" too. */
const toSearchWords = (query) =>
  normalizeSearch(query)
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => (word.length > 4 ? word.replace(/[aeiouy]$/, '') : word));

// The help ends with "👉 Klikni pro ukázku", which says nothing about the setting.
const getItemText = ({ label, keywords = '', infoIcon }) =>
  normalizeSearch(`${label} ${keywords} ${(infoIcon?.text || '').split('👉')[0]}`);

/**
 * Settings found by `query`: Map of item id → true (the item itself) or the list of its found children.
 * A category found only by its name brings all its items. Returns undefined for an empty query.
 */
export function searchMenuConfig(config, query) {
  const words = toSearchWords(query);
  if (words.length === 0) return undefined;
  const matches = (text) => words.every((word) => text.includes(word));

  const found = new Map();
  for (const { category, items } of config) {
    const sizeBefore = found.size;
    for (const item of items) {
      const itemText = getItemText(item);
      if (matches(itemText)) {
        found.set(item.id, true);
        continue;
      }
      const label = normalizeSearch(item.label);
      const children = (item.childrenItems || []).filter((child) => matches(`${label} ${getItemText(child)}`));
      if (children.length > 0) {
        found.set(
          item.id,
          children.map(({ id }) => id),
        );
      }
    }
    if (found.size === sizeBefore && matches(normalizeSearch(category))) {
      items.forEach(({ id }) => found.set(id, true));
    }
  }
  return found;
}

/** Opening tags of a category up to its list of settings; the caller closes `</div></section>`. */
export function buildCategoryHeadHtml({ id, category, iconPath }) {
  return `
    <section class="cc-category" data-cc-category="${id}">
      <div class="cc-category-head" role="button" tabindex="0" aria-expanded="false">
        <svg class="cc-category-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${iconPath}"/></svg>
        <span>${escapeHtml(category)}</span>
        <span class="cc-category-count" title="Zapnuto"></span>
        <svg class="cc-chevron" width="14" height="14" aria-hidden="true"><use href="#cc-icon-chevron"></use></svg>
      </div>
      <div class="cc-config-list">`;
}

function readOpenCategories() {
  try {
    const ids = JSON.parse(localStorage.getItem(MENU_OPEN_CATEGORIES_KEY) || '[]');
    return new Set(Array.isArray(ids) ? ids : []);
  } catch {
    return new Set();
  }
}

/** @returns {{ refresh: () => void }} `refresh` shows the stored state again (after a reset of the settings). */
export function initializeMenuCategories(menu, { config, groupCollapsers }) {
  const list = menu.querySelector('.cc-menu-categories');
  const searchInput = menu.querySelector('#cc-menu-search');
  const clearButton = menu.querySelector('#cc-menu-search-clear');
  const toggleAllButton = menu.querySelector('#cc-menu-toggle-all');
  const categories = [...list.querySelectorAll('.cc-category')];
  const noMatch = document.createElement('p');
  noMatch.className = 'cc-menu-no-match';
  noMatch.textContent = 'Žádné nastavení neodpovídá hledání.';
  noMatch.hidden = true;
  list.append(noMatch);

  let openIds = readOpenCategories();
  const isAnyOpen = () => config.some(({ id }) => openIds.has(id));
  const getFound = () => searchMenuConfig(config, searchInput.value);

  const getItemElement = (id) => {
    const input = menu.querySelector(`#${id}`);
    return menu.querySelector(`#${id}-group`) || input.closest('.cc-setting-row');
  };

  const renderCounts = () => {
    config.forEach(({ id, items }) => {
      const on = items.filter((item) => {
        const input = menu.querySelector(`#${item.id}`);
        return input.checked && !input.disabled;
      }).length;
      list.querySelector(`[data-cc-category="${id}"] .cc-category-count`).textContent = `${on} z ${items.length}`;
    });
  };

  const render = () => {
    const found = getFound();
    list.classList.toggle('is-searching', Boolean(found));
    clearButton.hidden = searchInput.value === '';
    noMatch.hidden = !found || found.size > 0;

    config.forEach(({ id, items }, index) => {
      const hasMatch = !found || items.some((item) => found.has(item.id));
      const isOpen = found ? hasMatch : openIds.has(id);
      categories[index].classList.toggle('cc-search-miss', !hasMatch);
      categories[index].classList.toggle('is-open', isOpen);
      categories[index].querySelector('.cc-category-head').setAttribute('aria-expanded', String(isOpen));
    });

    const collapses = isAnyOpen();
    const label = collapses ? 'Sbalit vše' : 'Rozbalit vše';
    toggleAllButton.hidden = Boolean(found);
    toggleAllButton.title = label;
    toggleAllButton.setAttribute('aria-label', label);
    toggleAllButton.querySelector('path').setAttribute('d', TOGGLE_ALL_ICONS[collapses ? 'collapse' : 'expand']);
  };

  const renderSearch = () => {
    const found = getFound();
    config.forEach(({ items }) =>
      items.forEach((item) => {
        const match = found ? found.get(item.id) : true;
        getItemElement(item.id).classList.toggle('cc-search-miss', !match);
        (item.childrenItems || []).forEach((child) => {
          getItemElement(child.id).classList.toggle('cc-search-miss', Array.isArray(match) && !match.includes(child.id));
        });
        // Selects and the like have no text of their own to be found by
        menu.querySelectorAll(`#${item.id}-group .cc-setting-sub > :not(.cc-setting-row)`).forEach((element) => {
          element.classList.toggle('cc-search-miss', Array.isArray(match));
        });
        const collapser = groupCollapsers.get(`${item.id}-group`);
        if (Array.isArray(match)) collapser?.expand();
        else collapser?.restore();
      }),
    );
    render();
  };

  const setOpenIds = (ids) => {
    openIds = new Set(ids);
    trySetItem(MENU_OPEN_CATEGORIES_KEY, JSON.stringify([...openIds]));
    render();
  };

  const clearSearch = () => {
    searchInput.value = '';
    renderSearch();
  };

  list.addEventListener('click', (event) => {
    const category = event.target.closest('.cc-category-head')?.parentElement;
    if (!category || getFound()) return;
    const ids = new Set(openIds);
    if (!ids.delete(category.dataset.ccCategory)) ids.add(category.dataset.ccCategory);
    setOpenIds(ids);
  });
  list.addEventListener('keydown', (event) => {
    if (!event.target.matches('.cc-category-head') || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    event.target.click();
  });
  list.addEventListener('change', renderCounts);

  toggleAllButton.addEventListener('click', () => {
    setOpenIds(isAnyOpen() ? [] : config.map(({ id }) => id));
  });

  searchInput.addEventListener('input', renderSearch);
  searchInput.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || searchInput.value === '') return;
    event.stopPropagation(); // the next Esc closes the menu
    clearSearch();
  });
  clearButton.addEventListener('click', () => {
    clearSearch();
    searchInput.focus();
  });

  // Another tab opened or closed a category: keep up, so that this one doesn't write an old state back.
  window.addEventListener('storage', (event) => {
    if (event.key !== MENU_OPEN_CATEGORIES_KEY) return;
    openIds = readOpenCategories();
    render();
  });

  const refresh = () => {
    openIds = readOpenCategories();
    renderCounts();
    renderSearch();
  };
  refresh();
  return { refresh };
}
