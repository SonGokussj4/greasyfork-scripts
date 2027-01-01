import {
  RATINGS_TABLE_RENDER_CHUNK_SIZE,
  RATINGS_TABLE_SCROLL_PREFETCH_PX,
  RATINGS_TABLE_SEARCH_DEBOUNCE_MS,
  RATINGS_TABLE_SEARCH_FIELDS_KEY,
} from './config.js';
import { openRatingsCheckModal, syncRatingsCheckAlerts } from './ratings-check.js';
import { REVIEW_ICON } from './review-icons.js';
import { attachReviewCard, buildStarsHtml } from './settings-ratings-modal-review.js';
import { createRatingDetailsController } from './settings-ratings-modal-detail.js';
import { createRatingsCsv, filterRatingsRows, parseDate, sortRows } from './settings-ratings-modal-data.js';
import { formatItemCount } from './storage-groups.js';
import { trySetItem } from './storage.js';
import { escapeHtml, formatRatingStarsText } from './utils.js';

const SORT_INDICATORS = Object.freeze({ idle: '↕', asc: '▲', desc: '▼' });

const OPEN_CHECK_WINDOW = '.cc-ratings-check-overlay.visible';

const COLUMNS = [
  ['name', 'Název'],
  ['type', 'Typ'],
  ['year', 'Rok'],
  ['rating', 'Hodnocení'],
  ['date', 'Ohodnoceno'],
];

const SEARCH_FIELDS = [
  ['name', 'Název'],
  ['local', 'Český / slovenský název'],
  ['parent', 'Název seriálu'],
  ['review', 'Text recenze'],
];
// Words in reviews would bury the title, so searching them is the user's choice.
const DEFAULT_SEARCH_FIELDS = ['name', 'local', 'parent'];

const TYPE_OPTIONS = [
  ['movie', 'Film'],
  ['series', 'Seriál'],
  ['season', 'Série'],
  ['episode', 'Epizoda'],
];

const RATING_OPTIONS = [
  ...[5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1, 0.5].map((rating) => [String(rating), formatRatingStarsText(rating)]),
  ['0', 'Odpad!'],
];
// Reviewed titles without a rating; they have no bar in the graph.
const RATING_FILTER_OPTIONS = [...RATING_OPTIONS, ['none', 'Nehodnoceno']];

const REVIEW_OPTIONS = [
  ['with', 'S recenzí'],
  ['without', 'Bez recenze'],
];

const RATING_LABELS = Object.fromEntries(RATING_OPTIONS);

const DETAILS_ICON = `
  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <circle cx="12" cy="12" r="8" stroke="currentColor" stroke-width="2" />
    <path d="M12 11.5V15.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
    <circle cx="12" cy="8.2" r="1" fill="currentColor" />
  </svg>
`;

const LINK_ICON = `
  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <path d="M9 8H6.5C5.1 8 4 9.1 4 10.5V17.5C4 18.9 5.1 20 6.5 20H13.5C14.9 20 16 18.9 16 17.5V15M10 14L20 4M14 4H20V10" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
`;

const CALENDAR_ICON = `
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <path d="M4 6H20V20H4ZM4 10.5H20M8 3V6M16 3V6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
`;

function buildCheckboxesHtml(options) {
  return options
    .map(([value, label]) => `<label><input type="checkbox" value="${value}" /><span>${label}</span><i></i></label>`)
    .join('');
}

const YEAR_INPUT = '<input type="number" min="1870" max="2100" placeholder="rok" />';
const DATE_INPUT = `<span class="cc-rt-date"><input type="text" inputmode="numeric" maxlength="12" placeholder="dd/mm/rrrr" autocomplete="off" />${CALENDAR_ICON}<input type="date" tabindex="-1" title="Vybrat v kalendáři" /></span>`;

function buildRangeHtml(inputHtml, hint, quickTitle) {
  const buildEnd = (end, label) => inputHtml.replaceAll('<input', `<input data-end="${end}" aria-label="${label}"`);
  return `
    <div class="cc-rt-range">${buildEnd('from', 'Od')}<span>až</span>${buildEnd('to', 'Do')}</div>
    <p>${hint}</p>
    <p>${quickTitle}</p>
    <div class="cc-rt-quick"></div>`;
}

function buildDropdownHtml(name, label, menuHtml) {
  return `
    <div class="cc-rt-drop" data-drop="${name}">
      <button type="button" class="cc-rt-btn" aria-expanded="false"><span>${label}</span></button>
      <div class="cc-rt-menu" role="group" aria-label="${label}" hidden>${menuHtml}</div>
    </div>`;
}

/** The icon opens the detail with the review; pointing at it shows the review card. */
function buildReviewButtonHtml(row, rowIndex) {
  if (!row.review) return '';
  return `<button type="button" class="cc-ratings-table-review-btn cc-script-link-btn" data-row-index="${rowIndex}" aria-label="Zobrazit recenzi: ${escapeHtml(row.name)}">${REVIEW_ICON}</button>`;
}

function buildRowHtml(row, rowIndex) {
  const name = escapeHtml(row.name || 'Bez názvu');
  const link = (className, content, attributes = '') =>
    `<a class="${className}" href="${escapeHtml(row.url)}" target="_blank" rel="noopener noreferrer"${attributes}>${content}</a>`;
  const computedClass = row.isComputed ? 'is-computed' : '';

  return `
    <tr>
      <td>
        <div class="cc-ratings-table-name-row">
          <span class="cc-ratings-square ${row.ratingSquareClass} ${computedClass}" aria-hidden="true"></span>
          ${row.url ? link('cc-ratings-table-name-link', name) : `<span class="cc-ratings-table-name-link">${name}</span>`}
          ${buildReviewButtonHtml(row, rowIndex)}
          <button type="button" class="cc-ratings-table-details-btn cc-script-link-btn" data-row-index="${rowIndex}" aria-label="Zobrazit detail: ${name}" title="Zobrazit detail">${DETAILS_ICON}</button>
          ${row.url ? link('cc-ratings-table-link-icon cc-script-link-btn', LINK_ICON, ` aria-label="Otevřít na ČSFD: ${name}" title="Otevřít na ČSFD"`) : ''}
        </div>
      </td>
      <td class="cc-ratings-table-type">${escapeHtml(row.typeDisplay)}</td>
      <td class="cc-ratings-table-year">${Number.isFinite(row.yearValue) ? row.yearValue : '—'}</td>
      <td class="cc-ratings-table-rating ${row.ratingIsOdpad ? 'is-odpad' : ''} ${row.isUnrated ? 'is-unrated' : ''} ${computedClass}">${buildStarsHtml(row)}</td>
      <td class="cc-ratings-table-date">${escapeHtml(row.date || '—')}</td>
    </tr>`;
}

/** Whole stars are numbered under the bars, the halves are between them. */
const HISTOGRAM_HTML = [...RATING_OPTIONS]
  .reverse()
  .map(([value]) => {
    const label = value.includes('.') ? '' : value;
    return `<button type="button" tabindex="-1" data-rating="${value}"><b></b><span><i></i></span><small>${label}</small></button>`;
  })
  .join('');

function downloadCsv(rows) {
  const blob = new Blob([createRatingsCsv(rows)], { type: 'text/csv;charset=utf-8;' });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = 'cc-ratings.csv';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
}

/** 20240305 → "05/03/2024" */
function formatDate(value) {
  return String(value).replace(/(\d{4})(\d\d)(\d\d)/, '$3/$2/$1');
}

/** Label of a from-to range: "od 2010", "do 2020", "2010–2020", or just "2024" or "2015 – 2018" for whole years. */
function formatRange(from, to, format = String) {
  if (from && to) {
    const [min, max] = from > to ? [to, from] : [from, to];
    if (min === max) return format(min);
    if (min % 10000 === 101 && max % 10000 === 1231) {
      const [first, last] = [Math.floor(min / 10000), Math.floor(max / 10000)];
      return first === last ? String(first) : `${first} – ${last}`;
    }
    return `${format(min)} – ${format(max)}`;
  }
  return from ? `od ${format(from)}` : `do ${format(to)}`;
}

const isDecade = (from, to) => from > 0 && from % 10 === 0 && to - from === 9;
const isWholeYear = (from, to) => from % 10000 === 101 && to - from === 1130;

function loadSearchFields() {
  const saved = (localStorage.getItem(RATINGS_TABLE_SEARCH_FIELDS_KEY) || '').split(',');
  const fields = SEARCH_FIELDS.map(([value]) => value).filter((value) => saved.includes(value));
  return new Set(fields.length ? fields : DEFAULT_SEARCH_FIELDS);
}

function createRatingsTableModal() {
  const overlay = document.createElement('div');
  overlay.id = 'cc-ratings-table-modal-overlay';
  overlay.className = 'cc-ratings-table-overlay';
  overlay.innerHTML = `
    <div class="cc-ratings-table-modal" role="dialog" aria-modal="true" aria-labelledby="cc-ratings-table-title" tabindex="-1">
      <div class="cc-ratings-table-head">
        <h3 id="cc-ratings-table-title"></h3>
        <div class="cc-ratings-scope-toggle">
          <button type="button" data-scope="all">Všechny</button>
          <button type="button" data-scope="direct">Přímo hodnocené</button>
          <button type="button" data-scope="computed">Spočtené</button>
          <button type="button" data-scope="deleted" class="cc-ratings-scope-dev-btn" title="Hodnocení, která už na ČSFD nejsou. Skript si je jen označil jako smazaná.">Smazané</button>
        </div>
        <button type="button" class="cc-rt-btn cc-ratings-check-btn" title="Porovná uložená hodnocení se seznamem na ČSFD a ukáže, kde je rozdíl.">Kontrola<span class="cc-ratings-check-alert" hidden>!</span></button>
        <button type="button" class="cc-rt-btn cc-ratings-table-export" title="Stáhne zobrazené řádky jako CSV">Export</button>
        <button type="button" class="cc-ratings-table-close" aria-label="Zavřít">×</button>
      </div>
      <div class="cc-rt-toolbar">
        <div class="cc-rt-search">
          <input type="search" class="cc-rt-search-input" placeholder="Hledat název…" aria-label="Hledat v hodnoceních" title="Hledá všechna napsaná slova, diakritika nevadí. Regulární výraz zapište jako /výraz/." />
          ${buildDropdownHtml('fields', 'Kde hledat', buildCheckboxesHtml(SEARCH_FIELDS))}
        </div>
        ${buildDropdownHtml('types', 'Typ', buildCheckboxesHtml(TYPE_OPTIONS))}
        ${buildDropdownHtml('ratings', 'Hodnocení', buildCheckboxesHtml(RATING_FILTER_OPTIONS))}
        ${buildDropdownHtml('reviews', 'Recenze', buildCheckboxesHtml(REVIEW_OPTIONS))}
        ${buildDropdownHtml('year', 'Rok filmu', buildRangeHtml(YEAR_INPUT, 'Jen „od“ = novější, jen „do“ = starší.', 'Celé desetiletí jedním klikem, víc dvěma (od a do)'))}
        ${buildDropdownHtml('date', 'Ohodnoceno', buildRangeHtml(DATE_INPUT, 'Stačí vyplnit jen jednu stranu, třeba 24/12/2025.', 'Celý rok jedním klikem, víc let dvěma (od a do)'))}
      </div>
      <div class="cc-rt-status">
        <span class="cc-rt-summary" aria-live="polite"></span>
        <div class="cc-rt-chips"></div>
        <div class="cc-rt-histogram" role="group" aria-label="Počty podle hodnocení">${HISTOGRAM_HTML}</div>
      </div>
      <div class="cc-ratings-table-wrap">
        <table class="cc-ratings-table">
          <thead><tr>${COLUMNS.map(
            ([key, label]) =>
              `<th><button type="button" data-sort-key="${key}">${label}<span class="cc-sort-indicator" aria-hidden="true"></span></button></th>`,
          ).join('')}</tr></thead>
          <tbody></tbody>
        </table>
      </div>
    </div>
  `;
  return overlay;
}

function getRatingsTableModal() {
  let overlay = document.querySelector('#cc-ratings-table-modal-overlay');
  if (overlay) return overlay;

  overlay = createRatingsTableModal();
  const searchInput = overlay.querySelector('.cc-rt-search-input');
  const exportBtn = overlay.querySelector('.cc-ratings-table-export');
  const chips = overlay.querySelector('.cc-rt-chips');
  const summary = overlay.querySelector('.cc-rt-summary');
  const histogram = overlay.querySelector('.cc-rt-histogram');
  const tbody = overlay.querySelector('tbody');
  const tableWrap = overlay.querySelector('.cc-ratings-table-wrap');
  const sortButtons = [...overlay.querySelectorAll('th button')];
  const scopeButtons = [...overlay.querySelectorAll('[data-scope]')];
  const dropdowns = Object.fromEntries(
    [...overlay.querySelectorAll('.cc-rt-drop')].map((root) => [
      root.dataset.drop,
      { root, button: root.querySelector('button'), menu: root.querySelector('.cc-rt-menu') },
    ]),
  );
  const detailsController = createRatingDetailsController();

  const state = { rows: [], visibleRows: [], renderedCount: 0, sortKey: 'name', sortDir: 'asc', scope: 'all' };
  const clearFilters = () =>
    Object.assign(state, {
      search: '',
      types: new Set(),
      ratings: new Set(),
      reviews: new Set(),
      yearFrom: 0,
      yearTo: 0,
      dateFrom: 0,
      dateTo: 0,
    });
  clearFilters();

  // ---------------------------------------------------------------- rendering

  const renderMoreRows = () => {
    const start = state.renderedCount;
    const rows = state.visibleRows.slice(start, start + RATINGS_TABLE_RENDER_CHUNK_SIZE);
    tbody.insertAdjacentHTML('beforeend', rows.map((row, index) => buildRowHtml(row, start + index)).join(''));
    state.renderedCount += rows.length;
  };

  const getActiveFilters = () => [
    ...TYPE_OPTIONS.filter(([value]) => state.types.has(value)).map(([value, label]) => ['types', value, label]),
    ...RATING_FILTER_OPTIONS.filter(([value]) => state.ratings.has(value)).map(([value, label]) => ['ratings', value, label]),
    ...REVIEW_OPTIONS.filter(([value]) => state.reviews.has(value)).map(([value, label]) => ['reviews', value, label]),
    ...(state.yearFrom || state.yearTo
      ? [['year', '', `Rok filmu ${formatRange(state.yearFrom, state.yearTo)}`]]
      : []),
    ...(state.dateFrom || state.dateTo
      ? [['date', '', `Ohodnoceno ${formatRange(state.dateFrom, state.dateTo, formatDate)}`]]
      : []),
  ];

  const syncCheckboxes = (name, selected, counts) => {
    for (const input of dropdowns[name].menu.querySelectorAll('input')) {
      input.checked = selected.has(input.value);
      if (counts) input.parentElement.querySelector('i').textContent = counts[input.value] || 0;
    }
  };

  const syncQuickButtons = (name, counts, toRange) => {
    const container = dropdowns[name].menu.querySelector('.cc-rt-quick');
    const keys = Object.keys(counts).reverse();
    // The same buttons are only updated, so a render never takes the focus or a click away from them.
    if (container.dataset.keys !== keys.join()) {
      container.dataset.keys = keys.join();
      container.innerHTML = keys
        .map((key) => {
          const [from, to] = toRange(Number(key));
          return `<button type="button" data-key="${key}" data-from="${from}" data-to="${to}">${name === 'year' ? `${from}–${to}` : key}<i></i></button>`;
        })
        .join('');
    }
    const [from, to] = [state[`${name}From`], state[`${name}To`]];
    const [min, max] = from && to && from > to ? [to, from] : [from, to || Infinity];
    for (const button of container.children) {
      const { key } = button.dataset;
      const isActive = Boolean(from || to) && Number(button.dataset.from) >= min && Number(button.dataset.to) <= max;
      button.classList.toggle('is-active', isActive);
      button.setAttribute('aria-pressed', isActive);
      button.lastElementChild.textContent = counts[key];
    }
  };

  /** Shows the state in the menus; the inputs are left alone while the user types in them. */
  const syncMenus = (result) => {
    syncCheckboxes('fields', state.fields);
    syncCheckboxes('types', state.types, result.typeCounts);
    syncCheckboxes('ratings', state.ratings, result.ratingCounts);
    syncCheckboxes('reviews', state.reviews, result.reviewCounts);
    syncQuickButtons('year', result.decadeCounts, (decade) => [decade, decade + 9]);
    syncQuickButtons('date', result.ratedYearCounts, (year) => [year * 10000 + 101, year * 10000 + 1231]);

    const setButton = (name, label, value) => {
      const { button } = dropdowns[name];
      button.firstElementChild.textContent = value ? `${label}: ${value}` : label;
      button.classList.toggle('is-active', Boolean(value));
    };
    const isDefaultSearch =
      state.fields.size === DEFAULT_SEARCH_FIELDS.length && DEFAULT_SEARCH_FIELDS.every((field) => state.fields.has(field));
    setButton('fields', 'Kde hledat', isDefaultSearch ? '' : state.fields.size);
    setButton('types', 'Typ', state.types.size);
    setButton('ratings', 'Hodnocení', state.ratings.size);
    setButton('reviews', 'Recenze', state.reviews.size);
    // The chips below show the range; here it would not fit.
    for (const name of ['year', 'date']) {
      dropdowns[name].button.classList.toggle('is-active', Boolean(state[`${name}From`] || state[`${name}To`]));
    }
  };

  /** Counts per rating as if no rating was chosen, so the bars stay and another one can be added. */
  const syncHistogram = (counts) => {
    histogram.style.visibility = state.scope === 'deleted' ? 'hidden' : '';
    histogram.classList.toggle('is-filtered', state.ratings.size > 0);
    const max = Math.max(...RATING_OPTIONS.map(([value]) => counts[value] || 0));
    for (const button of histogram.children) {
      const { rating } = button.dataset;
      const count = counts[rating] || 0;
      const isActive = state.ratings.has(rating);
      button.disabled = !count && !isActive;
      button.classList.toggle('is-active', isActive);
      button.setAttribute('aria-pressed', isActive);
      button.setAttribute('aria-label', `${RATING_LABELS[rating]}: ${count}`);
      button.querySelector('b').textContent = count || '';
      button.querySelector('i').style.height = count ? `${Math.max(8, Math.round((count / max) * 100))}%` : 0;
    }
  };

  const syncRangeInputs = () => {
    for (const name of ['year', 'date']) {
      for (const input of dropdowns[name].menu.querySelectorAll('input')) {
        const value = state[`${name}${input.dataset.end === 'from' ? 'From' : 'To'}`];
        if (!value) input.value = '';
        else if (name === 'year') input.value = value;
        else input.value = input.type === 'date' ? formatDate(value).split('/').reverse().join('-') : formatDate(value);
        input.setCustomValidity('');
      }
    }
  };

  const render = () => {
    const result = filterRatingsRows(state.rows, { ...state, fields: [...state.fields] });
    const { rows, scopeCount, average } = result;
    const activeFilters = getActiveFilters();
    const isFiltered = activeFilters.length > 0 || state.search.trim() !== '';

    reviewCard.hide();
    state.visibleRows = rows;
    state.renderedCount = 0;
    tbody.innerHTML = '';
    if (rows.length) renderMoreRows();
    else {
      tbody.innerHTML = `<tr class="is-empty"><td colspan="3" class="cc-ratings-table-empty"><span>${
        isFiltered ? 'Nic neodpovídá hledání a filtrům.' : 'Žádná hodnocení'
      }</span></td></tr>`;
    }
    tableWrap.scrollTop = 0;

    chips.innerHTML =
      (result.isSearchInvalid ? '<span class="cc-rt-error">Neplatný regulární výraz</span>' : '') +
      activeFilters
        .map(
          ([name, value, label]) =>
            `<button type="button" class="cc-rt-chip" data-filter="${name}" data-value="${value}" aria-label="Zrušit filtr ${label}">${label}<b aria-hidden="true">×</b></button>`,
        )
        .join('') +
      (isFiltered ? '<button type="button" class="cc-rt-clear">Zrušit filtry</button>' : '');
    summary.innerHTML =
      (rows.length === scopeCount
        ? formatItemCount(scopeCount).replace(/\d+/, '<b>$&</b>')
        : `<b>${rows.length}</b> z ${scopeCount}`) +
      (Number.isFinite(average) ? ` · průměr <b>${average.toFixed(1).replace('.', ',')}</b>` : '');
    syncHistogram(result.ratingCounts);
    exportBtn.disabled = rows.length === 0;

    syncMenus(result);
    scopeButtons.forEach((button) => {
      const isActive = button.dataset.scope === state.scope;
      button.classList.toggle('is-active', isActive);
      button.setAttribute('aria-pressed', isActive);
    });
    sortButtons.forEach((button) => {
      const isActive = button.dataset.sortKey === state.sortKey;
      button.classList.toggle('is-active', isActive);
      button.lastElementChild.textContent = SORT_INDICATORS[isActive ? state.sortDir : 'idle'];
      button.parentElement.setAttribute(
        'aria-sort',
        isActive ? (state.sortDir === 'asc' ? 'ascending' : 'descending') : 'none',
      );
    });
  };

  // Filtering keeps the order, so the rows are sorted only when the sorting changes.
  const sortAndRender = () => {
    state.rows = sortRows(state.rows, state.sortKey, state.sortDir);
    render();
  };

  // ---------------------------------------------------------------- filters

  let typingTimeout;
  const renderAfterTyping = () => {
    clearTimeout(typingTimeout);
    typingTimeout = setTimeout(render, RATINGS_TABLE_SEARCH_DEBOUNCE_MS);
  };

  const clearSearch = () => {
    state.search = '';
    searchInput.value = '';
  };

  const getOpenDropdown = () => Object.values(dropdowns).find(({ menu }) => !menu.hidden);

  const toggleDropdown = (dropdown) => {
    for (const { button, menu } of Object.values(dropdowns)) {
      menu.hidden = !(dropdown?.menu === menu && menu.hidden);
      button.setAttribute('aria-expanded', !menu.hidden);
      if (menu.hidden) continue;
      // The window cuts off what does not fit, so the menu has to end (and scroll) inside it.
      const space = tableWrap.getBoundingClientRect().bottom - menu.getBoundingClientRect().top - 8;
      menu.style.maxHeight = `${Math.max(120, Math.min(440, space))}px`;
    }
  };

  searchInput.addEventListener('input', () => {
    state.search = searchInput.value;
    renderAfterTyping();
  });

  for (const [name, dropdown] of Object.entries(dropdowns)) {
    dropdown.button.addEventListener('click', () => toggleDropdown(dropdown));
    dropdown.root.addEventListener('focusout', ({ relatedTarget }) => {
      // Pressing a label or an empty place in the menu moves the focus to the window itself: not leaving.
      const hasLeft = relatedTarget && !relatedTarget.contains(dropdown.root) && !dropdown.root.contains(relatedTarget);
      if (hasLeft && !dropdown.menu.hidden) toggleDropdown(null);
    });

    if (name === 'year' || name === 'date') {
      dropdown.menu.addEventListener('input', ({ target }) => {
        const year = Number(target.value);
        const value = name === 'year' ? (year >= 1000 && year) || 0 : parseDate(target.value);
        state[`${name}${target.dataset.end === 'from' ? 'From' : 'To'}`] = value;
        if (target.type === 'date') syncRangeInputs();
        if (target.type === 'text') {
          target.setCustomValidity(target.value.trim() && !value ? 'Zadejte datum jako dd/mm/rrrr.' : '');
        }
        renderAfterTyping();
      });
      dropdown.menu.addEventListener('change', ({ target }) => {
        const value = parseDate(target.value);
        if (target.type === 'text' && value) target.value = formatDate(value);
      });
      dropdown.menu.addEventListener('click', (event) => {
        const button = event.target.closest('[data-from]');
        if (!button) return;
        const [from, to] = [Number(button.dataset.from), Number(button.dataset.to)];
        const [oldFrom, oldTo] = [state[`${name}From`], state[`${name}To`]];
        const isOneChosen = name === 'year' ? isDecade(oldFrom, oldTo) : isWholeYear(oldFrom, oldTo);
        // The first click chooses one, the second makes a range up to the clicked one, the next starts again.
        let range = [from, to];
        if (isOneChosen) range = from === oldFrom ? [0, 0] : [Math.min(from, oldFrom), Math.max(to, oldTo)];
        [state[`${name}From`], state[`${name}To`]] = range;
        syncRangeInputs();
        render();
      });
      continue;
    }

    dropdown.menu.addEventListener('change', ({ target }) => {
      if (target.checked) state[name].add(target.value);
      else state[name].delete(target.value);
      if (name === 'fields') {
        // At least one field has to stay.
        if (state.fields.size === 0) state.fields.add(target.value);
        trySetItem(RATINGS_TABLE_SEARCH_FIELDS_KEY, [...state.fields].join(','));
      }
      render();
    });
  }

  chips.addEventListener('click', (event) => {
    const chip = event.target.closest('.cc-rt-chip');
    if (chip) {
      const { filter, value } = chip.dataset;
      if (value) state[filter].delete(value);
      else state[`${filter}From`] = state[`${filter}To`] = 0;
    } else if (event.target.closest('.cc-rt-clear')) {
      clearFilters();
      clearSearch();
    } else return;
    syncRangeInputs();
    render();
    (chips.querySelector('.cc-rt-chip') || searchInput).focus();
  });

  histogram.addEventListener('click', (event) => {
    const rating = event.target.closest('button')?.dataset.rating;
    if (!rating) return;
    if (!state.ratings.delete(rating)) state.ratings.add(rating);
    render();
  });

  scopeButtons.forEach((button) =>
    button.addEventListener('click', () => {
      state.scope = button.dataset.scope;
      render();
    }),
  );

  sortButtons.forEach((button) =>
    button.addEventListener('click', () => {
      const { sortKey } = button.dataset;
      state.sortDir = state.sortKey === sortKey && state.sortDir === 'asc' ? 'desc' : 'asc';
      state.sortKey = sortKey;
      sortAndRender();
    }),
  );

  // ---------------------------------------------------------------- table and window

  let isScrollFrameQueued = false;
  tableWrap.addEventListener('scroll', () => {
    if (isScrollFrameQueued) return;
    isScrollFrameQueued = true;
    requestAnimationFrame(() => {
      isScrollFrameQueued = false;
      const isNearEnd =
        tableWrap.scrollTop + tableWrap.clientHeight >= tableWrap.scrollHeight - RATINGS_TABLE_SCROLL_PREFETCH_PX;
      if (isNearEnd && state.renderedCount < state.visibleRows.length) renderMoreRows();
    });
  });

  const reviewCard = attachReviewCard({
    container: overlay,
    area: tbody,
    iconSelector: '.cc-ratings-table-review-btn',
    getBesideElement: (button) => button.parentElement.lastElementChild, // the other small buttons stay free too
    getRow: (button) => state.visibleRows[button.dataset.rowIndex],
  });
  tableWrap.addEventListener('scroll', reviewCard.hideShown);

  tbody.addEventListener('click', (event) => {
    const row = state.visibleRows[event.target.closest('[data-row-index]')?.dataset.rowIndex];
    if (!row) return;
    reviewCard.hide();
    detailsController.open(row);
  });

  exportBtn.addEventListener('click', () => downloadCsv(state.visibleRows));
  overlay.querySelector('.cc-ratings-check-btn').addEventListener('click', () => openRatingsCheckModal());
  syncRatingsCheckAlerts(overlay);

  /** Tab goes round inside the topmost window instead of leaving to the page behind it. */
  const keepFocusInside = (event) => {
    const layer =
      document.querySelector(OPEN_CHECK_WINDOW) || (detailsController.isOpen() ? detailsController.overlay : overlay);
    const focusable = [...layer.querySelectorAll('button, input, a[href], [tabindex="0"]')].filter((el) => !el.disabled && el.offsetParent);
    const [first, last] = [focusable[0], focusable.at(-1)];
    const active = document.activeElement;
    const isLeaving = active === (event.shiftKey ? first : last) || active.matches('[role="dialog"]') || !layer.contains(active);
    if (!isLeaving) return;
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  };

  let opener = null;
  const close = () => {
    clearTimeout(typingTimeout);
    overlay.classList.remove('is-open');
    reviewCard.hide();
    detailsController.close();
    document.body.classList.remove('cc-ratings-modal-open');
    opener?.focus();
  };

  overlay.querySelector('.cc-ratings-table-close').addEventListener('click', close);
  // Selecting text may end on the backdrop; only a click that also started there closes the window.
  let pressTarget = null;
  overlay.addEventListener('pointerdown', (event) => {
    pressTarget = event.target;
  });
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay && pressTarget === overlay) close();
    else if (!event.target.closest('.cc-rt-drop') && event.target.isConnected) toggleDropdown(null);
  });

  // Tab stays inside. Escape closes only the topmost layer: detail, open filter menu, typed search, then the table.
  document.addEventListener(
    'keydown',
    (event) => {
      if (!['Escape', 'Tab'].includes(event.key) || !overlay.classList.contains('is-open')) return;
      if (event.key === 'Tab') {
        keepFocusInside(event);
        return;
      }
      // The ratings check opens over the table and closes itself.
      if (document.querySelector(OPEN_CHECK_WINDOW)) return;
      event.stopPropagation();
      // Chrome would also clear the search field on its own.
      event.preventDefault();
      const openDropdown = getOpenDropdown();
      if (reviewCard.hide()) return;
      if (detailsController.isOpen()) detailsController.close();
      else if (openDropdown) {
        toggleDropdown(null);
        openDropdown.button.focus();
      } else if (event.target === searchInput && searchInput.value) {
        clearSearch();
        render();
      } else close();
    },
    true,
  );

  /** New data under an open table: the filters and the sorting stay. */
  overlay.updateRows = (rows) => {
    state.rows = rows;
    sortAndRender();
  };

  overlay.openWithData = ({ rows, modalTitle, initialScope }) => {
    // Only a keyboard user needs the focus back; after a mouse click it would hold the settings menu open.
    opener = document.activeElement?.matches(':focus-visible') ? document.activeElement : null;
    overlay.querySelector('.cc-ratings-scope-dev-btn').hidden = localStorage.getItem('cc_dev_mode') !== 'true';
    overlay.querySelector('#cc-ratings-table-title').textContent = modalTitle;
    clearFilters();
    clearSearch();
    syncRangeInputs();
    toggleDropdown(null);
    Object.assign(state, { rows, sortKey: 'name', sortDir: 'asc', scope: initialScope, fields: loadSearchFields() });
    sortAndRender();

    overlay.classList.add('is-open');
    document.body.classList.add('cc-ratings-modal-open');
    // On a phone the focused field would open the keyboard over half of the table.
    const hasMouse = matchMedia('(pointer: fine)').matches;
    (hasMouse ? searchInput : overlay.querySelector('.cc-ratings-table-modal')).focus();
  };

  document.body.append(overlay, detailsController.overlay);
  return overlay;
}

export function openRatingsTableView({ rows, modalTitle, initialScope = 'all' }) {
  getRatingsTableModal().openWithData({ rows, modalTitle, initialScope });
}

export function isRatingsTableOpen() {
  return Boolean(document.querySelector('#cc-ratings-table-modal-overlay.is-open'));
}

export function updateRatingsTableRows(rows) {
  getRatingsTableModal().updateRows(rows);
}
