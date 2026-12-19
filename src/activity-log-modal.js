/*
 * Modal for the activity log (see activity-log.js). Uses the shared CC modal
 * opened through `openInfoModal`, which is passed in to keep this file free of
 * a dependency on the (large) settings-version module.
 */
import {
  ACTIVITY_LOG_LEVELS,
  clearActivityLog,
  formatActivityLogText,
  formatActivityTimestamp,
  getActivityLog,
  getActivityLogHeader,
  isDevModeOn,
} from './activity-log.js';
import { escapeHtml } from './utils.js';

const LEVEL_LABELS = { debug: 'ladění', info: 'info', warn: 'varování', error: 'chyba' };

const LEVEL_FILTERS = [
  { value: 'debug', label: 'Vše' },
  { value: 'info', label: 'Info a výš' },
  { value: 'warn', label: 'Varování a chyby' },
  { value: 'error', label: 'Jen chyby' },
];

// Kept while the page is open, so "Vymazat" or reopening keeps the chosen filter.
const filterState = { minLevel: 'debug', area: '' };

/** Entries at or above `minLevel` and, when given, of one area. */
export function filterActivityLog(entries, { minLevel = 'debug', area = '' } = {}) {
  const minRank = Math.max(0, ACTIVITY_LOG_LEVELS.indexOf(minLevel));
  return entries.filter(
    (e) => Math.max(0, ACTIVITY_LOG_LEVELS.indexOf(e.level)) >= minRank && (!area || e.area === area),
  );
}

export function renderActivityLogHtml(entries) {
  if (entries.length === 0) {
    return '<p class="cc-activity-log-empty">Zatím nic nezaznamenáno.</p>';
  }

  const rows = [...entries]
    .reverse()
    .map(
      (e) => `<li class="cc-activity-log-row is-${escapeHtml(e.level)}">
        <span class="cc-activity-log-time">${escapeHtml(formatActivityTimestamp(e.t))}</span>
        <span class="cc-activity-log-level">${escapeHtml(LEVEL_LABELS[e.level] || e.level)}</span>
        <span class="cc-activity-log-area">${escapeHtml(e.area)}</span>
        <span class="cc-activity-log-msg">${escapeHtml(e.msg)}</span>
      </li>`,
    )
    .join('');

  return `<ul class="cc-activity-log-list">${rows}</ul>`;
}

export function describeEntryCount(count) {
  if (count === 1) return '1 záznam';
  if (count >= 2 && count <= 4) return `${count} záznamy`;
  return `${count} záznamů`;
}

function describeShown(shown, total) {
  return shown === total ? describeEntryCount(total) : `${shown} z ${describeEntryCount(total)}`;
}

function buildOptions(options, selected) {
  return options
    .map(
      ({ value, label }) =>
        `<option value="${escapeHtml(value)}"${value === selected ? ' selected' : ''}>${escapeHtml(label)}</option>`,
    )
    .join('');
}

function buildModalHtml(entries) {
  const areas = [...new Set(entries.map((e) => e.area))].sort();
  if (filterState.area && !areas.includes(filterState.area)) filterState.area = '';
  const shown = filterActivityLog(entries, filterState);
  const devNote = isDevModeOn() ? 'DEV zapnutý: ukládají se i ladicí záznamy.' : 'Ladicí záznamy jen se zapnutým DEV.';

  return `
    <div class="cc-activity-log">
      <div class="cc-activity-log-actions">
        <button type="button" class="cc-button cc-button-black cc-button-small" data-cc-log-copy>Kopírovat</button>
        <button type="button" class="cc-button cc-button-red cc-button-small" data-cc-log-clear aria-label="Smazat log aktivity">Vymazat</button>
        <select class="cc-activity-log-filter" data-cc-log-level aria-label="Úroveň">${buildOptions(LEVEL_FILTERS, filterState.minLevel)}</select>
        <select class="cc-activity-log-filter" data-cc-log-area aria-label="Oblast">${buildOptions(
          [{ value: '', label: 'Všechny oblasti' }, ...areas.map((area) => ({ value: area, label: area }))],
          filterState.area,
        )}</select>
        <span class="cc-activity-log-note" data-cc-log-count>${escapeHtml(describeShown(shown.length, entries.length))}, uloženo jen v tomto prohlížeči.</span>
      </div>
      <p class="cc-activity-log-hint">${escapeHtml(devNote)} Jména uživatelů se do logu neukládají.</p>
      <div data-cc-log-list>${renderActivityLogHtml(shown)}</div>
    </div>`;
}

/**
 * Opens the log. `options.loggedIn` goes into the header of the copied text.
 */
export function openActivityLogModal(openInfoModal, options = {}) {
  const entries = getActivityLog();
  const body = openInfoModal({ title: 'Log aktivity', html: buildModalHtml(entries) });

  const refreshList = () => {
    const shown = filterActivityLog(entries, filterState);
    const list = body.querySelector('[data-cc-log-list]');
    if (list) list.innerHTML = renderActivityLogHtml(shown);
    const count = body.querySelector('[data-cc-log-count]');
    if (count) count.textContent = `${describeShown(shown.length, entries.length)}, uloženo jen v tomto prohlížeči.`;
  };

  body.querySelector('[data-cc-log-level]')?.addEventListener('change', (event) => {
    filterState.minLevel = event.currentTarget.value;
    refreshList();
  });
  body.querySelector('[data-cc-log-area]')?.addEventListener('change', (event) => {
    filterState.area = event.currentTarget.value;
    refreshList();
  });

  body.querySelector('[data-cc-log-copy]')?.addEventListener('click', async (event) => {
    const button = event.currentTarget;
    const text = formatActivityLogText(filterActivityLog(getActivityLog(), filterState), {
      header: getActivityLogHeader({ loggedIn: options.loggedIn }),
    });
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = 'Zkopírováno';
    } catch {
      button.textContent = 'Kopírování selhalo';
    }
    window.setTimeout(() => {
      button.textContent = 'Kopírovat';
    }, 1500);
  });

  body.querySelector('[data-cc-log-clear]')?.addEventListener('click', () => {
    clearActivityLog();
    openActivityLogModal(openInfoModal, options);
  });
}
