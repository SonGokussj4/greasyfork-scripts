import { GREASYFORK_URL, SCRIPTNAME, VERSION, WHATS_NEW_VERSION_KEY } from './config.js';
import {
  BUILD_CHANGELOG_ASSET_MAP,
  BUILD_CHANGELOG_BASE_URL,
  BUILD_CHANGELOG_MARKDOWN,
  BUILD_PREFERS_BUNDLED_CHANGELOG,
} from './generated-build-meta.js';
import {
  GITHUB_CHANGELOG_BASE_URL,
  buildChangelogHtml,
  buildChangelogWarningHtml,
  buildFullChangelogHtml,
  compareVersions,
  markNewChangelogItems,
  normalizeVersionLabel,
  parseCurrentVersionFromText,
  resolveMarkdownUrl,
} from './settings-changelog.js';
import { trySetItem } from './storage.js';
import { escapeHtml } from './utils.js';

// Re-exported so existing importers and tests keep one entry point.
export {
  compareVersions,
  extractVersionSectionsFromMarkdown,
  markNewChangelogItems,
  renderMarkdownToHtml,
  selectChangelogSectionsForRange,
} from './settings-changelog.js';

const UPDATE_CHECK_CACHE_KEY = 'cc_update_check_cache_v1';
const VERSION_DETAILS_CACHE_KEY = 'cc_version_details_cache_v1';
const CHANGELOG_CACHE_KEY = 'cc_repo_changelog_cache_v1';
const MIGRATION_REMINDER_SHOWN_KEY = 'cc_migration_reminder_shown_v1';
const PREVIOUS_WHATS_NEW_VERSION_KEY = 'CC-whats-new-version';
const WHATS_NEW_SEEN_ITEMS_KEY = 'cc_whats_new_seen_items_v1';
const LEGACY_INSTALLED_VERSION_KEY = 'cc_installed_script_version_v1';
const LEGACY_SHOWN_VERSION_KEY = 'cc_update_modal_shown_version_v1';
const UPDATE_CHECK_MAX_AGE_MS = 1000 * 60 * 60 * 12;
const CHANGELOG_CACHE_MAX_AGE_MS = 1000 * 60 * 5;
const GREASYFORK_SCRIPT_API_URL = 'https://greasyfork.org/scripts/425054.json';
const GITHUB_CHANGELOG_URL =
  'https://raw.githubusercontent.com/SonGokussj4/greasyfork-scripts/refs/heads/master/CHANGELOG.md';

function getCurrentMenuVersion(menuRootElement) {
  const versionTextEl = menuRootElement.querySelector('#cc-version-value');
  return parseCurrentVersionFromText(versionTextEl?.textContent || VERSION);
}

function getWhatsNewStoredVersion() {
  return parseCurrentVersionFromText(localStorage.getItem(WHATS_NEW_VERSION_KEY) || '');
}

function maybeWarnAboutLegacyWhatsNewMigrationRemoval() {
  if (compareVersions(VERSION, '1.0.0') < 0) {
    return;
  }

  if (localStorage.getItem(MIGRATION_REMINDER_SHOWN_KEY) === VERSION) {
    return;
  }

  console.warn(
    `[${SCRIPTNAME}] Version ${VERSION} is >= 1.0.0. Review and remove legacy whats-new migration code in settings-version.js if it is no longer needed.`,
  );
  trySetItem(MIGRATION_REMINDER_SHOWN_KEY, VERSION);
}

function migrateLegacyWhatsNewStorage() {
  // Temporary compatibility shim for pre-1.0.0 releases.
  // Once the project is stable on 1.0.0+, this migration should be removed.
  maybeWarnAboutLegacyWhatsNewMigrationRemoval();

  const currentValue = getWhatsNewStoredVersion();
  const previousKeyValue = parseCurrentVersionFromText(localStorage.getItem(PREVIOUS_WHATS_NEW_VERSION_KEY) || '');
  const legacyShownValue = parseCurrentVersionFromText(localStorage.getItem(LEGACY_SHOWN_VERSION_KEY) || '');
  const legacyInstalledValue = parseCurrentVersionFromText(localStorage.getItem(LEGACY_INSTALLED_VERSION_KEY) || '');

  if (!currentValue) {
    const migratedValue = previousKeyValue || legacyShownValue || legacyInstalledValue;
    if (migratedValue) {
      trySetItem(WHATS_NEW_VERSION_KEY, migratedValue);
    }
  }

  localStorage.removeItem(PREVIOUS_WHATS_NEW_VERSION_KEY);
  localStorage.removeItem(LEGACY_SHOWN_VERSION_KEY);
  localStorage.removeItem(LEGACY_INSTALLED_VERSION_KEY);
}

function getSeenWhatsNewItems() {
  try {
    const parsed = JSON.parse(localStorage.getItem(WHATS_NEW_SEEN_ITEMS_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function setSeenWhatsNewItems(keys) {
  trySetItem(WHATS_NEW_SEEN_ITEMS_KEY, JSON.stringify(keys));
}

function setWhatsNewStoredVersion(version) {
  const normalized = parseCurrentVersionFromText(version);
  if (!normalized) {
    localStorage.removeItem(WHATS_NEW_VERSION_KEY);
    return;
  }

  trySetItem(WHATS_NEW_VERSION_KEY, normalizeVersionLabel(normalized));
}

function getCachedUpdateInfo() {
  try {
    const parsed = JSON.parse(localStorage.getItem(UPDATE_CHECK_CACHE_KEY) || 'null');
    if (!parsed || !parsed.checkedAt || !parsed.latestVersion) {
      return undefined;
    }

    if (Date.now() - Number(parsed.checkedAt) > UPDATE_CHECK_MAX_AGE_MS) {
      return undefined;
    }

    return parsed;
  } catch {
    return undefined;
  }
}

function setCachedUpdateInfo(latestVersion) {
  trySetItem(
    UPDATE_CHECK_CACHE_KEY,
    JSON.stringify({
      latestVersion,
      checkedAt: Date.now(),
    }),
  );
}

async function fetchLatestScriptVersion() {
  const response = await fetch(GREASYFORK_SCRIPT_API_URL, { method: 'GET' });
  if (!response.ok) {
    throw new Error(`Update check failed: ${response.status}`);
  }

  const payload = await response.json();
  const latestVersion = String(payload?.version || '').trim();
  if (!latestVersion) {
    throw new Error('Update check returned empty version');
  }

  return latestVersion;
}

function getCachedVersionDetails() {
  try {
    const parsed = JSON.parse(localStorage.getItem(VERSION_DETAILS_CACHE_KEY) || 'null');
    if (!parsed || !parsed.checkedAt || !parsed.latestVersion) {
      return undefined;
    }

    if (Date.now() - Number(parsed.checkedAt) > UPDATE_CHECK_MAX_AGE_MS) {
      return undefined;
    }

    return parsed;
  } catch {
    return undefined;
  }
}

function setCachedVersionDetails(details) {
  trySetItem(
    VERSION_DETAILS_CACHE_KEY,
    JSON.stringify({
      ...details,
      checkedAt: Date.now(),
    }),
  );
}

function formatVersionDateTime(value) {
  const raw = String(value || '').trim();
  if (!raw) {
    return '—';
  }

  const parsedDate = new Date(raw);
  if (Number.isNaN(parsedDate.getTime())) {
    return raw;
  }

  return parsedDate.toLocaleString('cs-CZ', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

async function fetchLatestVersionDetails() {
  const response = await fetch(`${GREASYFORK_URL}/versions`, { method: 'GET' });
  if (!response.ok) {
    throw new Error(`Version details fetch failed: ${response.status}`);
  }

  const pageHtml = await response.text();
  const doc = new DOMParser().parseFromString(pageHtml, 'text/html');
  const versionNumberText = doc.querySelector('.version-number a, .version-number')?.textContent?.trim() || '';
  const latestVersion = parseCurrentVersionFromText(versionNumberText);
  if (!latestVersion) {
    throw new Error('Version details returned empty version number');
  }

  return {
    latestVersion,
    datetimeRaw: doc.querySelector('.version-date')?.getAttribute('datetime') || '',
  };
}

function getCachedChangelogData() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CHANGELOG_CACHE_KEY) || 'null');
    if (!parsed || !parsed.checkedAt || !parsed.markdown || parsed.scriptVersion !== VERSION) {
      return undefined;
    }

    if (Date.now() - Number(parsed.checkedAt) > CHANGELOG_CACHE_MAX_AGE_MS) {
      return undefined;
    }

    return parsed;
  } catch {
    return undefined;
  }
}

function setCachedChangelogData(changelogData) {
  trySetItem(
    CHANGELOG_CACHE_KEY,
    JSON.stringify({
      ...changelogData,
      scriptVersion: VERSION,
      checkedAt: Date.now(),
    }),
  );
}

function getBundledChangelogData() {
  const markdown = String(BUILD_CHANGELOG_MARKDOWN || '').trim();
  if (!markdown) {
    return undefined;
  }

  const baseUrl = String(BUILD_CHANGELOG_BASE_URL || '').trim() || GITHUB_CHANGELOG_BASE_URL;
  const sourceUrl = resolveMarkdownUrl('CHANGELOG.md', baseUrl);
  const assetMap =
    BUILD_CHANGELOG_ASSET_MAP && typeof BUILD_CHANGELOG_ASSET_MAP === 'object' ? BUILD_CHANGELOG_ASSET_MAP : {};

  return {
    markdown,
    sourceUrl,
    baseUrl,
    assetMap,
    isFallback: true,
    loadFailed: false,
  };
}

async function fetchRepoChangelogData() {
  try {
    const response = await fetch(GITHUB_CHANGELOG_URL, { method: 'GET', cache: 'no-store' });
    if (response.ok) {
      const markdown = await response.text();
      if (String(markdown || '').trim()) {
        const nextData = {
          markdown,
          sourceUrl: GITHUB_CHANGELOG_URL,
          baseUrl: GITHUB_CHANGELOG_BASE_URL,
          isFallback: false,
        };
        setCachedChangelogData(nextData);
        return nextData;
      }
    }
  } catch {
    // The UI handles changelog load failures explicitly.
  }

  return {
    markdown: '',
    sourceUrl: GITHUB_CHANGELOG_URL,
    baseUrl: GITHUB_CHANGELOG_BASE_URL,
    isFallback: false,
    loadFailed: true,
  };
}

async function getRepoChangelogData() {
  const bundled = getBundledChangelogData();
  if (BUILD_PREFERS_BUNDLED_CHANGELOG && bundled) {
    return bundled;
  }

  const cached = getCachedChangelogData();
  if (cached) {
    return cached;
  }

  const remote = await fetchRepoChangelogData();
  if (!remote.loadFailed) {
    return remote;
  }

  return bundled || remote;
}

export function shouldShowWhatsNewModal(storedVersion, currentVersion) {
  const normalizedStoredVersion = parseCurrentVersionFromText(storedVersion);
  const normalizedCurrentVersion = parseCurrentVersionFromText(currentVersion);

  if (!normalizedCurrentVersion) {
    return false;
  }

  if (!normalizedStoredVersion) {
    return true;
  }

  return compareVersions(normalizedCurrentVersion, normalizedStoredVersion) > 0;
}

function buildVersionMetaHtml(currentVersion, details) {
  const latestVersion = details?.latestVersion || '';
  const hasUpdate = latestVersion ? compareVersions(latestVersion, currentVersion) > 0 : false;
  const statusClass = hasUpdate ? 'is-update' : 'is-ok';
  const statusText = hasUpdate ? 'K dispozici je novější verze' : 'Používáte aktuální verzi';

  return `
    <div class="cc-version-info-meta">
      <div class="cc-version-info-meta-cards">
        <div class="cc-version-info-card">
          <div class="cc-version-info-key">Nainstalováno</div>
          <div class="cc-version-info-value">${escapeHtml(normalizeVersionLabel(currentVersion))}</div>
        </div>

        <div class="cc-version-info-card">
          <div class="cc-version-info-key">Nejnovější</div>
          <div class="cc-version-info-value">${escapeHtml(normalizeVersionLabel(latestVersion))}</div>
        </div>

        <div class="cc-version-info-card">
          <div class="cc-version-info-key">Poslední aktualizace</div>
          <div class="cc-version-info-value">${escapeHtml(formatVersionDateTime(details?.datetimeRaw))}</div>
        </div>
      </div>

      <div class="cc-version-info-status-row">
        <span class="cc-version-info-status ${statusClass}">
          <span class="cc-version-info-status-dot" aria-hidden="true"></span>
          ${escapeHtml(statusText)}
        </span>
      </div>
    </div>
  `;
}

function buildInstalledOnlyMetaHtml(currentVersion) {
  return `
    <div class="cc-version-info-meta">
      <div class="cc-version-info-meta-cards">
        <div class="cc-version-info-card">
          <div class="cc-version-info-key">Nainstalováno</div>
          <div class="cc-version-info-value">${escapeHtml(normalizeVersionLabel(currentVersion))}</div>
        </div>
      </div>
      <div class="cc-version-info-status-row">
        <span class="cc-version-info-status">
          <span class="cc-version-info-status-dot" aria-hidden="true"></span>
          Nepodařilo se načíst informace z GreasyFork.
        </span>
      </div>
    </div>
  `;
}

function buildKeyboardShortcutsHtml() {
  return `
    <section class="cc-version-shortcuts" aria-label="Klávesové zkratky">
      <h4 class="cc-version-info-section-title">Klávesové zkratky</h4>
      <div class="cc-version-shortcuts-list">
        <div class="cc-version-shortcut-item">
          <div class="cc-version-shortcut-keys" aria-label="Ctrl plus Alt plus C">
            <kbd>Ctrl</kbd>
            <span>+</span>
            <kbd>Alt</kbd>
            <span>+</span>
            <kbd>C</kbd>
          </div>
          <div class="cc-version-shortcut-text">Otevře nebo zavře menu CSFD-Compare.</div>
        </div>

        <div class="cc-version-shortcut-item">
          <div class="cc-version-shortcut-keys" aria-label="Ctrl plus Alt plus R">
            <kbd>Ctrl</kbd>
            <span>+</span>
            <kbd>Alt</kbd>
            <span>+</span>
            <kbd>R</kbd>
          </div>
          <div class="cc-version-shortcut-text">Zapne nebo vypne zobrazení hodnocení.</div>
        </div>
      </div>
    </section>
  `;
}

function renderVersionInfoContent(currentVersion, details, changelogData) {
  const metaHtml = buildVersionMetaHtml(currentVersion, details);
  const shortcutsHtml = buildKeyboardShortcutsHtml();
  const changelogHtml = changelogData?.loadFailed
    ? buildChangelogWarningHtml()
    : buildFullChangelogHtml(
        changelogData?.markdown,
        changelogData?.baseUrl || GITHUB_CHANGELOG_BASE_URL,
        changelogData?.assetMap,
      );

  return `
    ${metaHtml}
    ${shortcutsHtml}
    <h4 class="cc-version-info-section-title">Changelog</h4>
    ${changelogHtml}
  `;
}

function renderVersionInfoErrorContent(currentVersion, changelogData) {
  const shortcutsHtml = buildKeyboardShortcutsHtml();
  const changelogHtml = changelogData?.loadFailed
    ? buildChangelogWarningHtml()
    : buildFullChangelogHtml(
        changelogData?.markdown,
        changelogData?.baseUrl || GITHUB_CHANGELOG_BASE_URL,
        changelogData?.assetMap,
      );
  return `
    ${buildInstalledOnlyMetaHtml(currentVersion)}
    ${shortcutsHtml}
    <h4 class="cc-version-info-section-title">Changelog</h4>
    ${changelogHtml}
  `;
}

function setVersionStatus(versionStatusEl, menuUpdatePillEl, state, latestVersion) {
  if (!versionStatusEl && !menuUpdatePillEl) {
    return;
  }

  if (versionStatusEl) {
    versionStatusEl.className = 'cc-version-status';
    versionStatusEl.textContent = '';
    versionStatusEl.removeAttribute('title');
    versionStatusEl.removeAttribute('aria-label');
    versionStatusEl.setAttribute('aria-hidden', 'true');
    versionStatusEl.setAttribute('tabindex', '-1');
  }

  if (menuUpdatePillEl) {
    menuUpdatePillEl.className = 'cc-menu-update-pill';
    menuUpdatePillEl.textContent = '!';
    menuUpdatePillEl.removeAttribute('title');
    menuUpdatePillEl.setAttribute('aria-hidden', 'true');
  }

  if (state === 'hidden') {
    return;
  }

  if (versionStatusEl) {
    versionStatusEl.classList.add('is-visible');
  }

  if (state === 'checking') {
    if (versionStatusEl) {
      versionStatusEl.classList.add('is-checking');
      versionStatusEl.title = 'Kontroluji aktualizaci…';
    }
    return;
  }

  if (state === 'ok') {
    if (versionStatusEl) {
      versionStatusEl.classList.add('is-ok');
      versionStatusEl.title = 'Používáte aktuální verzi.';
    }
    return;
  }

  if (state === 'update') {
    if (versionStatusEl) {
      versionStatusEl.classList.add('is-update');
      versionStatusEl.textContent = '⚠ Update';
      versionStatusEl.title = `K dispozici je nová verze: ${latestVersion}`;
      versionStatusEl.setAttribute('aria-label', `K dispozici je nová verze: ${latestVersion}`);
      versionStatusEl.setAttribute('aria-hidden', 'false');
      versionStatusEl.setAttribute('tabindex', '0');
    }

    if (menuUpdatePillEl) {
      menuUpdatePillEl.classList.add('is-visible');
      menuUpdatePillEl.title = `K dispozici je nová verze: ${latestVersion}`;
      menuUpdatePillEl.setAttribute('aria-label', `Nová verze k dispozici: ${latestVersion}`);
    }
    return;
  }

  if (versionStatusEl) {
    versionStatusEl.classList.add('is-error');
    versionStatusEl.title = 'Aktualizaci se nepodařilo ověřit.';
  }
}

function getVersionModal() {
  let overlay = document.querySelector('#cc-version-info-overlay');
  if (overlay) {
    return {
      overlay,
      modal: overlay.querySelector('.cc-version-info-modal'),
      head: overlay.querySelector('.cc-version-info-head'),
      titleWrap: overlay.querySelector('.cc-version-info-title-wrap'),
      title: overlay.querySelector('#cc-version-info-title'),
      body: overlay.querySelector('.cc-version-info-body'),
      actionButton: overlay.querySelector('#cc-version-info-action-btn'),
      footer: overlay.querySelector('.cc-version-info-foot'),
    };
  }

  overlay = document.createElement('div');
  overlay.id = 'cc-version-info-overlay';
  overlay.className = 'cc-version-info-overlay';
  overlay.innerHTML = `
    <div class="cc-version-info-modal" role="dialog" aria-modal="true" aria-labelledby="cc-version-info-title">
      <div class="cc-version-info-head">
        <div class="cc-version-info-title-wrap">
          <h3 id="cc-version-info-title">Informace o verzi</h3>
        </div>
        <button type="button" class="cc-version-info-close" aria-label="Zavřít">×</button>
      </div>
      <div class="cc-version-info-body"></div>
      <div class="cc-version-info-foot" hidden>
        <button type="button" id="cc-version-info-action-btn" class="cc-button cc-button-red">Zavřít</button>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);
  return {
    overlay,
    modal: overlay.querySelector('.cc-version-info-modal'),
    head: overlay.querySelector('.cc-version-info-head'),
    titleWrap: overlay.querySelector('.cc-version-info-title-wrap'),
    title: overlay.querySelector('#cc-version-info-title'),
    body: overlay.querySelector('.cc-version-info-body'),
    actionButton: overlay.querySelector('#cc-version-info-action-btn'),
    footer: overlay.querySelector('.cc-version-info-foot'),
  };
}

function openVersionModal({ title, html, actionLabel, onClose, hideHeaderTitle = false, modalVariant = '' } = {}) {
  const modal = getVersionModal();
  if (typeof modal.overlay.__ccVersionModalCleanup === 'function') {
    modal.overlay.__ccVersionModalCleanup();
  }

  modal.title.textContent = title || 'Informace o verzi';
  modal.body.innerHTML = html || '';
  modal.footer.hidden = !actionLabel;
  modal.modal.classList.toggle('is-whats-new-modal', modalVariant === 'whats-new');
  modal.head.classList.toggle('is-title-hidden', hideHeaderTitle);
  modal.titleWrap.hidden = hideHeaderTitle;

  if (actionLabel) {
    modal.actionButton.textContent = actionLabel;
  }

  document.body.classList.add('cc-version-info-open');
  modal.overlay.classList.add('is-open');

  const closeButton = modal.overlay.querySelector('.cc-version-info-close');
  const actionButton = modal.actionButton;

  const finalizeClose = () => {
    modal.overlay.classList.remove('is-open');
    document.body.classList.remove('cc-version-info-open');
    if (typeof onClose === 'function') {
      onClose();
    }
  };

  const closeHandler = () => {
    cleanup();
    finalizeClose();
  };
  const outsideClickHandler = (event) => {
    if (event.target === modal.overlay) {
      cleanup();
      finalizeClose();
    }
  };
  const escapeHandler = (event) => {
    if (event.key === 'Escape' && modal.overlay.classList.contains('is-open')) {
      cleanup();
      finalizeClose();
    }
  };

  function cleanup() {
    closeButton?.removeEventListener('click', closeHandler);
    actionButton?.removeEventListener('click', closeHandler);
    modal.overlay.removeEventListener('click', outsideClickHandler);
    document.removeEventListener('keydown', escapeHandler);
    delete modal.overlay.__ccVersionModalCleanup;
  }

  modal.overlay.__ccVersionModalCleanup = cleanup;
  closeButton?.addEventListener('click', closeHandler);
  actionButton?.addEventListener('click', closeHandler);
  modal.overlay.addEventListener('click', outsideClickHandler);
  document.addEventListener('keydown', escapeHandler);
}

function renderVersionInfoLoadingContent() {
  return '<p class="cc-version-info-loading">Načítám changelog a informace o verzi…</p>';
}

function renderUpdateModalContent({ fromVersion, toVersion, changelogData }) {
  const fromLabel = fromVersion ? normalizeVersionLabel(fromVersion) : 'starší verze';
  const changelogHtml = changelogData?.loadFailed
    ? buildChangelogWarningHtml('Changelog se nepodařilo načíst. Změny pro tuto verzi nejsou k dispozici.')
    : buildChangelogHtml(
        changelogData?.markdown,
        changelogData?.baseUrl || GITHUB_CHANGELOG_BASE_URL,
        changelogData?.assetMap,
        fromVersion,
        toVersion,
      );

  return `
    <div class="cc-version-update-summary">
      <h4 class="cc-version-update-title">${escapeHtml(SCRIPTNAME)} byl aktualizován na ${escapeHtml(normalizeVersionLabel(toVersion))}</h4>
      <p class="cc-version-update-text">Zobrazuji změny od ${escapeHtml(fromLabel)} do ${escapeHtml(normalizeVersionLabel(toVersion))}.</p>
    </div>
    ${changelogHtml}
  `;
}

/** Opens the shared CC modal with arbitrary HTML and returns its body element. */
export function openInfoModal({ title, html }) {
  openVersionModal({ title, html });
  return getVersionModal().body;
}

export async function openVersionInfoModal(menuRootElement) {
  const currentVersion = getCurrentMenuVersion(menuRootElement);
  openVersionModal({
    title: 'Informace o verzi',
    html: renderVersionInfoLoadingContent(),
  });

  const detailsPromise = (async () => {
    const cached = getCachedVersionDetails();
    if (cached) {
      return cached;
    }

    const details = await fetchLatestVersionDetails();
    setCachedVersionDetails(details);
    return details;
  })();

  const [detailsResult, changelogResult] = await Promise.allSettled([detailsPromise, getRepoChangelogData()]);
  const resolvedChangelog =
    changelogResult.status === 'fulfilled'
      ? changelogResult.value
      : { markdown: '', baseUrl: GITHUB_CHANGELOG_BASE_URL, loadFailed: true };

  if (detailsResult.status === 'fulfilled') {
    openVersionModal({
      title: 'Informace o verzi',
      html: renderVersionInfoContent(currentVersion, detailsResult.value, resolvedChangelog),
    });
    return;
  }

  openVersionModal({
    title: 'Informace o verzi',
    html: renderVersionInfoErrorContent(currentVersion, resolvedChangelog),
  });
}

async function maybeShowUpdatedVersionModal(menuRootElement) {
  migrateLegacyWhatsNewStorage();

  const currentVersion = getCurrentMenuVersion(menuRootElement);
  if (!currentVersion) {
    return;
  }

  const previousShownVersion = getWhatsNewStoredVersion();
  if (!shouldShowWhatsNewModal(previousShownVersion, currentVersion)) {
    return;
  }

  // If "shown" can't be stored (full storage), the popup would come back on every page.
  if (!trySetItem(WHATS_NEW_VERSION_KEY, localStorage.getItem(WHATS_NEW_VERSION_KEY) ?? ' '.repeat(12))) {
    return;
  }

  const changelogData = await getRepoChangelogData();
  let shownItemKeys = [];
  openVersionModal({
    title: '',
    html: renderUpdateModalContent({
      fromVersion: previousShownVersion,
      toVersion: currentVersion,
      changelogData,
    }),
    actionLabel: 'Rozumím',
    hideHeaderTitle: true,
    modalVariant: 'whats-new',
    onClose: () => {
      setWhatsNewStoredVersion(currentVersion);
      setSeenWhatsNewItems(shownItemKeys);
    },
  });
  shownItemKeys = markNewChangelogItems(getVersionModal().body, getSeenWhatsNewItems());
}

export async function initializeVersionUi(menuRootElement) {
  const versionStatusEl = menuRootElement.querySelector('#cc-version-status');
  const menuUpdatePillEl = menuRootElement.querySelector('#cc-menu-update-pill');
  const currentVersion = getCurrentMenuVersion(menuRootElement);
  if (!versionStatusEl || !currentVersion) {
    setVersionStatus(versionStatusEl, menuUpdatePillEl, 'hidden');
    return;
  }

  maybeShowUpdatedVersionModal(menuRootElement).catch(() => undefined);

  setVersionStatus(versionStatusEl, menuUpdatePillEl, 'checking');

  const cached = getCachedUpdateInfo();
  if (cached?.latestVersion) {
    const isUpdateAvailable = compareVersions(cached.latestVersion, currentVersion) > 0;
    setVersionStatus(versionStatusEl, menuUpdatePillEl, isUpdateAvailable ? 'update' : 'ok', cached.latestVersion);
    return;
  }

  try {
    const latestVersion = await fetchLatestScriptVersion();
    setCachedUpdateInfo(latestVersion);
    const isUpdateAvailable = compareVersions(latestVersion, currentVersion) > 0;
    setVersionStatus(versionStatusEl, menuUpdatePillEl, isUpdateAvailable ? 'update' : 'ok', latestVersion);
  } catch {
    setVersionStatus(versionStatusEl, menuUpdatePillEl, 'error');
  }
}
