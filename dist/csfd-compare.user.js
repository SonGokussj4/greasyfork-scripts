// ==UserScript==
// @name         ČSFD Compare V2
// @version      0.12.0
// @namespace    csfd.cz
// @description  Show your own ratings on other users ratings list
// @author       Jan Verner <SonGokussj4@centrum.cz>
// @license      GNU GPLv3
// @icon         http://img.csfd.cz/assets/b1733/images/apple_touch_icon.png
// @include      *csfd.cz/*
// @include      *csfd.sk/*
// @require      https://greasyfork.org/scripts/449554-csfd-compare-utils/code/csfd-compare-utils.js?version=1100309
// @grant        GM_addStyle
// @grant        GM_xmlhttpRequest
// @grant        GM.xmlHttpRequest
// @connect      myanimelist.net
// @connect      www.myanimelist.net
// @connect      anidb.net
// @connect      cdn-eu.anidb.net
// @run-at       document-start
// ==/UserScript==

(function () {
  'use strict';

  /*
   * Config and constants for CSFD-Compare
   */
  const VERSION = '0.12.0';
  const SCRIPTNAME = 'CSFD-Compare';
  const SETTINGSNAME = 'CSFD-Compare-settings';
  const GREASYFORK_URL = 'https://greasyfork.org/cs/scripts/425054-%C4%8Dsfd-compare';
  const WHATS_NEW_VERSION_KEY = 'cc_whats_new_version';
  const NUM_RATINGS_PER_PAGE = 50;
  const INDEXED_DB_NAME = 'CC-Ratings';
  const RATINGS_STORE_NAME = 'ratings';
  // A database of its own: a new store in CC-Ratings would need an upgrade, and tabs still running an
  // older version of the script would block it.
  const REVIEWS_DB_NAME = 'CC-Reviews';
  const REVIEWS_STORE_NAME = 'reviews';
  const REVIEWS_UPDATED_EVENT = 'cc-reviews-updated';
  const RATINGS_TOTAL_CACHE_KEY = 'cc_ratings_total_cache_v1';
  const RATINGS_CHECK_REPORT_KEY = 'cc_ratings_check_report_v1';
  const RATINGS_CHECK_UPDATED_EVENT = 'cc-ratings-check-updated';

  const GALLERY_IMAGE_LINKS_ENABLED_KEY = 'cc_gallery_image_links_enabled';
  const LINK_ICONS_ENABLED_KEY = 'cc_link_icons_enabled';
  const LINK_ICONS_REVIEW_ENABLED_KEY = 'cc_link_icons_review_enabled';
  const LINK_ICONS_FILM_ENABLED_KEY = 'cc_link_icons_film_enabled';
  const LINK_ICONS_CREATOR_ENABLED_KEY = 'cc_link_icons_creator_enabled';
  const LINK_ICONS_USER_ENABLED_KEY = 'cc_link_icons_user_enabled';
  const LINK_ICONS_YOUTUBE_ENABLED_KEY = 'cc_link_icons_youtube_enabled';
  const LINK_ICONS_STEAM_ENABLED_KEY = 'cc_link_icons_steam_enabled';
  const LINK_ICONS_WIKIPEDIA_ENABLED_KEY = 'cc_link_icons_wikipedia_enabled';
  const LINK_ICONS_ANIDB_ENABLED_KEY = 'cc_link_icons_anidb_enabled';
  const LINK_ICONS_MAL_ENABLED_KEY = 'cc_link_icons_myanimelist_enabled';
  const LINK_ICONS_POSITION_KEY = 'cc_link_icons_position';
  const LINK_ICONS_SECTION_COLLAPSED_KEY = 'cc_link_icons_section_collapsed';
  const LINK_ICONS_UPDATED_EVENT = 'cc-link-icons-updated';
  const HOVER_PREVIEW_CACHE_GROUP_PREFIX = 'cc_hover_cache_';
  const HOVER_PREVIEW_CACHE_PREFIX = 'cc_hover_cache_v1_';
  const HOVER_PREVIEW_CACHE_HOURS_KEY = 'cc_hover_preview_cache_hours';
  const HOVER_PREVIEW_ENABLED_KEY = 'cc_hover_preview_enabled';
  const HOVER_PREVIEW_CREATOR_ENABLED_KEY = 'cc_hover_preview_creator_enabled';
  const HOVER_PREVIEW_USER_ENABLED_KEY = 'cc_hover_preview_user_enabled';
  const HOVER_PREVIEW_REVIEW_ENABLED_KEY = 'cc_hover_preview_review_enabled';
  const HOVER_PREVIEW_FILM_ENABLED_KEY = 'cc_hover_preview_film_enabled';
  const HOVER_PREVIEW_EXTERNAL_ENABLED_KEY = 'cc_hover_preview_external_enabled';
  const HOVER_PREVIEW_SECTION_COLLAPSED_KEY = 'cc_hover_preview_section_collapsed';
  const HOVER_PREVIEW_SETTINGS_CHANGED_EVENT = 'cc-hover-preview-settings-changed';
  const HOVER_PREVIEW_PIN_HINT_SEEN_KEY = 'cc_hover_preview_pin_hint_seen';
  const SELF_REPLY_IN_DISCUSSIONS_KEY = 'cc_self_reply_discussions';
  const POST_PERMALINK_KEY = 'cc_discussion_post_permalink';
  const MY_DISCUSSIONS_HIDE_KEY = 'cc_hide_my_discussions';
  const MY_DISCUSSIONS_HIDDEN_LIST_KEY = 'cc_hidden_my_discussions';
  const MY_DISCUSSIONS_UPDATED_EVENT = 'cc-my-discussions-updated';
  const CREATOR_ONE_LINE_KEY = 'cc_creator_one_line';
  const CREATOR_ONE_LINE_UPDATED_EVENT = 'cc-creator-one-line-updated';
  const ACTIVITY_LOG_KEY = 'cc_activity_log_v1';
  const FILM_ACTIONS_HIDE_KEY = 'cc_film_actions_hide';
  const FILM_ACTIONS_UPDATED_EVENT = 'cc-film-actions-updated';
  const FILM_ACTIONS_SECTION_COLLAPSED_KEY = 'cc_film_actions_section_collapsed';
  const FILM_TABS_HIDE_KEY = 'cc_film_tabs_hide';
  const FILM_TABS_SECTION_COLLAPSED_KEY = 'cc_film_tabs_section_collapsed';

  // Review draft autosave — persistently saves a half-written film review so it
  // survives crashes, refreshes and failed submits.
  const REVIEW_DRAFT_AUTOSAVE_ENABLED_KEY = 'cc_review_draft_autosave_enabled';
  const REVIEW_DRAFT_STORAGE_PREFIX = 'cc_review_draft_v1_';
  const REVIEW_DRAFT_AUTOSAVE_TOGGLED_EVENT = 'cc-review-draft-autosave-toggled';
  const SHOW_ALL_CREATOR_TABS_KEY = 'cc_show_all_creator_tabs';
  const SHOW_RATINGS_KEY = 'cc_show_ratings';
  const SHOW_RATINGS_IN_REVIEWS_KEY = 'cc_show_ratings_in_reviews';
  const SHOW_RATINGS_IN_DIARIES_KEY = 'cc_show_ratings_in_diaries';
  const SHOW_RATINGS_IN_FOREIGN_REVIEWS_KEY = 'cc_show_ratings_in_foreign_reviews';
  const SHOW_REVIEW_ICONS_KEY = 'cc_show_review_icons';
  const SHOW_REVIEW_ICONS_IN_TEXTS_KEY = 'cc_show_review_icons_in_texts';
  // Ours, unknown to ČSFD: reviews-page.js then scrolls to the user's review.
  const OWN_REVIEW_HASH = '#cc-own-review';
  // JSON list of the menu categories left open (ids from MENU_CONFIG)
  const MENU_OPEN_CATEGORIES_KEY = 'cc_menu_open_categories';
  const SHOW_RATINGS_SECTION_COLLAPSED_KEY = 'cc_show_ratings_section_collapsed';

  // Homepage panel hiding
  const HIDE_HOME_PANELS_KEY = 'cc_hide_home_panels';
  const HIDDEN_PANELS_LIST_KEY = 'cc_hidden_panels_list';
  const HOME_PANELS_ORDER_KEY = 'cc_home_panels_order';
  // Set after a profile page whose ad was empty or blocked, so the next one is laid out without it from the start.
  const PROFILE_NO_AD_KEY = 'cc_profile_no_ad';
  const HOME_TRAILERS_WIDE_KEY = 'cc_home_trailers_wide';
  const HIDDEN_PANELS_UPDATED_EVENT = 'cc-hidden-panels-updated';

  // feature flags copied from legacy script
  const CLICKABLE_HEADER_BOXES_KEY = 'cc_clickable_header_boxes';
  const RATINGS_ESTIMATE_KEY = 'cc_ratings_estimate';
  const RATINGS_FROM_FAVORITES_KEY = 'cc_ratings_from_favorites';
  const ADD_RATINGS_DATE_KEY = 'cc_add_ratings_date';
  const REVERT_STAR_STYLE_KEY = 'cc_revert_star_style';
  const HIDE_SELECTED_REVIEWS_KEY = 'cc_hide_selected_user_reviews';
  const HIDE_SELECTED_REVIEWS_LIST_KEY = 'cc_hide_selected_user_reviews_list';
  const HIDE_REVIEWS_SECTION_COLLAPSED_KEY = 'cc_hide_reviews_section_collapsed';

  /** Selector for the logged-in user's profile link in the ČSFD header. */
  const PROFILE_LINK_SELECTOR =
    'a.profile.initialized, a.profile[href*="/uzivatel/"], .profile.initialized[href*="/uzivatel/"]';

  /**
   * Regex to extract user slug (e.g. "12345-username") from a ČSFD user path or URL.
   * Not anchored so it also matches absolute URLs and paths without a trailing slash.
   */
  const USER_SLUG_REGEX = /\/uzivatel\/(\d+-[^/?#]+)/i;

  // Ratings table ("Tabulka hodnocení")
  const RATINGS_TABLE_RENDER_CHUNK_SIZE = 100;
  const RATINGS_TABLE_SCROLL_PREFETCH_PX = 400;
  const RATINGS_TABLE_SEARCH_DEBOUNCE_MS = 200;
  const RATINGS_TABLE_SEARCH_FIELDS_KEY = 'cc_ratings_table_search_fields';

  const CSFD_SITE_CONFIG = Object.freeze({
    cz: Object.freeze({
      pathSegments: Object.freeze({
        overview: 'prehled',
        ratings: 'hodnoceni',
        reviews: 'recenze',
      }),
      creatorRoles: Object.freeze({
        actors: 'Hrají',
        directors: 'Režie',
      }),
    }),
    sk: Object.freeze({
      pathSegments: Object.freeze({
        overview: 'prehlad',
        ratings: 'hodnotenia',
        reviews: 'recenzie',
      }),
      creatorRoles: Object.freeze({
        actors: 'Hrajú',
        directors: 'Réžia',
      }),
    }),
  });

  const CSFD_SHOW_TYPE_KEYWORDS = Object.freeze({
    episode: Object.freeze(['epizoda', 'epizóda', 'episode']),
    serial: Object.freeze(['seriál', 'serial']),
    season: Object.freeze(['série', 'séria', 'serie', 'season', 'series']),
    'tv movie': Object.freeze(['tv film', 'tv movie']),
    movie: Object.freeze(['film', 'movie']),
  });

  const CSFD_CREATOR_ROLE_KEYWORDS = Object.freeze(
    Object.fromEntries(
      Object.keys(CSFD_SITE_CONFIG.cz.creatorRoles).map((roleKey) => [
        roleKey,
        Object.freeze(
          Array.from(new Set(Object.values(CSFD_SITE_CONFIG).map((localeConfig) => localeConfig.creatorRoles[roleKey]))),
        ),
      ]),
    ),
  );

  const CSFD_TEXT_VARIANTS = Object.freeze({
    reviewHeading: Object.freeze(['recenze', 'recenzie']),
    recentReviewsOrRatingsHeading: Object.freeze([
      'poslední recenze',
      'posledne recenzie',
      'poslední hodnocení',
      'posledné hodnotenia',
    ]),
    recentDiaryHeading: Object.freeze(['poslední deníček', 'posledny dennik']),
  });

  const CSFD_USER_PROFILE_SUBPATHS = Object.freeze([
    'o-mne',
    'denicek',
    'dennik',
    'seznamy',
    'filmoteka',
    'komentare',
    'komentare-filmy',
    'diskuze',
    'diskusia',
    'fanclub',
    'videa',
    'galerie',
    'galeria',
    'zajimavosti',
    'zaujimavosti',
    'biografie',
    'biografia',
    'obsahy',
    'videa-fotky',
  ]);

  const CSFD_PATH_ALIASES = Object.freeze({
    creator: Object.freeze(['tvurce', 'tvorca']),
    discussion: Object.freeze(['diskuze', 'diskusia', 'diskusie']),
    gallery: Object.freeze(['galerie', 'galeria']),
  });

  function escapeRegExp(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function getCsfdLocale(hostname = globalThis.location?.hostname || '') {
    return String(hostname).endsWith('.sk') ? 'sk' : 'cz';
  }

  function getCsfdPathSegment(segmentKey, localeOrHostname = getCsfdLocale()) {
    const locale = Object.hasOwn(CSFD_SITE_CONFIG, localeOrHostname) ? localeOrHostname : getCsfdLocale(localeOrHostname);
    return CSFD_SITE_CONFIG[locale]?.pathSegments?.[segmentKey] || CSFD_SITE_CONFIG.cz.pathSegments?.[segmentKey] || '';
  }

  function getCsfdPathSegmentValues(segmentKey) {
    return Object.freeze(
      Array.from(
        new Set(Object.values(CSFD_SITE_CONFIG).map((localeConfig) => localeConfig.pathSegments?.[segmentKey])),
      ).filter(Boolean),
    );
  }

  function getCsfdPathSegmentPattern(segmentKey) {
    return getCsfdPathSegmentValues(segmentKey).map(escapeRegExp).join('|');
  }

  /** "Aktivita oblíbených": ratings and whole reviews of the user's favourite people (csfd.sk may spell it in Slovak). */
  function isOnFavoritesActivityPage() {
    return /^\/(soukrome|sukromne)\/obl[iu]beni-/i.test(location.pathname || '');
  }

  function getCsfdPathAliasPattern(aliasKey) {
    return (CSFD_PATH_ALIASES[aliasKey] || []).map(escapeRegExp).join('|');
  }

  function getCsfdUserProfileSubpathPattern() {
    return [getCsfdPathSegmentPattern('overview'), ...CSFD_USER_PROFILE_SUBPATHS.map(escapeRegExp)].join('|');
  }

  function getCsfdCreatorRoleLabel(roleKey, localeOrHostname = getCsfdLocale()) {
    const locale = Object.hasOwn(CSFD_SITE_CONFIG, localeOrHostname) ? localeOrHostname : getCsfdLocale(localeOrHostname);
    return CSFD_SITE_CONFIG[locale]?.creatorRoles?.[roleKey] || CSFD_SITE_CONFIG.cz.creatorRoles?.[roleKey] || '';
  }

  function matchesCsfdTextVariant(variantKey, text = '') {
    const normalized = String(text || '')
      .trim()
      .toLowerCase();
    if (!normalized) return false;

    return (CSFD_TEXT_VARIANTS[variantKey] || []).some((variant) => normalized.includes(variant));
  }

  function normalizeCsfdShowType(rawType, defaultType = 'movie') {
    const normalized = String(rawType || '')
      .trim()
      .toLowerCase();
    if (!normalized) return defaultType;

    for (const [typeKey, keywords] of Object.entries(CSFD_SHOW_TYPE_KEYWORDS)) {
      if (keywords.some((keyword) => normalized === keyword || normalized.includes(keyword))) {
        return typeKey;
      }
    }

    return normalized;
  }

  // One shared connection per database. The promise is cached, so parallel calls do not open more of them:
  // a forgotten open connection would block a later upgrade in another tab.
  const openDatabases = new Map();

  /**
   * Utility function to convert an IndexedDB request into a Promise, allowing for easier async/await usage.
   * @param {*} request - The IndexedDB request to convert.
   * @returns {Promise<any>} - A promise that resolves with the result of the request or rejects with an error.
   *
   * Example usage:
   * - `const count =await idbRequestToPromise(store.count());`
   * - `const deleted = await idbRequestToPromise(store.delete(id));`
   * - `const result = await idbRequestToPromise(request);`
   */
  function idbRequestToPromise(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  /** Drops the oldest quarter of the hover-preview cache. Returns false when there is nothing to drop. */
  function evictOldestPreviewCache() {
    const entries = Object.keys(localStorage)
      .filter((key) => key.startsWith(HOVER_PREVIEW_CACHE_GROUP_PREFIX))
      .map((key) => {
        let timestamp = 0;
        try {
          timestamp = Number(JSON.parse(localStorage.getItem(key))?.timestamp) || 0;
        } catch {}
        return { key, timestamp };
      })
      .sort((a, b) => a.timestamp - b.timestamp);
    entries.slice(0, Math.ceil(entries.length / 4)).forEach(({ key }) => localStorage.removeItem(key));
    return entries.length > 0;
  }

  /**
   * localStorage.setItem that never throws. When the storage is full it makes room by dropping
   * the oldest hover previews; returns false when the value still doesn't fit.
   */
  function trySetItem(key, value) {
    do {
      try {
        localStorage.setItem(key, value);
        return true;
      } catch {}
    } while (evictOldestPreviewCache());
    return false;
  }

  async function getSettings(settingsName = 'CSFD-Compare-settings', defaultSettings = {}) {
    if (!localStorage.getItem(settingsName)) {
      trySetItem(settingsName, JSON.stringify(defaultSettings));
      return defaultSettings;
    } else {
      return JSON.parse(localStorage.getItem(settingsName));
    }
  }

  /** Opens the database (at `version`, or the current one) and creates the store while it is being upgraded. */
  function openDatabase(dbName, storeName, version) {
    const request = indexedDB.open(dbName, version);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(storeName)) {
        request.result.createObjectStore(storeName, { keyPath: 'id' });
      }
    };
    return idbRequestToPromise(request);
  }

  function initIndexedDB(dbName, storeName) {
    if (openDatabases.has(dbName)) return openDatabases.get(dbName);

    const opening = (async () => {
      let db = await openDatabase(dbName, storeName);
      if (!db.objectStoreNames.contains(storeName)) {
        const nextVersion = db.version + 1;
        db.close(); // An open connection would block the upgrade.
        db = await openDatabase(dbName, storeName, nextVersion);
      }
      const forget = () => {
        if (openDatabases.get(dbName) === opening) openDatabases.delete(dbName);
      };
      db.onversionchange = () => {
        db.close();
        forget();
      };
      db.onclose = forget;
      return db;
    })();
    openDatabases.set(dbName, opening);
    opening.catch(() => openDatabases.delete(dbName));
    return opening;
  }

  async function saveToIndexedDB(dbName, storeName, data) {
    const db = await initIndexedDB(dbName, storeName);

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);

      // Manage the state of the entire transaction instead of individual operations
      transaction.oncomplete = () => resolve(true);
      // "abort" also follows every error, and comes alone when the disk is full.
      transaction.onabort = () => {
        console.error('Error in saveToIndexedDB:', transaction.error);
        reject(transaction.error);
      };

      if (Array.isArray(data)) {
        data.forEach((item) => store.put(item));
      } else {
        store.put(data);
      }
    });
  }

  async function getAllFromIndexedDB(dbName, storeName) {
    const db = await initIndexedDB(dbName, storeName);
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readonly');
      const store = transaction.objectStore(storeName);
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function getItemFromIndexedDB(dbName, storeName, id) {
    const db = await initIndexedDB(dbName, storeName);
    return await idbRequestToPromise(db.transaction(storeName, 'readonly').objectStore(storeName).get(id));
  }

  /** Records in the order of `ids`, undefined for the missing ones. */
  async function getItemsFromIndexedDB(dbName, storeName, ids) {
    const db = await initIndexedDB(dbName, storeName);
    const store = db.transaction(storeName, 'readonly').objectStore(storeName);
    return Promise.all(ids.map((id) => idbRequestToPromise(store.get(id))));
  }

  async function deleteItemFromIndexedDB(dbName, storeName, id) {
    const db = await initIndexedDB(dbName, storeName);
    const transaction = db.transaction(storeName, 'readwrite');
    const store = transaction.objectStore(storeName);

    return await idbRequestToPromise(store.delete(id));
  }

  async function deleteAllDataFromIndexedDB(dbName, storeName) {
    const db = await initIndexedDB(dbName, storeName);
    const transaction = db.transaction(storeName, 'readwrite');
    const store = transaction.objectStore(storeName);

    return await idbRequestToPromise(store.clear());
  }

  /*
   * Local activity log: a ring buffer in localStorage that records what the user and
   * the script did (page loads, clicks in CC, settings, ratings, sync, errors), so a
   * problem can be inspected or copied into a bug report. Nothing is ever sent anywhere.
   *
   * Levels: debug < info < warn < error. Debug entries (feature runs, previews opened)
   * are only stored while DEV mode is on, so normal use doesn't flood the log.
   */
  const ACTIVITY_LOG_LEVELS = Object.freeze(['debug', 'info', 'warn', 'error']);
  const MAX_MESSAGE_LENGTH = 300;
  const DEDUPE_WINDOW_MS = 5000;
  const DEV_MODE_KEY = 'cc_dev_mode';

  /** True while the CC DEV mode is on (debug entries are kept only then). */
  function isDevModeOn() {
    try {
      return localStorage.getItem(DEV_MODE_KEY) === 'true';
    } catch {
      return false;
    }
  }

  /**
   * Single line, length-limited, safe to paste into a public discussion:
   * - ČSFD links keep only their path ("/film/410649/"), any other URL becomes "[url]",
   * - user profiles become "/uzivatel/[uživatel]/",
   * - token-like strings (24+ id characters containing a digit) become "[redacted]";
   *   long setting names (cc_show_ratings_in_reviews) stay readable.
   */
  function sanitizeMessage(message) {
    return String(message ?? '')
      .replace(/https?:\/\/(?:www\.)?csfd\.(?:cz|sk)(\/[^\s?#]*)?\S*/gi, (_, path) => path || '/')
      .replace(/https?:\/\/\S+/gi, '[url]')
      .replace(/\/uzivatel\/\d+-[^/\s?#]+/gi, '/uzivatel/[uživatel]')
      // Not inside a path ("/tvurce/167335-fernando-saunders/" is a long id-like segment, not a token).
      .replace(/(?<![/\w-])(?=[A-Za-z0-9_-]*\d)[A-Za-z0-9_-]{24,}/g, '[redacted]')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, MAX_MESSAGE_LENGTH);
  }

  function readEntries() {
    try {
      const parsed = JSON.parse(localStorage.getItem(ACTIVITY_LOG_KEY) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function writeEntries(entries) {
    trySetItem(ACTIVITY_LOG_KEY, JSON.stringify(entries.slice(-2e3)));
  }

  /** Appends one entry. level: 'debug' | 'info' | 'warn' | 'error'; debug is kept only in DEV mode. */
  function logActivity(area, message, level = 'info') {
    if (level === 'debug' && !isDevModeOn()) return;

    const text = sanitizeMessage(message);
    const entries = readEntries();
    const last = entries.at(-1);
    const now = Date.now();

    // Collapse bursts of the same message (e.g. repeated failed fetches).
    if (last && last.area === area && last.level === level && last.msg === text && now - last.t < DEDUPE_WINDOW_MS) {
      return;
    }

    writeEntries([...entries, { t: now, level, area, msg: text }]);
  }

  function getActivityLog() {
    return readEntries();
  }

  function clearActivityLog() {
    try {
      localStorage.removeItem(ACTIVITY_LOG_KEY);
    } catch {
      // Ignore.
    }
  }

  function errorMessage(error) {
    if (error instanceof Error) return error.message || error.name;
    return typeof error === 'string' ? error : String(error ?? 'unknown error');
  }

  /**
   * Runs one CC feature step and logs how it went: debug "OK" (with a short result note
   * and duration) or an error with its message. Never rethrows, so one broken feature
   * doesn't stop the others. Returns fn's result, or undefined when it failed.
   * `describe(result)` may return a short note such as "48 links".
   */
  async function runLogged(area, label, fn, describe) {
    const started = Date.now();
    try {
      const result = await fn();
      const note = describe ? describe(result) : '';
      logActivity(area, `${label}: OK${note ? ` (${note})` : ''} ${Date.now() - started} ms`, 'debug');
      return result;
    } catch (error) {
      logActivity(area, `${label} failed: ${errorMessage(error)}`, 'error');
      try {
        console.error(`[CC] ${label} failed:`, error);
      } catch {
        // Ignore.
      }
      return undefined;
    }
  }

  /** Wraps an event handler with runLogged (e.g. a feature's "setting changed" listener). */
  function loggedHandler(area, label, handler) {
    return (...args) => runLogged(area, label, () => handler(...args));
  }

  const SETTING_RECHECK_DELAY_MS = 2000;

  /**
   * Logs a settings change (before → after) and checks that it stuck: right away that the
   * value was saved, and again after a moment that nothing changed it back (in storage or
   * on the switch). Problems are logged as error / warn.
   */
  const settingChangeTokens = new Map();

  function logSettingChange({ name, storageKey, before, after, element = null }) {
    logActivity('settings', `${name}: ${before} → ${after}`);
    if (!storageKey) return;

    // A newer change of the same setting supersedes this one's recheck (fast on → off is not a "changed back").
    const token = {};
    settingChangeTokens.set(storageKey, token);

    const expected = String(after);
    const stored = localStorage.getItem(storageKey);
    if (stored !== expected) {
      logActivity('settings', `${name}: not saved (storage has ${stored})`, 'error');
      return;
    }

    window.setTimeout(() => {
      if (settingChangeTokens.get(storageKey) !== token) return;
      settingChangeTokens.delete(storageKey);
      const storedLater = localStorage.getItem(storageKey);
      if (storedLater !== expected) {
        logActivity('settings', `${name}: changed back to ${storedLater} within 2 s`, 'warn');
      } else if (element && typeof element.checked === 'boolean' && String(element.checked) !== expected) {
        logActivity('settings', `${name}: saved ${expected} but the switch shows ${element.checked}`, 'warn');
      }
    }, SETTING_RECHECK_DELAY_MS);
  }

  const pad = (value) => String(value).padStart(2, '0');

  function formatActivityTimestamp(timestamp) {
    const d = new Date(timestamp);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  /** Browser name + major version from the user agent, e.g. "Chrome 131" or "Firefox 133". */
  function describeBrowser(userAgent = globalThis.navigator?.userAgent || '') {
    const known = [
      ['Edge', /Edg\/(\d+)/],
      ['Opera', /OPR\/(\d+)/],
      ['Firefox', /Firefox\/(\d+)/],
      ['Chrome', /Chrome\/(\d+)/],
      ['Safari', /Version\/(\d+).*Safari/],
    ];
    for (const [name, regex] of known) {
      const match = userAgent.match(regex);
      if (match) return `${name} ${match[1]}`;
    }
    return 'unknown browser';
  }

  /** Userscript manager and its version (Tampermonkey, Violentmonkey, Greasemonkey...), when exposed. */
  function describeScriptHandler() {
    try {
      // eslint-disable-next-line no-undef
      const info = typeof GM_info !== 'undefined' ? GM_info : globalThis.GM?.info;
      if (info?.scriptHandler) return `${info.scriptHandler} ${info.version || ''}`.trim();
    } catch {
      // Not available in this sandbox.
    }
    return 'unknown script manager';
  }

  /** Header lines put above a copied log: what ran where. */
  function getActivityLogHeader({ loggedIn } = {}) {
    const host = globalThis.location?.hostname || '';
    const site = host.endsWith('.sk') ? 'csfd.sk' : host.endsWith('.cz') ? 'csfd.cz' : host || 'unknown site';
    const login = loggedIn === undefined ? '' : `, ${loggedIn ? 'přihlášen' : 'nepřihlášen'}`;
    return [
      `${SCRIPTNAME} ${VERSION} · ${site}${login}`,
      `${describeBrowser()} · ${describeScriptHandler()} · DEV ${isDevModeOn() ? 'zapnutý' : 'vypnutý'}`,
    ].join('\n');
  }

  /** Plain-text version for the "Copy" button (newest last, one line per entry). */
  function formatActivityLogText(entries = readEntries(), { header = '' } = {}) {
    const lines = entries.map(
      (e) => `${formatActivityTimestamp(e.t)} ${String(e.level).toUpperCase().padEnd(5)} [${e.area}] ${e.msg}`,
    );
    return header ? `${header}\n\n${lines.join('\n')}` : lines.join('\n');
  }

  let consoleCaptureInstalled = false;
  let errorCaptureInstalled = false;

  /**
   * Mirrors console.warn / console.error calls that start with a "[CC" tag into the log,
   * so existing error reporting shows up without touching every call site.
   */
  function installConsoleCapture() {
    if (consoleCaptureInstalled) return;
    consoleCaptureInstalled = true;

    for (const level of ['warn', 'error']) {
      const original = console[level];
      console[level] = function (...args) {
        try {
          const first = args[0];
          if (typeof first === 'string' && /^(?:\S+\s+)?\[CC/.test(first)) {
            const detail = args
              .slice(1)
              .map((a) => (a instanceof Error ? a.message : typeof a === 'string' ? a : ''))
              .filter(Boolean)
              .join(' ');
            logActivity('console', `${first} ${detail}`, level);
          }
        } catch {
          // Never let logging break the original call.
        }
        return original.apply(this, args);
      };
    }
  }

  // Errors thrown by this script carry its name (or the userscript manager's wrapper) in
  // the stack; errors of ČSFD's own scripts don't and are not logged.
  const OWN_STACK_REGEX = /csfd-?compare|userscript|user\.js/i;

  /** True for an error that comes from CC, not from ČSFD's own page scripts. */
  function isOwnError(error, filename = '') {
    const stack = error instanceof Error ? String(error.stack || '') : '';
    return OWN_STACK_REGEX.test(stack) || OWN_STACK_REGEX.test(String(filename || ''));
  }

  /** Logs uncaught errors and unhandled promise rejections that come from CC. */
  function installErrorCapture(target = globalThis.window) {
    if (errorCaptureInstalled || !target?.addEventListener) return;
    errorCaptureInstalled = true;

    target.addEventListener('error', (event) => {
      try {
        if (!isOwnError(event.error, event.filename)) return;
        logActivity('error', `Uncaught error: ${errorMessage(event.error || event.message)}`, 'error');
      } catch {
        // Ignore.
      }
    });
    target.addEventListener('unhandledrejection', (event) => {
      try {
        if (!isOwnError(event.reason)) return;
        logActivity('error', `Unhandled promise rejection: ${errorMessage(event.reason)}`, 'error');
      } catch {
        // Ignore.
      }
    });
  }

  function delay(t) {
    return new Promise((resolve) => setTimeout(resolve, t));
  }

  // Escape HTML to prevent XSS from weird CSFD data
  const escapeHtml = (str) =>
    String(str || '').replace(
      /[&<>"']/g,
      (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m],
    );

  /**
   * Extract user slug (e.g. "12345-username") from a ČSFD user path or href.
   * Accepts relative paths and absolute URLs, with or without a trailing slash.
   * @param {string} href - path like "/uzivatel/12345-username/hodnoceni/"
   * @returns {string|undefined}
   */
  function extractUserSlug(href) {
    return String(href || '').match(USER_SLUG_REGEX)?.[1];
  }

  /**
   * Extract the readable username from a user slug.
   * @param {string} slug - slug like "12345-username"
   * @returns {string|undefined}
   */
  function extractUsernameFromUserSlug(slug) {
    return String(slug || '').match(/^\d+-(.+)$/)?.[1];
  }

  /**
   * Extract the readable username directly from a ČSFD profile href.
   * @param {string} href - path like "/uzivatel/12345-username/"
   * @returns {string|undefined}
   */
  function extractUsernameFromHref(href) {
    return extractUsernameFromUserSlug(extractUserSlug(href));
  }

  /** Returns the profile link element for the logged-in user, or null. */
  function getProfileLinkElement() {
    return document.querySelector(PROFILE_LINK_SELECTOR);
  }

  /**
   * Parse a star-rating value from a ČSFD `.stars` element.
   * ČSFD rates in half stars: "stars stars-3 stars-half" is 3.5, "stars stars-0 stars-half" is 0.5,
   * "stars trash" is odpad (0). "stars-0-withtrash" is the empty placeholder of an unrated film.
   * @param {Element|null} starsEl
   * @returns {number} 0-5 in 0.5 steps, or NaN if unparseable
   */
  function parseRatingFromStars(starsEl) {
    if (!starsEl) return NaN;
    const classes = Array.from(starsEl.classList || String(starsEl.className || '').split(/\s+/));
    if (classes.includes('trash')) return 0;
    const full = classes.map((name) => name.match(/^stars-([0-5])$/)?.[1]).find((value) => value !== undefined);
    if (full === undefined) return NaN;
    const rating = Number.parseInt(full, 10) + (classes.includes('stars-half') ? 0.5 : 0);
    return rating > 0 && rating <= 5 ? rating : NaN;
  }

  /** Rating from a ČSFD star-widget value (data-rating 0-100 in steps of 10): 70 → 3.5, 0 → 0 (odpad). */
  function ratingFromPercent(percent) {
    if (!Number.isFinite(percent)) return NaN;
    return Math.max(0, Math.min(5, Math.round(percent / 10) / 2));
  }

  /** Classes for a ".stars" element showing `rating` (1-5, half steps): 3.5 → ["stars-3", "stars-half"]. */
  function ratingToStarClasses(rating) {
    const clamped = Math.max(0.5, Math.min(5, Math.round(rating * 2) / 2));
    const full = Math.floor(clamped);
    return clamped > full ? [`stars-${full}`, 'stars-half'] : [`stars-${full}`];
  }

  /** Text stars for tables and modals: 3.5 → "★★★½", with `withEmpty` → "★★★½☆". Odpad and NaN → "". */
  function formatRatingStarsText(rating, { withEmpty = false } = {}) {
    if (!Number.isFinite(rating) || rating <= 0) return '';
    const clamped = Math.max(0.5, Math.min(5, Math.round(rating * 2) / 2));
    const full = Math.floor(clamped);
    const half = clamped > full;
    const empty = withEmpty ? 5 - full - (half ? 1 : 0) : 0;
    return `${'★'.repeat(full)}${half ? '½' : ''}${'☆'.repeat(empty)}`;
  }

  /**
   * Pure utility function for reading settings.
   * @param {string} key - The localStorage key for the setting.
   * @param {boolean} [defaultValue=true] - The default value if the setting is not set.
   * @returns {boolean} The current state of the setting.
   */
  function getFeatureState(key, defaultValue = true) {
    const value = localStorage.getItem(key);
    if (value === null) return defaultValue;
    return value === 'true';
  }

  // A film path: "/film/123-slug/", an episode or season "/film/123-slug/456-slug/", and films ČSFD
  // gives no slug at all: "/film/410649/" (e.g. some music videos).
  const FILM_PATH_REGEX = /\/film\/(\d+(?:-[^/?#]*)?)(?:\/(\d+(?:-[^/?#]*)?))?(?=[/?#]|$)/i;

  /**
   * Reads the film ids from a ČSFD film URL or path, with or without slugs.
   * @param {string} url
   * @returns {{ ids: number[], segments: string[] } | null} parent first; segments are "123-slug" or "123"
   */
  function parseFilmPath(url) {
    const match = String(url || '').match(FILM_PATH_REGEX);
    if (!match) return null;
    const segments = [match[1], match[2]].filter(Boolean);
    return { ids: segments.map((segment) => Number.parseInt(segment, 10)), segments };
  }

  /**
   * Extract the movie/film ID from a ČSFD URL path.
   * @param {string} url - The URL or path to extract the movie ID from.
   * @returns {number} The extracted movie ID, or NaN if it cannot be parsed.
   */
  function getMovieIdFromUrl(url) {
    if (!url) return NaN;
    const filmPath = parseFilmPath(url);
    if (filmPath) return filmPath.ids[filmPath.ids.length - 1];
    // OPTIMIZATION: matchAll is slower. A simple regex match with global flag is faster.
    const matches = url.match(/\/(\d+)-/g);
    if (!matches || matches.length === 0) return NaN;

    // Extract numbers from the last match e.g., "/12345-" -> 12345
    const lastMatch = matches[matches.length - 1];
    return parseInt(lastMatch.replace(/\D/g, ''), 10);
  }

  /** Text as compared by searches: lower case, without diacritics. */
  const normalizeSearch = (text) =>
    String(text)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

  /*
   * "Skrýt recenze lidí": hides reviews written by the people on the user's list
   * and adds a small eye icon next to each reviewer's name that puts them on it.
   */

  const UPDATED_EVENT = 'cc-hide-selected-reviews-updated';
  const EYE_OFF_SVG =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 22 12a17 17 0 0 1-2.6 3.5M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';

  /** Names as the user entered them. */
  function readHiddenReviewers() {
    try {
      const names = JSON.parse(localStorage.getItem(HIDE_SELECTED_REVIEWS_LIST_KEY) || '[]');
      return Array.isArray(names) ? names.map(String) : [];
    } catch {
      return [];
    }
  }

  /** Returns false when the storage is full. */
  function saveHiddenReviewers(names, detail = {}) {
    if (!trySetItem(HIDE_SELECTED_REVIEWS_LIST_KEY, JSON.stringify(names))) return false;
    logActivity('settings', `Hidden reviews list saved: ${names.length} users`);
    window.dispatchEvent(new CustomEvent(UPDATED_EVENT, { detail }));
    return true;
  }

  function createHideButton(name) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'cc-hide-reviewer-btn';
    button.title = `Skrýt recenze uživatele ${name} (CC)`;
    button.setAttribute('aria-label', button.title);
    button.innerHTML = EYE_OFF_SVG;
    button.addEventListener('click', () => {
      saveHiddenReviewers([...readHiddenReviewers(), name], { hiddenName: name });
    });
    return button;
  }

  /** Hides the listed people's reviews and keeps the icons in step with the setting. Safe to call repeatedly. */
  function applyHiddenReviewers() {
    const enabled = getFeatureState(HIDE_SELECTED_REVIEWS_KEY, false);
    const hidden = new Set(readHiddenReviewers().map((name) => name.toLowerCase()));
    if (!enabled) document.querySelectorAll('.cc-hide-reviewer-btn').forEach((el) => el.remove());

    document.querySelectorAll('.article-header-review-name').forEach((header) => {
      const nameEl = header.querySelector('.user-title-name');
      const article = header.closest('article');
      if (!nameEl || !article) return;

      const name = nameEl.textContent.trim();
      article.style.display = enabled && hidden.has(name.toLowerCase()) ? 'none' : '';

      if (enabled && !article.classList.contains('my-review') && !header.querySelector('.cc-hide-reviewer-btn')) {
        (nameEl.closest('.user-title') || header).append(createHideButton(name));
      }
    });
  }

  /*
   * User profiles: the last ratings on the overview and the ratings page share their row with an ad.
   * When the ad is empty or blocked, the ratings take the whole row, so film names fit on one line.
   */

  const AD_LOAD_GRACE_MS = 1500;
  const PROFILE_PATH_REGEX = /^\/uzivatel\/\d/;
  const EARLY_CLASS = 'cc-profile-no-ad';

  /** An ad counts as shown once its slot holds something that takes up space. */
  function isAdShown(slot) {
    return slot.offsetHeight > 0 && Array.from(slot.children).some((child) => child.offsetHeight > 1);
  }

  function widenWithoutAd(adColumn) {
    const row = adColumn.parentElement;
    const slots = Array.from(adColumn.querySelectorAll('.ad-pmg'));
    // While the column is hidden nothing in it has a size, so show it again for the measurement.
    const update = () => {
      row.classList.remove('cc-no-ad');
      const isEmpty = !slots.some(isAdShown);
      row.classList.toggle('cc-no-ad', isEmpty);
      if (isEmpty === (localStorage.getItem(PROFILE_NO_AD_KEY) !== null)) return;
      if (isEmpty) trySetItem(PROFILE_NO_AD_KEY, 'true');
      else localStorage.removeItem(PROFILE_NO_AD_KEY);
    };

    // An ad blocker leaves no space for the slot, no need to wait for an ad then.
    if (localStorage.getItem(PROFILE_NO_AD_KEY) !== null) row.classList.add('cc-no-ad');
    else if (adColumn.offsetHeight === 0 || slots.every((slot) => slot.offsetHeight === 0)) row.classList.add('cc-no-ad');

    const start = () =>
      window.setTimeout(() => {
        update();
        // The ad may still come later.
        const observer = new MutationObserver(update);
        slots.forEach((slot) => observer.observe(slot, { childList: true, subtree: true, attributes: true }));
      }, AD_LOAD_GRACE_MS);

    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start, { once: true });
  }

  /** At document-start: the style for this class applies as soon as the browser draws the ratings. */
  function startProfileLayoutEarly() {
    if (!PROFILE_PATH_REGEX.test(location.pathname) || localStorage.getItem(PROFILE_NO_AD_KEY) === null) return;
    document.documentElement.classList.add(EARLY_CLASS);
  }

  function initializeProfileLayout() {
    if (!PROFILE_PATH_REGEX.test(location.pathname)) return;
    const known = new WeakSet();
    const widenNew = () => {
      // The columns differ: "column-minus-300" + "column-300" on the overview, "column-80" + "column-20" by the ratings.
      for (const banner of document.querySelectorAll('.page-content .column + .column .box-banner')) {
        const adColumn = banner.closest('.column');
        if (known.has(adColumn) || !adColumn.querySelector('.ad-pmg')) continue;
        // Anything else in that column is not ours to hide.
        if (adColumn.parentElement.children.length !== 2 || adColumn.querySelector(':scope > :not(.box-banner)')) continue;
        known.add(adColumn);
        adColumn.classList.add('cc-ad-column');
        widenWithoutAd(adColumn);
      }
    };
    widenNew();
    document.documentElement.classList.remove(EARLY_CLASS); // The rows have their own class now.

    // Another page of the ratings may replace the whole row.
    const content = document.querySelector('.page-content');
    if (content) new MutationObserver(widenNew).observe(content, { childList: true, subtree: true });
  }

  function buildRatingRecordId(userSlug, movieId) {
    return `${userSlug}:${movieId}`;
  }

  function parseLastUpdateMs(record) {
    const parsed = Date.parse(record?.lastUpdate || '');
    return Number.isFinite(parsed) ? parsed : 0;
  }

  function pickPreferredRatingRecord(existingRecord, nextRecord) {
    if (!existingRecord) return nextRecord;

    const existingUpdatedAt = parseLastUpdateMs(existingRecord);
    const nextUpdatedAt = parseLastUpdateMs(nextRecord);
    if (nextUpdatedAt !== existingUpdatedAt) {
      return nextUpdatedAt > existingUpdatedAt ? nextRecord : existingRecord;
    }

    const existingDeleted = existingRecord?.deleted === true;
    const nextDeleted = nextRecord?.deleted === true;
    if (existingDeleted !== nextDeleted) {
      return nextDeleted ? existingRecord : nextRecord;
    }

    const existingDirect = existingRecord?.computed !== true;
    const nextDirect = nextRecord?.computed !== true;
    if (existingDirect !== nextDirect) {
      return nextDirect ? nextRecord : existingRecord;
    }

    const existingRating = Number.isFinite(existingRecord?.rating) ? existingRecord.rating : Number.NEGATIVE_INFINITY;
    const nextRating = Number.isFinite(nextRecord?.rating) ? nextRecord.rating : Number.NEGATIVE_INFINITY;
    if (nextRating !== existingRating) {
      return nextRating > existingRating ? nextRecord : existingRecord;
    }

    return nextRecord;
  }

  function reconcileUserRatingRecords(records, userSlug) {
    const relevantRecords = Array.isArray(records)
      ? records.filter((record) => record?.userSlug === userSlug && Number.isFinite(record?.movieId))
      : [];

    const sourceRecordIdsByMovieId = new Map();
    const preferredRecordsByMovieId = new Map();

    for (const record of relevantRecords) {
      const normalizedRecord = {
        ...record,
        id: buildRatingRecordId(userSlug, record.movieId),
      };
      const preferredRecord = pickPreferredRatingRecord(preferredRecordsByMovieId.get(record.movieId), normalizedRecord);
      preferredRecordsByMovieId.set(record.movieId, preferredRecord);
      if (preferredRecord === normalizedRecord) {
        sourceRecordIdsByMovieId.set(record.movieId, record.id);
      }
    }

    const staleRecordIds = [];
    for (const record of relevantRecords) {
      const expectedId = buildRatingRecordId(userSlug, record.movieId);
      const chosenSourceId = sourceRecordIdsByMovieId.get(record.movieId);
      if (record.id !== expectedId || record.id !== chosenSourceId) {
        staleRecordIds.push(record.id);
      }
    }

    return {
      normalizedRecords: Array.from(preferredRecordsByMovieId.values()),
      recordsByMovieId: preferredRecordsByMovieId,
      staleRecordIds: Array.from(new Set(staleRecordIds.filter(Boolean))),
      hasChanges: staleRecordIds.length > 0,
    };
  }

  /**
   * Direct (non-computed, not yet deleted) records that a complete scan of the
   * user's ČSFD ratings list did not see — i.e. ratings removed on ČSFD since
   * they were stored locally.
   */
  function findStaleRatingRecords(records, seenMovieIds) {
    return (Array.isArray(records) ? records : []).filter(
      (record) =>
        record?.deleted !== true &&
        record?.computed !== true &&
        Number.isFinite(record?.movieId) &&
        !seenMovieIds.has(record.movieId),
    );
  }

  /**
   * Only trust a scan for deletions when it walked every page and saw at least as
   * many ratings as ČSFD reports; a partial or misparsed scan must never delete.
   */
  function canReconcileDeletions({ completed, totalRatings, seenCount }) {
    return completed === true && totalRatings > 0 && seenCount >= totalRatings;
  }

  function toDeletedRatingRecord(record, nowIso = new Date().toISOString()) {
    return { ...record, rating: null, deleted: true, lastUpdate: nowIso };
  }

  const CREATOR_PATHS_PATTERN$2 = getCsfdPathAliasPattern('creator');
  const REVIEWS_SEGMENTS_PATTERN$2 = getCsfdPathSegmentPattern('reviews');

  const FILM_ICON_SVG = `
  <svg viewBox="0 0 19 19" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <rect x="1" y="1" width="17" height="17" rx="4" fill="#b12417" />
    <rect x="4.7" y="5.2" width="9.6" height="8.6" rx="1.4" fill="#fff2cf" />
    <path d="M8.1 7.1 11.95 9.5 8.1 11.9V7.1Z" fill="#b12417" />
    <rect x="2.3" y="3.1" width="1.35" height="2.1" rx="0.45" fill="#fff2cf" />
    <rect x="2.3" y="6.4" width="1.35" height="2.1" rx="0.45" fill="#fff2cf" />
    <rect x="2.3" y="9.7" width="1.35" height="2.1" rx="0.45" fill="#fff2cf" />
    <rect x="2.3" y="13" width="1.35" height="2.1" rx="0.45" fill="#fff2cf" />
    <rect x="15.35" y="3.1" width="1.35" height="2.1" rx="0.45" fill="#fff2cf" />
    <rect x="15.35" y="6.4" width="1.35" height="2.1" rx="0.45" fill="#fff2cf" />
    <rect x="15.35" y="9.7" width="1.35" height="2.1" rx="0.45" fill="#fff2cf" />
    <rect x="15.35" y="13" width="1.35" height="2.1" rx="0.45" fill="#fff2cf" />
  </svg>
`;

  const REVIEW_ICON_SVG = `
  <svg viewBox="0 0 19 19" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <rect x="0.65" y="0.65" width="17.7" height="17.7" rx="4.4" fill="#fcf1f1" stroke="#ddb6b6" stroke-width=".35" />
    <path d="M4.55 2.95h1.1v13.1h-1.1c-.43 0-.78-.35-.78-.78V3.73c0-.43.35-.78.78-.78Z" fill="#cfab77" />
    <path d="M5.65 3.15h8.3c.68 0 1.22.54 1.22 1.22v10.26c0 .67-.54 1.22-1.22 1.22h-8.3Z" fill="#f5e2bc" />
    <path d="M6.35 4.25h7.42c.42 0 .75.33.75.75v8.92c0 .42-.33.75-.75.75H6.35Z" fill="#f9ead0" />
    <path d="M7.05 6.2h6.15" stroke="#785b39" stroke-width=".95" stroke-linecap="round" />
    <path d="M7.05 8.6h6.15" stroke="#785b39" stroke-width=".95" stroke-linecap="round" />
    <path d="M7.05 11h3.9" stroke="#785b39" stroke-width=".95" stroke-linecap="round" />
    <rect x="11.55" y="10.55" width="2.5" height="2.5" rx=".5" fill="#c99750" />
    <path d="M12.3 11.4h1M12.8 10.9v1" stroke="#fff9ee" stroke-width=".72" stroke-linecap="round" />
  </svg>
`;

  const ANIDB_ICON_SVG = `
  <svg viewBox="0 0 19 19" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <rect width="19" height="19" fill="#2c3246" fill-opacity="0.95" rx="4" />
    <text x="9.5" y="7.0" font-family="Arial, sans-serif" font-size="7.8" font-weight="900" fill="#cdcdcd" text-anchor="middle" letter-spacing="-0.84">ani</text>
    <text x="9.5" y="15.7" font-family="Arial, sans-serif" font-size="9.15" font-weight="900" fill="#dfab5c" text-anchor="middle" letter-spacing="-0.82">DB</text>
  </svg>
`;

  const CREATOR_ICON_SVG = `
  <svg viewBox="0 0 19 19" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <rect x="1" y="1" width="17" height="17" rx="4" fill="#8f2414" />
    <circle cx="8.15" cy="7" r="2.35" fill="#fff1d4" />
    <path d="M4.7 14c.34-2.14 1.86-3.48 3.45-3.48S11.27 11.86 11.6 14H4.7Z" fill="#fff1d4" />
    <rect x="11.9" y="4.2" width="4.2" height="6.1" rx="0.9" fill="#fff1d4" />
    <path d="M13.3 6.15 15 7.25 13.3 8.35V6.15Z" fill="#8f2414" />
    <rect x="12.2" y="5.05" width=".55" height="1" rx=".2" fill="#8f2414" />
    <rect x="12.2" y="6.55" width=".55" height="1" rx=".2" fill="#8f2414" />
    <rect x="15.25" y="5.05" width=".55" height="1" rx=".2" fill="#8f2414" />
    <rect x="15.25" y="6.55" width=".55" height="1" rx=".2" fill="#8f2414" />
  </svg>
`;

  const USER_ICON_SVG = `
  <svg viewBox="0 0 19 19" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <rect x="1" y="1" width="17" height="17" rx="4" fill="#b12417" />
    <circle cx="9.5" cy="6.9" r="2.55" fill="#fff1d4" />
    <path d="M5 14c.42-2.43 2.2-4.02 4.5-4.02 2.3 0 4.08 1.59 4.5 4.02H5Z" fill="#fff1d4" />
  </svg>
`;

  const YOUTUBE_ICON_SVG = `
  <svg viewBox="0 0 19 19" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="cc-youtube-icon-gradient" x1="1" y1="1" x2="18" y2="18" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#f04b34" />
        <stop offset="1" stop-color="#c91f12" />
      </linearGradient>
    </defs>
    <rect x="1" y="1" width="17" height="17" rx="4" fill="url(#cc-youtube-icon-gradient)" />
    <path d="M6.85 5.65 13.35 9.5 6.85 13.35V5.65Z" fill="#ffffff" />
  </svg>
`;

  const STEAM_ICON_SVG = `
  <svg viewBox="0 0 19 19" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="cc-steam-icon-gradient" x1="3.2" y1="2.3" x2="15.6" y2="16.8" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#173c62" />
        <stop offset="0.58" stop-color="#174f7e" />
        <stop offset="1" stop-color="#1b79aa" />
      </linearGradient>
    </defs>
    <circle cx="9.5" cy="9.5" r="8.5" fill="url(#cc-steam-icon-gradient)" />
    <circle cx="12.95" cy="6.2" r="2.55" stroke="#ffffff" stroke-width="1.1" fill="none" />
    <circle cx="12.95" cy="6.2" r="1.15" fill="#ffffff" />
    <circle cx="6.1" cy="12.85" r="1.55" fill="#ffffff" />
    <path d="M7.15 12.25 10.35 10.15a3.66 3.66 0 0 1-.05-.6c0-.22.02-.43.06-.63L7.55 10.3a2.7 2.7 0 0 0-1.45-.43c-.36 0-.7.07-1.01.2l1.06.44a2.24 2.24 0 0 1 1 2.98l-.33.76c.15-.06.29-.13.42-.22Z" fill="#ffffff" />
  </svg>
`;

  const WIKIPEDIA_ICON_SVG = `
  <svg viewBox="0 0 19 19" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <rect x="1" y="1" width="17" height="17" rx="4" fill="#fbfbfb" stroke="#242424" stroke-width="0.95" />
    <text x="9.5" y="13.75" font-family="Georgia, Times New Roman, serif" font-size="12.35" font-weight="800" fill="#111111" text-anchor="middle">W</text>
  </svg>
`;

  const MAL_ICON_SVG = `
  <svg viewBox="0 0 21 21" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <rect width="21" height="21" fill="#2E51A2" fill-opacity="0.95" rx="4" />
    <text x="10.4" y="14.05" font-family="Arial, sans-serif" font-size="8.95" font-weight="900" fill="#ffffff" text-anchor="middle" letter-spacing="-0.28">MAL</text>
  </svg>
`;

  function parseHref(href) {
    try {
      return new URL(href, location.origin);
    } catch {
      return undefined;
    }
  }

  function matchesHost(url, hosts) {
    return hosts.includes(url.hostname.toLowerCase());
  }

  function isCsfdUrl(url) {
    const host = url.hostname.toLowerCase();
    return url.origin === location.origin || ['www.csfd.cz', 'www.csfd.sk', 'csfd.cz', 'csfd.sk'].includes(host);
  }

  function matchesReviewUrl(url) {
    return (
      /^\/film\//i.test(url.pathname) &&
      new RegExp(`\/(${REVIEWS_SEGMENTS_PATTERN$2})\/?$`, 'i').test(url.pathname) &&
      /^\d+$/.test(url.searchParams.get('review') || '') &&
      isCsfdUrl(url)
    );
  }

  function matchesFilmUrl(url) {
    return /^\/film\//i.test(url.pathname) && !matchesReviewUrl(url) && isCsfdUrl(url);
  }

  function matchesCreatorUrl(url) {
    return new RegExp(String.raw`^\/(?:${CREATOR_PATHS_PATTERN$2})\/`, 'i').test(url.pathname) && isCsfdUrl(url);
  }

  function matchesUserUrl(url) {
    return /^\/uzivatel\//i.test(url.pathname) && isCsfdUrl(url);
  }

  function matchesYoutubeUrl(url) {
    return matchesHost(url, ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be']);
  }

  function matchesSteamUrl(url) {
    return /^\/app\//i.test(url.pathname) && matchesHost(url, ['store.steampowered.com', 'steampowered.com']);
  }

  function matchesWikipediaUrl(url) {
    return /(^|\.)wikipedia\.org$/i.test(url.hostname);
  }

  const LINK_ICON_PROVIDERS = [
    {
      id: 'review',
      label: 'Recenze',
      settingsId: 'cc-link-icons-review',
      settingsLabel: 'ČSFD recenze',
      storageKey: LINK_ICONS_REVIEW_ENABLED_KEY,
      svg: REVIEW_ICON_SVG,
      matches(url) {
        return matchesReviewUrl(url);
      },
    },
    {
      id: 'film',
      label: 'Film',
      settingsId: 'cc-link-icons-film',
      settingsLabel: 'ČSFD filmy',
      storageKey: LINK_ICONS_FILM_ENABLED_KEY,
      svg: FILM_ICON_SVG,
      matches(url) {
        return matchesFilmUrl(url);
      },
    },
    {
      id: 'creator',
      label: 'Tvurce',
      settingsId: 'cc-link-icons-creator',
      settingsLabel: 'ČSFD tvůrci',
      storageKey: LINK_ICONS_CREATOR_ENABLED_KEY,
      svg: CREATOR_ICON_SVG,
      matches(url) {
        return matchesCreatorUrl(url);
      },
    },
    {
      id: 'user',
      label: 'Uzivatel',
      settingsId: 'cc-link-icons-user',
      settingsLabel: 'ČSFD uživatelé',
      storageKey: LINK_ICONS_USER_ENABLED_KEY,
      svg: USER_ICON_SVG,
      matches(url) {
        return matchesUserUrl(url);
      },
    },
    {
      id: 'youtube',
      label: 'YouTube',
      settingsId: 'cc-link-icons-youtube',
      settingsLabel: 'YouTube',
      storageKey: LINK_ICONS_YOUTUBE_ENABLED_KEY,
      svg: YOUTUBE_ICON_SVG,
      matches(url) {
        return matchesYoutubeUrl(url);
      },
    },
    {
      id: 'steam',
      label: 'Steam',
      settingsId: 'cc-link-icons-steam',
      settingsLabel: 'Steam',
      storageKey: LINK_ICONS_STEAM_ENABLED_KEY,
      svg: STEAM_ICON_SVG,
      matches(url) {
        return matchesSteamUrl(url);
      },
    },
    {
      id: 'wikipedia',
      label: 'Wikipedia',
      settingsId: 'cc-link-icons-wikipedia',
      settingsLabel: 'Wikipedia',
      storageKey: LINK_ICONS_WIKIPEDIA_ENABLED_KEY,
      svg: WIKIPEDIA_ICON_SVG,
      matches(url) {
        return matchesWikipediaUrl(url);
      },
    },
    {
      id: 'anidb',
      label: 'AniDB',
      settingsId: 'cc-link-icons-anidb',
      settingsLabel: 'AniDB',
      storageKey: LINK_ICONS_ANIDB_ENABLED_KEY,
      svg: ANIDB_ICON_SVG,
      matches(url) {
        return matchesHost(url, ['anidb.net', 'www.anidb.net']);
      },
    },
    {
      id: 'myanimelist',
      label: 'MyAnimeList',
      settingsId: 'cc-link-icons-myanimelist',
      settingsLabel: 'MyAnimeList',
      storageKey: LINK_ICONS_MAL_ENABLED_KEY,
      svg: MAL_ICON_SVG,
      matches(url) {
        return matchesHost(url, ['myanimelist.net', 'www.myanimelist.net']);
      },
    },
  ];

  const LINK_ICON_CONTENT_SELECTORS = [
    '[data-film-review-content] a[href]',
    '.diary-post .article-content.article-content-justify p a[href]',
    '.diary-post .article-content.article-content-justify li a[href]',
    'article.article-forum .article-content.article-content-icons a[href]',
    'article.article-forum .article-content.article-content-icons p a[href]',
    'article.article-forum .article-content.article-content-icons li a[href]',
    '.article-news-content.article-content-justify p a[href]',
    '.article-news-content.article-content-justify li a[href]',
  ].join(', ');

  const LINK_ICON_BLOCKED_LINK_CLOSEST_SELECTORS = [
    '.article-header-review-action',
    '.article-header-review',
    '.article-more',
    '.aside-movie-profile',
    '.box-more-bar',
    '.box-pagination',
    '.box-video',
    '.cc-rating-detail-overlay',
    '.cc-ratings-table-modal',
    '.cc-ratings-table-overlay',
    '.film-header-name-control',
    '.film-header-name',
    '.film-posters',
    '.gallery',
    '.label-simple',
    '.more',
    '.page-navigation',
    '.pages',
    '.pagination',
    '.paginator',
    '.reference.down.reply',
    '.span-more-small',
    '.tab-nav-item',
    '#cc-ratings-table-modal-overlay',
    '#snippet--boxButtonCollection',
  ].join(', ');

  function getLinkIconSettingsItems() {
    return LINK_ICON_PROVIDERS.map((provider) => ({
      type: 'toggle',
      id: provider.settingsId,
      storageKey: provider.storageKey,
      defaultValue: true,
      label: provider.settingsLabel,
      leadingIconSvg: provider.svg,
      tooltip: '',
      eventName: LINK_ICONS_UPDATED_EVENT,
    }));
  }

  function getLinkIconProviderByHref(href) {
    const url = parseHref(href);
    if (!url) return undefined;

    return LINK_ICON_PROVIDERS.find((provider) => provider.matches(url));
  }

  function createLinkIconElement(provider) {
    const resolvedProvider =
      typeof provider === 'string' ? LINK_ICON_PROVIDERS.find((item) => item.id === provider) : provider;

    if (!resolvedProvider) return undefined;

    const icon = document.createElement('span');
    icon.className = `cc-link-icon cc-link-icon-${resolvedProvider.id}`;
    icon.dataset.ccLinkIconProvider = resolvedProvider.id;
    icon.setAttribute('aria-hidden', 'true');
    icon.title = resolvedProvider.label;
    icon.innerHTML = resolvedProvider.svg.trim();
    return icon;
  }

  function isItalicLinkIconContext(link) {
    if (!(link instanceof Element)) return false;

    if (link.closest('em, i')) return true;

    const onlyElementChild = link.childElementCount === 1 ? link.firstElementChild : null;
    return Boolean(onlyElementChild?.matches('em, i'));
  }

  function isLinkIconCandidate(
    link,
    { selectors = LINK_ICON_CONTENT_SELECTORS, blockedClosestSelectors = LINK_ICON_BLOCKED_LINK_CLOSEST_SELECTORS } = {},
  ) {
    if (!(link instanceof Element)) return false;

    const href = link.getAttribute('href') || '';
    if (!href || !getLinkIconProviderByHref(href)) return false;

    if (!link.matches(selectors)) return false;

    const linkText = link.textContent?.replace(/\s+/g, ' ').trim().toLowerCase() || '';
    if (linkText === 'více' || linkText === 'viac') return false;

    if (link.closest(blockedClosestSelectors)) return false;
    if (link.closest('.article-header, .article-header-review, .article-header-review-action')) return false;

    return true;
  }

  function clearLinkIcons(root = document) {
    root.querySelectorAll('.cc-link-icon').forEach((el) => el.remove());
    root.querySelectorAll('.cc-link-icon-inline').forEach((el) => {
      el.replaceWith(...el.childNodes);
    });
    root.querySelectorAll('a[data-cc-link-icon-applied="true"]').forEach((el) => {
      delete el.dataset.ccLinkIconApplied;
      delete el.dataset.ccLinkIconProvider;
      delete el.dataset.ccLinkIconPosition;
      el.classList.remove('cc-link-icon-target');
    });
  }

  function getContentLinksForIcons(
    root = document,
    { selectors = LINK_ICON_CONTENT_SELECTORS, blockedClosestSelectors = LINK_ICON_BLOCKED_LINK_CLOSEST_SELECTORS } = {},
  ) {
    return Array.from(root.querySelectorAll(selectors)).filter((link) =>
      isLinkIconCandidate(link, { selectors, blockedClosestSelectors }),
    );
  }

  function createLinkIconInlineGroup(link, icon, position) {
    const group = document.createElement('span');
    group.className = `cc-link-icon-inline cc-link-icon-inline-${position}`;

    if (isItalicLinkIconContext(link)) {
      group.classList.add('cc-link-icon-inline-italic');
      icon.classList.add('cc-link-icon-italic');
    }

    if (position === 'after') {
      link.after(group);
      group.append(link, icon);
      return group;
    }

    link.before(group);
    group.append(icon, link);
    return group;
  }

  function applyConfiguredLinkIcons(
    root = document,
    {
      iconsEnabled = true,
      position = 'before',
      isProviderEnabled = () => true,
      selectors = LINK_ICON_CONTENT_SELECTORS,
      blockedClosestSelectors = LINK_ICON_BLOCKED_LINK_CLOSEST_SELECTORS,
    } = {},
  ) {
    if (!iconsEnabled) {
      clearLinkIcons(root);
      return;
    }

    getContentLinksForIcons(root, { selectors, blockedClosestSelectors }).forEach((link) => {
      const provider = getLinkIconProviderByHref(link.getAttribute('href') || '');
      if (!provider || !isProviderEnabled(provider)) return;

      const existingGroup = link.closest('.cc-link-icon-inline');
      const existingIcon = Array.from(existingGroup?.children || []).find((child) =>
        child.classList?.contains('cc-link-icon'),
      );
      if (
        existingGroup?.classList.contains(`cc-link-icon-inline-${position}`) &&
        existingIcon?.dataset.ccLinkIconProvider === provider.id
      ) {
        link.dataset.ccLinkIconApplied = 'true';
        link.dataset.ccLinkIconProvider = provider.id;
        link.dataset.ccLinkIconPosition = position;
        link.classList.add('cc-link-icon-target');
        return;
      }

      const icon = createLinkIconElement(provider);
      if (!icon) return;

      icon.classList.add(position === 'after' ? 'cc-link-icon-after' : 'cc-link-icon-before');
      createLinkIconInlineGroup(link, icon, position);
      link.dataset.ccLinkIconApplied = 'true';
      link.dataset.ccLinkIconProvider = provider.id;
      link.dataset.ccLinkIconPosition = position;
      link.classList.add('cc-link-icon-target');
    });
  }

  /** Icons by the links of reviews shown in our own windows and cards, as chosen in the menu. */
  function applyReviewTextLinkIcons(root, selectors = '.cc-review-text a[href]') {
    applyConfiguredLinkIcons(root, {
      iconsEnabled: getFeatureState(LINK_ICONS_ENABLED_KEY, true),
      position: localStorage.getItem(LINK_ICONS_POSITION_KEY) === 'after' ? 'after' : 'before',
      isProviderEnabled: (provider) => getFeatureState(provider.storageKey, true),
      selectors,
      blockedClosestSelectors: ':not(*)', // None: the usual ones include our windows.
    });
  }

  function refreshConfiguredLinkIcons(root = document, options = {}) {
    clearLinkIcons(root);
    applyConfiguredLinkIcons(root, options);
  }

  /*
   * Gallery image format links — adds small "100 % / 1280 / 800 / …" links under
   * each gallery picture so the user can open the image in any available size.
   *
   * Extracted from csfd.js; the Csfd class delegates here.
   */

  const GALLERY_PAGE_REGEX = new RegExp(String.raw`/(?:${getCsfdPathAliasPattern('gallery')})/`, 'i');

  function isOnGalleryPage(pathname = location.pathname || '') {
    return GALLERY_PAGE_REGEX.test(pathname);
  }

  function isGalleryImageLinksEnabled() {
    return getFeatureState(GALLERY_IMAGE_LINKS_ENABLED_KEY);
  }

  /** Remove all injected size links and unbind processed pictures. */
  function clearGalleryImageFormatLinks() {
    document.querySelectorAll('.cc-gallery-size-links').forEach((el) => el.remove());
    document.querySelectorAll('.cc-gallery-size-host').forEach((el) => el.classList.remove('cc-gallery-size-host'));
    document.querySelectorAll('.gallery-item picture[data-cc-gallery-links-bound="true"]').forEach((el) => {
      delete el.dataset.ccGalleryLinksBound;
    });
  }

  /**
   * Collect the available image sizes for one `<picture>` element.
   * Reads `srcset`s, the `<img>` src and the share-photo button, dedupes by
   * width and returns label/href pairs sorted from largest to smallest.
   * @returns {{label: string, href: string}[]}
   */
  function getGalleryImageFormatLinks(pictureEl) {
    const widthLinks = [];
    const seenHrefs = new Set();

    const addWidthCandidate = (rawUrl) => {
      if (!rawUrl) return;
      const widthMatch = rawUrl.match(/[/]w(\d+)(?:h\d+)?[/]/i);
      if (!widthMatch) return;

      const absoluteUrl = new URL(rawUrl, location.origin).toString();
      if (seenHrefs.has(absoluteUrl)) return;

      seenHrefs.add(absoluteUrl);
      widthLinks.push({ width: Number.parseInt(widthMatch[1], 10), href: absoluteUrl });
    };

    pictureEl.querySelectorAll('source').forEach((sourceEl) => {
      const candidates = (sourceEl.getAttribute('srcset') || '')
        .split(',')
        .map((entry) => entry.trim())
        .filter(Boolean);
      candidates.forEach((candidate) => addWidthCandidate(candidate.split(/\s+/, 1)[0]));
    });

    const imgEl = pictureEl.querySelector('img');
    addWidthCandidate(imgEl?.getAttribute('src'));

    const imgSrcsetCandidates = (imgEl?.getAttribute('srcset') || '')
      .split(',')
      .map((entry) => entry.trim())
      .filter(Boolean);
    imgSrcsetCandidates.forEach((candidate) => addWidthCandidate(candidate.split(/\s+/, 1)[0]));

    addWidthCandidate(pictureEl.closest('figure')?.querySelector('a.btn-photo-share')?.getAttribute('href'));

    const uniqueByWidth = [];
    const seenWidths = new Set();

    widthLinks
      .sort((a, b) => b.width - a.width)
      .forEach((link) => {
        if (!seenWidths.has(link.width)) {
          seenWidths.add(link.width);
          uniqueByWidth.push(link);
        }
      });

    if (!uniqueByWidth.length) return [];

    return [
      { label: '100 %', href: uniqueByWidth[0].href },
      ...uniqueByWidth.map((item) => ({ label: String(item.width), href: item.href })),
    ];
  }

  /** Inject size links under every unprocessed gallery picture on the current page. */
  async function addGalleryImageFormatLinks() {
    if (!isOnGalleryPage()) return;

    if (!isGalleryImageLinksEnabled()) {
      return clearGalleryImageFormatLinks();
    }

    document.querySelectorAll('.gallery-item picture').forEach((pictureEl) => {
      if (pictureEl.dataset.ccGalleryLinksBound === 'true') return;

      const links = getGalleryImageFormatLinks(pictureEl);
      if (!links.length || !pictureEl.parentElement) {
        pictureEl.dataset.ccGalleryLinksBound = 'true';
        return;
      }

      const host = pictureEl.parentElement;
      host.classList.add('cc-gallery-size-host');

      const linksWrapper = document.createElement('div');
      linksWrapper.className = 'cc-gallery-size-links';

      links.forEach((linkDef) => {
        const anchor = document.createElement('a');
        anchor.className = 'cc-gallery-size-link';
        anchor.href = linkDef.href;
        anchor.textContent = linkDef.label;
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
        linksWrapper.appendChild(anchor);
      });

      host.appendChild(linksWrapper);
      pictureEl.dataset.ccGalleryLinksBound = 'true';
    });
  }

  /*
   * Discussion (forum) helpers — adds a "Reagovat" button to the logged-in
   * user's own posts, which ČSFD natively omits.
   *
   * Extracted from csfd.js; the Csfd class delegates here.
   */

  const DISCUSSION_PAGE_REGEX = new RegExp(String.raw`/(?:${getCsfdPathAliasPattern('discussion')})/`, 'i');

  /**
   * Adds a "Reagovat" button to the logged-in user's own discussion posts.
   * Uses a Vanilla JS proxy-click to trigger the native ČSFD UI.
   */
  function enableSelfReplyInDiscussions() {
    if (!DISCUSSION_PAGE_REGEX.test(window.location.pathname || '')) return;
    if (!getFeatureState(SELF_REPLY_IN_DISCUSSIONS_KEY, true)) return;

    const ownSlug = extractUserSlug(getProfileLinkElement()?.getAttribute('href'));
    if (!ownSlug) return;

    const posts = document.querySelectorAll('article.article-forum');

    posts.forEach((post) => {
      const actionsContainer = post.querySelector('.icon-control');
      if (!actionsContainer) return;

      const hasReplyBtn = actionsContainer.querySelector('.reply-add');

      // ČSFD leaves the button out on your own posts (and on locked discussions, hence the author check).
      if (!hasReplyBtn) {
        const authorLink = post.querySelector('.article-header-message a.user-title-name');
        if (!authorLink) return;

        // Extract your user info and post ID
        const href = authorLink.getAttribute('href') || '';
        const userMatch = href.match(/\/uzivatel\/(\d+)-([^/]+)\//);
        if (!userMatch || extractUserSlug(href) !== ownSlug) return;

        const userId = userMatch[1];
        const username = authorLink.textContent.trim();

        const articleId = post.getAttribute('id') || '';
        const postMatch = articleId.match(/highlight-post-(\d+)/);
        if (!postMatch) return;

        const postId = postMatch[1];

        // Create our visual button
        const replyBtn = document.createElement('a');
        replyBtn.href = '#';
        replyBtn.className = 'button button-circle reply-add cc-self-reply';
        replyBtn.title = 'Odpovědět (CC)';
        replyBtn.innerHTML = '<i class="icon icon-reply"></i>';

        // The magic: Proxy the click to an existing native button
        replyBtn.addEventListener('click', (e) => {
          e.preventDefault();

          // Find any valid native button on the page from another user
          const nativeBtn = document.querySelector('a.reply-add:not(.cc-self-reply)');

          if (nativeBtn) {
            console.debug(`[CC] Proxying reply click to native button for ${username}`);

            // 1. Backup the native button's original values
            const origNick = nativeBtn.getAttribute('data-nick');
            const origId = nativeBtn.getAttribute('data-id');
            const origPost = nativeBtn.getAttribute('data-post');

            // 2. Override with your post's values
            nativeBtn.setAttribute('data-nick', username);
            nativeBtn.setAttribute('data-id', userId);
            nativeBtn.setAttribute('data-post', postId);

            // 3. Dispatch the native click (this triggers ČSFD's UI formatting)
            nativeBtn.click();

            // 4. Restore the native button immediately so it isn't permanently broken
            nativeBtn.setAttribute('data-nick', origNick);
            nativeBtn.setAttribute('data-id', origId);
            nativeBtn.setAttribute('data-post', origPost);
          } else {
            console.debug('[CC] No native button found. Using simple fallback.');

            // Fallback just in case you are the ONLY person in the discussion
            const textToInsert = `@${username} `;
            if (typeof tinymce !== 'undefined' && tinymce.activeEditor) {
              tinymce.activeEditor.execCommand('mceInsertContent', false, textToInsert);
              tinymce.activeEditor.focus();
            } else {
              const textarea = document.querySelector('form textarea#frm-forum-postForm-text');
              if (textarea) {
                textarea.value = textarea.value ? `${textarea.value} ${textToInsert}` : textToInsert;
                textarea.focus();
              }
            }
          }
        });

        // Insert our button into the actions bar
        actionsContainer.insertBefore(replyBtn, actionsContainer.firstChild);
      }
    });
  }

  /** Remove all injected self-reply buttons. */
  function clearSelfReplyInDiscussions() {
    document.querySelectorAll('.cc-self-reply').forEach((btn) => btn.remove());
  }

  const LINK_ICON_SVG =
    '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5"></path><path d="M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.5-1.5"></path></svg>';

  /**
   * Builds a link to one post in the form ČSFD itself uses. It names the post, not the page number,
   * so it keeps working when newer posts push the post to another page.
   */
  function buildPostPermalink(location, postId) {
    return `${location.origin}${location.pathname}?post=${postId}#highlight-post-${postId}`;
  }

  /**
   * Adds a "link to this post" icon to the action bar of every discussion post.
   * Pure DOM work, no requests.
   */
  function addPostPermalinks() {
    if (!DISCUSSION_PAGE_REGEX.test(window.location.pathname || '')) return;
    if (!getFeatureState(POST_PERMALINK_KEY, true)) return;

    document.querySelectorAll('article.article-forum').forEach((post) => {
      const actionsContainer = post.querySelector('.icon-control');
      if (!actionsContainer || actionsContainer.querySelector('.cc-post-permalink')) return;

      const postId = (post.getAttribute('id') || '').match(/highlight-post-(\d+)/)?.[1];
      if (!postId) return;

      const link = document.createElement('a');
      link.className = 'button button-circle cc-post-permalink';
      link.href = buildPostPermalink(window.location, postId);
      link.title = 'Odkaz na tento příspěvek (CC)';
      link.setAttribute('aria-label', link.title);
      link.innerHTML = LINK_ICON_SVG;
      actionsContainer.appendChild(link);
    });
  }

  /** Remove all injected permalink icons. */
  function clearPostPermalinks() {
    document.querySelectorAll('.cc-post-permalink').forEach((el) => el.remove());
  }

  /*
   * Pure layout of the homepage panels: how wide each one is in a given order and where the CSS grid
   * (`grid-auto-flow: row dense`) puts it. The edit mode uses it to know, while dragging, where a panel
   * would land, without measuring elements that are just moving.
   *
   * An item is { key, kind }, kind being:
   *   'full' | 'half'   as ČSFD has them
   *   'trailers'        leaves room for the boxes that directly follow it, otherwise takes the full width;
   *                     the user can choose either (isWide, isKeptNarrow)
   *   'side'            one of the small boxes beside the trailers; anywhere else a half
   */
  const GRID_COLUMNS = 10;
  const HALF = 5;
  const TRAILERS_COLUMNS = 7;
  const SIDE = 3;
  const MAX_SIDE_BOXES = 2;

  /** `order` completed with the keys only `others` has, each behind the key it follows there. */
  function mergeOrder(order, others) {
    const merged = [...order];
    let previous = null;
    others.forEach((key) => {
      if (!merged.includes(key)) merged.splice(previous === null ? 0 : merged.indexOf(previous) + 1, 0, key);
      previous = key;
    });
    return merged;
  }

  /** How many of the small boxes directly follow the trailers. */
  function countSideBoxes(items) {
    const start = items.findIndex(({ kind }) => kind === 'trailers') + 1;
    if (start === 0) return 0;
    let count = 0;
    while (count < MAX_SIDE_BOXES && items[start + count]?.kind === 'side') count++;
    return count;
  }

  /**
   * Adds `span` (columns), `rows` and `isDocked` (box beside the trailers) to the items. In the edit
   * mode all rows are equally high and the trailers always take two, so that they can be recognised.
   */
  function sizeItems(
    items,
    { isWide = false, isKeptNarrow = false, isNarrow = false, isEditing = false } = {},
  ) {
    const trailersIndex = items.findIndex(({ kind }) => kind === 'trailers');
    const docked = isWide || isNarrow ? 0 : countSideBoxes(items);
    return items.map((item, index) => {
      const isDocked = docked > 0 && index > trailersIndex && index <= trailersIndex + docked;
      let span = GRID_COLUMNS;
      if (isDocked) span = SIDE;
      else if (item.kind === 'trailers' && (docked > 0 || (isKeptNarrow && !isNarrow))) span = TRAILERS_COLUMNS;
      else if (!isNarrow && (item.kind === 'half' || item.kind === 'side')) span = HALF;
      let rows = 1;
      if (item.kind === 'trailers') rows = isEditing ? 2 : Math.max(docked, 1);
      else if (isDocked && isEditing && docked === 1) rows = 2;
      return { ...item, span, isDocked, rows };
    });
  }

  /**
   * Cells as the dense grid assigns them: every item takes the first free place from the top. The boxes
   * beside the trailers never go into an earlier gap, the whole row is reserved for them.
   */
  function packItems(items) {
    const taken = [];
    const isFree = (row, column, { span, rows }) => {
      for (let y = row; y < row + rows; y++) {
        for (let x = column; x < column + span; x++) if (taken[y]?.[x]) return false;
      }
      return true;
    };
    let nextDocked = null;
    return items.map((item) => {
      if (item.isDocked) return { ...item, ...nextDocked, row: nextDocked.row++ };
      const isWithBoxes = item.kind === 'trailers' && item.span < GRID_COLUMNS;
      const place = findPlace(isWithBoxes ? { ...item, span: GRID_COLUMNS } : item);
      if (isWithBoxes) nextDocked = { row: place.row, column: item.span };
      return { ...item, ...place };
    });

    function findPlace(item) {
      for (let row = 0; ; row++) {
        for (let column = 0; column + item.span <= GRID_COLUMNS; column++) {
          if (!isFree(row, column, item)) continue;
          for (let y = row; y < row + item.rows; y++) {
            taken[y] = taken[y] || [];
            for (let x = column; x < column + item.span; x++) taken[y][x] = true;
          }
          return { row, column };
        }
      }
    }
  }

  /** The order as the eye reads it: dense packing may show a later panel in an earlier gap. */
  function toVisualOrder(items, options) {
    return packItems(sizeItems(items, options))
      .sort((a, b) => a.row - b.row || a.column - b.column)
      .map(({ key, kind }) => ({ key, kind }));
  }

  /**
   * Every order the panel can be moved to. The trailers take the boxes beside them along and nothing
   * can be put in between.
   */
  function listMoves(items, key, options = {}) {
    const sized = sizeItems(items, options);
    const start = items.findIndex((item) => item.key === key);
    const docked = sized.filter(({ isDocked }) => isDocked).length;
    const length = items[start].kind === 'trailers' ? 1 + docked : 1;
    const moved = items.slice(start, start + length);
    const rest = [...items.slice(0, start), ...items.slice(start + length)];
    const isBetween = (index) =>
      moved[0].kind !== 'side' && sized.some((item) => item.isDocked && item.key === rest[index]?.key);

    const moves = [];
    for (let index = 0; index <= rest.length; index++) {
      if (isBetween(index)) continue;
      moves.push({ order: [...rest.slice(0, index), ...moved, ...rest.slice(index)], shift: index - start });
    }
    return moves;
  }

  /**
   * The order in which the dragged panel lands closest to `point` (centre of the card under the mouse).
   *
   * @param {{key: string, kind: string}[]} items - current order including the dragged panel
   * @param {{x: number, y: number}} point - relative to the grid
   * @param {{width: number, rowHeight: number, isWide?: boolean, isNarrow?: boolean, stickiness?: number}} options
   *   stickiness: how much closer (px) another place has to be, so that the panels do not flicker
   */
  function findDropOrder(items, key, point, { width, rowHeight, stickiness = 24, ...options }) {
    const getDistance = (order) => {
      const cell = packItems(sizeItems(order, options)).find((item) => item.key === key);
      const x = (cell.column + cell.span / 2) * (width / GRID_COLUMNS);
      const y = (cell.row + cell.rows / 2) * rowHeight;
      return Math.round(Math.hypot(x - point.x, y - point.y));
    };

    const [best] = listMoves(items, key, options)
      .map((move) => ({ ...move, distance: getDistance(move.order) }))
      .sort((a, b) => a.distance - b.distance || Math.abs(a.shift) - Math.abs(b.shift));
    return best.distance < getDistance(items) - stickiness ? best.order : items;
  }

  /** Closes a modal on Escape. Runs before other Escape handlers, so only the topmost window closes. */
  function closeOnEscape(isOpen, close) {
    document.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape' || !isOpen()) return;
        event.stopPropagation();
        close();
      },
      true,
    );
  }

  // Utility to enable/disable controls by IDs based on login state
  function setControlsDisabledByLoginState(isLoggedIn, controlIds) {
    controlIds.forEach((id) => {
      const el = document.getElementById(id) || document.querySelector(`[name="${id}"]`);
      if (el) {
        el.disabled = !isLoggedIn;
        if (!isLoggedIn) {
          el.parentElement && (el.parentElement.style.color = '#aaa');
          el.parentElement && (el.parentElement.title = 'Přihlaste se pro aktivaci této volby');
        } else {
          el.parentElement && (el.parentElement.style.color = '');
          el.parentElement && (el.parentElement.title = '');
        }
      }
    });
  }

  function formatDetailValue(value) {
    if (value === null) return 'null';
    if (value === undefined) return 'undefined';
    if (typeof value === 'number' && Number.isNaN(value)) return 'NaN';
    return typeof value === 'string' ? value : String(value);
  }

  function createDetailGroup$1(label, value) {
    return {
      type: 'group',
      label,
      rows: buildStructuredDetailItems(value),
    };
  }

  function buildStructuredDetailItems(value, label = 'value') {
    if (Array.isArray(value)) {
      if (value.length === 0) return [{ key: label, value: '[]' }];
      return value.map((item, index) =>
        item && typeof item === 'object'
          ? createDetailGroup$1(`${label}[${index}]`, item)
          : { key: `[${index}]`, value: formatDetailValue(item) },
      );
    }

    if (value && typeof value === 'object') {
      const entries = Object.entries(value);
      if (entries.length === 0) return [{ key: label, value: '{}' }];
      return entries.map(([key, nestedValue]) =>
        nestedValue && typeof nestedValue === 'object'
          ? createDetailGroup$1(key, nestedValue)
          : { key, value: formatDetailValue(nestedValue) },
      );
    }

    return [{ key: label, value: formatDetailValue(value) }];
  }

  function appendDetailsRows(container, items) {
    items.forEach((item) => {
      if (item?.type === 'group') {
        const groupEl = document.createElement('div');
        groupEl.className = 'cc-detail-group';

        const groupTitleEl = document.createElement('div');
        groupTitleEl.className = 'cc-detail-group-title';
        groupTitleEl.textContent = item.label;
        if (item.note) {
          const noteEl = document.createElement('span');
          noteEl.textContent = item.note;
          groupTitleEl.append(noteEl);
        }

        const groupBodyEl = document.createElement('div');
        groupBodyEl.className = 'cc-detail-group-body';
        appendDetailsRows(groupBodyEl, item.rows || []);
        if (item.html) {
          const textEl = document.createElement('div');
          textEl.className = 'cc-review-text';
          textEl.innerHTML = item.html;
          groupBodyEl.append(textEl);
          applyReviewTextLinkIcons(groupBodyEl);
        }

        groupEl.appendChild(groupTitleEl);
        groupEl.appendChild(groupBodyEl);
        container.appendChild(groupEl);
        return;
      }

      const rowEl = document.createElement('div');
      rowEl.className = 'cc-rating-detail-row';

      const keyEl = document.createElement('div');
      keyEl.className = 'cc-rating-detail-key';
      keyEl.textContent = item?.key ?? '';

      const valueEl = document.createElement('div');
      valueEl.className = 'cc-rating-detail-value';
      valueEl.textContent = item?.value ?? '';

      rowEl.appendChild(keyEl);
      rowEl.appendChild(valueEl);
      container.appendChild(rowEl);
    });
  }

  /**
   * Creates a modal that shows extra details.
   * It displas simple values or grouped/nested detail items.
   * The returned object lets you open and close the popup.
   *
   * @param {Object} options Settings for the popup
   * @param {string} options.overlayClass Extra CSS class added to the popup overlay
   * @param {string} options.defaultTitle Default heading shown at the top of the popup
   * @param {string} options.titleId ID used for the popup title element
   * @returns {Object} An object with methods to control the popup
   */
  function createDetailsModalController({
    overlayClass = '',
    defaultTitle = 'Detail',
    titleId = 'cc-detail-title',
  } = {}) {
    const detailsOverlay = document.createElement('div');
    detailsOverlay.className = ['cc-rating-detail-overlay', overlayClass].filter(Boolean).join(' ');
    detailsOverlay.innerHTML = `
    <div class="cc-rating-detail-card" role="dialog" aria-modal="true" aria-labelledby="${titleId}">
      <div class="cc-rating-detail-head">
        <h4 id="${titleId}">${defaultTitle}</h4>
        <button type="button" class="cc-rating-detail-close" aria-label="Zavřít">×</button>
      </div>
      <div class="cc-rating-detail-body" tabindex="0"></div>
    </div>
  `;

    const detailsBody = detailsOverlay.querySelector('.cc-rating-detail-body');
    const detailsTitle = detailsOverlay.querySelector(`#${titleId}`);
    const closeDetailsBtn = detailsOverlay.querySelector('.cc-rating-detail-close');

    let opener = null;
    const open = (title, rows = []) => {
      detailsTitle.textContent = title || defaultTitle;
      detailsBody.innerHTML = '';
      appendDetailsRows(detailsBody, rows);
      detailsOverlay.classList.add('is-open');
      detailsBody.scrollTop = 0;
      opener = document.activeElement;
      closeDetailsBtn.focus();
    };

    const close = () => {
      if (!detailsOverlay.classList.contains('is-open')) return;
      detailsOverlay.classList.remove('is-open');
      opener?.focus();
    };

    // Use an AbortController to manage event listeners and ensure they are cleaned up when the modal is destroyed
    const abortController = new AbortController();
    const { signal } = abortController;

    closeDetailsBtn.addEventListener('click', close);
    detailsOverlay.addEventListener('click', (event) => {
      if (event.target === detailsOverlay) close();
    });

    document.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Escape' && detailsOverlay.classList.contains('is-open')) close();
      },
      { signal },
    );

    const destroy = () => {
      abortController.abort();
      detailsOverlay.remove();
    };

    return {
      overlay: detailsOverlay,
      open,
      close,
      destroy,
      isOpen: () => detailsOverlay.classList.contains('is-open'),
    };
  }

  let infoToastTimeoutId;

  /** Short message at the top of the page that goes away by itself. */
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

  /*
   * Homepage panel hiding — lets the user hide individual boxes (TV tips,
   * trailers, banners, …) on the ČSFD homepage via small "skrýt" buttons.
   *
   * The hidden-panel list lives in localStorage (HIDDEN_PANELS_LIST_KEY).
   * Order of panels, edit mode and the start without a flash: home-layout.js.
   */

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
  function normalizeHomePanelTitle(title) {
    const normalizedTitle = String(title || '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!normalizedTitle) return '';

    const matchedRule = HOME_PAGE_PANEL_TITLE_NORMALIZERS.find(({ pattern }) => pattern.test(normalizedTitle));
    return matchedRule?.storageTitle || normalizedTitle;
  }

  /** True when the hidden list contains the given panel title (after normalization). */
  function homePanelsListIncludes(hiddenList, title) {
    const normalizedTitle = normalizeHomePanelTitle(title);
    if (!normalizedTitle) return false;

    return hiddenList.some((hiddenTitle) => normalizeHomePanelTitle(hiddenTitle) === normalizedTitle);
  }

  function readHiddenHomePanels() {
    try {
      const list = JSON.parse(localStorage.getItem(HIDDEN_PANELS_LIST_KEY) || '[]');
      return Array.isArray(list) ? list.filter((title) => typeof title === 'string' && title) : [];
    } catch {
      return [];
    }
  }

  /** Stores a change of the homepage and tells the user when it does not fit. */
  function storeHomeSetting(key, value) {
    const isStored = trySetItem(key, value);
    if (!isStored) showSettingsInfoToast('Změna se neuložila, úložiště je plné.');
    return isStored;
  }

  /** Hides the panel or shows it again and tells the page and the menu. Returns false when it was not stored. */
  function setHomePanelHidden(key, isHidden) {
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
  function findHomePanels() {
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
  function isHomePanelHidden(hiddenList, { key, sharedKey }) {
    return homePanelsListIncludes(hiddenList, key) || homePanelsListIncludes(hiddenList, sharedKey);
  }

  /** Replaces a shared title in the stored list by the panels it stood for. Needs the whole page. */
  function migrateHiddenHomePanels() {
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
  function createHomePanelsVisibilitySync({ getHiddenList, onHidePanel, onEdit }) {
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

  const EDIT_CLASS = 'cc-home-edit';
  const EDIT_HASH$1 = '#cc-upravit';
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
  let dragState$1 = null;
  let lastToggleAt = -Infinity;
  let isDrawerCollapsed = false;
  let lastTrailersSpan = TRAILERS_COLUMNS;

  function isOnHomepage() {
    return location.pathname === '/' || location.pathname === '';
  }

  function isEditingHome() {
    return Boolean(document.body?.classList.contains(EDIT_CLASS));
  }

  function readHomeOrder() {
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
    const stored = dragState$1?.order || (getFeatureState(HIDE_HOME_PANELS_KEY, true) ? readHomeOrder() : []);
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
  function applyHomeLayout(panels) {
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
    if (dragState$1 || span === lastTrailersSpan) return;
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
  function setHomeOrder(keys, movedKey = '') {
    remember();
    saveOrder(keys);
    if (movedKey) logActivity('settings', `Homepage panel moved: "${movedKey}" to position ${keys.indexOf(movedKey) + 1}`);
    applyHomeLayout();
  }

  // ── Start without a flash ────────────────────────────────────────────────────

  /** Hides and orders the panels while the page is still coming, before it is painted. */
  function startHomeLayoutEarly() {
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
  function openHomeEdit() {
    if (!isOnHomepage()) {
      location.href = `/${EDIT_HASH$1}`;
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

  function closeHomeEdit() {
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
  function openHomeEditFromUrl() {
    if (!isOnHomepage() || location.hash !== EDIT_HASH$1) return;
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
    if (dragState$1) cancelDrag();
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

    if (!dragState$1) renderHiddenCards(units);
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
    if (dragState$1) return;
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
    if (event.button !== 0 || dragState$1 || event.target.closest('.cc-home-toggle, .cc-home-card button')) return;
    // A finger on the panel scrolls the page, on the arrows it drags.
    if (event.pointerType === 'touch' && !event.target.closest('.cc-home-handle')) return;

    const source = event.currentTarget;
    const { clientX: x, clientY: y } = event;
    const isFromDrawer = source.matches('.cc-home-card');
    dragState$1 = { source, isFromDrawer, key: source.dataset.ccKey, x, y, startX: x, startY: y, order: null };
    source.setPointerCapture?.(event.pointerId);
    source.addEventListener('pointermove', drag);
    source.addEventListener('pointerup', drop);
    source.addEventListener('pointercancel', cancelDrag);
  }

  function drag(event) {
    if (!dragState$1) return;
    dragState$1.x = event.clientX;
    dragState$1.y = event.clientY;
    if (!dragState$1.ghost) {
      if (Math.hypot(dragState$1.x - dragState$1.startX, dragState$1.y - dragState$1.startY) < DRAG_THRESHOLD_PX) return;
      liftCard();
    }
    updateDrag();
  }

  /** The card under the mouse is a copy, the panel itself becomes the marked place where it will land. */
  function liftCard() {
    const { source, isFromDrawer, key, startX, startY } = dragState$1;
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
    Object.assign(dragState$1, {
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
    const { ghost, x, y, grabX, grabY, width, height, items, key } = dragState$1;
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
    dragState$1.items = next;
    dragState$1.order = next.map((item) => item.key);
    animateReflow(applyHomeLayout);
  }

  function isOverDrawer() {
    return dragState$1.y >= document.querySelector('.cc-home-edit-bar').getBoundingClientRect().top;
  }

  function scrollAtEdge() {
    const { y } = dragState$1;
    if (dragState$1.isFromDrawer && isOverDrawer()) return;
    const drawer = document.querySelector(`.${DRAWER_CLASS} .cc-home-edit-bar`);
    const bottom = drawer ? drawer.getBoundingClientRect().top : window.innerHeight;
    const fromBottom = Math.max(0, bottom - y);
    const speed = y < SCROLL_EDGE_PX ? y - SCROLL_EDGE_PX : Math.max(0, SCROLL_EDGE_PX - fromBottom);
    if (!speed) return;
    window.scrollBy(0, speed / 4);
    updateDrag();
  }

  function drop() {
    const { items, startItems, key, isFromDrawer } = dragState$1;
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
    if (!dragState$1) return;
    const isReturned = dragState$1.isFromDrawer && dragState$1.ghost;
    animateReflow(() => {
      endDrag();
      if (isReturned) restoreLastSnapshot();
      else applyHomeLayout();
    });
  }

  function endDrag() {
    if (!dragState$1) return;
    const { source, unit, ghost, scrollTimer } = dragState$1;
    clearInterval(scrollTimer);
    ghost?.remove();
    unit?.classList.remove('is-slot');
    source.classList.remove('is-lifted');
    source.removeEventListener('pointermove', drag);
    source.removeEventListener('pointerup', drop);
    source.removeEventListener('pointercancel', cancelDrag);
    dragState$1 = null;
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
    if (!shown.some(({ kind }) => kind === 'trailers') || isNarrow() || dragState$1) {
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

  /*
   * Pure helpers for the backup of the user's own reviews: reading them from ČSFD pages and comparing
   * them with the stored ones. No storage and no network here.
   */

  const REVIEW_CONTENT_SELECTOR = '[data-film-review-content]';
  const REVIEW_HEADING_REGEX = /recenz[^(]*\(([\d\s]+)\)/i;
  // Icons and stars the script itself adds to links in a review.
  const INJECTED_SELECTOR = '.cc-link-icon, .cc-own-rating-inline, .cc-own-rating';

  const KEPT_TAGS = { STRONG: 'strong', B: 'strong', EM: 'em', I: 'em', U: 'u', S: 's' };

  // Our star injection swaps the hyphens in rated film titles for non-breaking ones (addStars in csfd.js).
  const readText = (node) => node.textContent.replaceAll('\u2011', '-');

  // Quotes stay readable in the CSV export; only what could start a tag or an entity is escaped.
  const escapeText = (text) => text.replace(/[&<>]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[char]);

  /** Rebuilt from a list of allowed tags, never copied, so the result is safe to show as HTML. */
  function serializeNode(node) {
    if (node.nodeType === Node.TEXT_NODE) return escapeText(readText(node));
    if (node.nodeType !== Node.ELEMENT_NODE || node.matches(INJECTED_SELECTOR)) return '';
    if (node.tagName === 'BR') return '\u2028';
    const content = Array.from(node.childNodes, serializeNode).join('');
    if (!content.trim()) return content;
    const tag = KEPT_TAGS[node.tagName];
    if (tag) return `<${tag}>${content}</${tag}>`;
    if (node.tagName !== 'A' || !node.hasAttribute('href')) return content;
    let url;
    try {
      url = new URL(node.getAttribute('href'), location.origin);
    } catch {
      return content;
    }
    return /^https?:$/.test(url.protocol) ? `<a href="${escapeHtml(url.href)}">${content}</a>` : content;
  }

  /** The review with its bold text, italics, links and line breaks; no other markup. */
  function readReviewHtml(contentElement) {
    return Array.from(contentElement?.childNodes || [], serializeNode)
      .join('')
      .replace(/[^\S\u2028]+/g, ' ')
      .replace(/ ?\u2028 ?/g, '<br>')
      .trim();
  }

  /** The formatted review; one stored before the formatting was saved has only its text. */
  function getReviewHtml(review) {
    return review.html ?? escapeText(review.text).replaceAll('\n', '<br>');
  }

  /** For showing a review in our windows, so a link does not leave the page with the table. */
  function openLinksInNewTab(html) {
    return html.replaceAll('<a href=', '<a target="_blank" rel="noopener noreferrer" href=');
  }

  /** Plain text of a review as the user wrote it: line breaks stay, everything else is one space. */
  function readReviewText(contentElement) {
    if (!contentElement) return '';
    const copy = contentElement.cloneNode(true);
    copy.querySelectorAll(INJECTED_SELECTOR).forEach((element) => element.remove());
    copy.querySelectorAll('br').forEach((element) => element.replaceWith('\u2028'));
    return readText(copy)
      .replace(/[^\S\u2028]+/g, ' ')
      .replace(/ ?\u2028 ?/g, '\n')
      .trim();
  }

  function findReviewDate(article) {
    return article.querySelector('time')?.textContent?.trim() || '';
  }

  /** The ids and links shared by every stored review, from a film path like "/film/1-serial/2-season-1/". */
  function createReviewRecord(filmUrl, userSlug) {
    const filmPath = parseFilmPath(filmUrl);
    if (!filmPath) return null;
    const { ids, segments } = filmPath;
    const movieId = ids.at(-1);
    return {
      id: buildRatingRecordId(userSlug, movieId),
      userSlug,
      movieId,
      url: segments.at(-1),
      fullUrl: new URL(`/film/${segments.join('/')}/`, location.origin).toString(),
      parentId: ids.length > 1 ? ids[0] : NaN,
      parentName: segments.length > 1 ? segments[0] : '',
    };
  }

  function parseReviewArticle(article, userSlug) {
    const titleLink = article.querySelector('a.film-title-name');
    const record = createReviewRecord(titleLink?.getAttribute('href'), userSlug);
    const content = article.querySelector(REVIEW_CONTENT_SELECTOR);
    const text = readReviewText(content);
    if (!record || !text) return null;

    const infoValues = Array.from(article.querySelectorAll('.film-title-info .info'), (el) => el.textContent.trim());
    const isYear = (value) => /^\d{4}$/.test(value);
    return {
      ...record,
      name: titleLink.textContent.trim(),
      year: Number.parseInt(infoValues.find(isYear), 10),
      type: normalizeCsfdShowType(infoValues.find((value) => !isYear(value)), 'movie'),
      date: findReviewDate(article),
      text,
      html: readReviewHtml(content),
    };
  }

  /** Reviews on one page of "/uzivatel/123-name/recenze/"; `unreadable` counts those that could not be read. */
  function parseReviewsPage(doc, userSlug) {
    const articles = Array.from(doc.querySelectorAll('article')).filter((article) =>
      article.querySelector(`a.film-title-name`) && article.querySelector(REVIEW_CONTENT_SELECTOR),
    );
    const reviews = articles.map((article) => parseReviewArticle(article, userSlug)).filter(Boolean);
    return { reviews, unreadable: articles.length - reviews.length };
  }

  /** "Recenze (1 844)" → 1844, 0 when the page does not say. */
  function parseTotalReviews(doc) {
    for (const heading of doc.querySelectorAll('h2')) {
      const match = heading.textContent.match(REVIEW_HEADING_REGEX);
      if (match) return Number.parseInt(match[1].replace(/\s+/g, ''), 10) || 0;
    }
    return 0;
  }

  /**
   * The user's own review on a film's review page.
   * @returns {{ status: 'found', text: string, html: string, date: string } | { status: 'none' } | { status: 'unknown' }}
   * `none` only when ČSFD itself offers to write one, so an unfinished page never looks like a deleted review.
   */
  function readOwnReview(doc) {
    const article = doc.querySelector('article.my-review');
    if (article) {
      const content = article.querySelector(REVIEW_CONTENT_SELECTOR);
      const text = readReviewText(content);
      if (!text) return { status: 'unknown' };
      return { status: 'found', text, html: readReviewHtml(content), date: findReviewDate(article) };
    }
    const addButton = doc.querySelector('#review-add-button');
    const offersNewReview = addButton && !/uprav/i.test(addButton.textContent);
    return { status: offersNewReview ? 'none' : 'unknown' };
  }

  // Links to ČSFD itself carry the domain the review was read on.
  const withoutCsfdDomain = (html) => html?.replace(/csfd\.(?:cz|sk)/g, 'csfd');

  function hasReviewChanged(existing, next) {
    return (
      !existing ||
      existing.deleted === true ||
      existing.date !== next.date ||
      withoutCsfdDomain(existing.html) !== withoutCsfdDomain(next.html)
    );
  }

  const TYPE_LABELS = Object.freeze({
    episode: 'Epizoda',
    series: 'Seriál',
    season: 'Série',
    movie: 'Film',
  });

  const csCollator = new Intl.Collator('cs', { sensitivity: 'base' });

  function resolveRecordUrl(record, baseOrigin = globalThis.location?.origin || '') {
    if (record?.fullUrl) return record.fullUrl;
    if (!record?.url) return '';

    try {
      const value = String(record.url);
      if (/^https?:\/\//i.test(value)) return value;
      if (value.startsWith('/')) return new URL(value, baseOrigin).toString();
      return new URL(`/film/${value.replace(/^\/+|\/+$/g, '')}/`, baseOrigin).toString();
    } catch {
      return '';
    }
  }

  function normalizeModalType(rawType) {
    const normalized = normalizeCsfdShowType(rawType, 'movie');
    if (normalized === 'episode') return { key: 'episode', label: TYPE_LABELS.episode };
    if (normalized === 'serial') return { key: 'series', label: TYPE_LABELS.series };
    if (normalized === 'season') return { key: 'season', label: TYPE_LABELS.season };
    return { key: 'movie', label: TYPE_LABELS.movie };
  }

  function formatRatingForModal(ratingValue, isDeleted, isUnrated) {
    if (isUnrated) return { text: '—', bucket: 'none', isOdpad: false };
    if (isDeleted) return { text: 'SMAZÁNO', bucket: 'unknown', isOdpad: false };
    if (!Number.isFinite(ratingValue)) return { text: 'Odpad!', bucket: '0', isOdpad: true };
    if (ratingValue === 0) return { text: 'Odpad!', bucket: '0', isOdpad: true };

    // Filter buckets are ČSFD's half-star steps: "3.5".
    const bucket = String(Math.min(5, Math.max(0.5, Math.round(ratingValue * 2) / 2)));
    return { text: formatRatingStarsText(ratingValue), bucket, isOdpad: false };
  }

  function getRatingSquareClass(ratingValue, isDeleted) {
    if (isDeleted || !Number.isFinite(ratingValue)) return 'is-unknown';
    if (ratingValue === 0) return 'is-0';
    return `is-${Math.min(5, Math.max(1, Math.round(ratingValue)))}`;
  }

  function parseCzechDateToSortableValue(dateStr) {
    if (!dateStr) return 0;
    const match = String(dateStr).match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
    if (!match) return 0;
    const day = Number.parseInt(match[1], 10);
    const month = Number.parseInt(match[2], 10);
    const year = Number.parseInt(match[3], 10);
    return year * 10000 + month * 100 + day;
  }

  function stripDiacritics(text) {
    return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function normalizeRatingsSearchText(text) {
    return stripDiacritics(String(text || '').toLowerCase());
  }

  /** "2982-dvanact-opic" → "dvanact opic": ČSFD builds the slug from the local (Czech or Slovak) title. */
  function slugToSearchText(slug) {
    return normalizeRatingsSearchText(slug).replace(/^\d+-?/, '').replaceAll('-', ' ');
  }

  function buildTypeDisplay(record, { key, label }) {
    const isPartOfSeries = key === 'season' || key === 'episode';
    return isPartOfSeries && record.seriesToken ? `${label} · ${record.seriesToken}` : label;
  }

  /**
   * Rows for the table: every rating with the user's review of the same title, then the reviewed
   * titles without a rating.
   */
  function toModalRows(records, baseOrigin = globalThis.location?.origin || '', reviews = []) {
    if (!Array.isArray(records)) return [];

    const reviewsByMovieId = new Map(reviews.map((review) => [review.movieId, review]));
    const ratedIds = new Set(records.filter((record) => record.deleted !== true).map((record) => record.movieId));
    const unratedReviews = reviews.filter((review) => !ratedIds.has(review.movieId));

    return [...records, ...unratedReviews.map((review) => ({ ...review, date: '', deleted: false }))].map((record, index) => {
      const isUnrated = index >= records.length;
      // A deleted rating leaves the review to its own row, which is not hidden with the deleted ones.
      const review = record.deleted === true ? undefined : reviewsByMovieId.get(record.movieId);
      const normalizedType = normalizeModalType(record.type);
      const typeDisplay = buildTypeDisplay(record, normalizedType);
      const parsedYear = Number.parseInt(record.year, 10);
      const ratingValue = Number.isFinite(record.rating) ? record.rating : NaN;
      const formattedRating = formatRatingForModal(ratingValue, record.deleted === true, isUnrated);

      return {
        name: (record.name || '').trim(),
        url: resolveRecordUrl(record, baseOrigin),
        typeKey: normalizedType.key,
        typeDisplay,
        yearValue: parsedYear,
        ratingText: formattedRating.text,
        ratingBucket: formattedRating.bucket,
        ratingIsOdpad: formattedRating.isOdpad,
        ratingValue,
        ratingSquareClass: getRatingSquareClass(ratingValue, record.deleted === true),
        date: (record.date || '').trim(),
        dateSortValue: parseCzechDateToSortableValue(record.date),
        isComputed: record.computed === true,
        isDeleted: record.deleted === true,
        isUnrated,
        review: review && { html: getReviewHtml(review), date: review.date, isDeleted: review.deleted === true },
        searchText: {
          name: normalizeRatingsSearchText(record.name),
          local: slugToSearchText(record.url),
          parent: slugToSearchText(record.parentName),
          review: normalizeRatingsSearchText(review?.text),
        },
        rawRecord: record,
      };
    });
  }

  function isInScope(row, scope) {
    if (scope === 'deleted') return row.isDeleted;
    if (row.isDeleted) return false;
    if (scope === 'direct') return !row.isComputed && !row.isUnrated;
    if (scope === 'computed') return row.isComputed;
    return true;
  }

  /**
   * Turns the typed text into a row test. Words are matched without diacritics and all of them must
   * be found, each in any of the chosen fields. Text written as /pattern/ is a regular expression.
   * @returns {{ test: (row) => boolean, isInvalid: boolean }}
   */
  function compileSearch(search, fields) {
    const text = String(search || '').trim();
    const pattern = text.match(/^\/(.+)\/i?$/)?.[1];
    if (pattern) {
      try {
        const regex = new RegExp(pattern, 'i');
        const plainRegex = new RegExp(stripDiacritics(pattern), 'i');
        return {
          test: (row) =>
            fields.some((field) => plainRegex.test(row.searchText[field])) ||
            (fields.includes('name') && regex.test(row.name)),
          isInvalid: false,
        };
      } catch {
        return { test: () => true, isInvalid: true };
      }
    }

    // Slugs have no punctuation, so "duna:" also has to match "duna" and "spider-man" "spider man".
    const words = normalizeRatingsSearchText(text)
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => ({ word, plain: word.replace(/[^\p{L}\p{N}]+/gu, ' ').trim() }));
    // A lone dash between words says nothing.
    const required = words.some(({ plain }) => plain) ? words.filter(({ plain }) => plain) : words;
    return {
      test: (row) =>
        required.every(({ word, plain }) =>
          fields.some((field) => {
            const value = row.searchText[field];
            // Only from the start of a word: "E.T." must not match "the thing".
            return value.includes(word) || (plain !== '' && ` ${value}`.includes(` ${plain}`));
          }),
        ),
      isInvalid: false,
    };
  }

  /** Test for a from-to range; either end may be missing and a swapped range still works. */
  function compileRange(from, to, getValue) {
    if (!from && !to) return () => true;
    const [min, max] = from && to && from > to ? [to, from] : [from || -Infinity, to || Infinity];
    return (row) => {
      const value = getValue(row);
      return Number.isFinite(value) && value > 0 && value >= min && value <= max;
    };
  }

  /** "5/3/2024", "05.03.2024", "05032024" or "2024-03-05" (calendar) → 20240305; anything else → 0. */
  function parseDate(text) {
    const iso = text.replace(/^\s*(\d{1,2})(\D+|(?=\d{6}\s*$))(\d{1,2})\D*(\d{4})\s*$/, '$4-$3-$1');
    const [year, month, day] = iso.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    const isReal = year >= 1900 && year <= 9999 && date.getMonth() === month - 1 && date.getDate() === day;
    return isReal ? year * 10000 + month * 100 + day : 0;
  }

  const getReviewKey = (row) => (row.review ? 'with' : 'without');

  /**
   * Filters the rows in one pass (their order is kept) and counts what the filter menus offer. The
   * count next to an option says how many rows it would show with all the other filters applied.
   */
  function filterRatingsRows(
    rows,
    { scope = 'all', search = '', fields = ['name', 'local', 'parent'], types, ratings, reviews, yearFrom, yearTo, dateFrom, dateTo },
  ) {
    const { test: matchesSearch, isInvalid: isSearchInvalid } = compileSearch(search, fields);
    const facets = [
      { counts: {}, getKey: (row) => row.typeKey, test: (row) => !types?.size || types.has(row.typeKey) },
      { counts: {}, getKey: (row) => row.ratingBucket, test: (row) => !ratings?.size || ratings.has(row.ratingBucket) },
      { counts: {}, getKey: getReviewKey, test: (row) => !reviews?.size || reviews.has(getReviewKey(row)) },
      {
        counts: {},
        getKey: (row) => Math.floor(row.yearValue / 10) * 10,
        test: compileRange(yearFrom, yearTo, (row) => row.yearValue),
      },
      {
        counts: {},
        getKey: (row) => Math.floor(row.dateSortValue / 10000),
        test: compileRange(dateFrom, dateTo, (row) => row.dateSortValue),
      },
    ];
    const visible = [];
    let scopeCount = 0;
    let ratingSum = 0;
    let ratedCount = 0;

    for (const row of rows) {
      if (!isInScope(row, scope)) continue;
      scopeCount += 1;
      if (!matchesSearch(row)) continue;

      const failed = facets.filter((facet) => !facet.test(row));
      if (failed.length > 1) continue;
      for (const facet of failed.length ? failed : facets) {
        const key = facet.getKey(row);
        if (key || key === '0') facet.counts[key] = (facet.counts[key] || 0) + 1;
      }
      if (failed.length) continue;
      visible.push(row);
      ratingSum += row.ratingValue || 0;
      if (!row.isUnrated) ratedCount += 1;
    }

    const [typeCounts, ratingCounts, reviewCounts, decadeCounts, ratedYearCounts] = facets.map((facet) => facet.counts);
    return {
      rows: visible,
      scopeCount,
      average: ratedCount && scope !== 'deleted' ? ratingSum / ratedCount : NaN,
      isSearchInvalid,
      typeCounts,
      ratingCounts,
      reviewCounts,
      decadeCounts,
      ratedYearCounts,
    };
  }

  function compareNullableNumbers(left, right, direction) {
    const leftFinite = Number.isFinite(left);
    const rightFinite = Number.isFinite(right);
    if (leftFinite && rightFinite) return (left - right) * direction;
    if (leftFinite) return -1;
    if (rightFinite) return 1;
    return 0;
  }

  function sortRows(rows, sortKey, sortDir) {
    const direction = sortDir === 'desc' ? -1 : 1;
    const sorted = [...rows].sort((a, b) => {
      let result;
      if (sortKey === 'type') result = csCollator.compare(a.typeDisplay, b.typeDisplay) * direction;
      else if (sortKey === 'year') result = compareNullableNumbers(a.yearValue, b.yearValue, direction);
      else if (sortKey === 'rating') result = compareNullableNumbers(a.ratingValue, b.ratingValue, direction);
      else if (sortKey === 'date') result = compareNullableNumbers(a.dateSortValue || NaN, b.dateSortValue || NaN, direction);
      else result = csCollator.compare(a.name, b.name) * direction;

      if (result === 0 && sortKey !== 'name') return csCollator.compare(a.name, b.name);
      return result;
    });

    return sorted;
  }

  function csvEscape(value) {
    return `"${(value != null ? String(value) : '').replace(/"/g, '""')}"`;
  }

  function getCsvStatus(row) {
    if (row.isUnrated) return 'unrated';
    if (row.isDeleted) return 'deleted';
    return row.isComputed ? 'computed' : 'direct';
  }

  function createRatingsCsv(rows) {
    // The review is by far the longest value: it stays the last column, whatever else is added.
    const header = [
      'Název',
      'Typ',
      'Rok',
      'Hodnocení',
      'Datum hodnocení',
      'URL',
      'movieID',
      'Stav',
      'Datum recenze',
      'Recenze',
    ];
    const lines = [header.map(csvEscape).join(',')];

    for (const row of rows) {
      let ratingNum = '';
      if (Number.isFinite(row.ratingValue)) ratingNum = row.ratingValue;
      else if (row.ratingBucket === '0') ratingNum = 0;

      lines.push(
        [
          row.name,
          row.typeDisplay,
          Number.isFinite(row.yearValue) ? row.yearValue : '',
          ratingNum,
          row.date,
          row.rawRecord?.fullUrl || row.url || '',
          row.rawRecord?.movieId || '',
          getCsvStatus(row),
          row.review?.date,
          row.review?.html,
        ]
          .map(csvEscape)
          .join(','),
      );
    }

    return `\uFEFF${lines.join('\r\n')}`;
  }

  /*
   * The card with the whole review shown when the mouse points at a review icon, in the ratings table
   * and by the ratings on the page (review-icons.js). The mouse may move onto the card to scroll it or
   * to use its links.
   */

  const SHOW_DELAY_MS$1 = 150;
  const HIDE_DELAY_MS$1 = 200;
  // This long the mouse may only be crossing the card on its way to an icon under it.
  const CROSSING_MS = 1000;
  const GAP_PX = 6;
  const MAX_HEIGHT_PX = 460;
  const MIN_WIDTH_PX = 280; // Beside the icon the card may be narrower than usual.

  const EDIT_ICON = `
  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <path d="M4 20H8L19 9L15 5L4 16ZM12.5 7.5L16.5 11.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
`;

  /** The rating as stars, the missing ones grey. */
  function buildStarsHtml(row) {
    const missing = row.ratingValue > 0 ? '★'.repeat(5 - Math.ceil(row.ratingValue)) : '';
    return escapeHtml(row.ratingText) + (missing && `<span aria-hidden="true">${missing}</span>`);
  }

  function buildCardHtml(row) {
    const rating = row.isUnrated ? 'Nehodnoceno' : buildStarsHtml(row);
    const ratingClass = row.isComputed || !(row.ratingValue > 0) ? 'is-dark' : '';
    const date = row.review.isDeleted ? `${row.review.date} · na ČSFD už není` : row.review.date;
    const name = escapeHtml(row.name);
    const editLink = row.editUrl
      ? `<a class="cc-rt-review-edit" data-cc-no-preview href="${escapeHtml(row.editUrl)}" title="Upravit recenzi" aria-label="Upravit recenzi">${EDIT_ICON}</a>`
      : '';
    return `
    <div class="cc-rt-review-head">
      <span class="cc-rt-review-film">
        <strong>${row.reviewUrl ? `<a href="${escapeHtml(row.reviewUrl)}">${name}</a>` : name}</strong>
        ${row.isRatingHidden ? '' : `<span class="cc-rt-review-rating ${ratingClass}">${rating}</span>`}
      </span>
      <span>${escapeHtml(date)}${editLink}</span>
    </div>
    <div class="cc-review-text">${openLinksInNewTab(row.review.html)}</div>`;
  }

  /**
   * @param {Element} container where the card is put
   * @param {EventTarget} area element with the icons
   * @param {string} iconSelector
   * @param {(icon: HTMLElement) => Element} [getBesideElement] the card opens beside this element, by default the icon,
   *   so the icons in other rows stay free; below only without room there
   * @param {(icon: HTMLElement) => object | undefined} getRow row of the ratings table for the icon
   */
  function attachReviewCard({ container, area, iconSelector, getBesideElement = (icon) => icon, getRow }) {
    const card = document.createElement('div');
    card.className = 'cc-rt-review-card';
    card.hidden = true;
    container.append(card);

    let timer = null;
    // The icon whose card is open, and the one whose card is about to open.
    let shownButton = null;
    let waitingButton = null;

    /** @returns {boolean} whether a card was open */
    const hide = () => {
      clearTimeout(timer);
      const wasOpen = !card.hidden;
      card.hidden = true;
      shownButton = null;
      waitingButton = null;
      return wasOpen;
    };

    /** @returns {boolean} false without room on either side */
    const placeBeside = (button) => {
      const icon = button.getBoundingClientRect();
      const right = getBesideElement(button).getBoundingClientRect().right + GAP_PX;
      const left = icon.left - GAP_PX - card.offsetWidth;
      const roomRight = innerWidth - right - GAP_PX;
      const fitsRight = roomRight >= Math.min(MIN_WIDTH_PX, card.offsetWidth);
      // On the left it would cover the stars, unless they come after the icon.
      if (!fitsRight && (left < GAP_PX || button.previousElementSibling)) return false;
      if (fitsRight && roomRight < card.offsetWidth) card.style.width = `${roomRight}px`;
      card.style.maxHeight = `${Math.min(MAX_HEIGHT_PX, innerHeight - 2 * GAP_PX)}px`;
      card.style.left = `${fitsRight ? right : left}px`;
      const lowestTop = innerHeight - GAP_PX - card.offsetHeight;
      card.style.top = `${Math.max(GAP_PX, Math.min(icon.top - GAP_PX, lowestTop))}px`;
      return true;
    };

    const show = (button) => {
      waitingButton = null;
      const row = button.isConnected ? getRow(button) : undefined;
      if (!row?.review) return;
      shownButton = button;
      card.innerHTML = buildCardHtml(row);
      applyReviewTextLinkIcons(card);
      card.hidden = false;

      card.scrollTop = 0;
      card.style.width = '';
      if (placeBeside(button)) return;

      // Below the icon, or above it when there is more room.
      const icon = button.getBoundingClientRect();
      const spaceBelow = innerHeight - icon.bottom - 2 * GAP_PX;
      const spaceAbove = icon.top - 2 * GAP_PX;
      card.style.maxHeight = `${MAX_HEIGHT_PX}px`;
      const isBelow = card.offsetHeight <= spaceBelow || spaceBelow >= spaceAbove;
      card.style.maxHeight = `${Math.min(MAX_HEIGHT_PX, isBelow ? spaceBelow : spaceAbove)}px`;
      card.style.top = `${isBelow ? icon.bottom + GAP_PX : icon.top - GAP_PX - card.offsetHeight}px`;
      card.style.left = `${Math.max(GAP_PX, Math.min(icon.left, innerWidth - card.offsetWidth - GAP_PX))}px`;
    };

    // Not "pointerover": that also comes to a resting mouse when the detail closes or the rows scroll under it.
    area.addEventListener('pointermove', (event) => {
      const button = event.target.closest?.(iconSelector);
      if (!button || event.pointerType !== 'mouse') return;
      if (button === waitingButton) return;
      clearTimeout(timer);
      waitingButton = null;
      if (button === shownButton) return;
      waitingButton = button;
      timer = setTimeout(() => show(button), SHOW_DELAY_MS$1);
    });
    const hideSoon = () => {
      clearTimeout(timer);
      waitingButton = null;
      // Nothing to wait for before the card opens; coming back starts over.
      if (card.hidden) hide();
      else timer = setTimeout(hide, HIDE_DELAY_MS$1);
    };
    area.addEventListener('pointerout', (event) => {
      const button = event.target.closest?.(iconSelector);
      // Also fires between the button and the picture inside it, which is not leaving.
      if (button && !button.contains(event.relatedTarget)) hideSoon();
    });
    let enteredAt = 0;
    card.addEventListener('pointerenter', () => {
      clearTimeout(timer);
      enteredAt = Date.now();
    });
    // The card may cover the icon the mouse is heading for: resting over that icon opens its card.
    card.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse') return;
      const covered =
        Date.now() - enteredAt < CROSSING_MS
          ? document
              .elementsFromPoint?.(event.clientX, event.clientY)
              .map((element) => element.closest(iconSelector))
              .find((icon) => icon && icon !== shownButton && area.contains(icon))
          : null;
      if (covered && covered === waitingButton) return;
      clearTimeout(timer);
      waitingButton = covered || null;
      if (covered) timer = setTimeout(() => show(covered), SHOW_DELAY_MS$1);
    });
    // A finger "leaves" after every tap and scroll.
    card.addEventListener('pointerleave', (event) => {
      if (event.pointerType !== 'mouse') return;
      // The card of a covered icon has just opened beside the resting mouse.
      if (shownButton?.contains(event.relatedTarget)) clearTimeout(timer);
      else hideSoon();
    });

    return {
      card,
      hide,
      /** For a click or a tap: opens right away. */
      showNow: (button) => {
        hide();
        show(button);
      },
      /** For scrolling: a card that is just about to open under a resting mouse still opens. */
      hideShown: () => {
        if (!card.hidden) hide();
      },
    };
  }

  const ALL_RATINGS_FETCH_DELAY_MIN_MS = 50;
  const ALL_RATINGS_FETCH_DELAY_MAX_MS = 500;
  const COMPUTED_REQUEST_DELAY_MIN_MS = 250;
  const COMPUTED_REQUEST_DELAY_MAX_MS = 550;
  const LOADER_STATE_STORAGE_KEY = 'cc_ratings_loader_state_v1';
  // Before 0.10.7 half stars were stored rounded (3.5 as 3), and a normal load stops at the first
  // unchanged page. Until one load has read every page with the half-star parser, sweep to the end.
  const HALF_STAR_RESWEEP_DONE_KEY = 'cc_half_star_resweep_done';
  const COMPUTED_LOADER_STATE_STORAGE_KEY = 'cc_computed_loader_state_v1';

  const loaderController = {
    isRunning: false,
    stopRequested: false,
  };

  /** Run by reviews-loader.js; here because only one load may run at a time. */
  const reviewsLoaderController = {
    isRunning: false,
    stopRequested: false,
  };

  const computedLoaderController = {
    isRunning: false,
    pauseRequested: false,
    pauseReason: 'manual',
  };

  const isAnyLoadRunning = () =>
    loaderController.isRunning || computedLoaderController.isRunning || reviewsLoaderController.isRunning;

  /**
   * Returns a random inclusive delay between the provided bounds.
   * @param {number} minMs
   * @param {number} maxMs
   * @returns {number}
   */
  function randomDelay(minMs, maxMs) {
    return Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
  }

  /** Delay used before each full ratings page fetch. */
  function getAllRatingsFetchDelayMs() {
    return randomDelay(ALL_RATINGS_FETCH_DELAY_MIN_MS, ALL_RATINGS_FETCH_DELAY_MAX_MS);
  }

  /** Delay used between computed ratings fetches. */
  function getComputedRequestDelayMs() {
    return randomDelay(COMPUTED_REQUEST_DELAY_MIN_MS, COMPUTED_REQUEST_DELAY_MAX_MS);
  }

  function normalizeProfilePath(profileHref) {
    if (!profileHref) {
      return undefined;
    }

    const url = new URL(profileHref, location.origin);
    return url.pathname;
  }

  function getCurrentProfilePath() {
    const profileEl = getProfileLinkElement();
    if (!profileEl) {
      return undefined;
    }
    return normalizeProfilePath(profileEl.getAttribute('href'));
  }

  function getRatingsSegment() {
    return getCsfdPathSegment('ratings');
  }

  function extractUserSlugFromProfilePath(profilePath) {
    return extractUserSlug(profilePath);
  }

  function buildRatingsPageUrl(profilePath, pageNumber = 1) {
    return buildRatingsPageUrlWithMode(profilePath, pageNumber, 'path');
  }

  // The header profile link is "/uzivatel/123-name/" or "/uzivatel/123-name/prehled/"; the ratings
  // list always lives at "/uzivatel/123-name/hodnoceni/".
  const USER_PROFILE_BASE_REGEX = /^(\/uzivatel\/\d+-[^/]+)(?:\/|$)/i;

  /** `ratingsSegment` is the list in the profile: ratings, or reviews for the review backup. */
  function buildRatingsPageUrlWithMode(
    profilePath,
    pageNumber = 1,
    mode = 'path',
    ratingsSegment = getRatingsSegment(),
  ) {
    const profileBase = profilePath.match(USER_PROFILE_BASE_REGEX)?.[1];
    const overviewSegments = getCsfdPathSegmentPattern('overview');
    const basePath = profileBase
      ? `${profileBase}/${ratingsSegment}/`
      : profilePath.replace(new RegExp(`\/(${overviewSegments})\/?$`, 'i'), `/${ratingsSegment}/`);
    const normalizedBasePath = basePath.endsWith('/') ? basePath : `${basePath}/`;

    if (pageNumber <= 1) {
      return new URL(normalizedBasePath, location.origin).toString();
    }

    if (mode === 'query') {
      const url = new URL(normalizedBasePath, location.origin);
      url.searchParams.set('page', String(pageNumber));
      return url.toString();
    }

    return new URL(`${normalizedBasePath}strana-${pageNumber}/`, location.origin).toString();
  }

  /**
   * Fetches a ratings page and parses it into a document.
   * @param {string} url
   * @param {{ delayMs?: number }} [options]
   */
  async function fetchRatingsPageDocument(url, options = {}) {
    const parsedDelayMs = Number(options.delayMs ?? 0);
    const delayMs = Number.isFinite(parsedDelayMs) && parsedDelayMs > 0 ? parsedDelayMs : 0;
    if (delayMs > 0) {
      await delay(delayMs);
    }

    const response = await fetch(url, { credentials: 'include' }).catch((error) => {
      console.error('[CC] Request to ČSFD failed:', error);
      throw new Error('ČSFD neodpovídá, zkuste to za chvíli');
    });

    if (!response.ok) {
      throw new Error(`ČSFD vrátilo chybu ${response.status}, zkuste to za chvíli`);
    }

    const html = await response.text();
    const parser = new DOMParser();
    return parser.parseFromString(html, 'text/html');
  }

  /**
   * Reads the user's total ratings count from a ČSFD ratings page, e.g. "Hodnocení (2 448)".
   * The page has other headings first ("Upozornění", "Fanklub (62)"), so match the ratings heading by text.
   */
  function parseTotalRatingsFromDocument(doc) {
    const heading = Array.from(doc.querySelectorAll('h2, h3'))
      .map((element) => String(element.textContent || '').replace(/\u00a0/g, ' '))
      .find((text) => /hodnocen|hodnoten/i.test(text) && /\(\s*[\d\s]+\)/.test(text));
    const match = heading?.match(/\(([\d\s]+)\)/);
    const parsed = match ? Number.parseInt(match[1].replace(/\s+/g, ''), 10) : NaN;
    return Number.isFinite(parsed) ? parsed : 0;
  }

  function parseMaxPaginationPageFromDocument(doc) {
    const pageLinks = Array.from(doc.querySelectorAll('a[href*="strana-"], a[href*="?page="], a[href*="&page="]'));
    const pageNumbers = pageLinks
      .map((link) => {
        const href = link.getAttribute('href') || '';
        const match = href.match(/(?:strana-|[?&]page=)(\d+)/);
        return match ? Number.parseInt(match[1], 10) : NaN;
      })
      .filter((value) => !Number.isNaN(value));

    if (pageNumbers.length > 0) {
      return Math.max(...pageNumbers);
    }

    const totalRatings = parseTotalRatingsFromDocument(doc);
    return totalRatings > 0 ? Math.ceil(totalRatings / NUM_RATINGS_PER_PAGE) : 1;
  }

  function detectPaginationModeFromDocument(doc) {
    const queryPaginationLink = doc.querySelector('a[href*="?page="], a[href*="&page="]');
    return queryPaginationLink ? 'query' : 'path';
  }

  function normalizeType(rawType) {
    return normalizeCsfdShowType(rawType, 'movie');
  }

  function parseIdsFromUrl(relativeUrl) {
    const filmPath = parseFilmPath(relativeUrl);
    if (filmPath) {
      const { ids, segments } = filmPath;
      return {
        id: ids[ids.length - 1],
        parentId: ids.length > 1 ? ids[0] : NaN,
        parentName: ids.length > 1 ? segments[0] : '',
      };
    }

    const matches = Array.from((relativeUrl || '').matchAll(/\/(\d+)-/g)).map((match) => Number.parseInt(match[1], 10));

    if (matches.length === 0) {
      return { id: NaN, parentId: NaN, parentName: '' };
    }

    const id = matches[matches.length - 1];
    const parentId = matches.length > 1 ? matches[0] : NaN;
    const parts = (relativeUrl || '').split('/').filter(Boolean);
    const parentName = matches.length > 1 ? parts[1] || '' : '';

    return { id, parentId, parentName };
  }

  /**
   * Parses a single rating row from the user's ratings table and extracts all relevant information into a structured record.
   * Examples of rating rows:
   * - Übel Blatt - Durch Bruch (Break Through)2025epizoda (E01)		11.01.2025
   * - Stargate SG-1 - Bloodlines1997epizoda (S01E11)		26.02.2026
   * - Stranger Things - Season 52025série (S05)		20.02.2026
   * - May I Ask for One Final Thing?2025seriál		20.12.2025
   * @param {*} row The table row element containing the rating information.
   * @param {*} origin The origin URL to resolve relative links against.
   * @returns {Object|undefined} Structured rating record or undefined if parsing fails.
   */
  function parseRatingRow(row, origin) {
    const titleLink = row.querySelector('td.name a.film-title-name');
    if (!titleLink) {
      return undefined;
    }

    const relativeUrl = titleLink.getAttribute('href') || '';
    const name = titleLink.textContent?.trim() || '';
    const infoValues = Array.from(row.querySelectorAll('.film-title-info .info')).map((el) => el.textContent.trim());
    const yearValue = infoValues.find((value) => /^\d{4}$/.test(value));
    const rawType = infoValues.find((value) => !/^\d{4}$/.test(value));
    const tokenMatch = infoValues.find((value) => /^\((S\d{1,2}E\d{1,2}|S\d{1,2}|E\d{1,2})\)$/i.test(value));

    let seriesToken = tokenMatch ? tokenMatch.replace(/[()]/g, '') : '';

    // If no explicit series token is found in the info values, attempt to extract it from the name using common patterns
    if (!seriesToken) {
      const nameParent = name.match(/\((S\d{1,2}E\d{1,2}|S\d{1,2}|E\d{1,2})\)/i);
      if (nameParent) {
        seriesToken = nameParent[0].replace(/[()]/g, '');
      } else {
        const nameSeason = name.match(/S(\d{1,2})E(\d{1,2})/i);
        if (nameSeason) {
          seriesToken = `S${nameSeason[1].padStart(2, '0')}E${nameSeason[2].padStart(2, '0')}`;
        } else {
          const nameEpisode = name.match(/Episode\s*(\d{1,3})/i);
          if (nameEpisode) {
            seriesToken = `E${nameEpisode[1].padStart(2, '0')}`;
          } else {
            const nameSeason = name.match(/Season\s*(\d{1,2})/i);
            if (nameSeason) {
              seriesToken = `S${nameSeason[1].padStart(2, '0')}`;
            }
          }
        }
      }
    }

    const starRatingWrapper = row.querySelector('td.star-rating-only .star-rating');
    const starEl = starRatingWrapper?.querySelector('.stars');
    const computed = starRatingWrapper?.classList.contains('computed') || false;
    const computedFromText =
      row.querySelector('td.star-rating-only [title*="spočten" i]')?.getAttribute('title') ||
      row.querySelector('td.star-rating-only [title*="spocten" i]')?.getAttribute('title') ||
      '';
    const computedCountMatch = computedFromText.match(/(\d+)/);
    const computedCount = computedCountMatch ? Number.parseInt(computedCountMatch[1], 10) : NaN;
    const dateText = row.querySelector('td.date-only')?.textContent?.trim() || '';
    const { id, parentId, parentName } = parseIdsFromUrl(relativeUrl);

    const slugParts = relativeUrl.split('/').filter(Boolean);
    const urlSlug = slugParts[slugParts.length - 1] || '';

    return {
      id,
      url: urlSlug,
      fullUrl: new URL(relativeUrl, origin).toString(),
      name,
      year: yearValue ? Number.parseInt(yearValue, 10) : NaN,
      type: normalizeType(rawType),
      rating: parseRatingFromStars(starEl),
      date: dateText,
      parentId,
      parentName,
      computed,
      computedCount,
      computedFromText,
      seriesToken,
      lastUpdate: new Date().toISOString(),
    };
  }

  function parseRatingsFromDocument(doc, origin) {
    const rows = Array.from(doc.querySelectorAll('table tr'));
    return rows.map((row) => parseRatingRow(row, origin)).filter(Boolean);
  }

  function getStoreNameForUser() {
    return RATINGS_STORE_NAME;
  }

  function buildStorageRecordId(userSlug, movieId) {
    return buildRatingRecordId(userSlug, movieId);
  }

  function toStorageRecord(record, userSlug) {
    const movieId = record.id;

    return {
      ...record,
      movieId,
      userSlug,
      id: buildStorageRecordId(userSlug, movieId),
    };
  }

  function createRecordFingerprint(record) {
    const computedCount = Number.isFinite(record?.computedCount) ? String(record.computedCount) : '';
    const token = record?.seriesToken || '';
    return [
      Number.isFinite(record?.rating) ? String(record.rating) : '',
      record?.date || '',
      record?.computed === true ? '1' : '0',
      computedCount,
      record?.computedFromText || '',
      token,
    ].join('|');
  }

  function countsAsDirect(record) {
    return record && record.computed !== true && record.deleted !== true ? 1 : 0;
  }

  function hasRecordChanged(existingRecord, nextRecord) {
    if (!existingRecord) {
      return true;
    }

    return createRecordFingerprint(existingRecord) !== createRecordFingerprint(nextRecord);
  }

  /**
   * The sweep may stop once the local count matches ČSFD. With more local ratings than ČSFD
   * reports it never matches, so the sweep runs to the last page and resolves deletions.
   */
  function isSweepInSync({ totalRatings, directRatingsCount }) {
    return totalRatings > 0 && directRatingsCount === totalRatings;
  }

  /**
   * How many ratings ČSFD may count in its total without listing them. Some accounts have a total
   * that stays a few above the rows the list really shows (31 015 counted, 31 014 listed), so the
   * count never matches and every load used to walk all pages.
   */
  const SWEEP_UNLISTED_TOLERANCE = 10;

  /**
   * Stop early when a whole page brought nothing new and only a handful of ratings are still
   * "missing": the list is newest first, so an unchanged page means everything older is already
   * stored. More local than ČSFD (deletions) or a bigger gap (an earlier sweep was stopped) keep going.
   */
  function isSweepCaughtUp({ totalRatings, directRatingsCount, pageUnchanged }) {
    const missing = totalRatings - directRatingsCount;
    return pageUnchanged === true && totalRatings > 0 && missing > 0 && missing <= SWEEP_UNLISTED_TOLERANCE;
  }

  const PROGRESS_ICONS = {
    done: 'M5 13l4.5 4.5L19 7',
    stopped: 'M8 8h8v8H8z',
    error: 'M12 6v7M12 17.5v.01',
  };

  /** `status` (done / stopped / error) ends the progress: an icon and a sentence instead of the bar. */
  function updateProgressUI(progress, state) {
    const container = progress.container;
    const section = progress.section;
    const label = progress.label;
    const count = progress.count;
    const bar = progress.bar;

    if (section) {
      section.hidden = false;
    }
    container.hidden = false;
    label.textContent = state.label;
    label.title = state.detail || state.label;
    container.dataset.status = state.status || 'running';
    container.querySelector('.cc-ratings-progress-icon path')?.setAttribute('d', PROGRESS_ICONS[state.status] || '');
    if (state.status) return;
    count.textContent = `${state.current} / ${state.total}`;
    const pct = state.total > 0 ? Math.round((state.current / state.total) * 100) : 0;
    bar.style.width = `${pct}%`;
  }

  function getButtonLabelElement(button) {
    return button?.querySelector('span:last-child') || button;
  }

  function setLoadButtonMode(button, mode) {
    if (!button) return;

    const labelEl = getButtonLabelElement(button);
    if (mode === 'running') {
      button.disabled = false;
      labelEl.textContent = 'Zastavit';
      return;
    }

    if (mode === 'stopping') {
      button.disabled = true;
      labelEl.textContent = 'Čekejte…';
      return;
    }

    button.disabled = false;
    labelEl.textContent = 'Hodnocení';
  }

  /** One load at a time: the other load buttons wait. */
  function setOtherLoadButtonsDisabled(activeButton, isDisabled) {
    activeButton.parentElement.querySelectorAll('[id^="cc-load-"]').forEach((button) => {
      if (button !== activeButton) button.disabled = isDisabled;
    });
  }

  // Ratings loads are no longer resumable; drop state left behind by older versions.
  function clearLegacyLoaderState() {
    localStorage.removeItem(LOADER_STATE_STORAGE_KEY);
  }

  function getPersistedComputedLoaderState() {
    try {
      const raw = localStorage.getItem(COMPUTED_LOADER_STATE_STORAGE_KEY);
      if (!raw) {
        return undefined;
      }
      const parsed = JSON.parse(raw);
      return typeof parsed === 'object' && parsed ? parsed : undefined;
    } catch {
      return undefined;
    }
  }

  function setPersistedComputedLoaderState(state) {
    trySetItem(
      COMPUTED_LOADER_STATE_STORAGE_KEY,
      JSON.stringify({
        ...state,
        updatedAt: new Date().toISOString(),
      }),
    );
  }

  function clearPersistedComputedLoaderState() {
    localStorage.removeItem(COMPUTED_LOADER_STATE_STORAGE_KEY);
  }

  function isStateForCurrentUser(state, userSlug) {
    if (!state || !userSlug) {
      return false;
    }

    return state.userSlug === userSlug;
  }

  function parseCurrentUserRatingFromDocument(doc) {
    const currentUserNode = doc.querySelector('.others-rating .current-user-rating') || doc.querySelector('.my-rating');
    if (!currentUserNode) {
      return undefined;
    }

    const starRatingNode =
      currentUserNode.querySelector('.star-rating') || currentUserNode.querySelector('.stars-rating');
    const starsEl = starRatingNode?.querySelector('.stars');
    const rating = parseRatingFromStars(starsEl);

    if (!Number.isFinite(rating)) {
      return undefined;
    }

    const titleWithComputed =
      currentUserNode.querySelector('[title*="spočten" i]')?.getAttribute('title') ||
      currentUserNode.querySelector('[title*="spocten" i]')?.getAttribute('title') ||
      '';

    const computedByClass =
      starRatingNode?.classList.contains('computed') ||
      currentUserNode.querySelector('.star.active.computed, .star.computed') !== null;

    const computed = computedByClass || titleWithComputed.length > 0;
    const computedCountMatch = titleWithComputed.match(/(\d+)/);
    const computedCount = computedCountMatch ? Number.parseInt(computedCountMatch[1], 10) : NaN;

    return {
      rating,
      computed,
      computedCount,
      computedFromText: titleWithComputed,
    };
  }

  function parsePageName(doc) {
    const titleEl = doc.querySelector('.film-header h1');
    return titleEl?.textContent?.replace(/\s+/g, ' ').trim() || '';
  }

  function parsePageYear(doc) {
    const originText = doc.querySelector('.film-info-content .origin')?.textContent || '';
    const yearMatch = originText.match(/\b(19|20)\d{2}\b/);
    return yearMatch ? Number.parseInt(yearMatch[0], 10) : NaN;
  }

  function parsePageType(doc) {
    const typeText = doc.querySelector('.film-header .type')?.textContent?.toLowerCase() || '';
    return normalizeCsfdShowType(typeText, 'movie');
  }

  function parsePageDate(doc) {
    const title =
      doc.querySelector('.my-rating .stars-rating')?.getAttribute('title') ||
      doc.querySelector('.others-rating .current-user-rating [title*="Vloženo" i]')?.getAttribute('title') ||
      '';
    const match = title.match(/(\d{1,2}\.\d{1,2}\.\d{4})/);
    return match ? match[1] : '';
  }

  function buildParentFullUrl(parentSlug) {
    return new URL(`/film/${parentSlug}/`, location.origin).toString();
  }

  function buildParentReviewsUrl(parentSlug) {
    return new URL(`/film/${parentSlug}/${getCsfdPathSegment('reviews')}/`, location.origin).toString();
  }

  function toComputedParentRecord({ userSlug, parentId, parentSlug, existingRecord, parsedRating, doc }) {
    const nowIso = new Date().toISOString();

    return {
      ...(existingRecord || {}),
      id: buildStorageRecordId(userSlug, parentId),
      userSlug,
      movieId: parentId,
      url: parentSlug,
      fullUrl: buildParentFullUrl(parentSlug),
      name: parsePageName(doc) || existingRecord?.name || '',
      year: parsePageYear(doc),
      type: parsePageType(doc),
      rating: parsedRating.rating,
      date: parsePageDate(doc) || existingRecord?.date || '',
      parentId: Number.NaN,
      parentName: '',
      computed: parsedRating.computed,
      computedCount: parsedRating.computedCount,
      computedFromText: parsedRating.computedFromText,
      lastUpdate: nowIso,
    };
  }

  async function loadComputedParentRatingsForCurrentUser({
    onProgress = () => {},
    resumeState = undefined,
    shouldPause = () => false,
  } = {}) {
    const profilePath = getCurrentProfilePath();
    if (!profilePath) {
      throw new Error('Profil uživatele nebyl nalezen.');
    }

    const userSlug = extractUserSlugFromProfilePath(profilePath);
    if (!userSlug) {
      throw new Error('Nepodařilo se přečíst ID uživatele z profilu.');
    }

    const allRecords = await getAllFromIndexedDB(INDEXED_DB_NAME, RATINGS_STORE_NAME);
    const reconciledRecords = reconcileUserRatingRecords(allRecords, userSlug);
    if (reconciledRecords.hasChanges) {
      await saveToIndexedDB(INDEXED_DB_NAME, RATINGS_STORE_NAME, reconciledRecords.normalizedRecords);
      await Promise.all(
        reconciledRecords.staleRecordIds.map((recordId) =>
          deleteItemFromIndexedDB(INDEXED_DB_NAME, RATINGS_STORE_NAME, recordId),
        ),
      );
    }
    const userRecords = reconciledRecords.normalizedRecords;

    let parentCandidatesCount = 0;
    let unresolvedParents = [];
    let startIndex = 0;
    let processed = 0;
    let saved = 0;
    let skippedNonComputed = 0;

    const recordsByMovieId = new Map();

    for (const record of userRecords) {
      const existing = recordsByMovieId.get(record.movieId);
      if (!existing) {
        recordsByMovieId.set(record.movieId, record);
      } else if (existing?.computed === true && record?.computed !== true) {
        recordsByMovieId.set(record.movieId, record);
      }

      if (record.computed === true && !record.computedFromText) {
        record.computedFromText = 'spocten';
      }
    }

    if (
      resumeState &&
      isStateForCurrentUser(resumeState, userSlug) &&
      Array.isArray(resumeState.unresolvedParents) &&
      resumeState.unresolvedParents.length > 0
    ) {
      unresolvedParents = resumeState.unresolvedParents;
      parentCandidatesCount = Number.parseInt(resumeState.parentCandidatesCount || `${unresolvedParents.length}`, 10);
      startIndex = Math.max(0, Number.parseInt(resumeState.nextIndex || '0', 10));
      processed = Math.max(0, Number.parseInt(resumeState.processed || '0', 10));
      saved = Math.max(0, Number.parseInt(resumeState.saved || '0', 10));
      skippedNonComputed = Math.max(0, Number.parseInt(resumeState.skippedNonComputed || '0', 10));
    } else {
      const parentCandidatesMap = new Map();
      for (const record of userRecords) {
        if (Number.isFinite(record.parentId) && typeof record.parentName === 'string' && record.parentName.length > 0) {
          parentCandidatesMap.set(record.parentId, record.parentName);
        }
      }

      const parentCandidates = Array.from(parentCandidatesMap.entries()).map(([parentId, parentSlug]) => ({
        parentId,
        parentSlug,
      }));
      parentCandidatesCount = parentCandidates.length;

      unresolvedParents = parentCandidates.filter(({ parentId }) => {
        const existingParent = recordsByMovieId.get(parentId);
        return !existingParent || existingParent.computed === true;
      });
    }

    setPersistedComputedLoaderState({
      status: 'running',
      userSlug,
      profilePath,
      parentCandidatesCount,
      unresolvedParents,
      nextIndex: startIndex,
      processed,
      saved,
      skippedNonComputed,
    });

    onProgress({
      stage: 'prepare',
      current: Math.min(startIndex, unresolvedParents.length),
      total: unresolvedParents.length || 1,
      message: `Kandidáti parent položek: ${parentCandidatesCount}, k dopočtu: ${unresolvedParents.length}`,
    });

    for (let index = startIndex; index < unresolvedParents.length; index++) {
      if (shouldPause()) {
        setPersistedComputedLoaderState({
          status: 'paused',
          pauseReason: computedLoaderController.pauseReason || 'manual',
          userSlug,
          profilePath,
          parentCandidatesCount,
          unresolvedParents,
          nextIndex: index,
          processed,
          saved,
          skippedNonComputed,
        });

        return {
          userSlug,
          candidates: parentCandidatesCount,
          unresolved: unresolvedParents.length,
          processed,
          saved,
          skippedNonComputed,
          paused: true,
          nextIndex: index,
        };
      }

      const { parentId, parentSlug } = unresolvedParents[index];
      processed = index + 1;

      const existingRecord = recordsByMovieId.get(parentId);
      const reviewsUrl = buildParentReviewsUrl(parentSlug);
      // Computed ratings keep the legacy pause at the end of each loop iteration so pause/resume stays responsive.
      const doc = await fetchRatingsPageDocument(reviewsUrl);
      const parsedRating = parseCurrentUserRatingFromDocument(doc);

      if (!parsedRating) {
        onProgress({
          stage: 'fetch',
          current: processed,
          total: unresolvedParents.length || 1,
          message: `Stránka ${processed}/${unresolvedParents.length}: bez uživatelského hodnocení (${parentSlug})`,
        });

        setPersistedComputedLoaderState({
          status: 'running',
          userSlug,
          profilePath,
          parentCandidatesCount,
          unresolvedParents,
          nextIndex: index + 1,
          processed,
          saved,
          skippedNonComputed,
        });
        continue;
      }

      if (!parsedRating.computed) {
        skippedNonComputed += 1;
        onProgress({
          stage: 'fetch',
          current: processed,
          total: unresolvedParents.length || 1,
          message: `Přeskakuji ne-spočtené hodnocení (${processed}/${unresolvedParents.length})`,
        });

        setPersistedComputedLoaderState({
          status: 'running',
          userSlug,
          profilePath,
          parentCandidatesCount,
          unresolvedParents,
          nextIndex: index + 1,
          processed,
          saved,
          skippedNonComputed,
        });
        continue;
      }

      const record = toComputedParentRecord({
        userSlug,
        parentId,
        parentSlug,
        existingRecord,
        parsedRating,
        doc,
      });

      await saveToIndexedDB(INDEXED_DB_NAME, RATINGS_STORE_NAME, record);
      recordsByMovieId.set(parentId, record);
      saved += 1;

      setPersistedComputedLoaderState({
        status: 'running',
        userSlug,
        profilePath,
        parentCandidatesCount,
        unresolvedParents,
        nextIndex: index + 1,
        processed,
        saved,
        skippedNonComputed,
      });

      onProgress({
        stage: 'fetch',
        current: processed,
        total: unresolvedParents.length || 1,
        message: `Dopočítávám ${processed}/${unresolvedParents.length}… (${saved} spočtených uloženo)`,
      });

      if (index < unresolvedParents.length - 1) {
        await delay(getComputedRequestDelayMs());
      }
    }

    return {
      userSlug,
      candidates: parentCandidatesCount,
      unresolved: unresolvedParents.length,
      processed,
      saved,
      skippedNonComputed,
      paused: false,
      nextIndex: unresolvedParents.length,
    };
  }

  /**
   * One sweep over the user's ČSFD ratings, newest page first. Ends when:
   * - 'in-sync': the local count matches ČSFD (unless `sweepToEnd`),
   * - 'caught-up': a page brought nothing new and ČSFD counts only a few more than are stored
   *   (see `isSweepCaughtUp`, unless `sweepToEnd`),
   * - 'stopped': the user pressed Stop (everything loaded so far is kept),
   * - 'completed': the last page was read; only then are ratings missing on ČSFD marked deleted.
   */
  async function loadRatingsForCurrentUser(onProgress = () => {}, { sweepToEnd = false, shouldStop = () => false } = {}) {
    const profilePath = getCurrentProfilePath();
    if (!profilePath) {
      throw new Error('Profil uživatele nebyl nalezen.');
    }

    const userSlug = extractUserSlugFromProfilePath(profilePath);
    if (!userSlug) {
      throw new Error('Nepodařilo se přečíst ID uživatele z profilu.');
    }

    const firstPageUrl = buildRatingsPageUrl(profilePath, 1);
    const firstDoc = await fetchRatingsPageDocument(firstPageUrl);
    const totalRatings = parseTotalRatingsFromDocument(firstDoc);
    // A ratings page with rows but no readable total means ČSFD markup changed: say so instead
    // of silently skipping auto-stop and deletion handling.
    const totalMissing = totalRatings === 0 && parseRatingsFromDocument(firstDoc, location.origin).length > 0;
    if (totalMissing) {
      console.warn('[CC] Could not read the ratings total from', firstPageUrl);
    }
    const totalPages = Math.max(1, parseMaxPaginationPageFromDocument(firstDoc));
    const paginationMode = detectPaginationModeFromDocument(firstDoc);

    const allExistingRecords = await getAllFromIndexedDB(INDEXED_DB_NAME, RATINGS_STORE_NAME);
    const reconciledRecords = reconcileUserRatingRecords(allExistingRecords, userSlug);
    if (reconciledRecords.hasChanges) {
      await saveToIndexedDB(INDEXED_DB_NAME, RATINGS_STORE_NAME, reconciledRecords.normalizedRecords);
      await Promise.all(
        reconciledRecords.staleRecordIds.map((recordId) =>
          deleteItemFromIndexedDB(INDEXED_DB_NAME, RATINGS_STORE_NAME, recordId),
        ),
      );
    }
    const existingRecordsById = new Map(reconciledRecords.normalizedRecords.map((record) => [record.id, record]));
    let directRatingsCount = reconciledRecords.normalizedRecords.filter(
      (record) => record.computed !== true && record.deleted !== true,
    ).length;

    const seenMovieIds = new Set();
    let loadedPages = 0;
    let totalUpserted = 0;
    let endReason = 'completed';

    for (let page = 1; page <= totalPages; page++) {
      if (page > 1 && shouldStop()) {
        endReason = 'stopped';
        break;
      }

      const doc =
        page === 1
          ? firstDoc
          : await fetchRatingsPageDocument(buildRatingsPageUrlWithMode(profilePath, page, paginationMode), {
              delayMs: getAllRatingsFetchDelayMs(),
            });
      const pageRatings = parseRatingsFromDocument(doc, location.origin);
      if (page > 1 && pageRatings.length === 0) {
        break;
      }

      const changedRecords = [];
      for (const record of pageRatings.map((rating) => toStorageRecord(rating, userSlug))) {
        seenMovieIds.add(record.movieId);
        const existing = existingRecordsById.get(record.id);
        if (!hasRecordChanged(existing, record)) {
          continue;
        }

        changedRecords.push(record);
        directRatingsCount = Math.max(0, directRatingsCount + countsAsDirect(record) - countsAsDirect(existing));
        existingRecordsById.set(record.id, record);
      }

      if (changedRecords.length > 0) {
        await saveToIndexedDB(INDEXED_DB_NAME, getStoreNameForUser(), changedRecords);
        totalUpserted += changedRecords.length;
      }
      loadedPages += 1;

      onProgress({ page, totalPages, totalUpserted, directRatingsCount, totalRatings });

      if (!sweepToEnd && isSweepInSync({ totalRatings, directRatingsCount })) {
        endReason = 'in-sync';
        break;
      }
      const pageUnchanged = pageRatings.length > 0 && changedRecords.length === 0;
      if (!sweepToEnd && isSweepCaughtUp({ totalRatings, directRatingsCount, pageUnchanged })) {
        endReason = 'caught-up';
        break;
      }
    }

    // A full sweep that saw fewer ratings than ČSFD counts: name the gap so it can be traced.
    const unlistedCount = endReason === 'completed' && totalRatings > 0 ? Math.max(0, totalRatings - seenMovieIds.size) : 0;
    if (unlistedCount > 0) {
      console.warn(`[CC] ČSFD counts ${totalRatings} ratings but the list shows only ${seenMovieIds.size}`);
    }

    let totalMarkedDeleted = 0;
    if (
      endReason === 'completed' &&
      canReconcileDeletions({ completed: true, totalRatings, seenCount: seenMovieIds.size })
    ) {
      const nowIso = new Date().toISOString();
      const deletedRecords = findStaleRatingRecords([...existingRecordsById.values()], seenMovieIds).map((record) =>
        toDeletedRatingRecord(record, nowIso),
      );
      if (deletedRecords.length > 0) {
        await saveToIndexedDB(INDEXED_DB_NAME, getStoreNameForUser(), deletedRecords);
        totalMarkedDeleted = deletedRecords.length;
        directRatingsCount = Math.max(0, directRatingsCount - totalMarkedDeleted);
      }
    }

    return {
      endReason,
      loadedPages,
      totalPages,
      totalUpserted,
      totalMarkedDeleted,
      totalRatings,
      totalMissing,
      unlistedCount,
      directRatingsCount,
    };
  }

  /** Rows that look like a rating row but could not be read (no film link or no movie id). */
  function findUnreadableRatingRows(doc, origin) {
    return Array.from(doc.querySelectorAll('table tr'))
      .filter((row) => row.querySelector('td.name, td.star-rating-only, td.date-only'))
      .filter((row) => {
        const record = parseRatingRow(row, origin);
        return !record || !Number.isFinite(record.id);
      })
      .map((row) =>
        Array.from(row.cells, (cell) => String(cell.textContent || '').replace(/\s+/g, ' ').trim())
          .filter(Boolean)
          .join(' · ')
          .slice(0, 200),
      );
  }

  /**
   * Reads every page of the user's ČSFD ratings list without writing anything, for the ratings check.
   * Returns the parsed ratings as storage records plus what could not be read.
   */
  async function scanCsfdRatingsList({ onProgress = () => {}, shouldStop = () => false } = {}) {
    const profilePath = getCurrentProfilePath();
    const userSlug = profilePath ? extractUserSlugFromProfilePath(profilePath) : '';
    if (!userSlug) {
      throw new Error('Profil uživatele nebyl nalezen.');
    }

    const firstDoc = await fetchRatingsPageDocument(buildRatingsPageUrl(profilePath, 1));
    const totalRatings = parseTotalRatingsFromDocument(firstDoc);
    const totalPages = Math.max(1, parseMaxPaginationPageFromDocument(firstDoc));
    const paginationMode = detectPaginationModeFromDocument(firstDoc);

    const records = [];
    const unreadableRows = [];
    let loadedPages = 0;
    let completed = true;

    for (let page = 1; page <= totalPages; page++) {
      if (page > 1 && shouldStop()) {
        completed = false;
        break;
      }

      const doc =
        page === 1
          ? firstDoc
          : await fetchRatingsPageDocument(buildRatingsPageUrlWithMode(profilePath, page, paginationMode), {
              delayMs: getAllRatingsFetchDelayMs(),
            });
      const pageRatings = parseRatingsFromDocument(doc, location.origin).filter((rating) => Number.isFinite(rating.id));
      for (const text of findUnreadableRatingRows(doc, location.origin)) {
        unreadableRows.push({ page, text });
      }
      if (page > 1 && pageRatings.length === 0) {
        break;
      }

      for (const rating of pageRatings) {
        records.push({ ...toStorageRecord(rating, userSlug), page });
      }
      loadedPages += 1;
      onProgress({ page, totalPages });
    }

    return { userSlug, totalRatings, totalPages, loadedPages, completed, records, unreadableRows };
  }

  /** "1 nové hodnocení", "3 nová hodnocení", "12 nových hodnocení" */
  function pluralizeCzech(count, [one, few, many]) {
    if (count === 1) return `1 ${one}`;
    return `${count} ${count >= 2 && count <= 4 ? few : many}`;
  }

  /** The end of a load in one sentence; `forms` are the three Czech plurals of what was loaded. */
  function summarizeLoad({ stopped, changed, forms, nothing, notes = [] }) {
    const changes = changed > 0 ? `uloženo ${pluralizeCzech(changed, forms)}` : nothing;
    return [`${stopped ? 'Zastaveno' : 'Hotovo'}, ${changes}.`, ...notes.filter(Boolean)].join(' ');
  }

  function summarizeSweep(result) {
    const extra = result.endReason === 'caught-up' ? result.totalRatings - result.directRatingsCount : result.unlistedCount;
    return summarizeLoad({
      stopped: result.endReason === 'stopped',
      changed: result.totalUpserted,
      forms: ['nové nebo změněné hodnocení', 'nová nebo změněná hodnocení', 'nových nebo změněných hodnocení'],
      nothing: 'nic nového',
      notes: [
        result.totalMarkedDeleted > 0 && `Na ČSFD smazáno: ${result.totalMarkedDeleted}.`,
        result.totalMissing && 'Pozor: celkový počet hodnocení z ČSFD se nepodařilo přečíst.',
        extra > 0 && `ČSFD uvádí o ${extra} hodnocení víc, než ukazuje v seznamu.`,
      ],
    });
  }

  function describeSweepResult(result) {
    const warning = result.totalMissing ? ' · Pozor: celkový počet hodnocení z ČSFD se nepodařilo přečíst.' : '';
    const unlisted =
      result.unlistedCount > 0 ? ` · ČSFD uvádí o ${result.unlistedCount} hodnocení víc, než ukazuje v seznamu.` : '';
    return describeSweepEnd(result) + warning + unlisted;
  }

  function describeSweepEnd(result) {
    const changes = `${result.totalUpserted} nových/změněných`;
    const pages = `${result.loadedPages}/${result.totalPages} str.`;
    if (result.endReason === 'in-sync') {
      return `Vše synchronizováno: ${changes} (${pages})`;
    }
    if (result.endReason === 'caught-up') {
      return `Vše načteno: ${changes} (${pages}) · ČSFD uvádí o ${result.totalRatings - result.directRatingsCount} hodnocení víc, než se dá načíst`;
    }
    if (result.endReason === 'stopped') {
      return `Zastaveno: ${changes} uloženo (${pages})`;
    }
    const deleted = result.totalMarkedDeleted > 0 ? `, ${result.totalMarkedDeleted} smazaných na ČSFD` : '';
    return `Hotovo: ${changes}${deleted} (${pages})`;
  }

  function getProgressElements(rootElement) {
    return {
      container: rootElement.querySelector('#cc-ratings-progress'),
      section: rootElement.querySelector('#cc-ratings-progress')?.closest('.cc-settings-section'),
      label: rootElement.querySelector('#cc-ratings-progress-label'),
      count: rootElement.querySelector('#cc-ratings-progress-count'),
      bar: rootElement.querySelector('#cc-ratings-progress-bar'),
    };
  }

  function initializeRatingsLoader(rootElement) {
    const loadButton = rootElement.querySelector('#cc-load-ratings-btn');
    const computedButton = rootElement.querySelector('#cc-load-computed-btn');
    const cancelPausedButton = rootElement.querySelector('#cc-cancel-ratings-loader-btn');
    const progress = getProgressElements(rootElement);

    if (!loadButton || !computedButton || !progress.container || !progress.label || !progress.count || !progress.bar) {
      return;
    }

    if (progress.section) {
      progress.section.hidden = true;
    }

    const setCancelPausedButtonVisible = (visible, mode = 'ratings') => {
      if (!cancelPausedButton) {
        return;
      }
      cancelPausedButton.hidden = !visible;
      cancelPausedButton.disabled = false;
      cancelPausedButton.dataset.mode = mode;
      const labelEl = getButtonLabelElement(cancelPausedButton);
      labelEl.textContent = mode === 'computed' ? 'Zrušit dopočet' : 'Zrušit načítání';
    };

    if (loadButton.dataset.ccRatingsBound === 'true') {
      return;
    }

    loadButton.dataset.ccRatingsBound = 'true';

    rootElement.querySelector('#cc-ratings-progress-close')?.addEventListener('click', () => {
      progress.container.hidden = true;
      if (progress.section) progress.section.hidden = true;
    });

    const setComputedButtonMode = (mode) => {
      const labelEl = getButtonLabelElement(computedButton);
      if (mode === 'running') {
        computedButton.disabled = false;
        labelEl.textContent = 'Pozastavit';
        return;
      }

      if (mode === 'pausing') {
        computedButton.disabled = true;
        labelEl.textContent = 'Čekejte…';
        return;
      }

      if (mode === 'resume') {
        computedButton.disabled = false;
        labelEl.textContent = 'Pokračovat';
        return;
      }

      computedButton.disabled = false;
      labelEl.textContent = 'Spočtené';
    };

    const runLoad = async ({ sweepToEnd: requestedSweepToEnd = false } = {}) => {
      if (isAnyLoadRunning()) {
        return;
      }
      const needsHalfStarResweep = localStorage.getItem(HALF_STAR_RESWEEP_DONE_KEY) !== 'true';
      const sweepToEnd = requestedSweepToEnd || needsHalfStarResweep;

      try {
        loaderController.isRunning = true;
        loaderController.stopRequested = false;
        logActivity(
          'ratings',
          `Loading ratings started${sweepToEnd ? ` (full sweep${needsHalfStarResweep ? ', one-time half-star update' : ''})` : ''}`,
        );
        setLoadButtonMode(loadButton, 'running');
        setOtherLoadButtonsDisabled(loadButton, true);
        updateProgressUI(progress, { label: 'Načítám nejnovější hodnocení…', current: 0, total: 1 });

        const result = await loadRatingsForCurrentUser(
          ({ page, totalPages, totalUpserted, directRatingsCount, totalRatings }) => {
            updateProgressUI(progress, {
              label: `Stránka ${page}/${totalPages}: ${totalUpserted} nových/změněných · načteno ${directRatingsCount} / ${totalRatings}`,
              current: page,
              total: totalPages,
            });
          },
          { sweepToEnd, shouldStop: () => loaderController.stopRequested },
        );

        updateProgressUI(progress, {
          label: summarizeSweep(result),
          detail: describeSweepResult(result),
          status: result.endReason === 'stopped' ? 'stopped' : 'done',
        });
        logActivity('ratings', `Loading ratings finished: ${describeSweepResult(result)}`);
        if (result.endReason === 'completed') trySetItem(HALF_STAR_RESWEEP_DONE_KEY, 'true');
        window.dispatchEvent(new CustomEvent('cc-ratings-updated'));
      } catch (error) {
        logActivity('ratings', `Loading ratings failed: ${error.message}`, 'error');
        updateProgressUI(progress, {
          label: `Chyba: ${error.message}`,
          status: 'error',
        });
        console.error('[CC] Ratings loader failed:', error);
        window.dispatchEvent(new CustomEvent('cc-ratings-updated'));
      } finally {
        loaderController.isRunning = false;
        loaderController.stopRequested = false;
        setLoadButtonMode(loadButton, 'idle');
        setOtherLoadButtonsDisabled(loadButton, false);
      }
    };

    const runComputedLoad = async ({ resumeState = undefined, autoResume = false } = {}) => {
      if (isAnyLoadRunning()) {
        return;
      }

      try {
        computedLoaderController.isRunning = true;
        computedLoaderController.pauseRequested = false;
        logActivity('ratings', 'Computing series ratings started');
        setComputedButtonMode('running');
        setOtherLoadButtonsDisabled(computedButton, true);

        const total = Math.max(1, Number.parseInt(resumeState?.unresolvedParents?.length || '1', 10));
        const startIndex = Math.max(0, Number.parseInt(resumeState?.nextIndex || '0', 10));
        updateProgressUI(progress, {
          label: autoResume ? `Pokračuji v dopočtu od položky ${startIndex + 1}…` : 'Připravuji dopočet seriálů…',
          current: Math.min(startIndex, total),
          total,
        });

        const result = await loadComputedParentRatingsForCurrentUser({
          resumeState,
          shouldPause: () => computedLoaderController.pauseRequested,
          onProgress: ({ current, total: progressTotal, message }) => {
            updateProgressUI(progress, {
              label: message,
              current,
              total: progressTotal,
            });

            if (computedLoaderController.pauseRequested) {
              setComputedButtonMode('pausing');
            }
          },
        });

        logActivity(
          'ratings',
          result.paused
            ? `Computing series ratings paused at ${result.nextIndex}/${result.unresolved}`
            : `Computing series ratings finished: ${result.saved} saved, ${result.skippedNonComputed} skipped`,
        );

        if (result.paused) {
          updateProgressUI(progress, {
            label: `Dopočet pozastaven na položce ${Math.min(result.nextIndex + 1, result.unresolved)}/${result.unresolved || 1}`,
            current: result.nextIndex,
            total: result.unresolved || 1,
          });
          setCancelPausedButtonVisible(true, 'computed');
        } else {
          clearPersistedComputedLoaderState();
          updateProgressUI(progress, {
            label: `Hotovo: ${result.saved} uloženo, ${result.skippedNonComputed} přeskočeno`,
            status: 'done',
          });
          setCancelPausedButtonVisible(false, 'computed');
        }

        window.dispatchEvent(new CustomEvent('cc-ratings-updated'));
      } catch (error) {
        setPersistedComputedLoaderState({
          ...(getPersistedComputedLoaderState() || {}),
          status: 'paused',
          pauseReason: 'interrupted',
        });
        updateProgressUI(progress, {
          label: `Chyba dopočtu: ${error.message}`,
          status: 'error',
        });
        logActivity('ratings', `Computing series ratings failed: ${error.message}`, 'error');
        console.error('[CC] Computed ratings loader failed:', error);
      } finally {
        computedLoaderController.isRunning = false;
        setOtherLoadButtonsDisabled(computedButton, false);
        computedLoaderController.pauseRequested = false;
        computedLoaderController.pauseReason = 'manual';

        const currentUserSlug = extractUserSlugFromProfilePath(getCurrentProfilePath());
        const stateAfterRun = getPersistedComputedLoaderState();
        if (stateAfterRun?.status === 'paused' && isStateForCurrentUser(stateAfterRun, currentUserSlug)) {
          setComputedButtonMode('resume');
          setCancelPausedButtonVisible(true, 'computed');
        } else {
          setComputedButtonMode('idle');
          setCancelPausedButtonVisible(false, 'computed');
        }
      }
    };

    if (cancelPausedButton) {
      cancelPausedButton.addEventListener('click', () => {
        if (isAnyLoadRunning()) {
          return;
        }

        const userSlug = extractUserSlugFromProfilePath(getCurrentProfilePath());
        const computedState = getPersistedComputedLoaderState();
        if (computedState?.status === 'paused' && isStateForCurrentUser(computedState, userSlug)) {
          clearPersistedComputedLoaderState();
          setComputedButtonMode('idle');
          updateProgressUI(progress, {
            label: 'Pozastavený dopočet byl zrušen',
            status: 'stopped',
          });
        }

        setCancelPausedButtonVisible(false);
        window.dispatchEvent(new CustomEvent('cc-ratings-updated'));
      });
    }

    loadButton.addEventListener('click', async (event) => {
      if (computedLoaderController.isRunning) {
        return;
      }

      if (loaderController.isRunning) {
        loaderController.stopRequested = true;
        setLoadButtonMode(loadButton, 'stopping');
        return;
      }

      await runLoad({ sweepToEnd: event.shiftKey === true });
    });

    if (computedButton.dataset.ccComputedBound !== 'true') {
      computedButton.dataset.ccComputedBound = 'true';
      computedButton.addEventListener('click', async () => {
        if (loaderController.isRunning) {
          return;
        }

        if (computedLoaderController.isRunning) {
          computedLoaderController.pauseRequested = true;
          computedLoaderController.pauseReason = 'manual';
          setComputedButtonMode('pausing');
          return;
        }

        const computedState = getPersistedComputedLoaderState();
        await runComputedLoad({
          resumeState: computedState?.status === 'paused' ? computedState : undefined,
          autoResume: false,
        });
      });
    }

    clearLegacyLoaderState();
    const userSlug = extractUserSlugFromProfilePath(getCurrentProfilePath());
    const computedState = getPersistedComputedLoaderState();

    if (computedState?.status === 'paused' && isStateForCurrentUser(computedState, userSlug)) {
      setComputedButtonMode('resume');

      if (computedState.pauseReason === 'manual') {
        updateProgressUI(progress, {
          label: `Dopočet pozastaven ručně na položce ${(computedState.nextIndex || 0) + 1}/${computedState.unresolvedParents?.length || 1}`,
          current: computedState.nextIndex || 0,
          total: computedState.unresolvedParents?.length || 1,
        });
      } else {
        updateProgressUI(progress, {
          label: `Nalezen nedokončený dopočet (${computedState.nextIndex || 0}/${computedState.unresolvedParents?.length || 1}) — automaticky pokračuji…`,
          current: computedState.nextIndex || 0,
          total: computedState.unresolvedParents?.length || 1,
        });

        setTimeout(() => {
          runComputedLoad({ resumeState: computedState, autoResume: true });
        }, 500);
      }
    }

    const hasComputedPause = computedState?.status === 'paused' && isStateForCurrentUser(computedState, userSlug);
    setCancelPausedButtonVisible(hasComputedPause, 'computed');
  }

  /*
   * Keeps the review backup up to date from the film's review page: the user's own review is added,
   * updated, or marked as deleted there, without any request of our own.
   */

  // Only the plain review page: "/recenze/k-serialu/" and the like list reviews of other titles too.
  const FILM_REVIEWS_PATH_REGEX = new RegExp(
    String.raw`^/film/\d[^/]*/(?:\d[^/]*/)?(?:${getCsfdPathSegmentPattern('reviews')})/?$`,
    'i',
  );
  const RECHECK_DELAY_MS = 400;

  /** @returns {Promise<'added' | 'updated' | 'deleted' | 'unchanged'>} */
  async function syncReviewFromPage() {
    const userSlug = extractUserSlug(getCurrentProfilePath());
    if (!userSlug || !FILM_REVIEWS_PATH_REGEX.test(location.pathname)) return 'unchanged';
    const own = readOwnReview(document);
    // Only the first page, without a filter, is sure to show the user's review.
    if (own.status === 'unknown' || (own.status === 'none' && location.search)) return 'unchanged';
    const base = createReviewRecord(location.pathname, userSlug);
    if (!base) return 'unchanged';

    const existing = await getItemFromIndexedDB(REVIEWS_DB_NAME, REVIEWS_STORE_NAME, base.id);
    const lastUpdate = new Date().toISOString();
    let result;
    let record;
    if (own.status === 'none') {
      if (!existing || existing.deleted === true) return 'unchanged';
      result = 'deleted';
      record = { ...existing, deleted: true, lastUpdate };
    } else {
      const { text, html, date } = own;
      if (!hasReviewChanged(existing, { html, date })) return 'unchanged';
      result = existing ? 'updated' : 'added';
      record = {
        ...base,
        name: existing?.name || parsePageName(document),
        year: existing?.year || parsePageYear(document),
        type: existing?.type || parsePageType(document),
        date,
        text,
        html,
        lastUpdate,
      };
    }

    await saveToIndexedDB(REVIEWS_DB_NAME, REVIEWS_STORE_NAME, record);
    logActivity('reviews', `Review ${result} from film page: ${record.name} (${record.movieId})`);
    window.dispatchEvent(new CustomEvent(REVIEWS_UPDATED_EVENT));
    return result;
  }

  /** @returns {boolean} whether the page shows the user's review */
  function scrollToOwnReview() {
    const article = document.querySelector('article.my-review');
    if (!article?.getClientRects().length) return false;
    article.scrollIntoView({ block: 'start' });
    return true;
  }

  async function initializeReviewBackup() {
    const followHash = () => {
      if (location.hash !== OWN_REVIEW_HASH || !scrollToOwnReview()) return;
      // So that the same link works again and a reload does not jump here.
      history.replaceState(history.state, '', location.pathname + location.search);
    };
    followHash();
    window.addEventListener('hashchange', followHash);
    if (!FILM_REVIEWS_PATH_REGEX.test(location.pathname)) return;

    let queue = syncReviewFromPage();
    await queue;

    // A sent, edited or deleted review replaces a part of the page.
    let timer = null;
    const observer = new MutationObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        queue = queue
          .then(syncReviewFromPage)
          .catch((error) => logActivity('reviews', `Review backup failed: ${error?.message || error}`, 'error'));
      }, RECHECK_DELAY_MS);
    });
    observer.observe(document.querySelector('div.page-content') || document.body, { childList: true, subtree: true });
  }

  /*
   * Icon by the user's own rating of films they reviewed, with the review in a card (reviews stored by reviews-loader.js / reviews-page.js).
   * Only the reviews of films on the page are read: all of them can be several MB of text.
   */

  const REVIEW_ICON = `
  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <path d="M20 15.5A1.5 1.5 0 0 1 18.5 17H8L4 21V5.5A1.5 1.5 0 0 1 5.5 4H18.5A1.5 1.5 0 0 1 20 5.5ZM8 8.5H16M8 12.5H13" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
`;

  // ČSFD's own: its links "Upravit recenzi" lead there.
  const EDIT_HASH = '#open-review-form';

  // movieId → the stored review, null without one
  let knownReviews = new Map();

  function forgetReviewIcons() {
    knownReviews = new Map();
  }

  /** Reads which of the films have a review; to be called before createReviewIcon(). */
  async function prepareReviewIcons(movieIds, userSlug) {
    if (!userSlug || !getFeatureState(SHOW_REVIEW_ICONS_KEY, true)) return;
    const missing = [...new Set(movieIds)].filter((movieId) => movieId && !knownReviews.has(movieId));
    if (missing.length === 0) return;

    const target = knownReviews; // A read that is still running must not fill the new map.
    try {
      const ids = missing.map((movieId) => buildRatingRecordId(userSlug, movieId));
      const reviews = await getItemsFromIndexedDB(REVIEWS_DB_NAME, REVIEWS_STORE_NAME, ids);
      missing.forEach((movieId, index) => {
        const review = reviews[index];
        target.set(movieId, review && review.deleted !== true ? review : null);
      });
    } catch (error) {
      // Ratings are shown even without the icons.
      console.error('[CC] Failed to read reviews for the icons:', error);
    }
  }

  /** @returns {HTMLElement | undefined} */
  function createReviewIcon(movieId) {
    const review = knownReviews.get(movieId);
    if (!review || !getFeatureState(SHOW_REVIEW_ICONS_KEY, true)) return undefined;
    const icon = document.createElement('span');
    icon.className = 'cc-review-icon';
    icon.dataset.movieId = movieId;
    icon.setAttribute('role', 'img');
    icon.setAttribute('aria-label', review.date ? `Vlastní recenze (${review.date})` : 'Vlastní recenze');
    icon.innerHTML = REVIEW_ICON;
    return icon;
  }

  /** Places where ČSFD itself shows the user's rating: `item` holds the film link and the `rating`. */
  const NATIVE_RATINGS = [
    // Charts
    { item: 'article', rating: '.rating-mine .star-rating' },
    // Own ratings page and the last ratings on the own profile
    { item: 'tr', rating: 'td.star-rating-only .star-rating', isOwnPage: true },
    // "Mé hodn." in the detailed search
    { item: 'tr', rating: 'td.rating .star-rating', tableHead: ':scope > thead th.rating' },
  ];

  /** Adds the icon to ratings that ČSFD shows itself. Not for profiles of other users. */
  async function addNativeRatingReviewIcons(userSlug) {
    if (!userSlug) return;
    const isOwnPage = location.pathname.includes(`/${userSlug}/`);
    const found = [];
    for (const native of NATIVE_RATINGS) {
      if (native.isOwnPage && !isOwnPage) continue;
      for (const rating of document.querySelectorAll(native.rating)) {
        if (native.tableHead && !rating.closest('table')?.querySelector(native.tableHead)) continue;
        const link = rating.closest(native.item)?.querySelector('a.film-title-name, a[href*="/film/"]');
        found.push([rating, getMovieIdFromUrl(link?.getAttribute('href'))]);
      }
    }

    await prepareReviewIcons(
      found.map(([, movieId]) => movieId),
      userSlug,
    );
    for (const [rating, movieId] of found) {
      if (rating.querySelector('.cc-review-icon')) continue;
      const icon = createReviewIcon(movieId);
      if (!icon) continue;
      icon.classList.add('is-beside');
      rating.append(icon);
    }
  }

  /** The film's review page on the site the user is on, at their own review; with EDIT_HASH in the form to edit it. */
  function getOwnReviewUrl(review, hash = OWN_REVIEW_HASH) {
    const { pathname } = new URL(review.fullUrl, location.origin);
    return `${location.origin}${pathname.replace(/\/$/, '')}/${getCsfdPathSegment('reviews')}/${hash}`;
  }

  /**
   * The card with the review when the mouse points at an icon. A click opens the review on ČSFD;
   * a tap opens the card, whose title is a link there.
   * @param {(movieId: number) => object | number | undefined} getRating stored rating of the film
   */
  function initializeReviewIconCard(getRating) {
    const reviewCard = attachReviewCard({
      container: document.body,
      area: document,
      iconSelector: '.cc-review-icon',
      getRow: (icon) => {
        const movieId = Number(icon.dataset.movieId);
        const review = knownReviews.get(movieId);
        if (!review) return undefined;
        const stored = getRating(movieId);
        const rating = typeof stored === 'number' ? { movieId, rating: stored } : stored;
        const row = toModalRows(rating && rating.deleted !== true ? [{ ...review, ...rating }] : [], undefined, [review])[0];
        // Right beside the rating of ČSFD, which may be newer than the stored one.
        row.isRatingHidden = icon.classList.contains('is-beside');
        row.reviewUrl = getOwnReviewUrl(review);
        row.editUrl = getOwnReviewUrl(review, EDIT_HASH);
        return row;
      },
    });
    reviewCard.card.classList.add('is-on-page');

    // Some icons are inside links or the stars to click, which must not react.
    let pointerType = 'mouse'; // Not every browser tells it in the click itself.
    document.addEventListener('pointerdown', (event) => (pointerType = event.pointerType), true);
    // On the review page itself the link would only change the hash, which opens nothing.
    const editOnThisPage = (event) => {
      const link = event.target.closest('.cc-rt-review-edit');
      const button = document.querySelector('#review-add-button');
      if (!link || !button || event.button !== 0 || new URL(link.href).pathname !== location.pathname) return;
      event.preventDefault();
      reviewCard.hide();
      button.click();
    };
    const onClick = (event) => {
      const icon = event.target.closest?.('.cc-review-icon');
      if (!icon) {
        if (!reviewCard.card.contains(event.target)) reviewCard.hide();
        else editOnThisPage(event);
        return;
      }
      if (event.button > 1) return;
      event.preventDefault();
      event.stopPropagation();
      const movieId = Number(icon.dataset.movieId);
      const review = knownReviews.get(movieId);
      if (pointerType !== 'mouse' || !review) {
        reviewCard.showNow(icon);
        return;
      }
      const isNewTab = event.button === 1 || event.ctrlKey || event.metaKey || event.shiftKey;
      reviewCard.hide(); // The browser may show this page again as it was, after going back.
      if (isNewTab) window.open(getOwnReviewUrl(review), '_blank', 'noopener');
      else if (getMovieIdFromUrl(location.pathname) === movieId && scrollToOwnReview()) return;
      else location.assign(getOwnReviewUrl(review));
    };
    document.addEventListener('click', onClick, true);
    document.addEventListener('auxclick', onClick, true); // the middle button
    document.addEventListener('mousedown', (event) => {
      // Otherwise the middle button starts scrolling on Windows.
      if (event.button === 1 && event.target.closest?.('.cc-review-icon')) event.preventDefault();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') reviewCard.hide();
    });
    document.addEventListener(
      'scroll',
      (event) => {
        if (!reviewCard.card.contains(event.target)) reviewCard.hideShown();
      },
      { capture: true, passive: true },
    );
    for (const eventName of ['cc-ratings-updated', REVIEWS_UPDATED_EVENT]) window.addEventListener(eventName, reviewCard.hide);
  }

  const OVERVIEW_SEGMENTS_PATTERN$1 = getCsfdPathSegmentPattern('overview');
  const CREATOR_PATHS_PATTERN$1 = getCsfdPathAliasPattern('creator');
  const GALLERY_PATHS_PATTERN = getCsfdPathAliasPattern('gallery');
  const RATINGS_SEGMENTS_PATTERN = getCsfdPathSegmentPattern('ratings');
  const REVIEWS_SEGMENTS_PATTERN$1 = getCsfdPathSegmentPattern('reviews');

  // Page-detection regexes, precompiled once. Use String.raw — in a plain
  // template literal `\d` silently cooks to `d` and the regex never matches.
  const CREATOR_PAGE_REGEX = new RegExp(String.raw`^/(${CREATOR_PATHS_PATTERN$1})/\d+-[^/]+/`, 'i');
  const USER_OVERVIEW_PAGE_REGEX = new RegExp(String.raw`^/uzivatel/\d+-[^/]+/(${OVERVIEW_SEGMENTS_PATTERN$1})(/|$)`, 'i');
  const USER_REVIEWS_PAGE_REGEX = new RegExp(String.raw`^/uzivatel/\d+-[^/]+/(${REVIEWS_SEGMENTS_PATTERN$1})(/|$)`, 'i');
  const RATINGS_PAGE_SLUG_REGEX = new RegExp(String.raw`^/uzivatel/(\d+-[^/]+)/(${RATINGS_SEGMENTS_PATTERN})/?`, 'i');
  const RATINGS_SEGMENT_REGEX = new RegExp(`/(${RATINGS_SEGMENTS_PATTERN})/`, 'i');
  const FILM_SECTION_SUFFIX_REGEX = new RegExp(
    `/(${REVIEWS_SEGMENTS_PATTERN$1}|komentare|${OVERVIEW_SEGMENTS_PATTERN$1})/?$`,
    'i',
  );
  // Links pointing to film sub-sections that are not actual film pages
  const NON_FILM_SECTION_REGEX = new RegExp(String.raw`/(?:${GALLERY_PATHS_PATTERN}|videa?|tvurci|obsahy?)/`, 'i');

  function getRowMovieId(row) {
    return getMovieIdFromUrl(row.querySelector('td.name a[href*="/film/"]').getAttribute('href'));
  }

  class Csfd {
    constructor(pageContent) {
      this.csfdPage = pageContent;
      this.stars = {};
      this.storageKey = undefined;
      this.userUrl = undefined;
      this.username = undefined;
      this.userRatingsUrl = undefined;
      this.isLoggedIn = false;
      this.userSlug = undefined;
      this.favoriteRatingsModalUrl = undefined;
      this.favoriteRatingsModalDocument = undefined;
    }

    getCurrentUser() {
      const userEl = getProfileLinkElement();
      if (userEl) {
        this.isLoggedIn = true;
        return userEl.getAttribute('href');
      }
      this.isLoggedIn = false;
      console.debug('🟣 User not found');
      return undefined;
    }

    getUsername() {
      const userHref = this.userUrl || this.getCurrentUser();
      if (!userHref) {
        console.debug('🟣 User URL not found');
        return undefined;
      }
      const username = extractUsernameFromHref(userHref);
      if (username) {
        this.username = username;
        return this.username;
      }
      console.debug('🟣 Username not found');
      return undefined;
    }

    getIsLoggedIn() {
      console.debug('🟣 Login state:', this.isLoggedIn);
      return this.isLoggedIn;
    }

    async initialize() {
      this.userUrl = this.getCurrentUser();
      console.debug('🟣 User URL:', this.userUrl);

      this.username = this.getUsername();
      console.debug('🟣 Username:', this.username);

      this.storageKey = `CSFD-Compare_${this.username || 'guest'}`;
      console.debug('🟣 Storage Key:', this.storageKey);

      this.userSlug = extractUserSlug(this.userUrl);
      console.debug('🟣 User Slug:', this.userSlug);

      this.userRatingsUrl = this.userUrl ? this.userUrl + getCsfdPathSegment('ratings') : undefined;
      console.debug('🟣 User Ratings URL:', this.userRatingsUrl);

      const settings = await getSettings(SETTINGSNAME);
      this.stars = settings?.stars || {};

      await runLogged(
        'ratings',
        'load stored ratings',
        () => this.loadStarsFromIndexedDb(),
        () => `${Object.keys(this.stars).length} ratings`,
      );
      await runLogged('ratings', 'film page rating sync', () => this.syncCurrentPageRatingWithIndexedDb());

      // Each feature runs on its own: one that throws is logged and the rest still run.
      const features = [
        ['all creator tabs', getFeatureState(SHOW_ALL_CREATOR_TABS_KEY), () => this.showAllCreatorTabs()],
        ['revert star style', getFeatureState(REVERT_STAR_STYLE_KEY), () => this.revertStarStyle()],
        ['clickable header boxes', getFeatureState(CLICKABLE_HEADER_BOXES_KEY), () => this.clickableHeaderBoxes()],
        ['ratings estimate', getFeatureState(RATINGS_ESTIMATE_KEY), () => this.ratingsEstimate()],
        ['ratings from favorites', getFeatureState(RATINGS_FROM_FAVORITES_KEY), () => this.ratingsFromFavorites()],
        ['ratings date', getFeatureState(ADD_RATINGS_DATE_KEY), () => this.addRatingsDate()],
        ['self-reply button', getFeatureState(SELF_REPLY_IN_DISCUSSIONS_KEY, true), () => this.enableSelfReplyInDiscussions()],
        ['post permalinks', true, () => this.addPostPermalinks()],
      ];
      for (const [label, enabled, run] of features) {
        if (enabled) await runLogged('feature', label, run);
      }

      // Dynamic Filter Trigger (runs immediately and whenever the list is updated)
      await runLogged('feature', 'hide selected reviews', () => applyHiddenReviewers());
      window.addEventListener('cc-hide-selected-reviews-updated', () => {
        runLogged('feature', 'hide selected reviews (list changed)', () => applyHiddenReviewers());
      });

      // Initialize Home Panels Hiding
      window.addEventListener(HIDDEN_PANELS_UPDATED_EVENT, () => {
        if (typeof this._syncVisibility === 'function') this._syncVisibility();
      });
      await runLogged('feature', 'home panels', () => this.initHomePanels());

      // LIVE DOM REFRESH LISTENER (Triggered by Settings Menu)
      window.addEventListener('cc-ratings-updated', () => this.redrawRatings());
      window.addEventListener(REVIEWS_UPDATED_EVENT, () => this.redrawRatings());
    }

    /** Reads the ratings and reviews again and draws them anew. */
    async redrawRatings() {
      const settings = await getSettings(SETTINGSNAME);
      this.stars = settings?.stars || {};
      await this.loadStarsFromIndexedDb();
      forgetReviewIcons();
      const filmLinks = Array.from(document.querySelectorAll('a[href*="/film/"]'));
      await prepareReviewIcons(
        filmLinks.map((link) => getMovieIdFromUrl(link.getAttribute('href'))),
        this.getResolvedUserSlug(),
      );

      // Wiped only now: the page does not jump, and what another run drew from the old data meanwhile goes too.
      document
        .querySelectorAll('.cc-my-rating-col, .cc-my-rating-cell, .cc-own-rating-inline, .cc-own-rating, .cc-review-icon')
        .forEach((el) => el.remove());
      document.querySelectorAll('a[data-cc-star-added="true"]').forEach((el) => {
        delete el.dataset.ccStarAdded;
      });
      await this.addStars();
    }

    initHomePanels() {
      if (!isOnHomepage()) return;
      migrateHiddenHomePanels();

      const syncPanels = createHomePanelsVisibilitySync({
        getHiddenList: readHiddenHomePanels,
        onHidePanel: ({ key, label }) => {
          if (!setHomePanelHidden(key, true)) return;
          showSettingsInfoToast(`Panel „${label}“ je skrytý. Vrátit ho lze tužkou v menu CC.`);
        },
        onEdit: openHomeEdit,
      });
      // Save reference so event listeners can call it without recreating it
      this._syncVisibility = () => {
        applyHomeLayout(syncPanels());
      };

      this._syncVisibility();
      setTimeout(this._syncVisibility, 500);
      setTimeout(this._syncVisibility, 1500);
      openHomeEditFromUrl();
    }

    showAllCreatorTabs() {
      document.body.classList.add('cc-show-all-tabs-enabled');
    }

    restoreCreatorTabs() {
      document.body.classList.remove('cc-show-all-tabs-enabled');
      window.dispatchEvent(new Event('resize'));
    }

    revertStarStyle() {
      document.body.classList.add('cc-revert-star-style');
    }

    restoreStarStyle() {
      document.body.classList.remove('cc-revert-star-style');
    }

    getCurrentItemUrlAndIds() {
      const path = location.pathname || '';
      if (!path.includes('/film/')) {
        return { movieId: NaN, urlSlug: '', parentId: NaN, parentName: '', fullUrl: '' };
      }

      const filmPath = parseFilmPath(path);
      const slugMatches = filmPath?.segments || [];
      const idMatches = filmPath?.ids || [];

      const movieId = idMatches.length ? idMatches[idMatches.length - 1] : NaN;
      const parentId = idMatches.length > 1 ? idMatches[0] : NaN;
      const parentName = slugMatches.length > 1 ? slugMatches[0] : '';
      const urlSlug = slugMatches.length ? slugMatches[slugMatches.length - 1] : '';

      const cleanPath = path.replace(FILM_SECTION_SUFFIX_REGEX, '/');

      return { movieId, urlSlug, parentId, parentName, fullUrl: `${location.origin}${cleanPath}` };
    }

    getCurrentPageOwnRating() {
      const activeStars = Array.from(document.querySelectorAll('.my-rating .stars-rating a.star.active[data-rating]'));
      if (!activeStars.length) return null;

      const rawRatings = activeStars
        .map((star) => Number.parseInt(star.getAttribute('data-rating') || '', 10))
        .filter((val) => Number.isFinite(val));

      if (!rawRatings.length) return null;
      if (rawRatings.includes(0)) return 0;

      // data-rating is 10-100 in half-star steps (70 = 3.5 stars).
      return ratingFromPercent(Math.max(...rawRatings));
    }

    getCurrentPageRatingDate() {
      const title = document.querySelector('.my-rating .stars-rating')?.getAttribute('title') || '';
      return (title.match(/(\d{1,2}\.\d{1,2}\.\d{4})/) || [])[1] || '';
    }

    getCurrentPageName() {
      return document.querySelector('.film-header h1')?.textContent?.replace(/\s+/g, ' ').trim() || '';
    }

    getCurrentPageYear() {
      const originText = document.querySelector('.film-info-content .origin')?.textContent || '';
      const yearMatch = originText.match(/\b(19|20)\d{2}\b/);
      return yearMatch ? Number.parseInt(yearMatch[0], 10) : NaN;
    }

    getCurrentPageType() {
      const typeText = document.querySelector('.film-header .type')?.textContent?.toLowerCase() || '';
      return normalizeCsfdShowType(typeText, 'movie');
    }

    getCurrentPageComputedInfo() {
      const isStarComputed = document.querySelectorAll('.my-rating .stars-rating a.star.computed').length > 0;

      const titleSelectors = [
        '.others-rating .current-user-rating [title*="spočten" i]',
        '.mobile-film-rating-detail [title*="spočten" i]',
        '.my-rating .stars-rating[title*="spočten" i]',
        '.others-rating .current-user-rating [title*="spocten" i]',
        '.mobile-film-rating-detail [title*="spocten" i]',
        '.my-rating .stars-rating[title*="spocten" i]',
      ].join(', ');

      const computedTitle = document.querySelector(titleSelectors)?.getAttribute('title') || '';
      const computedCountMatch = computedTitle.match(/(\d+)/);

      return {
        isComputed: isStarComputed || computedTitle.length > 0,
        computedFromText: computedTitle,
        computedCount: computedCountMatch ? Number.parseInt(computedCountMatch[1], 10) : NaN,
      };
    }

    _parseRatingFromStars(starElem) {
      return parseRatingFromStars(starElem);
    }

    _getRatingColor(percent) {
      if (percent >= 70) return '#ba0305'; // Native CSFD red
      if (percent >= 30) return '#62829d'; // Native CSFD blue
      return '#545454'; // Native CSFD gray/black
    }

    /** The percentage box: one in the sidebar, one in the mobile layout. */
    _getRatingAverageElements() {
      return Array.from(
        document.querySelectorAll(
          '.box-rating-container .film-rating-average, .box-rating.box-rating-withtabs > .film-rating-average, .mobile-film-rating .film-rating-average',
        ),
      );
    }

    _getFavoriteRatingsStarElements(root = document) {
      return Array.from(root.querySelectorAll('li.favored:not(.current-user-rating) .star-rating .stars'));
    }

    async _getRatingsFanclubDocument() {
      const modalLink = document.querySelector('a[href*="modal=ratingAndFanclub"]');
      const href = modalLink?.getAttribute('href');
      if (!href) return null;

      const url = new URL(href, location.origin).toString();
      if (this.favoriteRatingsModalUrl === url && this.favoriteRatingsModalDocument) {
        return this.favoriteRatingsModalDocument;
      }

      try {
        const response = await fetch(url);
        if (!response.ok) return null;

        const html = await response.text();
        const documentNode = new DOMParser().parseFromString(html, 'text/html');
        this.favoriteRatingsModalUrl = url;
        this.favoriteRatingsModalDocument = documentNode;
        return documentNode;
      } catch {
        return null;
      }
    }

    async _getFavoriteRatingsStars() {
      const inlineStars = this._getFavoriteRatingsStarElements(document);
      if (inlineStars.length) return inlineStars;

      const ratingsFanclubDocument = await this._getRatingsFanclubDocument();
      return ratingsFanclubDocument ? this._getFavoriteRatingsStarElements(ratingsFanclubDocument) : [];
    }

    clickableHeaderBoxes() {
      // Aplikujeme pouze na klasické boxy a hlavičky v rozbalovacích menu
      document.querySelectorAll('.dropdown-content-head, .box-header, .updated-box-header').forEach((div) => {
        if (div.dataset.ccClickable === 'true') return;

        const btn = div.querySelector('a.button');
        if (!btn) return;
        const text = btn.textContent.trim().toLowerCase();
        if (!['více', 'viac'].includes(text)) return;
        const href = btn.getAttribute('href');
        if (!href) return;

        div.dataset.ccClickable = 'true';

        const wrapper = document.createElement('a');
        wrapper.setAttribute('href', href);
        wrapper.dataset.ccHeaderWrapper = 'true';
        wrapper.style.display = 'block';
        wrapper.style.textDecoration = 'none';
        wrapper.style.color = 'inherit';

        div.parentNode.replaceChild(wrapper, div);
        wrapper.appendChild(div);

        const h2 = div.querySelector('h2');
        const spanCount = h2?.querySelector('span.count');

        div.ccHoverEnter = () => {
          div.dataset.origBg = div.style.backgroundColor || '';
          div.style.backgroundColor = '#ba0305';
          if (h2) {
            h2.dataset.origBg = h2.style.backgroundColor || '';
            h2.dataset.origColor = h2.style.color || '';
            h2.style.backgroundColor = '#ba0305';
            h2.style.color = '#fff';
          }
          if (spanCount) {
            spanCount.dataset.origColor = spanCount.style.color || '';
            spanCount.style.color = '#fff';
          }
        };

        div.ccHoverLeave = () => {
          div.style.backgroundColor = div.dataset.origBg || '';
          if (h2) {
            h2.style.backgroundColor = h2.dataset.origBg || '';
            h2.style.color = h2.dataset.origColor || '';
          }
          if (spanCount) {
            spanCount.style.color = spanCount.dataset.origColor || '';
          }
        };

        div.addEventListener('mouseenter', div.ccHoverEnter);
        div.addEventListener('mouseleave', div.ccHoverLeave);
      });
    }

    clearClickableHeaderBoxes() {
      document.querySelectorAll('a[data-cc-header-wrapper="true"]').forEach((wrapper) => {
        const div = wrapper.firstElementChild;
        if (div) {
          div.dataset.ccClickable = 'false';

          // Clear hover styles if the mouse is currently over the element
          if (div.ccHoverLeave) {
            div.removeEventListener('mouseenter', div.ccHoverEnter);
            div.removeEventListener('mouseleave', div.ccHoverLeave);
            div.ccHoverLeave();
          }

          // Unwrap the div from the anchor
          wrapper.parentNode.replaceChild(div, wrapper);
        }
      });
    }

    /** Wraps the percentages in our own elements, so the original text can be put back later. */
    _getOrInitRatingContainers() {
      return this._getRatingAverageElements().map((avgEl) => {
        if (avgEl.dataset.ccInitialized) return avgEl;

        avgEl.dataset.ccOriginalText = avgEl.textContent.trim();
        avgEl.dataset.ccOriginalBg = avgEl.style.backgroundColor || '';
        avgEl.dataset.ccOriginalColor = avgEl.style.color || '';
        avgEl.dataset.ccOriginalTitle = avgEl.getAttribute('title') || '';

        const mainSpan = document.createElement('span');
        mainSpan.className = 'cc-main-rating';
        mainSpan.textContent = avgEl.dataset.ccOriginalText;

        const favSpan = document.createElement('span');
        favSpan.className = 'cc-fav-rating';
        favSpan.style.position = 'relative';
        favSpan.style.top = '25px';
        favSpan.style.fontSize = '0.3em';
        favSpan.style.fontWeight = '600';
        favSpan.style.display = 'none';

        avgEl.replaceChildren(mainSpan, favSpan);
        avgEl.dataset.ccInitialized = 'true';
        return avgEl;
      });
    }

    /** The mobile layout has no room in the box itself: extra facts go on one small line under it. */
    _setMobileRatingNote(part, text) {
      const box = document.querySelector('.mobile-film-rating');
      if (!box) return;

      let note = box.querySelector('.cc-mobile-rating-note');
      if (!note) {
        if (!text) return;
        note = document.createElement('div');
        note.className = 'cc-mobile-rating-note';
        box.append(note);
      }
      note.dataset[part] = text;
      const parts = [note.dataset.favorites, note.dataset.date].filter(Boolean);
      note.textContent = parts.join(' · ');
      if (parts.length === 0) note.remove();
    }

    /** ČSFD replaces the rating box after you rate the film; put our additions back. */
    refreshRatingBox() {
      if (getFeatureState(RATINGS_ESTIMATE_KEY)) this.ratingsEstimate();
      if (getFeatureState(ADD_RATINGS_DATE_KEY)) this.addRatingsDate();
      if (getFeatureState(RATINGS_FROM_FAVORITES_KEY)) return this.ratingsFromFavorites();
      return undefined;
    }

    /** Average of star ratings in percent, or null when there is nothing to count. */
    _averagePercent(starElements) {
      let sum = 0;
      let count = 0;
      for (const starEl of starElements) {
        const num = this._parseRatingFromStars(starEl);
        if (Number.isFinite(num)) {
          sum += num * 20;
          count++;
        }
      }
      return count === 0 ? null : { average: Math.round(sum / count), count };
    }

    ratingsEstimate() {
      const unrated = this._getOrInitRatingContainers().filter((avgEl) => avgEl.dataset.ccOriginalText.includes('?'));
      if (unrated.length === 0) return;

      const result = this._averagePercent(document.querySelectorAll('section.others-rating .star-rating .stars'));
      if (!result) return;

      for (const avgEl of unrated) {
        avgEl.querySelector('.cc-main-rating').textContent = `${result.average}%`;
        avgEl.style.color = '#fff';
        avgEl.style.backgroundColor = this._getRatingColor(result.average);
        avgEl.setAttribute('title', `spočteno z hodnocení: ${result.count}`);
      }
    }

    clearRatingsEstimate() {
      for (const avgEl of this._getRatingAverageElements()) {
        if (!avgEl.dataset.ccInitialized) continue;

        avgEl.querySelector('.cc-main-rating').textContent = avgEl.dataset.ccOriginalText;
        avgEl.style.color = avgEl.dataset.ccOriginalColor;
        avgEl.style.backgroundColor = avgEl.dataset.ccOriginalBg;

        if (avgEl.dataset.ccOriginalTitle) {
          avgEl.setAttribute('title', avgEl.dataset.ccOriginalTitle);
        } else {
          avgEl.removeAttribute('title');
        }
      }
    }

    async ratingsFromFavorites() {
      // Favourite users exist only for a logged-in user, don't ask ČSFD for them otherwise.
      if (!this.isLoggedIn || this._getRatingAverageElements().length === 0) return;

      const result = this._averagePercent(await this._getFavoriteRatingsStars());
      if (!result || !getFeatureState(RATINGS_FROM_FAVORITES_KEY)) return;

      for (const avgEl of this._getOrInitRatingContainers()) {
        if (avgEl.closest('.mobile-film-rating')) continue;
        const favSpan = avgEl.querySelector('.cc-fav-rating');
        favSpan.textContent = `oblíbení: ${result.average}%`;
        favSpan.style.display = 'inline-block';
        avgEl.querySelector('.cc-main-rating').style.position = 'absolute';
      }
      this._setMobileRatingNote('favorites', `Oblíbení ${result.average} %`);
    }

    clearRatingsFromFavorites() {
      for (const avgEl of this._getRatingAverageElements()) {
        if (!avgEl.dataset.ccInitialized) continue;
        avgEl.querySelector('.cc-fav-rating').style.display = 'none';
        avgEl.querySelector('.cc-main-rating').style.position = 'static';
      }
      this._setMobileRatingNote('favorites', '');
    }

    clearRatingsDate() {
      const caption = document.querySelector('.my-rating h3');
      if (caption?.dataset.original) {
        caption.textContent = caption.dataset.original;
        delete caption.dataset.original;
      }
      this._setMobileRatingNote('date', '');
    }

    addRatingsDate() {
      const ratingText =
        document.querySelector('span.stars-rating.initialized')?.getAttribute('title') ||
        document.querySelector('.mobile-film-rating-detail a span')?.getAttribute('title') ||
        '';
      const ratingDate = ratingText.match(/\d{2}\.\d{2}\.\d{4}/)?.[0];
      if (!ratingDate) {
        this.clearRatingsDate();
        return;
      }

      const caption = document.querySelector('.my-rating h3');
      if (caption) {
        caption.dataset.original ||= caption.textContent.trim();
        caption.innerHTML = `${caption.dataset.original}<br>${ratingDate}`;
      }
      this._setMobileRatingNote('date', `hodnoceno ${ratingDate}`);
    }

    createCurrentPageRecord({ movieId, urlSlug, parentId, parentName, fullUrl, rating, existingRecord }) {
      const computedInfo = this.getCurrentPageComputedInfo();
      return {
        ...(existingRecord || {}),
        id: buildRatingRecordId(this.userSlug, movieId),
        userSlug: this.userSlug,
        movieId,
        url: urlSlug,
        fullUrl,
        name: this.getCurrentPageName() || existingRecord?.name || '',
        year: this.getCurrentPageYear(),
        type: this.getCurrentPageType(),
        rating,
        date: this.getCurrentPageRatingDate() || existingRecord?.date || '',
        parentId,
        parentName,
        computed: computedInfo.isComputed,
        computedCount: computedInfo.computedCount,
        computedFromText: computedInfo.computedFromText,
        lastUpdate: new Date().toISOString(),
      };
    }

    async syncCurrentPageRatingWithIndexedDb() {
      if (!this.userSlug || !this.getIsLoggedIn()) return;

      const pageInfo = this.getCurrentItemUrlAndIds();
      if (!Number.isFinite(pageInfo.movieId) || !pageInfo.urlSlug) {
        if (location.pathname.includes('/film/')) {
          logActivity('ratings', `Film page: could not read the film id from ${location.pathname}`, 'warn');
        }
        return;
      }

      let pageRating = this.getCurrentPageOwnRating();
      if (pageRating === null) {
        await delay(250);
        pageRating = this.getCurrentPageOwnRating();
      }

      const existingRecord = this.stars[pageInfo.movieId];
      const storageId = buildRatingRecordId(this.userSlug, pageInfo.movieId);

      if (pageRating === null) {
        if (existingRecord) {
          const tombstone = {
            ...existingRecord,
            id: storageId,
            rating: null,
            deleted: true,
            lastUpdate: new Date().toISOString(),
          };
          await saveToIndexedDB(INDEXED_DB_NAME, RATINGS_STORE_NAME, tombstone);
          if (existingRecord.id && existingRecord.id !== storageId) {
            await deleteItemFromIndexedDB(INDEXED_DB_NAME, RATINGS_STORE_NAME, existingRecord.id);
          }
          this.stars[pageInfo.movieId] = tombstone;
          logActivity('ratings', `Rating removed on film page: ${existingRecord.name || ''} (${pageInfo.movieId})`);
          window.dispatchEvent(new CustomEvent('cc-ratings-updated'));
        } else {
          logActivity('ratings', `Film page: not rated (${pageInfo.movieId})`, 'debug');
        }
        return;
      }

      const normalizedExistingRating =
        typeof existingRecord === 'number' ? existingRecord : (existingRecord?.rating ?? NaN);

      const currentComputedInfo = this.getCurrentPageComputedInfo();
      const existingComputed = typeof existingRecord === 'object' && existingRecord?.computed === true;
      const existingComputedCount = existingRecord?.computedCount ?? null;
      const currentComputedCount = Number.isFinite(currentComputedInfo.computedCount)
        ? currentComputedInfo.computedCount
        : null;

      const computedUnchanged =
        existingComputed === currentComputedInfo.isComputed &&
        existingComputedCount === currentComputedCount &&
        (existingRecord?.computedFromText || '') === currentComputedInfo.computedFromText;

      if (normalizedExistingRating === pageRating && existingRecord?.id === storageId && computedUnchanged) {
        logActivity('ratings', `Film page: rating unchanged (${pageInfo.movieId}) = ${pageRating}`, 'debug');
        return;
      }

      const newRecord = this.createCurrentPageRecord({
        ...pageInfo,
        rating: pageRating,
        existingRecord: typeof existingRecord === 'object' ? existingRecord : undefined,
      });

      await saveToIndexedDB(INDEXED_DB_NAME, RATINGS_STORE_NAME, newRecord);
      if (existingRecord?.id && existingRecord.id !== storageId) {
        await deleteItemFromIndexedDB(INDEXED_DB_NAME, RATINGS_STORE_NAME, existingRecord.id);
      }
      this.stars[pageInfo.movieId] = newRecord;
      logActivity(
        'ratings',
        `Rating saved from film page: ${newRecord.name} (${pageInfo.movieId}) = ${pageRating === 0 ? 'odpad' : `${pageRating}*`}${newRecord.computed ? ' (computed)' : ''}`,
      );
      window.dispatchEvent(new CustomEvent('cc-ratings-updated'));
    }

    async loadStarsFromIndexedDb() {
      if (!this.userSlug) return;

      try {
        const records = await getAllFromIndexedDB(INDEXED_DB_NAME, RATINGS_STORE_NAME);
        const reconciledRecords = reconcileUserRatingRecords(records, this.userSlug);

        if (reconciledRecords.hasChanges) {
          await saveToIndexedDB(INDEXED_DB_NAME, RATINGS_STORE_NAME, reconciledRecords.normalizedRecords);
          await Promise.all(
            reconciledRecords.staleRecordIds.map((recordId) =>
              deleteItemFromIndexedDB(INDEXED_DB_NAME, RATINGS_STORE_NAME, recordId),
            ),
          );
        }

        const userRecords = reconciledRecords.normalizedRecords;

        for (const record of userRecords) {
          this.stars[record.movieId] = record;
        }
      } catch (error) {
        console.error('[CC] Failed to load stars from IndexedDB:', error);
      }
    }

    getCandidateFilmLinks() {
      const searchRoot = this.csfdPage || document;
      const searchRoots = [searchRoot];
      const movieSidebar = document.querySelector('aside.aside-movie-profile');

      if (movieSidebar && !searchRoot.contains(movieSidebar)) {
        searchRoots.push(movieSidebar);
      }

      const showInReviews = getFeatureState(SHOW_RATINGS_IN_REVIEWS_KEY);
      const showInForeignReviews = getFeatureState(SHOW_RATINGS_IN_FOREIGN_REVIEWS_KEY, true);
      const showInDiaries = getFeatureState(SHOW_RATINGS_IN_DIARIES_KEY, true); // ZDE

      const isCreatorPage = this.isOnCreatorPage();
      const isUserReviewsPage = this.isOnUserReviewsPage();
      const isOtherUser = this.isOnOtherUserProfilePage();
      const isOwnProfile = this.isOnUserProfilePage() && !isOtherUser;

      // Links containing 'page' or 'comment' query parameters (usually pagination or comment links)
      const ignoreParamRegex = /[?&](page|comment|modal|review)=/i;
      // Links missing the expected numeric film ID ("/film/12345-slug/" or, without a slug, "/film/12345/")
      const validFilmRegex = /\/film\/\d+(?:[-/?#]|$)/;

      return Array.from(
        new Set(searchRoots.flatMap((root) => Array.from(root.querySelectorAll('a[href*="/film/"]')))),
      ).filter((link) => {
        const href = link.getAttribute('href') || '';

        if (!validFilmRegex.test(href) || ignoreParamRegex.test(href) || NON_FILM_SECTION_REGEX.test(href)) {
          return false;
        }

        // Exclude links in /tvurce/ (creator) pages except for those in the filmography section
        if (isCreatorPage && link.closest('.creator-filmography')) return false;

        // Exclude links that are likely for editing reviews (identified by classes or icons)
        if (
          link.classList.contains('edit-review') ||
          link.matches('[class*="edit-review"]') ||
          link.querySelector('.icon-edit-square, img')
        ) {
          return false;
        }

        // Controls, not titles: the film's action panel, the counts in the mobile rating box and the saga "previous / next" arrows
        // (a star inside .series-control pushes the "next" arrow out of its fixed-size box).
        if (link.closest('.action-panel, .dropdown-content.control-panel, .series-control, .mobile-film-count')) {
          return false;
        }

        if (link.closest('.updated-box-header, .box-header') && !link.classList.contains('film-title-name')) {
          return false;
        }

        // Include links in related boxes only if they match the film title pattern
        if (link.closest('section.box-related, div.box-related, .box-related')) {
          return link.classList.contains('film-title-name');
        }

        // Exclude links in the ratings comparison table (/profile/xxx/prehled) to not duplicate the title links
        if (link.closest('.cc-compare-ratings-table')) {
          return false;
        }

        // Tables that already show the user's own rating in a column ("Mé hodn." in the detailed
        // search results): a star by the title would show it twice.
        if (link.closest('table')?.querySelector(':scope > thead th.rating')) {
          return false;
        }

        const linkText = link.textContent?.replace(/\s+/g, ' ').trim().toLowerCase() || '';
        if (linkText === 'více' || linkText === 'viac') return false;

        const isTitleLink = link.classList.contains('film-title-name');
        const isMovieSidebarTitleLink = isTitleLink && link.closest('aside.aside-movie-profile .article-header') !== null;
        const inlineRatingContext = this.getInlineRatingContext(link);
        const isDiaryLink = inlineRatingContext === 'diary';
        const isReviewTextLink = inlineRatingContext === 'review';

        if (isDiaryLink) {
          // Diaries should be treated differently
          if (!showInDiaries) return false;
        } else if (isReviewTextLink) {
          // Review text links should be treated differently and also depend on whether it's own or foreign profile
          if (isOtherUser) {
            if (!showInForeignReviews) return false;
          } else {
            if (!showInReviews) return false;
          }
        }

        if (isOwnProfile && isTitleLink) {
          if (isUserReviewsPage) return false;
          if (link.closest('.last-ratings table')) return false;
          // On the overview page, we want to include the title links in the main sections but exclude those in the review/rating sections to avoid duplicates and false positives
          if (this.shouldSkipProfileSectionLink(link)) return false;
        }

        if (link.closest(LINK_ICON_BLOCKED_LINK_CLOSEST_SELECTORS) && !isMovieSidebarTitleLink) {
          return false;
        }

        return true;
      });
    }

    getResolvedUserSlug() {
      if (this.userSlug) return this.userSlug;

      const resolvedUserSlug = extractUserSlug(this.userUrl || this.getCurrentUser());
      if (resolvedUserSlug) {
        this.userSlug = resolvedUserSlug;
      }

      return resolvedUserSlug;
    }

    isOnOwnRatingsPage() {
      const currentUserSlug = this.getResolvedUserSlug();
      if (!currentUserSlug) return false;
      const path = location.pathname || '';
      return path.startsWith(`/uzivatel/${currentUserSlug}/`) && RATINGS_SEGMENT_REGEX.test(path);
    }

    isOnCreatorPage() {
      return CREATOR_PAGE_REGEX.test(location.pathname || '');
    }

    isOnUserProfilePage() {
      return extractUserSlug(location.pathname);
    }

    isOnOtherUserProfilePage() {
      const pageUserSlug = this.isOnUserProfilePage();
      const currentUserSlug = this.getResolvedUserSlug();
      return Boolean(pageUserSlug && currentUserSlug && pageUserSlug !== currentUserSlug);
    }

    isOnUserOverviewPage() {
      return USER_OVERVIEW_PAGE_REGEX.test(location.pathname || '');
    }

    isOnUserReviewsPage() {
      return USER_REVIEWS_PAGE_REGEX.test(location.pathname || '');
    }

    /**
     * Determines if a given link on the user overview page should be skipped when looking for film links,
     * based on its context in the DOM. Returns 'true' if the links should be skipped
     * @param {*} link
     * @returns {boolean}
     */
    shouldSkipProfileSectionLink(link) {
      if (!this.isOnUserOverviewPage()) return false;

      const explicitReviewOrRatingContainer = link.closest(
        '[id*="review" i], [id*="recenz" i], [id*="rating" i], [id*="hodnoc" i], [id*="hodnoten" i], [class*="review" i], [class*="recenz" i], [class*="rating" i], [class*="hodnoc" i], [class*="hodnoten" i]',
      );
      const explicitDiaryContainer = link.closest(
        '[id*="diar" i], [id*="denik" i], [id*="denic" i], [class*="diar" i], [class*="denik" i], [class*="denic" i]',
      );

      if (explicitReviewOrRatingContainer && !explicitDiaryContainer) return true;

      const searchRoot = this.csfdPage || document.body;
      let sectionNode = link;

      while (sectionNode && sectionNode !== searchRoot && sectionNode !== document.body) {
        if (!(sectionNode instanceof HTMLElement)) {
          sectionNode = sectionNode.parentElement;
          continue;
        }

        const titleEl = sectionNode.querySelector(
          ':scope > .box-header h2, :scope > .box-header h3, :scope > .updated-box-header h2, :scope > .updated-box-header h3, :scope > header h2, :scope > header h3, :scope > a[data-cc-header-wrapper] > .box-header h2, :scope > a[data-cc-header-wrapper] > .box-header h3, :scope > a[data-cc-header-wrapper] > .updated-box-header h2, :scope > a[data-cc-header-wrapper] > .updated-box-header h3, :scope > h2, :scope > h3',
        );
        const sectionTitle = titleEl?.textContent?.replace(/\s+/g, ' ').trim().toLowerCase() || '';

        if (sectionTitle) {
          if (matchesCsfdTextVariant('recentReviewsOrRatingsHeading', sectionTitle)) return true;
          if (matchesCsfdTextVariant('recentDiaryHeading', sectionTitle)) return false;
        }
        sectionNode = sectionNode.parentElement;
      }
      return false;
    }

    hasNativeTitleRating(link) {
      if (!(link instanceof Element)) return false;

      const titleContainer = link.closest('h1, h2, h3, h4, h5, h6, .film-title-inline, .film-title-ellipsis');
      if (!titleContainer) return false;

      return Boolean(titleContainer.querySelector('.star-rating:not(.cc-own-rating)'));
    }

    getRatingsPageSlug() {
      return (location.pathname || '').match(RATINGS_PAGE_SLUG_REGEX)?.[1];
    }

    isOnForeignRatingsPage() {
      const ratingsPageSlug = this.getRatingsPageSlug();
      const currentUserSlug = this.getResolvedUserSlug();
      return Boolean(ratingsPageSlug && currentUserSlug && ratingsPageSlug !== currentUserSlug);
    }

    async addComparisonColumnOnOverviewPage() {
      const table = document.querySelector('.last-ratings table');

      if (!table) return;

      console.debug('🔵 Found ratings table on overview page, adding comparison column');
      table.classList.add('cc-compare-ratings-table');

      const rows = Array.from(table.querySelectorAll('tbody tr')).filter(
        (row) => row.querySelector('td.name a[href*="/film/"]') && row.querySelector('td.star-rating-only'),
      );

      await prepareReviewIcons(rows.map(getRowMovieId), this.getResolvedUserSlug());
      for (const row of rows) {
        if (row.querySelector('td.cc-my-rating-cell')) continue;

        const nameLink = row.querySelector('td.name a[href*="/film/"]');
        const ratingCell = row.querySelector('td.star-rating-only');
        const movieId = getMovieIdFromUrl(nameLink.getAttribute('href'));

        const myRatingCell = document.createElement('td');
        myRatingCell.className = 'cc-my-rating-cell star-rating-only';

        this.fillMyRatingCell(myRatingCell, movieId);
        // ratingCell.insertAdjacentElement('beforebegin', myRatingCell);
        ratingCell.insertAdjacentElement('afterend', myRatingCell);
      }
    }

    async addComparisonColumnOnForeignRatingsPage() {
      const getRatingsTables = () =>
        Array.from(
          document.querySelectorAll('#snippet--ratings table, #snippet-ratings table, .snippet-ratings table, table'),
        ).filter(
          (table) => table.querySelector('td.star-rating-only') && table.querySelector('td.name a[href*="/film/"]'),
        );

      let ratingsTables = getRatingsTables();
      if (!ratingsTables.length) {
        await delay(350);
        ratingsTables = getRatingsTables();
        if (!ratingsTables.length) return;
      }

      for (const table of ratingsTables) {
        table.classList.add('cc-compare-ratings-table');

        const rows = Array.from(table.querySelectorAll('tbody tr')).filter(
          (row) => row.querySelector('td.name a[href*="/film/"]') && row.querySelector('td.star-rating-only'),
        );

        if (!rows.length) continue;

        await prepareReviewIcons(rows.map(getRowMovieId), this.getResolvedUserSlug());
        const headerRow = table.querySelector('thead tr');
        if (headerRow && !headerRow.querySelector('.cc-my-rating-col')) {
          const colHeader = document.createElement('th');
          colHeader.className = 'cc-my-rating-col';
          colHeader.textContent = 'Moje';
          const ratingHeader = headerRow.querySelector('th.star-rating-only');
          // ratingHeader ? ratingHeader.insertAdjacentElement('beforebegin', colHeader) : headerRow.appendChild(colHeader);
          ratingHeader ? ratingHeader.insertAdjacentElement('afterend', colHeader) : headerRow.appendChild(colHeader);
        }

        for (const row of rows) {
          if (row.querySelector('td.cc-my-rating-cell')) continue;

          const nameLink = row.querySelector('td.name a[href*="/film/"]');
          const ratingCell = row.querySelector('td.star-rating-only');
          const movieId = getMovieIdFromUrl(nameLink.getAttribute('href'));

          const myRatingCell = document.createElement('td');
          myRatingCell.className = 'cc-my-rating-cell star-rating-only';

          this.fillMyRatingCell(myRatingCell, movieId);
          // ratingCell.insertAdjacentElement('beforebegin', myRatingCell);
          ratingCell.insertAdjacentElement('afterend', myRatingCell);
        }
      }
    }

    /** The user's rating of the film with the icon of their review; either may be missing. */
    createOwnRatingElement(movieId, outlined = false, withReviewIcon = true) {
      const record = this.stars[movieId];
      const ratingValue = typeof record === 'number' ? record : record?.rating;
      const stars =
        record && record.deleted !== true
          ? this.createStarElement(ratingValue, record.computed === true, record.computedCount, outlined)
          : undefined;
      const icon = withReviewIcon ? createReviewIcon(movieId) : undefined;
      if (!icon) return stars;
      if (stars) {
        stars.append(icon);
        return stars;
      }

      const element = document.createElement('span');
      element.className = 'cc-own-rating';
      if (outlined) element.classList.add('cc-own-rating-foreign-profile');
      element.append(icon);
      return element;
    }

    fillMyRatingCell(cell, movieId) {
      const element = this.createOwnRatingElement(movieId, true);
      if (!element) return;
      element.classList.remove('cc-own-rating');
      cell.append(element);
    }

    createStarElement(ratingValue, isComputed = false, computedCount = NaN, outlined = false) {
      if (!Number.isFinite(ratingValue)) return undefined;

      const starRating = document.createElement('span');
      starRating.className = 'star-rating cc-own-rating';
      if (outlined) starRating.classList.add('cc-own-rating-foreign-profile');
      if (isComputed) starRating.classList.add('computed', 'cc-own-rating-computed');

      const stars = document.createElement('span');
      stars.className = 'stars';

      if (ratingValue === 0) {
        stars.classList.add('trash');
        stars.textContent = 'odpad!';
      } else {
        const classes = ratingToStarClasses(ratingValue);
        stars.classList.add(...classes);
        // ČSFD draws the half star from this inner span (same markup as its own ratings).
        if (classes.includes('stars-half')) {
          const half = document.createElement('span');
          half.className = 'star-half';
          stars.appendChild(half);
        }
      }

      starRating.appendChild(stars);

      if (isComputed && Number.isFinite(computedCount) && computedCount > 0) {
        const sup = document.createElement('sup');
        sup.className = 'cc-own-rating-computed-count';
        sup.textContent = ` (${computedCount})`;
        starRating.appendChild(sup);
      }

      return starRating;
    }

    isInlineTextRatingLink(link) {
      if (!(link instanceof Element)) return false;

      return Boolean(
        link.closest('[data-film-review-content], span.comment') ||
        link.closest(
          '.diary-post .article-content.article-content-justify p, .diary-post .article-content.article-content-justify li',
        ) ||
        link.closest(
          'article.article-forum .article-content.article-content-icons p, article.article-forum .article-content.article-content-icons li',
        ) ||
        link.closest(
          '.article-news-content.article-content-justify p, .article-news-content.article-content-justify li',
        ) ||
        this.getInlineRatingContext(link),
      );
    }

    getInlineRatingContext(link) {
      if (!(link instanceof Element)) return undefined;

      if (
        link.closest(
          '.diary-post .article-content.article-content-justify p, .diary-post .article-content.article-content-justify li',
        )
      ) {
        return 'diary';
      }

      if (
        link.closest('[data-film-review-content], span.comment') ||
        link.closest(
          'article.article-forum .article-content.article-content-icons p, article.article-forum .article-content.article-content-icons li',
        ) ||
        link.closest('.article-news-content.article-content-justify p, .article-news-content.article-content-justify li')
      ) {
        return 'review';
      }

      const favoritesActivityTextContainer = link.closest('.favorite-users-ratings .article-content-reviewtext');
      const favoritesInlineTextNode = link.closest(
        '.favorite-users-ratings .article-content-reviewtext p, .favorite-users-ratings .article-content-reviewtext li',
      );

      if (favoritesActivityTextContainer && favoritesInlineTextNode && !link.closest('h1, h2, h3, h4, h5, h6')) {
        const activityLeadText =
          favoritesActivityTextContainer.querySelector('p')?.textContent?.replace(/\s+/g, ' ').trim().toLowerCase() || '';

        if (/(den[ií]čku|den[ií]k)/i.test(activityLeadText)) {
          return 'diary';
        }

        if (/(recenzoval|komentoval|diskutoval)/i.test(activityLeadText)) {
          return 'review';
        }
      }

      if (this.isOnUserReviewsPage() && !link.classList.contains('film-title-name')) {
        return 'review';
      }

      return undefined;
    }

    createInlineRatingGroup(link, starElement) {
      const group = document.createElement('span');
      group.className = 'cc-own-rating-inline';
      group.append(document.createTextNode('\u00A0'), starElement);
      // The icon of the link stays beside it.
      (link.closest('.cc-link-icon-inline') || link).after(group);
      return group;
    }

    makeTrailingHyphenUnbreakable(link) {
      if (!(link instanceof Element)) return;

      const walker = document.createTreeWalker(link, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          return node.textContent?.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
        },
      });

      const textNodes = [];
      while (walker.nextNode()) {
        textNodes.push(walker.currentNode);
      }

      const lastTextNode = textNodes.at(-1);
      if (!lastTextNode?.textContent) return;

      const text = lastTextNode.textContent;
      const trailingWhitespaceMatch = text.match(/\s*$/);
      const trailingWhitespace = trailingWhitespaceMatch?.[0] || '';
      const contentEnd = text.length - trailingWhitespace.length;
      if (contentEnd <= 0) return;

      const content = text.slice(0, contentEnd);
      const lastWhitespaceIndex = content.search(/\s+[^\s]*$/);
      const tokenStart = lastWhitespaceIndex >= 0 ? lastWhitespaceIndex + 1 : 0;
      const prefix = content.slice(0, tokenStart);
      const token = content.slice(tokenStart);

      if (!token.includes('-')) return;

      lastTextNode.textContent = `${prefix}${token.replace(/-/g, '\u2011')}${trailingWhitespace}`;
    }

    /** Icons of reviews by the ratings ČSFD shows itself. */
    async addNativeReviewIcons() {
      if (this.isOnOtherUserProfilePage()) return;
      await addNativeRatingReviewIcons(this.getResolvedUserSlug());
    }

    async addStars() {
      if (!getFeatureState(SHOW_RATINGS_KEY)) {
        console.debug('🟣 Ratings not added: SHOW_RATINGS_KEY disabled');
        return;
      }

      await this.addNativeReviewIcons();

      if (location.href.match(/\/(zebricky|rebricky)\//)) {
        console.debug('🟣 Ratings not added: on leaderboards page');
        return;
      }
      if (this.isOnUserReviewsPage() && !this.isOnOtherUserProfilePage()) {
        console.debug('🟣 Ratings not added: on user reviews page (not other user)');
        return;
      }
      if (this.isOnOwnRatingsPage()) {
        console.debug('🟣 Ratings not added: on own ratings page');
        return;
      }

      const isForeignProfilePage = this.isOnOtherUserProfilePage();
      const hasForeignOverviewRatingsTable = Boolean(
        isForeignProfilePage && document.querySelector('.last-ratings table'),
      );
      const hasForeignRatingsPageTable = Boolean(
        isForeignProfilePage &&
        document.querySelector('#snippet--ratings table, #snippet-ratings table, .snippet-ratings table'),
      );

      if (this.isOnForeignRatingsPage() || hasForeignRatingsPageTable) {
        console.debug('🟣 Ratings not added: on foreign ratings page — adding comparison column instead');
        return this.addComparisonColumnOnForeignRatingsPage();
      }

      // Handle the header-less table on the Overview page
      if ((this.isOnUserOverviewPage() && isForeignProfilePage) || hasForeignOverviewRatingsTable) {
        console.debug('🟣 On other user overview page — adding column to last ratings table');
        await this.addComparisonColumnOnOverviewPage();
      }

      const links = this.getCandidateFilmLinks();
      console.debug(`🔵 Found ${links.length} candidate links for adding ratings`);
      console.debug({ links });
      await prepareReviewIcons(
        links.map((link) => getMovieIdFromUrl(link.getAttribute('href'))),
        this.getResolvedUserSlug(),
      );
      const outlinedOnThisPage = isForeignProfilePage || isOnFavoritesActivityPage();

      const areIconsInTexts = getFeatureState(SHOW_REVIEW_ICONS_IN_TEXTS_KEY, true);

      for (const link of links) {
        if (link.dataset.ccStarAdded === 'true') continue;

        if (link.classList.contains('film-title-name') && !isForeignProfilePage && this.hasNativeTitleRating(link)) {
          continue;
        }

        const movieId = getMovieIdFromUrl(link.getAttribute('href'));
        const textKind = this.getInlineRatingContext(link);
        const isInText = Boolean(textKind || link.closest('.article-trivia li, .plot-full, .plot-preview'));
        const starElement = this.createOwnRatingElement(
          movieId,
          outlinedOnThisPage || textKind === 'review',
          areIconsInTexts || !isInText,
        );
        if (!starElement) continue;

        // Check if we are inside a list item that has a dedicated .time-rating block (TV program pages)
        const listItem = link.closest('.program-item, .box-item, article, li, tr');
        const timeRatingDiv = listItem ? listItem.querySelector('.time-rating') : null;

        if (timeRatingDiv) {
          timeRatingDiv.appendChild(starElement);
        } else {
          const headingAncestor = link.closest('h1, h2, h3, h4, h5, h6');
          if (headingAncestor && link.classList.contains('film-title-name')) {
            // Another user's rating comes after the year and the type, ours belongs right behind it.
            const info = isForeignProfilePage && headingAncestor.querySelector('.film-title-info');
            if (info) info.append(starElement);
            else link.insertAdjacentElement('afterend', starElement);
          } else if (headingAncestor) {
            headingAncestor.appendChild(starElement);
          } else if (this.isInlineTextRatingLink(link)) {
            this.makeTrailingHyphenUnbreakable(link);
            this.createInlineRatingGroup(link, starElement);
          } else {
            link.insertAdjacentElement('afterend', starElement);
          }
        }

        link.dataset.ccStarAdded = 'true';
      }
    }

    isOnGalleryPage() {
      return isOnGalleryPage();
    }

    isGalleryImageLinksEnabled() {
      return isGalleryImageLinksEnabled();
    }

    areLinkIconsEnabled() {
      return getFeatureState(LINK_ICONS_ENABLED_KEY, true);
    }

    getLinkIconsPosition() {
      return localStorage.getItem(LINK_ICONS_POSITION_KEY) === 'after' ? 'after' : 'before';
    }

    addConfiguredLinkIcons(root = this.csfdPage || document) {
      applyConfiguredLinkIcons(root, {
        iconsEnabled: this.areLinkIconsEnabled(),
        position: this.getLinkIconsPosition(),
        isProviderEnabled: (provider) => getFeatureState(provider.storageKey, true),
      });
    }

    refreshLinkIcons(root = this.csfdPage || document) {
      refreshConfiguredLinkIcons(root, {
        iconsEnabled: this.areLinkIconsEnabled(),
        position: this.getLinkIconsPosition(),
        isProviderEnabled: (provider) => getFeatureState(provider.storageKey, true),
      });
    }

    clearGalleryImageFormatLinks() {
      clearGalleryImageFormatLinks();
    }

    getGalleryImageFormatLinks(pictureEl) {
      return getGalleryImageFormatLinks(pictureEl);
    }

    async addGalleryImageFormatLinks() {
      return addGalleryImageFormatLinks();
    }

    /**
     * Adds a "Reagovat" button to the logged-in user's own discussion posts.
     * See discussions.js for the implementation.
     */
    enableSelfReplyInDiscussions() {
      enableSelfReplyInDiscussions();
    }

    clearSelfReplyInDiscussions() {
      clearSelfReplyInDiscussions();
    }

    addPostPermalinks() {
      addPostPermalinks();
    }

    clearPostPermalinks() {
      clearPostPermalinks();
    }
  }

  var css_248z = ".dark-mode :is(.cc-settings,.cc-ratings-table-modal,.cc-rating-detail-card,.cc-sync-modal,.cc-lc-modal,.cc-version-info-modal,.cc-rt-review-card:not(.is-on-page)){--color-white:#fff;--color-near-white-lighter:#fafafa;--color-near-white:#f7f7f7;--color-grey-lighter3:#eee;--color-grey-lighter:#ececec;--color-grey-light:#e2e2e2;--color-grey-lighter2:#e3e3e3;--color-grey-light3:#c9c9c9;--color-border:#e3e3e3;--color-grey-dark:#d2d2d2;--color-gray-stars:#c4c4c4;--color-grey-light2:#7b7b7b;--color-grey-dark6:#777;--color-grey-dark2:#393939;--color-black:#000;--color-red:#ba0305;--color-red-dark:#9c0608;--color-red-darker:#8c0406;--color-red-text:#ba0305;--color-red-dark-text:#8c0406;--color-blue:#22549c}.dark-mode :is(.cc-settings,.cc-rating-detail-card,.cc-sync-modal,.cc-lc-modal){color:#000}.dark-mode.dark-mode :where(.cc-settings,.cc-ratings-table-modal,.cc-rating-detail-card,.cc-sync-modal,.cc-lc-modal,.cc-version-info-modal,.cc-rt-review-card:not(.is-on-page)) :is(h2,h3,h4,p,ul,ol,table){color:inherit}.dark-mode.dark-mode.dark-mode :where(.cc-settings,.cc-sync-modal,.cc-lc-modal) input:not([type=checkbox]):focus{border-color:var(--color-red)}.dark-mode.dark-mode .cc-section-title{color:#444}.dark-mode.dark-mode.dark-mode :where(.cc-settings,.cc-ratings-table-modal,.cc-rating-detail-card,.cc-sync-modal,.cc-lc-modal,.cc-version-info-modal) input:not([type=checkbox]){background-color:#fff;color:#222}.dark-mode.dark-mode.dark-mode :where(.cc-settings,.cc-ratings-table-modal,.cc-rating-detail-card,.cc-sync-modal,.cc-lc-modal,.cc-version-info-modal) input::-webkit-input-placeholder{color:#777}.dark-mode.dark-mode.dark-mode :where(.cc-settings,.cc-ratings-table-modal,.cc-rating-detail-card,.cc-sync-modal,.cc-lc-modal,.cc-version-info-modal) input::-moz-placeholder{color:#777}.dark-mode.dark-mode.dark-mode :where(.cc-settings,.cc-ratings-table-modal,.cc-rating-detail-card,.cc-sync-modal,.cc-lc-modal,.cc-version-info-modal) input::-ms-input-placeholder{color:#777}.dark-mode.dark-mode.dark-mode :where(.cc-settings,.cc-ratings-table-modal,.cc-rating-detail-card,.cc-sync-modal,.cc-lc-modal,.cc-version-info-modal) input::placeholder{color:#777}.dark-mode.dark-mode :where(.cc-settings,.cc-ratings-table-modal,.cc-rating-detail-card,.cc-sync-modal,.cc-lc-modal,.cc-version-info-modal) select:not(:focus),.dark-mode.dark-mode.dark-mode :where(.cc-settings,.cc-ratings-table-modal,.cc-rating-detail-card,.cc-sync-modal,.cc-lc-modal,.cc-version-info-modal) input:not([type=checkbox]):not(:focus){border-color:#d3d3d3}.dark-mode.dark-mode :where(.cc-settings,.cc-ratings-table-modal,.cc-rating-detail-card,.cc-sync-modal,.cc-lc-modal,.cc-version-info-modal) select{background-color:#fff;background-image:none}.dark-mode.dark-mode .cc-settings .cc-select-compact{background-image:url('data:image/svg+xml;utf8,<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"10\" height=\"10\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"%23777777\" stroke-width=\"2.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><polyline points=\"6 9 12 15 18 9\"></polyline></svg>')}.dropdown-content.cc-settings{background-color:#fff!important;border:1px solid #eaeaea;border-radius:8px;border-top:none;-webkit-box-shadow:0 12px 34px rgba(0,0,0,.15),0 4px 12px rgba(0,0,0,.08);box-shadow:0 12px 34px rgba(0,0,0,.15),0 4px 12px rgba(0,0,0,.08);-webkit-box-sizing:border-box;box-sizing:border-box;display:-webkit-box;display:-ms-flexbox;display:flex;margin-top:0;overflow:hidden;padding:0;right:8px!important;top:100%;width:360px;z-index:10000!important;-webkit-box-orient:vertical;-webkit-box-direction:normal;-ms-flex-direction:column;flex-direction:column;max-height:min(65vh,calc(100vh - 48px));min-height:0}header.page-header.user-logged .header-bar>li.cc-menu-item .dropdown-content.cc-settings,header.page-header.user-not-logged .header-bar>li.cc-menu-item .dropdown-content.cc-settings{left:auto;margin-top:-4px;right:0;z-index:10000!important}.dropdown-content.cc-settings.cc-settings-pinned-root{border-radius:10px;border-top:1px solid #eaeaea;display:-webkit-box!important;display:-ms-flexbox!important;display:flex!important;left:auto;margin-top:0!important;max-height:min(65vh,calc(100vh - 60px));opacity:1!important;position:fixed!important;right:30px;top:30px;visibility:visible!important;width:388px;z-index:10020!important}@media (max-width:450px){.dropdown-content.cc-settings.cc-settings-pinned-root{left:8px;right:8px;width:auto}}.cc-settings-shell{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-orient:vertical;-webkit-box-direction:normal;-ms-flex-direction:column;flex-direction:column;-webkit-box-flex:1;-ms-flex:1 1 auto;flex:1 1 auto;height:100%;min-height:0;width:100%}.cc-settings-shell-foot,.cc-settings-shell-head{-webkit-box-flex:0;background:#fff;-ms-flex:0 0 auto;flex:0 0 auto}.cc-settings-shell-head{border-bottom:1px solid #efefef}.cc-settings-shell-foot{border-top:1px solid #efefef}.cc-settings-shell-body{background:#fff;display:-webkit-box;display:-ms-flexbox;display:flex;overflow:hidden}.cc-settings-scroll-region,.cc-settings-shell-body{-webkit-box-flex:1;-ms-flex:1 1 auto;flex:1 1 auto;min-height:0}.cc-settings-scroll-region{overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin}.cc-head-tools .cc-settings-pin-close{display:none!important}.dropdown-content.cc-settings.cc-settings-pinned-root .cc-settings-pin-close{display:-webkit-inline-box!important;display:-ms-inline-flexbox!important;display:inline-flex!important}.dropdown-content.cc-settings .dropdown-content-head{position:relative}.dropdown-content.cc-settings.cc-settings-pinned-root .right-head{padding-right:34px;position:relative}.dropdown-content.cc-settings.cc-settings-pinned-root .cc-settings-pin-close{position:absolute;right:0;top:50%;-webkit-transform:translateY(-50%);transform:translateY(-50%)}.dropdown-content.cc-settings.cc-settings-pinned-root .left-head{cursor:move;-webkit-user-select:none;-moz-user-select:none;-ms-user-select:none;user-select:none}.dropdown-content.cc-settings.cc-settings-pinned-root .left-head a,.dropdown-content.cc-settings.cc-settings-pinned-root .left-head button,.dropdown-content.cc-settings.cc-settings-pinned-root .left-head input,.dropdown-content.cc-settings.cc-settings-pinned-root .left-head select,.dropdown-content.cc-settings.cc-settings-pinned-root .left-head textarea{cursor:pointer}.dropdown-content.cc-settings .cc-settings-section,.dropdown-content.cc-settings .dropdown-content-head{-webkit-box-sizing:border-box;box-sizing:border-box;margin:0;width:100%}.cc-settings-section .cc-settings-section-content{-webkit-box-sizing:border-box;box-sizing:border-box;padding:10px;width:100%}.cc-settings-section+.cc-settings-section .cc-settings-section-content{border-top:1px solid #efefef}.cc-settings-shell-body .cc-settings-section:first-child .cc-settings-section-content,.cc-settings-shell-foot .cc-settings-section+.cc-settings-section .cc-settings-section-content,.cc-settings-shell-head .cc-settings-section+.cc-settings-section .cc-settings-section-content{border-top:none}.dropdown-content.cc-settings .left-head{display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex;-webkit-box-orient:vertical;-webkit-box-direction:normal;-ms-flex-direction:column;flex-direction:column;-webkit-box-align:start;-ms-flex-align:start;align-items:flex-start;gap:2px}.dropdown-content.cc-settings .left-head h2{line-height:1.1;margin:0}.user-link.csfd-compare-menu{position:relative}.cc-menu-update-pill{background:#ffefbe;border:1px solid #efdb9d;border-radius:10px;-webkit-box-sizing:border-box;box-sizing:border-box;color:rgba(70,50,0,.733);font-size:10px;font-weight:700;height:16px;line-height:14px;min-width:16px;opacity:0;padding:0 4px;position:absolute;right:0;text-align:center;top:3px}.cc-menu-update-pill.is-visible{opacity:1;-webkit-transform:translateY(0);transform:translateY(0)}.cc-version-row{display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;gap:6px}.cc-version-link{color:#555;font-size:11px;line-height:1;opacity:.9;text-decoration:none}.cc-version-link:hover{color:#aa2c16;text-decoration:underline}.cc-version-status{background:#b8b8b8;border-radius:999px;display:inline-block;height:8px;opacity:0;pointer-events:none;text-decoration:none;-webkit-transition:opacity .18s ease;transition:opacity .18s ease;width:8px}.cc-version-status.is-visible{opacity:1}.cc-version-status.is-checking{background:#9ca3af}.cc-version-status.is-ok{background:rgba(52,191,36,.69)}.cc-version-status.is-error{background:#9b9b9b}.cc-version-status.is-update{background:#ffefbe;border:1px solid #efdb9d;border-radius:999px;color:#6d5200;font-size:10px;font-weight:700;height:auto;letter-spacing:.02em;line-height:1.3;padding:1px 6px;pointer-events:auto;white-space:nowrap;width:auto}.cc-version-status.is-update:hover{background:#f8e39b;border-color:#d7bf72;color:#5f4700}.cc-head-right,.cc-head-tools{display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;gap:4px}.cc-version-info-btn{font-weight:700}.cc-version-info-btn svg{height:15px;width:15px}.cc-sync-icon-btn{border:1px solid #cfcfcf;border-radius:8px;display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex;height:28px;width:28px;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:center;-ms-flex-pack:center;background:#fff;color:#202020;cursor:pointer;justify-content:center;padding:0;text-decoration:none;-webkit-transition:background-color .15s ease,border-color .15s ease,color .15s ease;transition:background-color .15s ease,border-color .15s ease,color .15s ease}.cc-sync-icon-btn:focus-visible,.cc-sync-icon-btn:hover{background:#f3f3f3;border-color:#bdbdbd;color:#aa2c16;outline:none}.cc-sync-icon-btn.is-enabled{background:#cae8cd!important;border-color:#6bb475!important;color:#184e21!important}.cc-badge{background-color:#2c3e50;border-radius:6px;color:#fff;cursor:help;font-size:11.2px;font-size:.7rem;font-weight:700;line-height:1.4;padding:2px 6px}.cc-badge-red{background-color:#aa2c16}.cc-badge-black{background-color:#000}.cc-button{border:none;border-radius:7px;color:#fff;display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex;padding:6px 8px;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:center;-ms-flex-pack:center;cursor:pointer;font-size:12px;font-weight:600;height:auto;justify-content:center;line-height:1.2;-webkit-transition:background .2s,color .2s;transition:background .2s,color .2s}.cc-button-red,.cc-button-red:focus{background-color:#aa2c16}.cc-button-red:hover{background-color:#8b2414}.cc-button-red:active{background-color:#7a1f12}.cc-button-black{background-color:#242424!important;color:#fff!important}.cc-button-black:active{background-color:#000!important}.cc-button-black:hover:not(:active){background-color:#4a4a4a!important}.cc-button-quiet,.cc-button-quiet:focus{background:#f0f0f0;color:#666!important}.cc-button-quiet:hover{background:#e2e2e2;color:#222!important}.cc-button-outline,.cc-button-outline:focus{background:#fff;border:1.5px solid #aa2c16;color:#aa2c16!important}.cc-button-outline:hover{background:#aa2c16;color:#fff!important}.cc-button:focus-visible{outline:2px solid #1f4f8f;outline-offset:2px}.cc-button:disabled{opacity:.5;pointer-events:none}.cc-settings-actions .cc-span-all{grid-column:1/-1}.cc-button-iconed{gap:5px}.cc-button-icon,.cc-button-iconed{display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:center;-ms-flex-pack:center;justify-content:center}.cc-button-icon{height:12px;width:12px}.cc-settings-actions{display:grid;gap:5px;grid-template-columns:repeat(3,minmax(0,1fr))}.cc-load-title{margin-bottom:5px}.cc-settings-actions .cc-button{min-width:0;padding-inline:4px;width:100%}.cc-settings-actions .cc-button-iconed span:last-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.cc-section-title{color:#444;font-size:12px;font-weight:700;margin:0 0 8px}.cc-menu-tools{display:-webkit-box;display:-ms-flexbox;display:flex;position:sticky;top:0;z-index:20;-webkit-box-align:center;-ms-flex-align:center;align-items:center;background:#fff;gap:4px;padding:10px 10px 8px}.cc-menu-search{position:relative;-webkit-box-flex:1;-ms-flex:1;flex:1;min-width:0}.cc-menu-search svg{color:#999;left:10px;pointer-events:none;position:absolute;top:50%;-webkit-transform:translateY(-50%);transform:translateY(-50%)}.cc-settings .cc-menu-search input{background:#fff;border:1px solid #ddd;border-radius:8px;-webkit-box-shadow:none;box-shadow:none;-webkit-box-sizing:border-box;box-sizing:border-box;color:#222;font-size:12px;height:32px;margin:0;min-width:0;padding:0 30px;width:100%}.cc-settings .cc-menu-search input:focus{border-color:#aa2c16;outline:none}.cc-settings :is(#cc-menu-search-clear,#cc-menu-toggle-all,#cc-ratings-progress-close){display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-flex:0;-ms-flex:none;flex:none;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:center;-ms-flex-pack:center;background:none;border:0;color:#999;cursor:pointer;font-size:18px;height:32px;justify-content:center;line-height:1;margin:0;padding:0;width:28px}.cc-settings :is(#cc-menu-search-clear,#cc-menu-toggle-all,#cc-ratings-progress-close):is(:hover,:focus-visible){background:none;color:#aa2c16}.cc-settings :is(#cc-menu-search-clear,#cc-menu-toggle-all)[hidden]{display:none}.cc-settings #cc-menu-search-clear{position:absolute;right:0;top:0}.cc-settings-section .cc-settings-section-content.cc-menu-categories{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-orient:vertical;-webkit-box-direction:normal;border-top:0;-ms-flex-direction:column;flex-direction:column;gap:6px;padding-top:0}.cc-category{background:#fff;border:1px solid #e8e8e8;border-radius:8px}.cc-category-head{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;border-radius:7px;color:#222;cursor:pointer;font-size:13px;font-weight:600;gap:10px;line-height:18px;padding:9px 11px;-webkit-user-select:none;-moz-user-select:none;-ms-user-select:none;user-select:none}.cc-category-head:hover{background:#f7f7f7}.cc-category-head:focus-visible{outline:2px solid #aa2c16;outline-offset:-2px}.cc-category-icon{-webkit-box-flex:0;color:#aa2c16;-ms-flex:none;flex:none}.cc-category-count{color:#888;font-size:11px;font-weight:400;margin-left:auto}.cc-category-head .cc-chevron{-webkit-box-flex:0;-ms-flex:none;flex:none;margin-left:0}.cc-category:not(.is-open) .cc-chevron{-webkit-transform:rotate(-90deg);transform:rotate(-90deg)}.cc-category.is-open .cc-category-head{background:#f7f7f7;border-radius:7px 7px 0 0}.cc-category:not(.is-open)>.cc-config-list,.cc-settings .cc-search-miss{display:none!important}.cc-menu-categories.is-searching .cc-category-head{cursor:default}.cc-menu-categories.is-searching .cc-category-head :is(.cc-chevron,.cc-category-count){visibility:hidden}.cc-menu-no-match{color:#777;font-size:12px;margin:0;padding:14px 0;text-align:center}.cc-config-list{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-orient:vertical;-webkit-box-direction:normal;-ms-flex-direction:column;flex-direction:column;gap:1px;padding:6px 2px 8px 28px}.cc-config-list>.cc-setting-row{padding-left:9px;padding-right:9px}.cc-setting-row{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-backface-visibility:hidden;backface-visibility:hidden;background-color:#fff;border-radius:4px;contain:layout;gap:8px;min-height:18px;padding:4px 0;position:relative;-webkit-transform:translateZ(0);transform:translateZ(0);z-index:1}.cc-settings .cc-setting-row label{margin:0}.cc-setting-row:hover{background:#f8f8f8;z-index:10}.cc-setting-label{color:#333;cursor:inherit;font-size:12px;font-weight:500;line-height:1.3}.cc-setting-label-content{display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;gap:4px}.cc-link-icons-preview-after .cc-setting-label-content-with-leading-icon{-webkit-box-orient:horizontal;-webkit-box-direction:reverse;-ms-flex-direction:row-reverse;flex-direction:row-reverse}.cc-link-icons-preview-after .cc-setting-row,.cc-link-icons-preview-before .cc-setting-row{min-height:24px}.cc-setting-leading-icon{display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:center;-ms-flex-pack:center;height:16px;justify-content:center;width:16px;-webkit-box-flex:0;-ms-flex:0 0 16px;flex:0 0 16px;line-height:1;-webkit-transform:translateY(-1px);transform:translateY(-1px)}.cc-setting-leading-icon svg{display:block;height:100%;width:100%}.cc-grow{-webkit-box-flex:1;-ms-flex-positive:1;flex-grow:1}.cc-switch{display:inline-block;height:16px;position:relative;width:28px;-ms-flex-negative:0;flex-shrink:0}.cc-switch input{opacity:0;pointer-events:none;position:absolute}.cc-switch-bg{background-color:#d4d4d4;border-radius:20px;bottom:0;cursor:pointer;left:0;right:0;top:0}.cc-switch-bg,.cc-switch-bg:before{position:absolute;-webkit-transition:.25s ease;transition:.25s ease}.cc-switch-bg:before{background-color:#fff;border-radius:50%;bottom:2px;-webkit-box-shadow:0 1px 2px rgba(0,0,0,.2);box-shadow:0 1px 2px rgba(0,0,0,.2);content:\"\";height:12px;left:2px;width:12px}.cc-switch input:checked+.cc-switch-bg{background-color:#aa2c16}.cc-switch input:focus-visible+.cc-switch-bg{-webkit-box-shadow:0 0 0 2px rgba(170,44,22,.4);box-shadow:0 0 0 2px rgba(170,44,22,.4)}.cc-switch input:checked+.cc-switch-bg:before{-webkit-transform:translateX(12px);transform:translateX(12px)}.cc-setting-group{position:relative;z-index:1}.cc-setting-group>.cc-setting-row{padding:4px 9px}.cc-setting-group:focus-within,.cc-setting-group:hover{z-index:10}.cc-setting-collapse-trigger{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-flex:1;-ms-flex-positive:1;cursor:pointer;flex-grow:1;-webkit-user-select:none;-moz-user-select:none;-ms-user-select:none;user-select:none}.cc-setting-collapse-trigger:hover .cc-setting-label{color:#aa2c16}.cc-info-icon:focus-visible,.cc-setting-collapse-trigger:focus-visible{border-radius:3px;outline:2px solid #aa2c16;outline-offset:2px}.cc-chevron{color:#888;height:14px;margin-left:auto;-webkit-transition:-webkit-transform .2s ease;transition:-webkit-transform .2s ease;transition:transform .2s ease;transition:transform .2s ease,-webkit-transform .2s ease;width:14px}.cc-setting-group.is-collapsed .cc-chevron{-webkit-transform:rotate(-90deg);transform:rotate(-90deg)}.cc-setting-sub{-webkit-box-sizing:border-box;box-sizing:border-box;display:-webkit-box;display:-ms-flexbox;display:flex;padding:4px 9px 6px 36px;-webkit-box-orient:vertical;-webkit-box-direction:normal;-ms-flex-direction:column;flex-direction:column;gap:2px}.cc-setting-group.is-collapsed .cc-setting-sub,.cc-setting-sub[hidden]{display:none}.cc-setting-sub.is-disabled{filter:url('data:image/svg+xml;charset=utf-8,<svg xmlns=\"http://www.w3.org/2000/svg\"><filter id=\"filter\"><feColorMatrix type=\"matrix\" color-interpolation-filters=\"sRGB\" values=\"0.2126 0.7152 0.0722 0 0 0.2126 0.7152 0.0722 0 0 0.2126 0.7152 0.0722 0 0 0 0 0 1 0\" /></filter></svg>#filter');-webkit-filter:grayscale(100%);filter:grayscale(100%);opacity:.45;pointer-events:none}.cc-form-field{color:#444;display:grid;font-size:11px;gap:4px}.cc-sub-inline-field{border-top:1px solid #f1e4de;margin-top:2px;padding-top:6px}.cc-sub-inline-control{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:justify;-ms-flex-pack:justify;gap:8px;justify-content:space-between;min-height:24px}.cc-sub-inline-label{color:#555;font-size:11px}.cc-setting-sub .cc-form-field:last-child{padding-bottom:6px}.cc-form-field input[type=text]{border:1px solid #d4d4d4;border-radius:6px;-webkit-box-sizing:border-box;box-sizing:border-box;font-size:11px;line-height:1.2;padding:6px 8px;width:100%}.cc-button-small{font-size:11px;padding:4px 10px}.cc-setting-icons{-ms-flex-align:center;gap:6px}.cc-setting-action,.cc-setting-icons{display:-webkit-box;display:-ms-flexbox;display:flex;margin-left:auto;-webkit-box-align:center;align-items:center}.cc-setting-action{-webkit-box-flex:0;-ms-flex:none;flex:none;-ms-flex-align:center;-webkit-box-pack:center;-ms-flex-pack:center;background:none;border:0;color:#999;cursor:pointer;height:22px;justify-content:center;padding:0;width:22px}.cc-setting-action:focus,.cc-setting-action:hover{background:none;color:#ba0305}.cc-setting-row:has(>.cc-switch input:not(:checked)) .cc-setting-action{display:none}.cc-info-icon{color:#a0a0a0;display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:center;-ms-flex-pack:center;background:transparent;border:none;cursor:pointer;justify-content:center;padding:0;position:relative;-webkit-transition:color .2s ease;transition:color .2s ease}.cc-info-icon:hover{color:#aa2c16}@media (hover:hover){.cc-setting-row:not(:hover):not(:focus-within) .cc-info-icon{opacity:0}}.cc-info-icon:after,.cc-info-icon:before{content:none}.cc-settings-info-tooltip{left:0;opacity:0;pointer-events:none;position:fixed;top:0;-webkit-transform:translateY(4px);transform:translateY(4px);-webkit-transition:opacity .18s ease,-webkit-transform .18s ease;transition:opacity .18s ease,-webkit-transform .18s ease;transition:opacity .18s ease,transform .18s ease;transition:opacity .18s ease,transform .18s ease,-webkit-transform .18s ease;visibility:hidden;z-index:10031}.cc-settings-info-tooltip.is-open{opacity:1;-webkit-transform:translateY(0);transform:translateY(0);visibility:visible}.cc-settings-info-tooltip-body{background-color:#242424;border-radius:6px;-webkit-box-shadow:0 4px 15px rgba(0,0,0,.2);box-shadow:0 4px 15px rgba(0,0,0,.2);color:#fff;font-size:11px;font-weight:500;line-height:1.4;max-width:240px;padding:8px 12px;position:relative;text-align:left;white-space:pre-wrap;width:-webkit-max-content;width:-moz-max-content;width:max-content}.cc-settings-info-tooltip-arrow{border-color:#242424 transparent transparent;border-style:solid;border-width:5px 5px 0;left:20px;position:absolute;top:100%;-webkit-transform:translateX(-50%);transform:translateX(-50%)}.cc-ratings-progress{background:#f9f9f9;border:1px solid #e4e4e4;border-radius:6px;margin:0;padding:8px}.cc-ratings-progress-head{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-pack:justify;-ms-flex-pack:justify;justify-content:space-between;-webkit-box-align:start;-ms-flex-align:start;align-items:flex-start;color:#555;font-size:11px;gap:10px;margin-bottom:6px}#cc-ratings-progress-label{-webkit-box-flex:1;-ms-flex:1;flex:1;line-height:1.3;min-height:2.6em;min-width:0}#cc-ratings-progress-count{-webkit-box-flex:0;-ms-flex:0 0 auto;flex:0 0 auto;white-space:nowrap}.cc-ratings-progress-icon,.cc-settings .cc-ratings-progress:not([data-status=done]):not([data-status=stopped]):not([data-status=error]) #cc-ratings-progress-close{display:none}.cc-ratings-progress:is([data-status=done],[data-status=stopped],[data-status=error]){--cc-status-color:#6b6b6b}.cc-ratings-progress[data-status=done]{--cc-status-color:#2e7d32;background:#f1f8f1;border-color:#bfdcc1}.cc-ratings-progress[data-status=error]{--cc-status-color:#aa2c16;background:#fdf3f1;border-color:#ecc4bc}.cc-ratings-progress:is([data-status=done],[data-status=stopped],[data-status=error]) .cc-ratings-progress-head{-webkit-box-align:center;-ms-flex-align:center;align-items:center;color:#222;font-size:12px;margin-bottom:0}.cc-ratings-progress:is([data-status=done],[data-status=stopped],[data-status=error]) .cc-ratings-progress-icon{-webkit-box-sizing:border-box;box-sizing:border-box;display:block;-webkit-box-flex:0;background:var(--cc-status-color);border-radius:50%;color:#fff;-ms-flex:none;flex:none;height:20px;padding:3px;width:20px}.cc-ratings-progress:is([data-status=done],[data-status=stopped],[data-status=error]) #cc-ratings-progress-label{min-height:0}.cc-ratings-progress:is([data-status=done],[data-status=stopped],[data-status=error]) :is(#cc-ratings-progress-count,.cc-ratings-progress-track){display:none}.cc-settings #cc-ratings-progress-close{height:20px;width:20px}.cc-ratings-progress-track{background:#e6e6e6;border-radius:999px;height:8px;overflow:hidden;width:100%}.cc-ratings-progress-bar{background:-webkit-gradient(linear,left top,right top,from(#aa2c16),to(#d13b1f));background:linear-gradient(90deg,#aa2c16,#d13b1f);border-radius:999px;height:100%;-webkit-transition:width .25s ease;transition:width .25s ease;width:0}.cc-ratings-progress-actions{display:-webkit-box;display:-ms-flexbox;display:flex;margin-top:6px;-webkit-box-pack:end;-ms-flex-pack:end;justify-content:flex-end}.cc-ratings-progress-actions:has(>[hidden]){display:none}.cc-ratings-cancel-link{background:transparent;border:0;border-radius:4px;color:#7a7a7a;cursor:pointer;font-size:11px;padding:2px 6px;text-decoration:none;-webkit-transition:background-color .15s ease,color .15s ease;transition:background-color .15s ease,color .15s ease}.cc-ratings-cancel-link:hover{background:rgba(0,0,0,.06);color:#444}.cc-maint-actions{display:-webkit-box;display:-ms-flexbox;display:flex;-ms-flex-wrap:wrap;flex-wrap:wrap;-webkit-box-align:center;-ms-flex-align:center;align-items:center;gap:6px;min-height:23px}.cc-dev-only{display:none!important}body.cc-dev-mode-active .cc-maint-actions.cc-dev-only{display:-webkit-box!important;display:-ms-flexbox!important;display:flex!important;margin-bottom:6px}#cc-maint-dev-btn{display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:center;-ms-flex-pack:center;justify-content:center;min-width:74px;text-align:center}#cc-maint-dev-btn:active,#cc-maint-dev-btn:hover{-webkit-transform:none;transform:none}.cc-version-info-overlay{background:rgba(0,0,0,.36);display:none;inset:0;position:fixed;z-index:10030;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:center;-ms-flex-pack:center;backdrop-filter:blur(2px);-webkit-backdrop-filter:blur(2px);-webkit-box-sizing:border-box;box-sizing:border-box;justify-content:center;overscroll-behavior:contain;padding:16px}.cc-version-info-overlay.is-open{display:-webkit-box;display:-ms-flexbox;display:flex}.cc-version-info-modal{background:#fff;border-radius:10px;-webkit-box-shadow:0 20px 45px rgba(0,0,0,.25);box-shadow:0 20px 45px rgba(0,0,0,.25);color:#222;display:grid;grid-template-rows:auto minmax(0,1fr);max-height:min(86vh,920px);overflow:hidden;width:min(850px,100%)}.cc-version-info-head{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:justify;-ms-flex-pack:justify;border-bottom:1px solid #ececec;justify-content:space-between;padding:12px 14px}.cc-version-info-head.is-title-hidden{-webkit-box-pack:end;-ms-flex-pack:end;border-bottom:0;justify-content:flex-end;padding-bottom:0}.cc-version-info-title-wrap{min-width:0}.cc-version-info-head h3{font-size:14px;font-weight:700;margin:0}.cc-version-info-close{background:transparent;border:0;border-radius:7px;color:#666;cursor:pointer;font-size:20px;height:28px;line-height:1;width:28px}.cc-version-info-close:hover{background:#f1f1f1;color:#222}.cc-version-info-body{font-size:13px;line-height:1.7;overflow:auto;overscroll-behavior:contain;padding:18px 20px}.cc-version-info-modal.is-whats-new-modal .cc-version-info-body{padding-top:10px}.cc-version-info-foot{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:end;-ms-flex-pack:end;border-top:1px solid #efefef;justify-content:flex-end;margin-top:0;padding:10px 14px 14px}.cc-version-info-meta{display:grid;gap:12px;margin-bottom:22px}.cc-version-info-key{color:#666;font-size:11px;font-weight:700;letter-spacing:.03em;text-transform:uppercase}.cc-version-info-value{color:#222;font-size:14px;min-width:0}.cc-version-info-meta-cards{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-ms-flex-wrap:wrap;flex-wrap:wrap;gap:12px}.cc-version-info-card{min-width:150px;-webkit-box-flex:1;background:#fafafa;border:1px solid #ececec;border-radius:10px;-ms-flex:1 1 150px;flex:1 1 150px;padding:10px 12px}.cc-version-info-card .cc-version-info-value{font-size:19px;font-weight:700;line-height:1.2;margin-top:4px}.cc-version-info-status-row{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;min-height:20px}.cc-version-shortcuts{margin:0 0 22px}.cc-version-shortcuts-list{display:grid;gap:8px}.cc-version-shortcut-item{display:grid;gap:10px 14px;grid-template-columns:minmax(180px,auto) minmax(0,1fr);-webkit-box-align:center;-ms-flex-align:center;align-items:center;border-bottom:1px solid #efefef;padding:8px 0}.cc-version-shortcut-item:last-child{border-bottom:0;padding-bottom:0}.cc-version-shortcut-keys{color:#444;-ms-flex-wrap:wrap;flex-wrap:wrap;gap:6px}.cc-version-shortcut-keys,.cc-version-shortcut-keys kbd{display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center}.cc-version-shortcut-keys kbd{-webkit-box-pack:center;-ms-flex-pack:center;background:#fff;border:solid #d6d6d6;border-radius:7px;border-width:1px 1px 2px;-webkit-box-shadow:inset 0 -1px 0 rgba(0,0,0,.04);box-shadow:inset 0 -1px 0 rgba(0,0,0,.04);color:#222;font-family:inherit;font-size:12px;font-weight:700;justify-content:center;line-height:1;min-width:32px;padding:3px 8px}.cc-version-shortcut-text{color:#444;line-height:1.5}.cc-version-info-section-title{color:#222;font-size:15px;font-weight:700;margin:0 0 14px}.cc-version-info-empty,.cc-version-info-loading{color:#666;margin:0 0 12px}.cc-version-info-warning{background:#fff6e8;border:1px solid #f0d2a8;border-radius:10px;color:#8a5a14;margin:0 0 12px;padding:10px 12px}.cc-version-info-status{display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;font-weight:600;gap:6px}.cc-version-info-status-dot{background:#8f8f8f;border-radius:999px;height:8px;width:8px}.cc-version-info-status.is-update .cc-version-info-status-dot{background:#aa2c16}.cc-version-changelog-section+.cc-version-changelog-section{border-top:1px solid #e7e7e7;margin-top:28px;padding-top:28px}.cc-version-changelog-section{padding:2px 0 0}.cc-version-update-summary{margin-bottom:22px}.cc-version-update-title{color:#202020;font-size:20px;font-weight:700;line-height:1.25;margin:0 0 10px}.cc-version-update-text{color:#555;font-size:14px;margin:0}.cc-version-markdown-heading-version{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:baseline;-ms-flex-align:baseline;align-items:baseline;border-bottom:1px solid #e8e8e8;gap:10px;margin:0 0 14px;padding-bottom:10px}.cc-version-markdown-version{color:#202020;font-size:20px;font-weight:700}.cc-version-markdown-date{color:#8a8a8a;font-size:14px;font-weight:400}.cc-version-markdown-kind-item-icon{height:16px;width:16px;-webkit-box-flex:0;display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex;-ms-flex:0 0 16px;flex:0 0 16px;margin-top:.15em;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:center;-ms-flex-pack:center;justify-content:center}.cc-version-markdown-kind-item.is-new .cc-version-markdown-kind-item-icon,.cc-version-markdown-list>li.is-new{position:relative}.cc-version-markdown-kind-item.is-new .cc-version-markdown-kind-item-icon:after,.cc-version-markdown-list>li.is-new:after{background:rgba(186,3,5,.6);border-radius:50%;content:\"\";height:4px;left:19px;position:absolute;top:50%;-webkit-transform:translateY(-50%);transform:translateY(-50%);width:4px}.cc-version-markdown-list>li.is-new:after{left:-8px;top:.65em}.cc-version-markdown-kind-item-icon svg{display:block;height:16px;width:16px}.cc-version-markdown-kind-list{list-style:none;margin:0 0 12px;padding:0}.cc-version-markdown-kind-item{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:start;-ms-flex-align:start;align-items:flex-start;color:#333;gap:10px}.cc-version-markdown-kind-item+.cc-version-markdown-kind-item{margin-top:8px}.cc-version-markdown-kind-item.is-added .cc-version-markdown-kind-item-icon{color:#2ba24c}.cc-version-markdown-kind-item.is-changed .cc-version-markdown-kind-item-icon{color:#3b78c2}.cc-version-markdown-kind-item.is-development .cc-version-markdown-kind-item-icon{color:#6b7280}.cc-version-markdown-kind-item.is-fixed .cc-version-markdown-kind-item-icon{color:#d98d19}.cc-version-markdown-kind-item-text{min-width:0;padding-top:1px}.cc-version-markdown-heading{color:#202020;line-height:1.3;margin:0 0 12px}.cc-version-markdown-heading-1{font-size:21px}.cc-version-markdown-heading-2{font-size:18px;margin-top:8px}.cc-version-markdown-heading-3,.cc-version-markdown-heading-4{color:#333;font-size:15px}.cc-version-markdown-paragraph{color:#333;margin:0 0 14px}.cc-version-markdown-list{margin:0 0 16px 22px;padding:0}.cc-version-markdown-list li+li{margin-top:8px}.cc-version-markdown-rule{border:0;border-top:1px solid #ececec;margin:14px 0}.cc-version-markdown-pre{background:#f6f6f6;border-radius:8px;margin:0 0 12px;overflow:auto;padding:10px 12px}.cc-version-markdown-heading code,.cc-version-markdown-kind-item-text code,.cc-version-markdown-list code,.cc-version-markdown-paragraph code,.cc-version-markdown-pre code{font-family:Consolas,Courier New,monospace}.cc-version-markdown-heading code,.cc-version-markdown-kind-item-text code,.cc-version-markdown-list code,.cc-version-markdown-paragraph code{background:#fafafa;border:solid #d6d6d6;border-radius:6px;border-width:1px 1px 2px;-webkit-box-shadow:inset 0 -1px 0 rgba(0,0,0,.04);box-shadow:inset 0 -1px 0 rgba(0,0,0,.04);color:#222;display:inline-block;font-size:.86em;font-weight:500;line-height:1.1;margin:0 1px;padding:3px 7px;vertical-align:baseline;white-space:nowrap}.cc-version-info-body a{color:#1f4f8f;text-decoration:none}.cc-version-info-body a:hover{text-decoration:underline}.cc-version-markdown-image{background:#fff;border:1px solid #ececec;border-radius:8px;display:block;height:auto;margin:16px auto 6px;max-width:100%}.cc-version-markdown-paragraph-image{text-align:center}body.cc-version-info-open{overflow:hidden}@media (max-width:768px){.cc-version-info-body{font-size:12.5px;padding:16px}.cc-version-info-meta,.cc-version-info-meta-cards{gap:10px}.cc-version-info-card{min-width:0}.cc-version-shortcut-item{gap:6px;grid-template-columns:1fr}.cc-version-changelog-section{padding:2px 0 0}.cc-version-markdown-heading-version{-webkit-box-orient:vertical;-webkit-box-direction:normal;-ms-flex-direction:column;flex-direction:column;-webkit-box-align:start;-ms-flex-align:start;align-items:flex-start;gap:4px}}.cc-ratings-table-overlay{display:none;inset:0;position:fixed;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:center;-ms-flex-pack:center;background:rgba(0,0,0,.45);justify-content:center;padding:clamp(16px,2.5vh,40px) 24px;z-index:10010}.cc-ratings-table-overlay.is-open{display:-webkit-box;display:-ms-flexbox;display:flex}.cc-ratings-table-search{border:1px solid #d8d8d8;border-radius:8px;-webkit-box-sizing:border-box;box-sizing:border-box;font-size:12px;height:34px;line-height:34px;margin:0!important;padding:0 10px;width:min(440px,100%)}.cc-ratings-table-modal{background:#fff;border-radius:10px;-webkit-box-shadow:0 16px 42px rgba(0,0,0,.28);box-shadow:0 16px 42px rgba(0,0,0,.28);display:-webkit-box;display:-ms-flexbox;display:flex;height:100%;overflow:hidden;width:min(1080px,100%);-webkit-box-orient:vertical;-webkit-box-direction:normal;color:#222;-ms-flex-direction:column;flex-direction:column;font-size:13px;line-height:1.4}.cc-ratings-table-overlay .cc-ratings-table-modal :where(button,input,label,tr,th,td){background:none;border:0;-webkit-box-sizing:border-box;box-sizing:border-box;color:inherit;font:inherit;height:auto;letter-spacing:normal;margin:0;min-width:0;opacity:1;padding:0;text-transform:none;-webkit-transition:none;transition:none}.cc-ratings-table-modal:focus{outline:0}.cc-ratings-table-modal :is(button,input,a):focus-visible{outline:2px solid #1f4f8f;outline-offset:1px}.cc-ratings-table-modal .cc-ratings-table-head{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;border-bottom:1px solid #e6e6e6;gap:10px;padding:8px 18px}.cc-ratings-table-modal .cc-ratings-table-head h3{font-size:16px;margin:0 12px 0 0;white-space:nowrap}.cc-ratings-table-modal .cc-ratings-scope-toggle{background:#eef0f2;border-radius:8px;display:-webkit-box;display:-ms-flexbox;display:flex;gap:2px;margin:0 auto;padding:3px}.cc-ratings-table-modal .cc-ratings-scope-toggle button{border-radius:6px;color:#595959;font-weight:600;padding:4px 14px;white-space:nowrap}.cc-ratings-table-modal .cc-ratings-scope-toggle button:hover{color:#111}.cc-ratings-table-modal .cc-ratings-scope-toggle button.is-active{background:#fff;-webkit-box-shadow:0 1px 4px rgba(0,0,0,.15);box-shadow:0 1px 4px rgba(0,0,0,.15);color:#222}.cc-ratings-table-modal .cc-ratings-scope-toggle button[data-scope=direct].is-active{background:#aa2c16;color:#fff}.cc-ratings-table-modal .cc-ratings-scope-toggle button[data-scope=computed].is-active{background:#000;color:#fff}.cc-ratings-table-modal .cc-ratings-scope-toggle .cc-ratings-scope-dev-btn{font-style:italic}.cc-ratings-table-modal .cc-ratings-scope-toggle [hidden]{display:none}.cc-ratings-table-modal .cc-ratings-table-close{background:none;border:0;border-radius:6px;color:#666;font-size:24px;height:32px;line-height:1;padding:0;width:32px}.cc-ratings-table-modal .cc-ratings-table-close:hover{background:#f1f1f1;color:#222}.cc-ratings-table-modal .cc-rt-btn{display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;background:#fff;border:1px solid #d3d3d3;border-radius:6px;color:#222;font-size:13px;font-weight:400;gap:7px;height:32px;padding:0 11px;white-space:nowrap}.cc-ratings-table-modal .cc-rt-btn:disabled{cursor:default;opacity:.5}.cc-ratings-table-modal .cc-rt-btn.is-active{background:#fdf4f2;border-color:#aa2c16;color:#aa2c16;font-weight:600}.cc-ratings-table-modal .cc-rt-btn[aria-expanded=true]{background:#aa2c16;border-color:#aa2c16;color:#fff}@media (hover:hover){.cc-ratings-table-modal .cc-rt-btn:hover:enabled{background:#aa2c16;border-color:#aa2c16;color:#fff}}.cc-ratings-table-modal .cc-rt-toolbar{display:-webkit-box;display:-ms-flexbox;display:flex;gap:8px;padding:10px 18px 6px;position:relative;z-index:3}.cc-ratings-table-modal .cc-rt-search{-webkit-box-flex:1;display:-webkit-box;display:-ms-flexbox;display:flex;-ms-flex:1;flex:1;min-width:0}.cc-ratings-table-modal .cc-rt-search-input{-webkit-box-flex:1;background:#fff;border:1px solid #d3d3d3;border-radius:6px 0 0 6px;border-right:0;color:#222;-ms-flex:1;flex:1;font-size:13px;height:32px;min-width:0;padding:0 10px}.cc-ratings-table-modal .cc-rt-search-input:focus{border-color:#d3d3d3;outline:0}.cc-ratings-table-modal .cc-rt-search:has(.cc-rt-search-input:focus){border-radius:6px;outline:2px solid #1f4f8f;outline-offset:-1px}.cc-ratings-table-modal .cc-rt-search .cc-rt-btn{border-radius:0 6px 6px 0}.cc-ratings-table-modal .cc-rt-drop{position:relative}.cc-ratings-table-modal .cc-rt-drop[data-drop=fields]{-webkit-box-flex:0;-ms-flex:0 0 122px;flex:0 0 122px}.cc-ratings-table-modal .cc-rt-drop[data-drop=types]{-webkit-box-flex:0;-ms-flex:0 0 82px;flex:0 0 82px}.cc-ratings-table-modal .cc-rt-drop[data-drop=ratings]{-webkit-box-flex:0;-ms-flex:0 0 134px;flex:0 0 134px}.cc-ratings-table-modal .cc-rt-drop[data-drop=reviews]{-webkit-box-flex:0;-ms-flex:0 0 110px;flex:0 0 110px}.cc-ratings-table-modal .cc-rt-drop[data-drop=year]{-webkit-box-flex:0;-ms-flex:0 0 104px;flex:0 0 104px}.cc-ratings-table-modal .cc-rt-drop[data-drop=date]{-webkit-box-flex:0;-ms-flex:0 0 122px;flex:0 0 122px}.cc-ratings-table-modal .cc-rt-drop>.cc-rt-btn{width:100%;-webkit-box-pack:justify;-ms-flex-pack:justify;justify-content:space-between}.cc-ratings-table-modal .cc-rt-drop>.cc-rt-btn:after{content:\"▾\"}.cc-ratings-table-modal .cc-rt-drop>.cc-rt-btn[aria-expanded=true]:after{content:\"▴\"}.cc-ratings-table-modal .cc-rt-menu{background:#fff;border:1px solid #cfcfcf;border-radius:8px;-webkit-box-shadow:0 8px 24px rgba(0,0,0,.2);box-shadow:0 8px 24px rgba(0,0,0,.2);-webkit-box-sizing:border-box;box-sizing:border-box;min-width:180px;overflow:auto;padding:7px;position:absolute;right:0;top:calc(100% + 5px)}.cc-ratings-table-modal .cc-rt-menu[hidden]{display:none}.cc-ratings-table-modal .cc-rt-menu label{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;border-radius:5px;cursor:pointer;gap:8px;margin:0;padding:5px 7px;white-space:nowrap}.cc-ratings-table-modal .cc-rt-menu label:hover{background:#f4f4f4}.cc-ratings-table-modal .cc-rt-menu input[type=checkbox]{-webkit-box-flex:0;accent-color:#aa2c16;-ms-flex:0 0 auto;flex:0 0 auto;height:14px;top:0;width:14px}.cc-ratings-table-modal .cc-rt-menu i{color:#707070;-webkit-font-feature-settings:\"tnum\";font-feature-settings:\"tnum\";font-size:12px;font-style:normal;font-variant-numeric:tabular-nums;margin-left:auto;padding-left:12px}.cc-ratings-table-modal .cc-rt-drop[data-drop=ratings] label span{color:#b8321d;letter-spacing:1px}.cc-ratings-table-modal .cc-rt-drop[data-drop=ratings] label:last-child span{color:#000;letter-spacing:0}.cc-ratings-table-modal .cc-rt-drop:is([data-drop=year],[data-drop=date]) .cc-rt-menu{padding:13px;width:320px}.cc-ratings-table-modal .cc-rt-drop[data-drop=date] .cc-rt-menu{width:380px}.cc-ratings-table-modal .cc-rt-menu p{color:#666;font-size:12px;margin:9px 0 6px}.cc-ratings-table-modal .cc-rt-range{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;gap:8px}.cc-ratings-table-modal .cc-rt-range>*{-webkit-box-flex:1;-ms-flex:1;flex:1}.cc-ratings-table-modal .cc-rt-range>span:not([class]){-webkit-box-flex:0;-ms-flex:none;flex:none}.cc-ratings-table-modal .cc-rt-range input{background:#fff;border:1px solid #d3d3d3;border-radius:5px;color:#222;font-size:13px;height:32px;padding:0 8px;width:100%}.cc-ratings-table-modal .cc-rt-range input:invalid:not(:focus){background:#fdf4f2;border-color:#aa2c16}.cc-ratings-table-modal .cc-rt-date{position:relative}.cc-ratings-table-modal .cc-rt-date svg{color:#666;pointer-events:none;position:absolute;right:9px;top:9px}.cc-ratings-table-modal .cc-rt-date input[type=date]{cursor:pointer;opacity:0;padding:0;position:absolute;right:0;width:32px}.cc-ratings-table-modal .cc-rt-date input[type=date]::-webkit-calendar-picker-indicator{cursor:pointer;height:auto;inset:0;position:absolute;width:auto}.cc-ratings-table-modal .cc-rt-quick{display:grid;gap:6px;grid-template-columns:repeat(auto-fill,minmax(118px,1fr))}.cc-ratings-table-modal [data-drop=date] .cc-rt-quick{grid-template-columns:repeat(auto-fill,minmax(80px,1fr))}.cc-ratings-table-modal .cc-rt-quick button{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-pack:justify;-ms-flex-pack:justify;-ms-flex-wrap:wrap;flex-wrap:wrap;justify-content:space-between;-ms-flex-line-pack:center;align-content:center;-webkit-box-align:baseline;-ms-flex-align:baseline;align-items:baseline;background:#fff;border:1px solid #d3d3d3;border-radius:5px;color:#222;font-size:13px;font-weight:400;padding:3px 6px}.cc-ratings-table-modal .cc-rt-quick button:hover{border-color:#999}.cc-ratings-table-modal .cc-rt-quick i{padding-left:6px}.cc-ratings-table-modal .cc-rt-quick button.is-active,.cc-ratings-table-modal .cc-rt-quick button.is-active i{background:#aa2c16;border-color:#aa2c16;color:#fff}.cc-ratings-table-modal .cc-rt-status{-ms-flex-align:center;gap:14px;min-height:48px;padding:0 18px 6px}.cc-ratings-table-modal .cc-rt-chips,.cc-ratings-table-modal .cc-rt-status{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:center;align-items:center}.cc-ratings-table-modal .cc-rt-chips{-webkit-box-flex:1;-ms-flex:1;flex:1;-ms-flex-wrap:wrap;flex-wrap:wrap;-ms-flex-align:center;gap:6px}.cc-ratings-table-modal .cc-rt-chip{background:#efefef;border:0;border-radius:12px;color:#222;font-size:12px;font-weight:400;padding:2px 9px}.cc-ratings-table-modal .cc-rt-chip:hover{background:#e2e2e2}.cc-ratings-table-modal .cc-rt-chip b{color:#aa2c16;margin-left:7px}.cc-ratings-table-modal .cc-rt-clear{background:none;border:0;color:#1f4f8f;font-size:12px;font-weight:400;padding:2px 4px}.cc-ratings-table-modal .cc-rt-clear:hover{text-decoration:underline}.cc-ratings-table-modal .cc-rt-error{color:#aa2c16;font-weight:600}.cc-ratings-table-modal .cc-rt-summary{color:#595959;min-width:176px;white-space:nowrap}.cc-ratings-table-modal .cc-rt-summary b{color:#222}.cc-ratings-table-modal .cc-rt-histogram{display:-webkit-box;display:-ms-flexbox;display:flex;-ms-flex-item-align:start;align-self:flex-start;color:#707070;-webkit-font-feature-settings:\"tnum\";font-feature-settings:\"tnum\";font-size:10px;font-variant-numeric:tabular-nums;line-height:12px}.cc-ratings-table-modal .cc-rt-histogram button{position:relative;-webkit-box-flex:0;-ms-flex:none;flex:none;height:48px;padding-top:12px;width:13px}.cc-ratings-table-modal .cc-rt-histogram button:disabled{cursor:default}.cc-ratings-table-modal .cc-rt-histogram b{color:#111;font-size:11px;left:50%;position:absolute;top:0;-webkit-transform:translateX(-50%);transform:translateX(-50%);visibility:hidden}.cc-ratings-table-modal .cc-rt-histogram button:hover b{visibility:visible}.cc-ratings-table-modal .cc-rt-histogram span{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:end;-ms-flex-align:end;align-items:flex-end;border-bottom:1px solid #ddd;height:24px;padding:0 1px}.cc-ratings-table-modal .cc-rt-histogram i{background:#b8321d;border-radius:2px 2px 0 0;width:100%}.cc-ratings-table-modal .cc-rt-histogram button:first-child i{background:#000}.cc-ratings-table-modal .cc-rt-histogram.is-filtered button:not(.is-active):not(:hover) i{opacity:.3}.cc-ratings-table-modal .cc-rt-histogram small{display:block;font-size:inherit;height:12px}.cc-ratings-table-modal .cc-rt-histogram .is-active small{color:#aa2c16;font-weight:700}.cc-ratings-table-modal .cc-ratings-table-wrap{-webkit-box-flex:1;-ms-flex:1;flex:1;overflow:auto;scrollbar-gutter:stable}.cc-ratings-table-modal .cc-ratings-table{border-collapse:collapse;margin:0;table-layout:fixed;width:100%}.cc-ratings-table-modal .cc-ratings-table td,.cc-ratings-table-modal .cc-ratings-table th{border-bottom:1px solid #efefef;-webkit-box-sizing:border-box;box-sizing:border-box;font-size:13px;padding:6px 18px;text-align:left;vertical-align:middle}.cc-ratings-table-modal .cc-ratings-table th{background:#f7f7f7;-webkit-box-shadow:inset 0 1px #e6e6e6,inset 0 -1px #e6e6e6;box-shadow:inset 0 1px #e6e6e6,inset 0 -1px #e6e6e6;height:31px;padding-block:0;position:sticky;top:0;z-index:1}.cc-ratings-table-modal .cc-ratings-table th button{display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;background:none;border:0;color:#505050;font-size:12px;font-weight:600;gap:6px;padding:0}.cc-ratings-table-modal .cc-ratings-table th button.is-active,.cc-ratings-table-modal .cc-ratings-table th button:hover{color:#111}.cc-ratings-table-modal .cc-sort-indicator{color:#999;font-size:10px}.cc-ratings-table-modal .cc-ratings-table th button.is-active .cc-sort-indicator{color:#aa2c16}.cc-ratings-table-modal .cc-ratings-table tbody tr:not(.is-empty):hover{background:#fafafa}.cc-ratings-table-modal .cc-ratings-table th:first-child{width:47%}.cc-ratings-table-modal .cc-ratings-table th:nth-child(2){width:17%}.cc-ratings-table-modal .cc-ratings-table th:nth-child(3){width:9%}.cc-ratings-table-modal .cc-ratings-table-name-row{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;gap:8px}.cc-ratings-table-modal .cc-ratings-table-name-link{-webkit-box-flex:1;color:#1f4f8f;-ms-flex:1;flex:1;font-weight:600;text-decoration:none;word-wrap:anywhere}.cc-ratings-table-modal .cc-ratings-table-name-link:hover{text-decoration:underline}.cc-ratings-table-modal .cc-ratings-table-details-btn,.cc-ratings-table-modal .cc-ratings-table-link-icon,.cc-ratings-table-modal .cc-ratings-table-review-btn{display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:center;-ms-flex-pack:center;justify-content:center;-webkit-box-flex:0;background:#fff;border:1px solid #dcdcdc;border-radius:5px;-webkit-box-sizing:border-box;box-sizing:border-box;color:#767676;-ms-flex:0 0 auto;flex:0 0 auto;height:22px;padding:0;-webkit-transition:none;transition:none;width:22px}.cc-ratings-table-modal .cc-ratings-table-details-btn:hover,.cc-ratings-table-modal .cc-ratings-table-link-icon:hover,.cc-ratings-table-modal .cc-ratings-table-review-btn:hover{border-color:#999;color:#aa2c16}.cc-ratings-table-modal .cc-ratings-table-type{color:#595959}.cc-ratings-table-modal .cc-ratings-table-date,.cc-ratings-table-modal .cc-ratings-table-rating,.cc-ratings-table-modal .cc-ratings-table-year{-webkit-font-feature-settings:\"tnum\";font-feature-settings:\"tnum\";font-variant-numeric:tabular-nums;white-space:nowrap}.cc-ratings-table-modal .cc-ratings-table-rating{color:#b8321d;letter-spacing:1px}.cc-ratings-table-modal .cc-ratings-table-rating span{color:#dcdcdc}.cc-ratings-table-modal .cc-ratings-table-rating.is-odpad{color:#000;font-weight:700;letter-spacing:0}.cc-ratings-table-modal .cc-ratings-table-rating.is-computed{color:#000}.cc-ratings-table-modal .cc-ratings-table-rating.is-unrated{color:inherit;letter-spacing:0}.cc-ratings-table-modal .cc-ratings-square{-webkit-box-flex:0;border-radius:2px;-ms-flex:0 0 11px;flex:0 0 11px;height:11px}.cc-ratings-table-modal .cc-ratings-square.is-0{background:#333}.cc-ratings-table-modal .cc-ratings-square.is-1{background:#465982}.cc-ratings-table-modal .cc-ratings-square.is-2{background:#5c6f96}.cc-ratings-table-modal .cc-ratings-square.is-3{background:#9a3d2b}.cc-ratings-table-modal .cc-ratings-square.is-4,.cc-ratings-table-modal .cc-ratings-square.is-5{background:#b8321d}.cc-ratings-table-modal .cc-ratings-square.is-unknown{background:#9a9a9a}.cc-ratings-table-modal .cc-ratings-square.is-computed{background:#000}.cc-ratings-table-modal .cc-ratings-table .cc-ratings-table-empty{border:0;color:#666;padding:18px}body.cc-ratings-modal-open{overflow:hidden}.cc-rating-detail-overlay{display:none;inset:0;position:fixed;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:center;-ms-flex-pack:center;background:rgba(0,0,0,.32);justify-content:center;padding:20px;z-index:10011}.cc-rating-detail-card,.cc-rating-detail-overlay.is-open{display:-webkit-box;display:-ms-flexbox;display:flex}.cc-rating-detail-card{background:#fff;border-radius:12px;-webkit-box-shadow:0 14px 38px rgba(0,0,0,.24);box-shadow:0 14px 38px rgba(0,0,0,.24);max-height:calc(100vh - 60px);overflow:hidden;width:min(760px,calc(100vw - 32px));-webkit-box-orient:vertical;-webkit-box-direction:normal;-ms-flex-direction:column;flex-direction:column}.cc-rating-detail-head{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:justify;-ms-flex-pack:justify;border-bottom:1px solid #ececec;justify-content:space-between;padding:12px 14px}.cc-rating-detail-head h4{font-size:14px;font-weight:700;margin:0}.cc-rating-detail-close{background:transparent;border:0;border-radius:8px;color:#666;cursor:pointer;font-size:24px;height:28px;line-height:1;width:28px}.cc-rating-detail-close:is(:hover,:focus),.cc-ratings-check-close:is(:hover,:focus){background:#f1f1f1;color:#222}.cc-rating-detail-body{overflow:auto;padding:8px 14px 12px}.cc-rating-detail-row{border-bottom:1px solid #f1f1f1;display:grid;gap:10px;grid-template-columns:180px 1fr;padding:8px 0}.cc-rating-detail-key{color:#666;font-size:12px;font-weight:600}.cc-rating-detail-value{color:#222;font-size:12px;white-space:pre-wrap;word-break:break-word}body.cc-menu-open .box-video,body.cc-menu-open .slick-list,body.cc-menu-open .slick-slider{pointer-events:none!important}.cc-sync-modal-overlay{background:rgba(0,0,0,.45);display:-webkit-box;display:-ms-flexbox;display:flex;inset:0;position:fixed;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:center;-ms-flex-pack:center;justify-content:center;opacity:0;pointer-events:none;-webkit-transition:opacity .18s ease,visibility .18s ease;transition:opacity .18s ease,visibility .18s ease;visibility:hidden;z-index:10030}.cc-sync-modal-overlay.visible{opacity:1;pointer-events:auto;-webkit-transition:opacity .18s ease;transition:opacity .18s ease;visibility:visible}.cc-sync-modal{background:#fff;border-radius:10px;-webkit-box-shadow:0 10px 30px rgba(0,0,0,.22);box-shadow:0 10px 30px rgba(0,0,0,.22);max-width:calc(100vw - 30px);padding:14px;width:340px}.cc-sync-modal-head{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-pack:justify;-ms-flex-pack:justify;justify-content:space-between;-webkit-box-align:center;-ms-flex-align:center;align-items:center;margin-bottom:8px}.cc-sync-modal-head h3{font-size:14px;margin:0}.cc-sync-close{background:transparent;border:0;color:#666;cursor:pointer;font-size:22px;line-height:1}.cc-sync-toggle-row{display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;font-size:12px;gap:6px;margin-bottom:10px}.cc-sync-label{color:#333;display:block;font-size:12px;margin-bottom:4px}.cc-sync-input{border:1px solid #d9d9d9;border-radius:6px;-webkit-box-sizing:border-box;box-sizing:border-box;font-size:12px;padding:7px 8px;width:100%}.cc-sync-actions{-webkit-box-pack:end;-ms-flex-pack:end;gap:8px;justify-content:flex-end;margin-top:12px}.cc-lc-modal-overlay,.cc-sync-actions{display:-webkit-box;display:-ms-flexbox;display:flex}.cc-lc-modal-overlay{inset:0;position:fixed;z-index:10032;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:center;-ms-flex-pack:center;background:rgba(0,0,0,.42);justify-content:center;opacity:0;padding:14px;pointer-events:none;-webkit-transition:opacity .16s ease,visibility .16s ease;transition:opacity .16s ease,visibility .16s ease;visibility:hidden}.cc-lc-modal-overlay.is-open{opacity:1;pointer-events:auto;-webkit-transition:opacity .16s ease;transition:opacity .16s ease;visibility:visible}.cc-lc-modal{background:#fff;border-radius:10px;-webkit-box-shadow:0 18px 42px rgba(0,0,0,.28);box-shadow:0 18px 42px rgba(0,0,0,.28);display:grid;gap:8px;grid-template-rows:auto auto auto minmax(0,1fr) auto;height:min(80vh,700px);max-height:min(80vh,700px);padding:12px;width:min(720px,calc(100vw - 30px))}.cc-lc-modal-head{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:justify;-ms-flex-pack:justify;justify-content:space-between}.cc-lc-modal-head h3{font-size:14px;margin:0}.cc-lc-modal-close{background:transparent;border:0;color:#666;cursor:pointer;font-size:22px;line-height:1}.cc-lc-count,.cc-lc-usage{color:#666;font-size:11px}.cc-lc-toolbar{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;gap:10px}.cc-lc-toolbar .cc-ratings-table-search{-webkit-box-flex:1;-ms-flex:1;flex:1;min-width:0}.cc-lc-key small{color:#757575;display:block;font-size:10px}.cc-lc-usage meter{vertical-align:middle;width:120px}.cc-lc-full,.cc-lc-size.is-largest{color:#aa2c16;font-weight:700}.cc-lc-modal-body{border:1px solid #ededed;border-radius:8px;min-height:0;overflow:auto}.cc-lc-table{border-collapse:collapse;table-layout:fixed;width:100%}.cc-lc-table td,.cc-lc-table th{border-bottom:1px solid #f1f1f1;-webkit-box-sizing:border-box;box-sizing:border-box;font-size:11px;padding:7px 8px;vertical-align:middle}.cc-lc-table th{background:#fafafa;position:sticky;text-align:left;top:0}.cc-lc-table td.cc-lc-key,.cc-lc-table th:first-child{width:48%}.cc-lc-table th:nth-child(3){width:64px}.cc-lc-table th:last-child{width:98px}.cc-lc-size{white-space:nowrap}.cc-lc-key,.cc-lc-value{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.cc-lc-value-content{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;gap:8px;min-width:0}.cc-lc-value-text{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;-webkit-box-flex:1;-ms-flex:1;flex:1}.cc-lc-value-info{-webkit-box-flex:0;background:#fff;border:1px solid #cfcfcf;border-radius:6px;color:#8a8a8a;display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex;-ms-flex:0 0 auto;flex:0 0 auto;height:22px;width:22px;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:center;-ms-flex-pack:center;cursor:pointer;justify-content:center;line-height:1;padding:0;-webkit-transition:color .15s,background-color .15s,border-color .15s;transition:color .15s,background-color .15s,border-color .15s}.cc-lc-value-info:hover{background:#f3f3f3;border-color:#bcbcbc;color:#aa2c16}.cc-lc-group-row{background:-webkit-gradient(linear,left top,left bottom,from(#fcfcfc),to(#f3f3f3));background:linear-gradient(180deg,#fcfcfc,#f3f3f3);cursor:pointer;-webkit-user-select:none;-moz-user-select:none;-ms-user-select:none;user-select:none}.cc-lc-group-row td{background:transparent;border-bottom-color:#e8e8e8}.cc-lc-group-row:hover td{background:rgba(170,44,22,.05)}.cc-lc-group-key{border-left:3px solid #aa2c16;padding-left:6px!important}.cc-lc-group-toggle{display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;background:transparent;border:0;color:#333;cursor:pointer;font:inherit;font-weight:700;gap:6px;margin:0;padding:0;pointer-events:none}.cc-lc-group-toggle:hover{color:#aa2c16}.cc-lc-group-chevron{color:#888;text-align:center;width:10px}.cc-lc-group-summary{color:#666;font-weight:600}.cc-lc-key-child{padding-left:26px!important}.cc-generic-detail-overlay{z-index:10033}.cc-detail-group{background:#fcfcfc;border:1px solid #ececec;border-radius:10px;margin-bottom:12px;overflow:hidden}.cc-detail-group:last-child{margin-bottom:0}.cc-detail-group-title{background:-webkit-gradient(linear,left top,left bottom,from(#fcfcfc),to(#f3f3f3));background:linear-gradient(180deg,#fcfcfc,#f3f3f3);border-left:3px solid #aa2c16;color:#333;font-size:12px;font-weight:700;letter-spacing:.03em;padding:10px 12px;text-transform:uppercase}.cc-detail-group-title span{color:#666;float:right;font-weight:400;letter-spacing:0;text-transform:none}.cc-detail-group-body{padding:0 12px}.cc-review-text{color:#222;font-size:13px;line-height:1.55;padding:10px 0 12px;word-wrap:anywhere}.cc-rt-review-card{background:-webkit-gradient(linear,left top,left bottom,from(#fff),to(#fff)) bottom /100% 24px no-repeat local,-webkit-gradient(linear,left bottom,left top,from(rgba(0,0,0,.18)),to(transparent)) bottom /100% 14px no-repeat scroll,#fff;background:linear-gradient(#fff,#fff) bottom /100% 24px no-repeat local,linear-gradient(0deg,rgba(0,0,0,.18),transparent) bottom /100% 14px no-repeat scroll,#fff;border:1px solid #ccc;border-radius:8px;-webkit-box-shadow:0 8px 28px rgba(0,0,0,.28);box-shadow:0 8px 28px rgba(0,0,0,.28);-webkit-box-sizing:border-box;box-sizing:border-box;overflow-y:auto;overscroll-behavior:contain;padding:0 14px;position:fixed;width:min(440px,calc(100vw - 12px));z-index:4}.cc-rt-review-card.is-on-page{text-align:left;z-index:10029}.dark-mode .cc-rt-review-card.is-on-page{background:-webkit-gradient(linear,left top,left bottom,from(#24262c),to(#24262c)) bottom /100% 24px no-repeat local,-webkit-gradient(linear,left bottom,left top,from(rgba(0,0,0,.6)),to(transparent)) bottom /100% 14px no-repeat scroll,#24262c;background:linear-gradient(#24262c,#24262c) bottom /100% 24px no-repeat local,linear-gradient(0deg,rgba(0,0,0,.6),transparent) bottom /100% 14px no-repeat scroll,#24262c;border-color:#46484f;-webkit-box-shadow:0 8px 28px rgba(0,0,0,.6);box-shadow:0 8px 28px rgba(0,0,0,.6)}.dark-mode .is-on-page .cc-rt-review-head{background:#24262c;border-color:#46484f;color:#a0a0a0}.dark-mode .is-on-page .cc-rt-review-head strong{color:#fff}.dark-mode .is-on-page .cc-rt-review-head a:hover,.dark-mode .is-on-page .cc-rt-review-rating{color:#e64646}.dark-mode .is-on-page .cc-rt-review-rating.is-dark{color:#c4c4c4}.dark-mode .is-on-page .cc-rt-review-rating span{color:#5a5c63}.dark-mode .is-on-page .cc-review-text{color:#d0d0d0}.cc-rt-review-card[hidden]{display:none}.cc-rt-review-head{display:-webkit-box;display:-ms-flexbox;display:flex;-ms-flex-wrap:wrap;flex-wrap:wrap;position:sticky;top:0;-webkit-box-pack:justify;-ms-flex-pack:justify;background:#fff;border-bottom:1px solid #ececec;color:#666;font-size:12px;gap:3px 10px;justify-content:space-between;padding:10px 0 8px}.cc-rt-review-head strong{color:#222;font-size:13px;margin-right:4px}.cc-rt-review-card .cc-rt-review-head a{color:inherit}.cc-rt-review-card .cc-rt-review-head a:hover{color:#b8321d}.cc-rt-review-card .cc-rt-review-head .cc-rt-review-edit{display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex;margin:-6px -8px -6px 0;padding:6px 8px;vertical-align:middle}article.my-review{scroll-margin-top:90px}.cc-rt-review-film{-webkit-box-flex:1;-ms-flex:1 1 120px;flex:1 1 120px}.cc-rt-review-rating{color:#b8321d;letter-spacing:1px;white-space:nowrap}.cc-rt-review-rating.is-dark{color:#000;letter-spacing:0}.cc-rt-review-rating span{color:#dcdcdc}.cc-detail-group-body .cc-rating-detail-row:last-child{border-bottom:0}.cc-lc-table-empty{color:#757575;padding:10px;text-align:center}.cc-lc-modal-actions{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:end;-ms-flex-pack:end;gap:6px;justify-content:flex-end}.cc-lc-modal-body::-webkit-scrollbar,.cc-ratings-table-wrap::-webkit-scrollbar,.cc-version-info-body::-webkit-scrollbar{height:8px;width:8px}.cc-lc-modal-body::-webkit-scrollbar-track,.cc-ratings-table-wrap::-webkit-scrollbar-track,.cc-version-info-body::-webkit-scrollbar-track{background:transparent}.cc-lc-modal-body::-webkit-scrollbar-thumb,.cc-ratings-table-wrap::-webkit-scrollbar-thumb,.cc-version-info-body::-webkit-scrollbar-thumb{background:#ccc;border-radius:10px}.cc-lc-modal-body::-webkit-scrollbar-thumb:hover,.cc-ratings-table-wrap::-webkit-scrollbar-thumb:hover,.cc-version-info-body::-webkit-scrollbar-thumb:hover{background:#a8a8a8}.cc-pill-input-container{background:#fff;border:1px solid #d4d4d4;border-radius:6px;-webkit-box-sizing:border-box;box-sizing:border-box;cursor:text;display:-webkit-box;display:-ms-flexbox;display:flex;-ms-flex-wrap:wrap;flex-wrap:wrap;gap:6px;min-height:32px;padding:5px 6px;-webkit-box-align:center;-ms-flex-align:center;align-items:center}.cc-pill-input-container.is-disabled{background:#f5f5f5;cursor:not-allowed}.cc-pills{display:-webkit-box;display:-ms-flexbox;display:flex;-ms-flex-wrap:wrap;flex-wrap:wrap;gap:6px}.cc-pill{background:#aa2c16;border-radius:4px;color:#fff;font-size:12px;font-weight:600;line-height:1.2;padding:4px 8px}.cc-pill,.cc-pill-remove{display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center}.cc-pill-remove{cursor:pointer;font-size:16px;margin-left:6px;opacity:.7;-webkit-box-pack:center;-ms-flex-pack:center;justify-content:center;line-height:1;-webkit-transform:translateY(-1px);transform:translateY(-1px)}.cc-pill-remove:hover{opacity:1}.cc-pill-input-container input{border:none!important;margin:0!important;outline:none!important;padding:0!important;-webkit-box-flex:1;background:transparent;color:#444;-ms-flex:1;flex:1;font-size:12px;min-width:80px}.cc-pill-input-container input:disabled{cursor:not-allowed}.cc-select-compact{-moz-appearance:none;appearance:none;-webkit-appearance:none;background-color:#fff;background-image:url('data:image/svg+xml;utf8,<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"10\" height=\"10\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"%23777777\" stroke-width=\"2.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><polyline points=\"6 9 12 15 18 9\"></polyline></svg>');background-position:right 6px center;background-repeat:no-repeat;border:1px solid #d4d4d4;border-radius:5px;color:#444;cursor:pointer;font-family:inherit;font-size:11px;height:22px;outline:none;padding:0 20px 0 6px;-webkit-transition:border-color .15s ease,-webkit-box-shadow .15s ease;transition:border-color .15s ease,-webkit-box-shadow .15s ease;transition:border-color .15s ease,box-shadow .15s ease;transition:border-color .15s ease,box-shadow .15s ease,-webkit-box-shadow .15s ease}.cc-select-compact:focus,.cc-select-compact:hover{border-color:#bcbcbc}.cc-select-compact:focus{border-color:#aa2c16;-webkit-box-shadow:0 0 0 2px rgba(170,44,22,.15);box-shadow:0 0 0 2px rgba(170,44,22,.15)}.cc-setting-sub.is-disabled .cc-select-compact{background-color:#f5f5f5;cursor:not-allowed}.cc-requires-login{cursor:not-allowed!important;filter:url('data:image/svg+xml;charset=utf-8,<svg xmlns=\"http://www.w3.org/2000/svg\"><filter id=\"filter\"><feColorMatrix type=\"matrix\" color-interpolation-filters=\"sRGB\" values=\"0.2126 0.7152 0.0722 0 0 0.2126 0.7152 0.0722 0 0 0.2126 0.7152 0.0722 0 0 0 0 0 1 0\" /></filter></svg>#filter');-webkit-filter:grayscale(100%);filter:grayscale(100%);opacity:.5}.cc-setting-group.cc-requires-login *,.cc-setting-row.cc-requires-login *{pointer-events:none}.cc-badge.cc-requires-login,.cc-button.cc-requires-login,.cc-sync-icon-btn.cc-requires-login{pointer-events:auto}.cc-badges-pill{border-radius:6px;-webkit-box-shadow:inset 0 0 0 1px rgba(0,0,0,.08);box-shadow:inset 0 0 0 1px rgba(0,0,0,.08);margin-right:4px;overflow:hidden}.cc-badges-pill,.cc-badges-pill .cc-badge{display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center}.cc-badges-pill .cc-badge{border-radius:0;-webkit-box-sizing:border-box;box-sizing:border-box;font-size:11.2px;font-size:.7rem;height:auto;line-height:1.4;margin:0;padding:2px 6px}.cc-badges-pill .cc-badge-black{border-left:1px solid hsla(0,0%,100%,.25)}.cc-ml-auto{margin-left:auto}.cc-own-rating{margin-left:8px;vertical-align:middle;-webkit-box-align:center;-ms-flex-align:center;align-items:center;line-height:1}.cc-own-rating,.cc-review-icon{display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex}.cc-review-icon{color:#555;cursor:pointer;margin-left:4px;-webkit-transform:translateY(0);transform:translateY(0)}.star-rating:has(>.cc-review-icon.is-beside){position:relative}.star-rating>.cc-review-icon.is-beside{left:100%;position:absolute;top:50%;-webkit-transform:translateY(calc(-50% - 1px));transform:translateY(calc(-50% - 1px))}.cc-review-icon path{fill:rgba(186,3,5,.16)}.cc-review-icon:hover{color:#ba0305}td.star-rating-only{white-space:nowrap}.cc-review-icon:first-child{margin-left:0}.dark-mode .cc-review-icon{color:#aaa}.dark-mode .cc-review-icon path{fill:rgba(230,70,70,.35)}.dark-mode .cc-review-icon:hover{color:#e64646}.video-slider .cc-review-icon{color:#ddd}.video-slider .cc-review-icon path{fill:rgba(186,3,5,.45)}@media (pointer:coarse){.cc-review-icon:after{bottom:-9px;content:\"\";left:-4px;position:absolute;right:-9px;top:-9px}.cc-own-rating-inline .cc-review-icon:after{bottom:-4px;top:-4px}}.cc-own-rating-inline{display:inline;white-space:nowrap}.cc-own-rating-inline>.cc-own-rating{margin-left:0}.cc-own-rating-foreign-profile,span.comment .cc-own-rating{background:rgba(0,0,0,.065) padding-box;border:1px solid transparent;border-radius:10px;-webkit-box-sizing:border-box;box-sizing:border-box;display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex;height:20px;margin-right:3px;overflow:hidden;padding:0 5px;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:center;-ms-flex-pack:center;justify-content:center;vertical-align:middle}.article-news-content.article-content-justify li .cc-own-rating,.article-news-content.article-content-justify li .cc-own-rating-foreign-profile,.article-news-content.article-content-justify p .cc-own-rating,.article-news-content.article-content-justify p .cc-own-rating-foreign-profile,.diary-post p .cc-own-rating,.diary-post p .cc-own-rating-foreign-profile,.favorite-users-ratings .article-content-reviewtext li .cc-own-rating,.favorite-users-ratings .article-content-reviewtext li .cc-own-rating-foreign-profile,.favorite-users-ratings .article-content-reviewtext p .cc-own-rating,.favorite-users-ratings .article-content-reviewtext p .cc-own-rating-foreign-profile,article.article-forum .article-content.article-content-icons li .cc-own-rating,article.article-forum .article-content.article-content-icons li .cc-own-rating-foreign-profile,article.article-forum .article-content.article-content-icons p .cc-own-rating,article.article-forum .article-content.article-content-icons p .cc-own-rating-foreign-profile,span.comment .cc-own-rating,span.comment .cc-own-rating-foreign-profile{margin-top:-3px}.dark-mode .cc-own-rating-foreign-profile,.dark-mode span.comment .cc-own-rating{background-color:hsla(0,0%,100%,.11)}div.plot-full .cc-own-rating,div.plot-preview .cc-own-rating{margin-top:-4px}.cc-own-rating-computed .stars:before{color:#d2d2d2}.cc-own-rating-computed-count{color:#7b7b7b;font-size:9px;line-height:1;margin-left:3px;top:-.4em;vertical-align:super}h3.film-title-inline .cc-own-rating{margin-top:-10px;-webkit-transform:translateY(-1px);transform:translateY(-1px)}.box-photo-film h3.film-title-inline .cc-own-rating{margin-top:-2px}.cc-my-rating-cell,.cc-my-rating-col{text-align:left;width:64px}.cc-my-rating-cell{white-space:nowrap}.cc-compare-ratings-table{width:calc(100% + 24px)}.article-header{padding-top:2px}.cc-gallery-size-host{position:relative}.cc-gallery-size-links{bottom:8px;display:none;position:absolute;right:8px;-webkit-box-orient:vertical;-webkit-box-direction:normal;-ms-flex-direction:column;flex-direction:column;-webkit-box-align:end;-ms-flex-align:end;align-items:flex-end;gap:4px;z-index:11}.cc-gallery-size-host:focus-within .cc-gallery-size-links,.cc-gallery-size-host:hover .cc-gallery-size-links,.cc-gallery-size-links.is-visible,.cc-gallery-size-links:hover{display:-webkit-box;display:-ms-flexbox;display:flex}.cc-gallery-size-link{background-color:hsla(0,100%,98%,.82);border-radius:5px;color:#222;display:inline-block;font-size:11px;font-weight:700;line-height:1.2;min-width:48px;padding:2px 6px;text-align:center;text-decoration:none}.cc-gallery-size-link:hover{text-decoration:underline}.cc-link-icon{display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:center;-ms-flex-pack:center;height:16px;justify-content:center;line-height:1;-webkit-transform:translateY(-1px);transform:translateY(-1px);vertical-align:middle;width:16px}.cc-link-icon-italic{-webkit-transform:translateY(-1.5px);transform:translateY(-1.5px)}.cc-link-icon-inline{display:inline;vertical-align:baseline}.cc-link-icon-inline-after,.cc-link-icon-inline-before{white-space:nowrap}.cc-link-icon-inline>a.cc-link-icon-target{white-space:normal}.cc-link-icon-before{margin-right:4px}.cc-link-icon-after{margin-left:4px;margin-right:0}.cc-link-icon svg{display:block;height:100%;width:100%}.cc-hover-preview{left:0;opacity:0;pointer-events:none;position:fixed;top:0;-webkit-transform:translateY(2px);transform:translateY(2px);-webkit-transition:opacity .12s ease,-webkit-transform .12s ease;transition:opacity .12s ease,-webkit-transform .12s ease;transition:opacity .12s ease,transform .12s ease;transition:opacity .12s ease,transform .12s ease,-webkit-transform .12s ease;z-index:10030}.cc-hover-preview.is-visible{opacity:1;pointer-events:auto;-webkit-transform:translateY(0);transform:translateY(0)}.cc-hover-preview-loading{height:16px;left:0;opacity:0;pointer-events:none;position:fixed;top:0;-webkit-transform:scale(.85);transform:scale(.85);-webkit-transition:opacity .12s ease,-webkit-transform .12s ease;transition:opacity .12s ease,-webkit-transform .12s ease;transition:opacity .12s ease,transform .12s ease;transition:opacity .12s ease,transform .12s ease,-webkit-transform .12s ease;width:16px;z-index:10040}.cc-hover-preview-loading.is-visible{opacity:1;-webkit-transform:scale(1);transform:scale(1)}.cc-hover-preview-loading-dot{-webkit-animation:cc-hover-preview-spin .7s linear infinite;animation:cc-hover-preview-spin .7s linear infinite;background:hsla(0,0%,100%,.82);border:2px solid rgba(186,3,5,.18);border-radius:50%;border-top-color:#ba0305;-webkit-box-sizing:border-box;box-sizing:border-box;display:block;height:100%;width:100%}@-webkit-keyframes cc-hover-preview-spin{0%{-webkit-transform:rotate(0deg);transform:rotate(0deg)}to{-webkit-transform:rotate(1turn);transform:rotate(1turn)}}@keyframes cc-hover-preview-spin{0%{-webkit-transform:rotate(0deg);transform:rotate(0deg)}to{-webkit-transform:rotate(1turn);transform:rotate(1turn)}}.cc-hover-preview.is-frozen .cc-hover-preview-card:not(:has(.cc-hover-preview-top))>.cc-hover-preview-title,.cc-hover-preview.is-frozen .cc-hover-preview-top{cursor:-webkit-grab;cursor:grab;-webkit-user-select:none;-moz-user-select:none;-ms-user-select:none;user-select:none}.cc-hover-preview-corner-btn{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:center;-ms-flex-pack:center;background:#fff;border:1px solid hsla(0,0%,50%,.45);border-radius:50%;-webkit-box-shadow:0 1px 4px rgba(0,0,0,.25);box-shadow:0 1px 4px rgba(0,0,0,.25);color:#555;cursor:pointer;font-size:14px;height:22px;justify-content:center;left:-8px;line-height:17px;padding:0;position:absolute;text-align:center;top:-8px;width:22px;z-index:2}.cc-hover-preview-corner-btn:focus{background:#fff;color:#555}.cc-hover-preview-corner-btn:hover{background:#ba0305;border-color:#ba0305;color:#fff}.cc-hover-preview-hint{background:rgba(40,40,40,.86);border-radius:6px;color:#fff;font-size:11px;line-height:1.35;margin-top:4px;max-width:230px;padding:3px 7px;width:-webkit-fit-content;width:-moz-fit-content;width:fit-content}.cc-hover-preview-hint kbd{border:1px solid hsla(0,0%,100%,.5);border-radius:3px;font-family:inherit;font-size:10px;padding:0 3px}.cc-hover-preview.is-frozen.is-dragging .cc-hover-preview-card:not(:has(.cc-hover-preview-top))>.cc-hover-preview-title,.cc-hover-preview.is-frozen.is-dragging .cc-hover-preview-top{cursor:-webkit-grabbing;cursor:grabbing}.cc-hover-preview-card{background:hsla(0,0%,98%,.98);border:1px solid hsla(0,0%,50%,.35);border-radius:10px;-webkit-box-shadow:0 8px 20px rgba(0,0,0,.2);box-shadow:0 8px 20px rgba(0,0,0,.2);overflow:hidden;position:relative;width:188px}.cc-hover-preview-card.is-film{width:230px}.cc-hover-preview-card.is-review{width:320px}.cc-hover-preview-card.is-review.is-expanded{max-width:min(640px,calc(100vw - 24px));width:640px}.cc-hover-preview-top{background:hsla(0,0%,98%,.98);border-bottom:1px solid rgba(0,0,0,.06);padding:6px 8px 4px}.cc-hover-preview-image{background-color:#fafafa;display:block;height:210px;-o-object-fit:contain;object-fit:contain;-o-object-position:center center;object-position:center center;width:100%}.cc-hover-preview-card.is-film .cc-hover-preview-image{border-radius:4px;height:286px;margin:6px auto 0;width:calc(100% - 12px)}.cc-hover-preview-card.is-user .cc-hover-preview-image{border-radius:6px;height:165px;margin:4px auto 0;-o-object-fit:cover;object-fit:cover;width:124px}.cc-hover-preview-image.empty-image{background-image:url(https://static.pmgstatic.com/assets/images/39d04896278fe3eb71998df70adadd40/empty-image.svg);background-position:50%;background-repeat:no-repeat;background-size:contain}.cc-hover-preview-card.is-film .cc-hover-preview-image.empty-image{background-color:#c4c4c4}.cc-hover-preview-title{color:#303030;display:-webkit-box;display:-ms-flexbox;display:flex;font-size:12px;font-weight:600;line-height:1.2;padding:8px 8px 9px;text-align:center;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:center;-ms-flex-pack:center;gap:4px;justify-content:center;white-space:normal}.cc-hover-preview-card.is-film .cc-hover-preview-title{padding-inline:28px;padding-top:12px;position:relative}.cc-hover-preview-title-flag{height:auto;width:14px;-webkit-box-flex:0;-ms-flex:0 0 auto;flex:0 0 auto}.cc-hover-preview-meta{background:hsla(0,0%,98%,.92);border-top:1px solid rgba(0,0,0,.06);padding:0 8px 9px}.cc-hover-preview-line{color:#434343;font-size:11px;line-height:1.35;overflow:hidden;text-overflow:ellipsis;white-space:normal}.cc-hover-preview-line+.cc-hover-preview-line{margin-top:2px}.cc-hover-preview-line.is-primary{color:#2f2f2f;font-size:12px;font-weight:600;line-height:1.4}.cc-hover-preview-inline-note{color:#666;font-size:11px;font-weight:500}.cc-hover-preview-line.is-center{text-align:center}.cc-hover-preview-line.is-rating{color:#ba0305;font-size:16px;font-weight:700;text-align:center}.cc-hover-preview-line.is-user-points{font-size:15px}.cc-hover-preview-label-strong{color:#3c3c3c;font-weight:700}.cc-hover-preview-line.is-strong{color:#303030;font-size:11px;font-weight:600}.cc-hover-preview-line.is-muted{color:#5b5b5b}.cc-hover-preview-line.is-small{font-size:10px}.cc-hover-preview-links{-ms-flex-pack:distribute;border-top:1px solid rgba(0,0,0,.08);justify-content:space-around;margin-top:7px;padding-top:4px}.cc-hover-preview-links,.cc-hover-preview-links a{display:-webkit-box;display:-ms-flexbox;display:flex}.cc-hover-preview-links a{-webkit-box-align:center;-ms-flex-align:center;align-items:center;border-radius:6px;color:#777;gap:3px;padding:5px 8px}.cc-hover-preview-links span{color:#999;font-size:10px;line-height:16px}.cc-hover-preview-links a:hover span{color:inherit}.cc-hover-preview-links a:hover{background:rgba(0,0,0,.05);color:#ba0305}.cc-hover-preview-review-header{-webkit-box-pack:justify;-ms-flex-pack:justify;gap:10px;justify-content:space-between;min-height:20px}.cc-hover-preview-review-author-wrap,.cc-hover-preview-review-header{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center}.cc-hover-preview-review-author-wrap{gap:8px;min-width:0;-webkit-box-flex:1;-ms-flex:1 1 auto;flex:1 1 auto}.cc-hover-preview-review-author-wrap .cc-hover-preview-line{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.cc-hover-preview-review-date{color:#666;font-size:11px;margin-left:auto;text-align:right}.cc-hover-preview-review-date,.cc-hover-preview-review-stars{white-space:nowrap;-webkit-box-flex:0;-ms-flex:0 0 auto;flex:0 0 auto}.cc-hover-preview-review-stars{font-size:14px;letter-spacing:.03em;line-height:1}.cc-hover-preview-review-stars .is-filled{color:#ba0305}.cc-hover-preview-review-stars .is-empty{color:#c6b5a3}.cc-hover-preview-review-stars.is-trash{color:#ba0305;font-size:12px;font-weight:700}.cc-hover-preview-review-body{color:#353535;font-size:12px;line-height:1.45;white-space:normal}.cc-hover-preview-review-body.is-compact{display:-webkit-box;-webkit-line-clamp:6;line-clamp:6;-webkit-box-orient:vertical;overflow:hidden}.cc-hover-preview-review-body.is-compact a,.cc-hover-preview-review-body.is-compact b,.cc-hover-preview-review-body.is-compact em,.cc-hover-preview-review-body.is-compact i,.cc-hover-preview-review-body.is-compact strong{display:inline}.cc-hover-preview-review-body.is-full{max-height:min(52vh,620px);overflow:auto;padding-right:4px}.cc-hover-preview-review-body blockquote,.cc-hover-preview-review-body div,.cc-hover-preview-review-body ol,.cc-hover-preview-review-body p,.cc-hover-preview-review-body ul{margin:0}.cc-hover-preview-review-body blockquote+p,.cc-hover-preview-review-body div+div,.cc-hover-preview-review-body div+p,.cc-hover-preview-review-body ol+p,.cc-hover-preview-review-body p+blockquote,.cc-hover-preview-review-body p+div,.cc-hover-preview-review-body p+ol,.cc-hover-preview-review-body p+p,.cc-hover-preview-review-body p+ul,.cc-hover-preview-review-body ul+p{margin-top:8px}.cc-hover-preview-review-body blockquote{border-left:2px solid rgba(186,3,5,.24);color:#575757;padding-left:8px}.cc-hover-preview-label{color:#2f2f2f;font-weight:600}.cc-hover-preview-clamp-2{display:-webkit-inline-box;-webkit-line-clamp:2;line-clamp:2;-webkit-box-orient:vertical;max-width:100%;overflow:hidden;vertical-align:top}.cc-hover-preview-link{color:#8f1f12;text-decoration:none}.cc-hover-preview-link:hover{text-decoration:underline}.cc-hover-preview-poster-nav{background:rgba(186,3,5,.92);border:none;border-radius:50%;color:#fff;cursor:pointer;display:none;font-size:0;height:24px;line-height:1;position:absolute;top:-16px;width:24px;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:center;-ms-flex-pack:center;justify-content:center;padding:0}.cc-hover-preview-poster-nav i{font-size:12px;line-height:1}.cc-hover-preview.is-frozen .cc-hover-preview-poster-nav{display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex}.cc-hover-preview-poster-nav.is-prev{left:8px}.cc-hover-preview-poster-nav.is-next{right:8px}.cc-hover-preview-poster-index{background:hsla(0,0%,98%,.96);border-radius:8px;color:#707070;display:none;font-size:10px;font-weight:500;left:50%;padding:0 4px;position:absolute;top:-10px;-webkit-transform:translateX(-50%);transform:translateX(-50%)}.cc-hover-preview.is-frozen .cc-hover-preview-poster-index{display:inline-block}.cc-hover-preview-divider.is-subtle{margin-bottom:6px;margin-top:6px;width:48%}.cc-hover-preview-secondary{z-index:10031}.cc-hover-preview-divider{background:rgba(0,0,0,.09);height:1px;margin:5px auto 4px;width:58%}.cc-hover-preview-stats{-webkit-box-pack:justify;-ms-flex-pack:justify;gap:10px;justify-content:space-between}.cc-hover-preview-stat,.cc-hover-preview-stats{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:baseline;-ms-flex-align:baseline;align-items:baseline}.cc-hover-preview-stat{gap:4px;min-width:0}.cc-hover-preview-stat.is-primary{color:#ba0305;font-weight:700}.cc-hover-preview-stat.is-secondary{color:#5b5b5b}.cc-hover-preview-stat.is-wide{margin:0 auto}.cc-hover-preview-stat-value{font-size:14px;font-weight:700;line-height:1}.cc-hover-preview-stat-label{font-size:11px;line-height:1.1;white-space:nowrap}.cc-hover-preview-line.is-photo{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:baseline;-ms-flex-align:baseline;align-items:baseline;color:#505050;font-weight:600;gap:6px;min-width:0}.cc-hover-preview-line.is-photo:before{content:\"🎬\";line-height:1;margin-right:2px}.cc-hover-preview-line.is-photo.is-copyright:before{content:\"©\";font-weight:700}.cc-hover-preview-photo-source{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.cc-hover-preview-line.is-photo.is-movie{color:#ba0305}.cc-hover-preview-line.is-photo.is-movie .cc-hover-preview-photo-source{line-height:1;white-space:nowrap}.cc-hover-preview-line.is-photo.is-copyright{color:#4c4c4c}.cc-hover-preview-line.is-photo.is-copyright .cc-hover-preview-photo-source{display:-webkit-box;-webkit-line-clamp:2;line-clamp:2;overflow:hidden;text-overflow:clip;white-space:normal;-webkit-box-orient:vertical}nav.tab-nav.cc-show-all-tabs{padding-right:0!important}nav.tab-nav.cc-show-all-tabs .tab-nav-list{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-pack:justify;-ms-flex-pack:justify;justify-content:space-between;-webkit-box-align:center;-ms-flex-align:center;align-items:center;list-style:none;margin:0;padding:0;width:100%}nav.tab-nav.cc-show-all-tabs .tab-nav-list .tab-nav-item{-webkit-box-flex:1;-ms-flex:1 1 auto;flex:1 1 auto;min-width:0;top:-4px}nav.tab-nav.cc-show-all-tabs .tab-nav-list .tab-nav-item.active{top:0}nav.tab-nav.cc-show-all-tabs .tab-nav-list .tab-link{display:block;overflow:hidden;padding:0 5px;text-align:center;text-overflow:ellipsis;white-space:nowrap}.cc-hide-panel-btn,.cc-hide-video-btn{display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:center;-ms-flex-pack:center;background-color:#ba0305;border:none;border-radius:4px;-webkit-box-sizing:border-box;box-sizing:border-box;color:#fff!important;cursor:pointer;font-size:10px;font-weight:700;justify-content:center;line-height:1;opacity:0;padding:3px 8px;text-transform:uppercase;-webkit-transition:opacity .2s ease,background-color .2s ease;transition:opacity .2s ease,background-color .2s ease}.cc-hide-panel-btn:hover,.cc-hide-video-btn:hover{background-color:#8b0204}.cc-hide-panel-btn:focus-visible,.cc-hide-video-btn:focus-visible{opacity:1;outline:2px solid #000;outline-offset:2px}@media (hover:none){.cc-hide-panel-btn,.cc-hide-video-btn{opacity:1}.cc-hide-panel-btn{margin-left:6px;padding:3px 5px}}.box-header:hover .cc-hide-panel-btn,.cc-home-banner:hover .cc-hide-video-btn,.cc-home-side:hover .cc-hide-panel-btn,.updated-box-banner-mobile:hover .cc-hide-panel-btn,.updated-box-banner:hover .cc-hide-panel-btn,.updated-box-header:hover .cc-hide-panel-btn,.updated-box-homepage-video:hover .cc-hide-video-btn{opacity:1}.cc-hide-panel-btn{margin-left:12px;-webkit-transform:translateY(-2px);transform:translateY(-2px);vertical-align:middle}.cc-hide-panel-btn.cc-home-edit-btn{margin-left:5px}.row-fixheight-first>.column-30 h2{white-space:nowrap}.row-fixheight-first>.column-30 h2 .cc-hide-panel-btn{background-color:rgba(0,0,0,.3);margin-left:6px;padding:3px 5px}.row-fixheight-first>.column-30 h2 .cc-hide-panel-btn.cc-home-edit-btn{margin-left:3px}.row-fixheight-first>.column-30 h2 .cc-hide-panel-btn:hover{background-color:rgba(0,0,0,.55)}.cc-hide-video-btn.cc-home-edit-btn{left:120px}.cc-home-edit .cc-hide-panel-btn,.cc-home-edit .cc-hide-video-btn{display:none}.cc-hide-video-btn{-webkit-box-shadow:0 2px 8px rgba(0,0,0,.3);box-shadow:0 2px 8px rgba(0,0,0,.3);left:10px;position:absolute;top:10px;z-index:10000}.updated-box--homepage-csfd-cinema .updated-box-header p{display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;overflow:visible!important;position:relative;z-index:10}.updated-box--homepage-csfd-cinema .cc-hide-panel-btn{-webkit-box-shadow:0 1px 4px rgba(0,0,0,.15);box-shadow:0 1px 4px rgba(0,0,0,.15);-webkit-transform:translateY(0);transform:translateY(0)}.cc-home-grid{display:grid;grid-auto-flow:row dense;grid-template-columns:repeat(10,minmax(0,1fr));margin-left:-8px;margin-right:-8px;position:relative}.cc-home-grid:after,.cc-home-grid:before,.cc-home-grid>.row:after,.cc-home-grid>.row:before{display:none}.cc-home-grid>.row,.cc-home-grid>.updated-box-group,.main-homepage.cc-home-grid>.row-fixheight-first>.column-30{display:contents}.cc-home-grid>*,.cc-home-grid>.row>*,.cc-home-grid>.updated-box-group>*{grid-column:1/-1;min-width:0}.main-homepage.cc-home-grid>.row>.column{float:none;margin-bottom:16px;width:auto}.main-homepage.cc-home-grid>.row>.column-half{grid-column:span 5}.main-homepage.cc-home-grid>.row:not(.row-fixheight-first)>.column>.updated-box:first-child{margin-bottom:0;min-height:100%}.main-homepage.cc-home-grid>.updated-box-group>.updated-box{border:1px solid hsla(0,0%,50%,.25);border-radius:8px;margin:0 8px 16px;overflow:hidden}.main-homepage.cc-home-grid .hp-image-box{margin-bottom:0}.main-homepage.cc-home-grid .cc-home-side{margin:0 8px 16px!important;min-width:0}.cc-home-edit .cc-home-unit{height:150px!important;min-height:0!important;overflow:hidden;position:relative}.cc-home-edit .cc-home-unit[data-cc-rows=\"2\"]{height:316px!important}.cc-home-edit .cc-home-unit .updated-box-header,.cc-home-ghost .updated-box-header{visibility:hidden}.cc-home-edit .cc-home-unnamed{display:none!important}.cc-home-edit{padding-bottom:130px}.cc-home-cover{border:1px solid #c4c4c4;border-radius:8px;bottom:0;-webkit-box-sizing:border-box;box-sizing:border-box;cursor:-webkit-grab;cursor:grab;left:8px;overflow:hidden;position:absolute;right:8px;top:0;-webkit-user-select:none;-moz-user-select:none;-ms-user-select:none;user-select:none;z-index:20}.cc-home-ghost>.cc-home-cover,.cc-home-side>.cc-home-cover,.updated-box-group>.cc-home-unit>.cc-home-cover{bottom:0;left:0;right:0;top:0}.cc-home-cover-header{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;background:#ebebeb;-webkit-box-sizing:border-box;box-sizing:border-box;color:#1a1a1a;font-size:15px;font-weight:600;gap:6px;height:44px;padding:0 6px}.cc-home-cover-header span{-webkit-box-flex:1;-ms-flex:1;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dark-mode .cc-home-cover{border-color:#555}.dark-mode .cc-home-cover-header{background:#2b2b2b;color:#e0e0e0}.cc-home-cover button{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-flex:0;-ms-flex:none;flex:none;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:center;-ms-flex-pack:center;background:none;border:0;border-radius:6px;color:#555;cursor:pointer;height:32px;justify-content:center;padding:0;width:32px}.dark-mode .cc-home-cover button{color:#bbb}.cc-home-cover button:focus,.cc-home-cover button:hover,.dark-mode .cc-home-cover button:focus,.dark-mode .cc-home-cover button:hover{background:none;color:#ba0305}.cc-home-cover button:focus-visible,.cc-home-edit-bar button:focus-visible,.cc-home-width:focus-visible{outline:2px solid #ba0305;outline-offset:1px}.cc-home-cover .cc-home-handle{cursor:-webkit-grab;cursor:grab;-ms-touch-action:none;touch-action:none}.cc-home-edit .cc-home-unit.is-slot>*{opacity:0!important}.cc-home-edit .cc-home-unit.is-slot{background:none;border-color:transparent}.cc-home-edit .cc-home-unit.is-slot:after{background:rgba(186,3,5,.07);border:2px dashed #ba0305;border-radius:8px;bottom:0;-webkit-box-sizing:border-box;box-sizing:border-box;content:\"\";display:block;left:8px;pointer-events:none;position:absolute;right:8px;top:0}.cc-home-edit .cc-home-side.is-slot:after,.cc-home-edit .updated-box-group>.cc-home-unit.is-slot:after{left:0;right:0}.cc-home-ghost{background:#f7f7f7;border-radius:8px;-webkit-box-shadow:0 10px 30px rgba(0,0,0,.35);box-shadow:0 10px 30px rgba(0,0,0,.35);left:0;opacity:.95;overflow:hidden;pointer-events:none;position:fixed;top:0;z-index:10060}.dark-mode .cc-home-ghost{background:#212121}.cc-home-ghost .cc-home-handle{color:#ba0305}.cc-home-width{display:-webkit-box;display:-ms-flexbox;display:flex;position:absolute;z-index:25;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:center;-ms-flex-pack:center;background:none;border:0;color:#555;cursor:ew-resize;justify-content:center;min-width:0;padding:0;-ms-touch-action:none;touch-action:none;-webkit-transform:translateX(-50%);transform:translateX(-50%);width:28px}.cc-home-width.is-wide{-webkit-transform:translateX(-100%);transform:translateX(-100%)}.cc-home-width:before{background:currentColor;bottom:0;content:\"\";left:50%;margin-left:-1px;opacity:.45;position:absolute;top:0;width:2px}.cc-home-width svg{position:relative;-webkit-box-flex:0;background:#fff;border:1px solid;border-radius:50%;-ms-flex:none;flex:none;height:28px;padding:4px;width:28px}.dark-mode .cc-home-width{color:#bbb}.dark-mode .cc-home-width svg{background:#2b2b2b}.cc-home-width:focus,.cc-home-width:hover,.dark-mode .cc-home-width:focus,.dark-mode .cc-home-width:hover{background:none;color:#ba0305}.cc-home-edit-bar{background:#333;border-radius:16px;bottom:16px;-webkit-box-shadow:0 4px 18px rgba(0,0,0,.35);box-shadow:0 4px 18px rgba(0,0,0,.35);-webkit-box-sizing:border-box;box-sizing:border-box;color:#fff;font-size:13px;left:50%;max-width:min(900px,calc(100vw - 16px));padding:9px 14px;position:fixed;-webkit-transform:translateX(-50%);transform:translateX(-50%);z-index:10005}.cc-home-edit-actions{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:center;-ms-flex-pack:center;gap:9px;justify-content:center}.cc-home-drawer{margin-bottom:10px}.cc-home-drawer.is-collapsed .cc-home-cards,.cc-home-drawer[hidden]{display:none}.cc-home-has-drawer .cc-home-edit-bar{border-radius:0;bottom:0;left:0;max-width:none;right:0;-webkit-transform:none;transform:none}.cc-home-has-drawer.cc-home-edit{padding-bottom:260px}.cc-home-drawer-header{-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:justify;-ms-flex-pack:justify;gap:16px;justify-content:space-between}.cc-home-cards,.cc-home-drawer-header{display:-webkit-box;display:-ms-flexbox;display:flex}.cc-home-cards{gap:12px;margin-top:8px;overflow-x:auto;padding-bottom:6px;scrollbar-color:#888 transparent;scrollbar-width:thin}.cc-home-card{position:relative;-webkit-box-flex:0;background:#f7f7f7;border-radius:8px;color:#1a1a1a;-ms-flex:none;flex:none;height:128px;overflow:hidden;-webkit-user-select:none;-moz-user-select:none;-ms-user-select:none;user-select:none;width:232px}.cc-home-card.is-draggable{cursor:-webkit-grab;cursor:grab}.cc-home-card.is-lifted{opacity:.35}.cc-home-card-header{display:-webkit-box;display:-ms-flexbox;display:flex;left:0;position:absolute;right:0;top:0;-webkit-box-align:center;-ms-flex-align:center;align-items:center;background:#ebebeb;-webkit-box-sizing:border-box;box-sizing:border-box;font-weight:600;height:36px;padding:0 4px 0 10px}.cc-home-card-header span{-webkit-box-flex:1;-ms-flex:1;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.cc-home-banner{position:relative}.cc-home-zoom{background:#f7f7f7;border-radius:8px;-webkit-box-shadow:0 10px 40px rgba(0,0,0,.5);box-shadow:0 10px 40px rgba(0,0,0,.5);overflow:hidden;pointer-events:none;position:fixed;z-index:10060}.cc-home-zoom>*{-webkit-transform-origin:0 0;transform-origin:0 0}.dark-mode .cc-home-zoom{background:#212121}.cc-home-card-content{pointer-events:none;-webkit-transform-origin:0 0;transform-origin:0 0}.cc-home-card-content.is-empty{color:#777;font-size:12px;padding:50px 10px 0}.dark-mode .cc-home-card{background:#212121;color:#e0e0e0}.dark-mode .cc-home-card-header{background:#2b2b2b}.cc-home-edit-bar button{display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex;-webkit-box-flex:0;-ms-flex:none;flex:none;-webkit-box-align:center;-ms-flex-align:center;align-items:center;background:none;border:1px solid hsla(0,0%,100%,.45);border-radius:14px;color:#fff;cursor:pointer;font-size:13px;font-weight:600;gap:6px;height:28px;line-height:26px;padding:0 12px;text-transform:none;white-space:nowrap}.cc-home-edit-bar button svg{height:16px;width:16px}.cc-home-edit-bar .cc-home-drawer-header button{border-color:transparent;padding:0 4px}.cc-home-drawer.is-collapsed [data-cc-home-collapse] svg{-webkit-transform:rotate(180deg);transform:rotate(180deg)}.cc-home-edit-bar button:focus,.cc-home-edit-bar button:hover{background:hsla(0,0%,100%,.14);border-color:#fff;color:#fff}.cc-home-edit-bar .cc-home-card button{width:30px;-webkit-box-pack:center;-ms-flex-pack:center;border:0;color:#ba0305;justify-content:center;padding:0}.cc-home-edit-bar .cc-home-card button svg{height:20px;width:20px}.cc-home-edit-bar .cc-home-card .cc-home-card-zoom{color:#666;cursor:-webkit-zoom-in;cursor:zoom-in}.dark-mode .cc-home-edit-bar .cc-home-card .cc-home-card-zoom{color:#bbb}.cc-home-edit-bar .cc-home-card .cc-home-card-zoom:hover{color:#ba0305}.cc-home-edit-bar button.is-primary{background:#ba0305;border-color:#ba0305}.cc-home-edit-bar button.is-primary:hover{background:#8b0204}.cc-home-edit-bar button:disabled{background:none;border-color:hsla(0,0%,100%,.45);cursor:default;opacity:.4}.cc-home-live{-webkit-clip-path:inset(50%);clip-path:inset(50%);height:1px;overflow:hidden;position:absolute;width:1px}@media screen and (max-width:750px){.main-homepage.cc-home-grid{margin-left:-4px;margin-right:-4px;padding-left:0;padding-right:0}.main-homepage.cc-home-grid>.row>.column-half{grid-column:1/-1}.main-homepage.cc-home-grid>.updated-box{margin-left:8px;margin-right:8px}.cc-home-edit .main-homepage{scroll-margin-top:90px}.cc-home-cover button{height:44px;width:44px}.cc-home-edit-hint{display:none}}body:not(.cc-panels-feature-enabled) .cc-hide-panel-btn,body:not(.cc-panels-feature-enabled) .cc-hide-video-btn{display:none!important}.discussion-list .td-title{width:90%!important}.discussion-list .td-info{text-align:right;white-space:nowrap;width:30%!important}.film-title-ellipsis .cc-own-rating,.film-title-ellipsis .cc-own-rating-foreign-profile{margin-top:0;-ms-flex-item-align:center;align-self:center}header.article-header>h3>span.cc-own-rating-foreign-profile{margin-left:15px;margin-top:-6px}.cc-compare-ratings-table:has(.cc-my-rating-cell :is(.cc-review-icon,.cc-own-rating-computed-count)) .cc-my-rating-cell.star-rating-only{width:88px}:is(.cc-compare-ratings-table,h3.film-title-inline .film-title-info) .cc-own-rating-foreign-profile{background:none;border:0;display:inline-block;height:auto;isolation:isolate;line-height:inherit;margin:0;overflow:visible;padding:0;position:relative;-webkit-transform:none;transform:none;vertical-align:baseline}h3.film-title-inline .film-title-info .cc-own-rating-foreign-profile{margin-left:7px}h3.film-title-inline .film-title-info>:has(+.cc-own-rating-foreign-profile){margin-right:7px}:is(.cc-compare-ratings-table,h3.film-title-inline .film-title-info) .cc-own-rating-foreign-profile:has(>.cc-review-icon){padding-right:17px}:is(.cc-compare-ratings-table,h3.film-title-inline .film-title-info) .cc-own-rating-foreign-profile>.cc-review-icon{position:absolute;right:0;top:50%;-webkit-transform:translateY(-50%);transform:translateY(-50%)}:is(.cc-compare-ratings-table,h3.film-title-inline .film-title-info) .cc-own-rating-computed-count{line-height:calc(var(--font-size-default)*1.5);margin:0;position:static;vertical-align:top}@media (max-width:480px){.cc-my-rating-cell .cc-own-rating-foreign-profile:has(>.cc-review-icon) .cc-own-rating-computed-count{display:none}}:is(.cc-compare-ratings-table,h3.film-title-inline .film-title-info) .cc-own-rating-foreign-profile:not(.star-rating):after{content:\"\\200b\"}:is(.cc-compare-ratings-table,h3.film-title-inline .film-title-info) .cc-own-rating-foreign-profile:before{background:rgba(0,0,0,.065);border-radius:9px;content:\"\";height:18px;inset:50% -7px auto;position:absolute;-webkit-transform:translateY(-50%);transform:translateY(-50%);z-index:-1}.dark-mode :is(.cc-compare-ratings-table,h3.film-title-inline .film-title-info) .cc-own-rating-foreign-profile{background:none}.dark-mode :is(.cc-compare-ratings-table,h3.film-title-inline .film-title-info) .cc-own-rating-foreign-profile:before{background:hsla(0,0%,100%,.11)}.time-rating{display:-webkit-box!important;display:-ms-flexbox!important;display:flex!important;-webkit-box-align:center!important;-ms-flex-align:center!important;align-items:center!important;white-space:nowrap!important}.time-rating .cc-own-rating{line-height:1;margin-left:6px}.box-item:has(.time-rating .cc-own-rating),:not(.program)>.program-item:has(.cc-own-rating){display:-webkit-box!important;display:-ms-flexbox!important;display:flex!important;-webkit-box-align:start!important;-ms-flex-align:start!important;align-items:flex-start!important}.box-item:has(.time-rating .cc-own-rating) .time-rating,:not(.program)>.program-item:has(.cc-own-rating)>.time-rating{float:none!important;width:auto!important;-ms-flex-negative:0!important;flex-shrink:0!important;padding-right:12px!important}.box-item:has(.time-rating .cc-own-rating) .inner,:not(.program)>.program-item:has(.cc-own-rating)>.inner{margin-left:0!important;-webkit-box-flex:1!important;-ms-flex-positive:1!important;flex-grow:1!important;min-width:0!important}body.cc-show-all-tabs-enabled .creator nav.tab-nav,body.cc-show-all-tabs-enabled .creator-about nav.tab-nav,body.cc-show-all-tabs-enabled .creator-profile nav.tab-nav{padding-right:0!important}body.cc-show-all-tabs-enabled .creator nav.tab-nav .tab-nav-list,body.cc-show-all-tabs-enabled .creator-about nav.tab-nav .tab-nav-list,body.cc-show-all-tabs-enabled .creator-profile nav.tab-nav .tab-nav-list{display:-webkit-box!important;display:-ms-flexbox!important;display:flex!important;-ms-flex-wrap:nowrap!important;flex-wrap:nowrap!important;-webkit-box-pack:justify!important;-ms-flex-pack:justify!important;justify-content:space-between!important;overflow:hidden!important;width:100%!important}body.cc-show-all-tabs-enabled .creator nav.tab-nav .tab-nav-list .tab-nav-item,body.cc-show-all-tabs-enabled .creator-about nav.tab-nav .tab-nav-list .tab-nav-item,body.cc-show-all-tabs-enabled .creator-profile nav.tab-nav .tab-nav-list .tab-nav-item{display:block!important;opacity:1!important;visibility:visible!important;-webkit-box-flex:1!important;-ms-flex:1 1 auto!important;flex:1 1 auto!important;min-width:0!important}body.cc-show-all-tabs-enabled .creator nav.tab-nav .tab-nav-list .tab-link,body.cc-show-all-tabs-enabled .creator-about nav.tab-nav .tab-nav-list .tab-link,body.cc-show-all-tabs-enabled .creator-profile nav.tab-nav .tab-nav-list .tab-link{display:block!important;overflow:hidden!important;padding-left:4px!important;padding-right:4px!important;text-align:center!important;text-overflow:ellipsis!important;white-space:nowrap!important}@media (max-width:650px){body.cc-show-all-tabs-enabled .creator nav.tab-nav,body.cc-show-all-tabs-enabled .creator-about nav.tab-nav,body.cc-show-all-tabs-enabled .creator-profile nav.tab-nav{height:auto!important}body.cc-show-all-tabs-enabled .creator nav.tab-nav .tab-nav-list,body.cc-show-all-tabs-enabled .creator-about nav.tab-nav .tab-nav-list,body.cc-show-all-tabs-enabled .creator-profile nav.tab-nav .tab-nav-list{-ms-flex-wrap:wrap!important;flex-wrap:wrap!important;height:auto!important}body.cc-show-all-tabs-enabled .creator nav.tab-nav .tab-nav-list .tab-nav-item,body.cc-show-all-tabs-enabled .creator-about nav.tab-nav .tab-nav-list .tab-nav-item,body.cc-show-all-tabs-enabled .creator-profile nav.tab-nav .tab-nav-list .tab-nav-item{-webkit-box-flex:1!important;-ms-flex:1 0 auto!important;flex:1 0 auto!important}}body.cc-show-all-tabs-enabled .creator nav.tab-nav .tab-nav-more,body.cc-show-all-tabs-enabled .creator-about nav.tab-nav .tab-nav-more,body.cc-show-all-tabs-enabled .creator-profile nav.tab-nav .tab-nav-more{display:none!important}body.cc-revert-star-style section.others-rating .star-rating .stars{direction:rtl}body.cc-revert-star-style section.others-rating .star-rating .stars:before{direction:ltr}body.cc-revert-star-style section.others-rating .star-rating .stars.trash{direction:ltr;text-align:right}body.cc-revert-star-style section.others-rating .star-rating .stars:after{display:none!important}body.cc-revert-star-style section.others-rating .star-rating .stars.stars-half{direction:ltr;display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex}body.cc-revert-star-style section.others-rating .star-rating .stars .star-half{-webkit-box-ordinal-group:0;-ms-flex-order:-1;order:-1;-webkit-transform:scaleX(-1);transform:scaleX(-1)}.box-footer-post.cc-review-draft-footer{display:-webkit-box!important;display:-ms-flexbox!important;display:flex!important;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-ms-flex-wrap:wrap;flex-wrap:wrap;gap:10px}.cc-review-draft-status{color:#8a8a8a;font-size:12px;line-height:1.4;margin-left:auto;text-align:right;-webkit-transition:color .2s ease;transition:color .2s ease;white-space:nowrap}.cc-review-draft-status.is-saving{color:#c89b3c}.cc-review-draft-status.is-saved{color:#2e9e5b}.cc-review-draft-banner-row{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-ms-flex-wrap:wrap;flex-wrap:wrap;gap:8px 10px}.cc-review-draft-banner-row+.cc-review-draft-banner-row{margin-top:8px}.cc-review-draft-banner{background:#fcf7e8;border:1px solid #e3d4a8;border-left:3px solid #d8b54a;border-radius:8px;color:#4a4334;font-size:13px;margin:0 0 10px;padding:10px 12px}.cc-review-draft-banner.is-restored{background:#f0f9f2;border-color:#bfe0c6 #bfe0c6 #bfe0c6 #2e9e5b;color:#2c5d3c}.cc-review-draft-banner-icon{font-size:15px;line-height:1}.cc-review-draft-banner-text{-webkit-box-flex:1;-ms-flex:1 1 auto;flex:1 1 auto;min-width:160px}.cc-review-draft-banner-age{font-weight:600}.cc-review-draft-banner-actions{display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex;-ms-flex-wrap:wrap;flex-wrap:wrap;gap:6px}.cc-review-draft-btn{background:#fff;border:1px solid #cdbf94;border-radius:6px;color:#4a4334;cursor:pointer;font-size:12px;line-height:1.3;padding:4px 10px;-webkit-transition:background .15s ease,border-color .15s ease,color .15s ease;transition:background .15s ease,border-color .15s ease,color .15s ease}.cc-review-draft-btn:focus,.cc-review-draft-btn:hover{background:#f3ead0;color:#4a4334}.cc-review-draft-btn-primary{background:#d8b54a;border-color:#c89b3c;color:#3a3320;font-weight:600}.cc-review-draft-btn-primary:focus,.cc-review-draft-btn-primary:hover{background:#c89b3c;color:#3a3320}.cc-review-draft-btn-ghost{background:transparent;border-color:transparent;color:#8a8a8a}.cc-review-draft-btn-ghost:focus,.cc-review-draft-btn-ghost:hover{background:rgba(0,0,0,.06);color:#6a6a6a}.cc-post-permalink{display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:center;-ms-flex-pack:center;justify-content:center}body.cc-hide-film-action-collection #snippet--actionLinkCollection,body.cc-hide-film-action-fanclub #snippet--actionLinkFanclub,body.cc-hide-film-action-lists .action-panel-item:has(>a[href*=\"modal=filmList\"]),body.cc-hide-film-action-review .action-panel-item:has(>a[href*=\"#open-review-form\"]),body.cc-hide-film-action-watchlist .action-panel-item:has(>a[href*=\"modal=watchlist\"]){display:none!important}.cc-hide-reviewer-btn{display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;background:none;border:0;color:#999;cursor:pointer;height:auto;line-height:1;margin-left:6px;opacity:0;padding:2px;vertical-align:middle}.article-header-review:hover .cc-hide-reviewer-btn,.cc-hide-reviewer-btn:focus-visible{opacity:1}.cc-hide-reviewer-btn:focus,.cc-hide-reviewer-btn:hover{background:none;color:#aa2c16}.cc-hide-reviewer-btn:focus-visible{outline:2px solid #aa2c16}@media (hover:none){.cc-hide-reviewer-btn{opacity:1;padding:6px}}.cc-mobile-rating-note{clear:both;color:#777;font-size:12px;padding:6px 8px;text-align:center}.cc-no-ad{min-height:0!important}.cc-no-ad>.cc-ad-column,.cc-profile-no-ad :is(.user-tab-rating>.row>.column-20,.last-ratings>.row>.column-300){display:none!important}.cc-no-ad>.column:not(.cc-ad-column),.cc-profile-no-ad :is(.user-tab-rating>.row>.column-80,.last-ratings>.row>.column-minus-300){float:none!important;margin-right:0!important;max-width:none!important;padding-right:6px!important;width:100%!important}tr.cc-md-hidden{display:none}tr.cc-md-hidden-preview{opacity:.5}.cc-md-btn,.cc-md-toggle{background:none;border:0;color:#999;cursor:pointer;font:inherit;padding:0 4px}.cc-md-btn{margin-left:6px;opacity:0}.cc-md-btn:focus-visible,tr.cc-md-hidden-preview .cc-md-btn,tr:focus-within .cc-md-btn,tr:hover .cc-md-btn{opacity:1}@media (hover:none){.cc-md-btn{opacity:1}}.cc-md-toggle:focus-visible{outline:2px solid #aa2c16}.cc-md-btn:focus,.cc-md-toggle:focus{background:none;color:#999}.cc-md-btn:hover,.cc-md-toggle:hover{background:none;color:#aa2c16}.cc-md-toggle{font-size:11px;font-weight:400;margin-left:8px}body.cc-creator-one-line .updated-box-table td.name{max-width:0;width:100%}body.cc-creator-one-line .updated-box-table td.rating,body.cc-creator-one-line .updated-box-table td.year{white-space:nowrap}body.cc-creator-one-line .updated-box-table td.name .film-title-inline{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-align:baseline;-ms-flex-align:baseline;align-items:baseline;min-width:0;white-space:nowrap}body.cc-creator-one-line .updated-box-table td.name .film-title-inline>*{-webkit-box-flex:0;-ms-flex:none;flex:none}body.cc-creator-one-line .updated-box-table td.name .film-title-inline>a.film-title-name{-webkit-box-flex:0;-ms-flex:0 1 auto;flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis}.cc-version-info-modal:has(.cc-activity-log){height:min(86vh,920px)}.cc-activity-log-actions{background:#fff;border-bottom:1px solid #eee;display:-webkit-box;display:-ms-flexbox;display:flex;-ms-flex-wrap:wrap;flex-wrap:wrap;margin-top:-18px;padding-bottom:10px;padding-top:18px;position:sticky;top:-18px;z-index:1;-webkit-box-align:center;-ms-flex-align:center;align-items:center;gap:8px;margin-bottom:8px}.cc-activity-log-note{color:#777;font-size:11px;margin-left:auto}.cc-activity-log-list{font-family:ui-monospace,Consolas,monospace;font-size:12px;list-style:none;margin:0;padding:0}.cc-activity-log-row{border-bottom:1px solid #eee;display:grid;gap:8px;grid-template-columns:-webkit-max-content 56px 64px 1fr;grid-template-columns:max-content 56px 64px 1fr;padding:3px 0}.cc-activity-log-row.is-error .cc-activity-log-level,.cc-activity-log-row.is-error .cc-activity-log-msg{color:#aa2c16}.cc-activity-log-row.is-warn .cc-activity-log-level{color:#b36b00}.cc-activity-log-area,.cc-activity-log-level,.cc-activity-log-time{color:#777}.cc-activity-log-msg{min-width:0;word-wrap:anywhere}.cc-activity-log-empty{color:#777}.cc-activity-log-filter{background:#fff;border:1px solid #ccc;border-radius:4px;font-size:12px;padding:3px 6px}.cc-activity-log-hint{color:#777;font-size:11px;margin:0 0 8px}.cc-activity-log-row.is-debug .cc-activity-log-msg{color:#777}@media (max-width:520px){.cc-activity-log-row{grid-template-columns:auto auto 1fr}.cc-activity-log-msg,.cc-activity-log-time{grid-column:1/-1}}article.article-forum:target{-webkit-animation:cc-post-target-flash 2.4s ease-out 1;animation:cc-post-target-flash 2.4s ease-out 1;background:rgba(186,0,5,.07);-webkit-box-shadow:inset 4px 0 0 #ba0005;box-shadow:inset 4px 0 0 #ba0005;-webkit-box-shadow:inset 4px 0 0 #aa2c16;box-shadow:inset 4px 0 0 #aa2c16}@-webkit-keyframes cc-post-target-flash{0%{background:rgba(186,0,5,.28)}to{background:rgba(186,0,5,.07)}}@keyframes cc-post-target-flash{0%{background:rgba(186,0,5,.28)}to{background:rgba(186,0,5,.07)}}@media (prefers-reduced-motion:reduce){article.article-forum:target{-webkit-animation:none;animation:none}}.cc-ratings-check-alert{display:-webkit-inline-box;display:-ms-inline-flexbox;display:inline-flex;-webkit-box-align:center;-ms-flex-align:center;align-items:center;-webkit-box-pack:center;-ms-flex-pack:center;background:#aa2c16;border-radius:50%;-webkit-box-shadow:0 0 0 2px #fff;box-shadow:0 0 0 2px #fff;color:#fff;font-size:11px;font-weight:800;height:16px;justify-content:center;line-height:1;margin-left:6px;width:16px}.cc-ratings-check-btn .cc-ratings-check-alert{margin-left:0}.cc-ratings-check-alert[hidden]{display:none}.cc-sync-modal-overlay.cc-ratings-check-overlay{z-index:10050}.cc-sync-modal.cc-ratings-check-modal{display:-webkit-box;display:-ms-flexbox;display:flex;max-height:90vh;max-width:95vw;width:760px;-webkit-box-orient:vertical;-webkit-box-direction:normal;border-radius:12px;-ms-flex-direction:column;flex-direction:column;padding:18px}.cc-ratings-check-head{display:-webkit-box;display:-ms-flexbox;display:flex;-webkit-box-pack:justify;-ms-flex-pack:justify;justify-content:space-between;-webkit-box-align:center;-ms-flex-align:center;align-items:center;border-bottom:1px solid #eee;margin-bottom:12px;padding-bottom:12px}.cc-ratings-check-head h3{color:#aa2c16;font-size:16px;margin:0}.cc-ratings-check-close{background:transparent;border:0;color:#666;cursor:pointer;font-size:24px;line-height:1}.cc-ratings-check-body{color:#333;font-size:13px;min-height:0;overflow-y:auto}.cc-ratings-check-stats{display:-webkit-box;display:-ms-flexbox;display:flex;-ms-flex-wrap:wrap;flex-wrap:wrap;gap:6px;margin-bottom:10px}.cc-ratings-check-stats span{background:#f5f5f5;border-radius:6px;font-size:12px;padding:4px 8px}.cc-ratings-check-note,.cc-ratings-check-status{line-height:1.5;margin:0 0 10px}.cc-ratings-check-status{font-weight:600}.cc-ratings-check-note{background:#fff8f6;border-left:3px solid #aa2c16;border-radius:4px;padding:6px 10px}.cc-ratings-check-note.is-error{color:#aa2c16}.cc-ratings-check-table-wrap{border:1px solid #e0e0e0;border-radius:8px;max-height:50vh;overflow:auto}.cc-ratings-check-table{border-collapse:collapse;text-align:left;width:100%}.cc-ratings-check-table th{background:#f5f5f5;color:#555;font-size:11px;font-weight:700;padding:8px 10px;position:sticky;text-transform:uppercase;top:0}.cc-ratings-check-table td{border-top:1px solid #f0f0f0;font-size:12px;padding:8px 10px;vertical-align:top}.cc-ratings-check-name{font-weight:600;min-width:110px;word-wrap:break-word}.cc-ratings-check-stars{color:#aa2c16;letter-spacing:1px;white-space:nowrap}.cc-ratings-check-muted{color:#888;font-size:11px;font-weight:400}.cc-ratings-check-actions{display:-webkit-box;display:-ms-flexbox;display:flex;-ms-flex-wrap:wrap;flex-wrap:wrap;gap:8px;margin-top:14px}.cc-ratings-check-actions .cc-button{-webkit-box-flex:1;-ms-flex:1;flex:1}.cc-ratings-check-actions .cc-button[hidden]{display:none}@media (max-width:960px){.cc-ratings-table-modal .cc-ratings-scope-toggle button{padding:4px 9px}.cc-ratings-table-modal .cc-ratings-table td,.cc-ratings-table-modal .cc-ratings-table th{padding-inline:10px}.cc-ratings-table-modal .cc-ratings-table :is(th,td):first-child{padding-left:18px}}@media (max-width:840px){.cc-ratings-table-overlay{padding:8px}.cc-ratings-table-modal .cc-ratings-table-head{-ms-flex-wrap:wrap;flex-wrap:wrap;padding:8px 12px;position:relative}.cc-ratings-table-modal .cc-ratings-table-head h3{-webkit-box-flex:1;-ms-flex:1 0 calc(100% - 44px);flex:1 0 calc(100% - 44px);line-height:32px}.cc-ratings-table-modal .cc-ratings-table-close{position:absolute;right:12px;top:8px}.cc-ratings-table-modal .cc-ratings-scope-toggle{-webkit-box-ordinal-group:2;-ms-flex-order:1;order:1;-ms-flex-preferred-size:100%;flex-basis:100%}.cc-ratings-table-modal .cc-ratings-scope-toggle button{-webkit-box-flex:1;-ms-flex:auto;flex:auto;padding:6px 4px}.cc-ratings-table-modal .cc-rt-toolbar{-ms-flex-wrap:wrap;flex-wrap:wrap;padding:10px 12px 8px}.cc-ratings-table-modal .cc-rt-search{-ms-flex-preferred-size:100%;flex-basis:100%}.cc-ratings-table-modal .cc-rt-drop{position:static}.cc-ratings-table-modal .cc-rt-toolbar>.cc-rt-drop{-webkit-box-flex:1;-ms-flex:1 1 calc(50% - 4px);flex:1 1 calc(50% - 4px);min-width:0}.cc-ratings-table-modal .cc-rt-drop .cc-rt-menu{left:12px;right:12px;width:auto!important}.cc-ratings-table-modal .cc-rt-status{-ms-flex-wrap:wrap;flex-wrap:wrap;gap:6px 14px;padding:0 12px 8px}.cc-ratings-table-modal .cc-rt-chips:empty{display:none}.cc-ratings-table-modal .cc-rt-chips{-webkit-box-ordinal-group:2;-ms-flex-order:1;order:1;-ms-flex-preferred-size:100%;flex-basis:100%}.cc-ratings-table-modal .cc-rt-summary{min-width:172px}.cc-ratings-table-modal .cc-rt-histogram{-webkit-box-flex:1;-ms-flex:1;flex:1;-webkit-box-pack:end;-ms-flex-pack:end;justify-content:flex-end}.cc-ratings-table-modal .cc-rt-histogram button{-webkit-box-flex:0;-ms-flex:0 1 24px;flex:0 1 24px}.cc-ratings-table-modal .cc-ratings-table :is(th,td):first-child{padding-left:12px}.cc-ratings-table-modal .cc-ratings-table td,.cc-ratings-table-modal .cc-ratings-table th{padding:6px 8px}}@media (max-width:730px){.cc-ratings-table-modal .cc-ratings-table{display:block;min-width:0}.cc-ratings-table-modal .cc-ratings-table thead{display:block;position:sticky;top:0;z-index:1}.cc-ratings-table-modal .cc-ratings-table tbody{display:block}.cc-ratings-table-modal .cc-ratings-table thead tr{background:#f7f7f7;display:-webkit-box;display:-ms-flexbox;display:flex}.cc-ratings-table-modal .cc-ratings-table th{display:-webkit-box;display:-ms-flexbox;display:flex;height:auto;min-height:31px;padding:0 12px 0 0;position:static;width:auto}.cc-ratings-table-modal .cc-ratings-table th:first-child{-webkit-box-flex:1;-ms-flex:1;flex:1;padding-left:12px}.cc-ratings-table-modal .cc-ratings-table tbody tr{display:grid;grid-template-columns:1fr 78px;-webkit-box-align:center;-ms-flex-align:center;align-items:center;border-bottom:1px solid #efefef;padding:6px 12px}.cc-ratings-table-modal .cc-ratings-table td{border:0;line-height:18px;padding:0}.cc-ratings-table-modal .cc-ratings-table td:first-child{grid-row:span 2;padding:0 12px 0 0}.cc-ratings-table-modal .cc-ratings-table :is(th,td):is(:nth-child(2),:nth-child(3)){display:none}.cc-ratings-table-modal .cc-ratings-table-date{color:#595959;font-size:12px}}@media (max-width:520px){.cc-ratings-table-modal .cc-ratings-scope-toggle button{font-size:12px;padding:6px 3px}.cc-rating-detail-row{grid-template-columns:110px 1fr}.cc-lc-table th:nth-child(2),.cc-lc-value{display:none}.cc-lc-table th:first-child{width:auto}.cc-lc-table td.cc-lc-key{white-space:normal;word-wrap:anywhere}}@media (min-width:560px) and (max-width:840px) and (max-height:480px){.cc-ratings-table-modal .cc-ratings-table-head{-ms-flex-wrap:nowrap;flex-wrap:nowrap}.cc-ratings-table-modal .cc-ratings-table-head h3{display:none}.cc-ratings-table-modal .cc-ratings-table-close{position:static}.cc-ratings-table-modal .cc-ratings-scope-toggle{-webkit-box-ordinal-group:1;-ms-flex-order:0;order:0;-ms-flex-preferred-size:auto;flex-basis:auto;margin:0 auto 0 0}.cc-ratings-table-modal .cc-rt-toolbar>.cc-rt-drop{-ms-flex-preferred-size:0;flex-basis:0}}@media (min-width:841px) and (max-width:960px){.cc-ratings-table-modal .cc-rt-toolbar{-ms-flex-wrap:wrap;flex-wrap:wrap}.cc-ratings-table-modal .cc-rt-search{-ms-flex-preferred-size:100%;flex-basis:100%}.cc-ratings-table-modal .cc-rt-toolbar>.cc-rt-drop{-webkit-box-flex:1;-ms-flex-positive:1;flex-grow:1}.cc-ratings-table-modal .cc-rt-drop[data-drop=types] .cc-rt-menu{left:0;right:auto}}@media (max-width:760px){.cc-ratings-table-modal .cc-ratings-table-review-btn+.cc-ratings-table-details-btn{display:none}}@media (min-width:700px) and (max-width:840px){.cc-ratings-table-modal .cc-rt-toolbar>.cc-rt-drop{-ms-flex-preferred-size:0;flex-basis:0}.cc-ratings-table-modal .cc-rt-toolbar>.cc-rt-drop[data-drop=ratings]{-webkit-box-flex:1.3;-ms-flex-positive:1.3;flex-grow:1.3}}@media (max-width:960px) and (max-height:620px){.cc-ratings-table-modal .cc-rt-histogram{display:none}.cc-ratings-table-modal .cc-rt-status{min-height:28px}}@media (max-width:520px),(max-width:960px) and (max-height:480px){.cc-ratings-table-modal .cc-rt-chips{-ms-flex-wrap:nowrap;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.cc-ratings-table-modal .cc-rt-chips>*{-webkit-box-flex:0;-ms-flex:none;flex:none}.cc-ratings-table-modal .cc-rt-clear{-webkit-box-ordinal-group:0;-ms-flex-order:-1;order:-1}}@media (max-width:350px){.cc-ratings-table-modal .cc-ratings-scope-toggle{gap:0}.cc-ratings-table-modal .cc-ratings-scope-toggle button{padding-inline:1px}.cc-ratings-table-modal .cc-rt-range{-ms-flex-wrap:wrap;flex-wrap:wrap}.cc-ratings-table-modal .cc-rt-range>:not(span:not([class])){-ms-flex-preferred-size:100%;flex-basis:100%}}@media (pointer:coarse){.cc-ratings-table-modal .cc-ratings-table-details-btn,.cc-ratings-table-modal .cc-ratings-table-link-icon,.cc-ratings-table-modal .cc-ratings-table-review-btn{height:28px;width:28px}.cc-ratings-table-modal .cc-ratings-table th button,.cc-ratings-table-modal .cc-rt-chip,.cc-ratings-table-modal .cc-rt-clear{min-height:32px}.cc-ratings-table-modal .cc-rt-menu label,.cc-ratings-table-modal .cc-rt-quick button{min-height:36px}.cc-ratings-table-modal .cc-rt-range input,.cc-ratings-table-modal .cc-rt-search-input{font-size:16px}}";
          const ccStyle = document.createElement('style');
          ccStyle.textContent = css_248z;
          (document.head || document.documentElement).appendChild(ccStyle);

  var htmlContent = "<svg style=\"display: none;\" xmlns=\"http://www.w3.org/2000/svg\">\r\n    <symbol id=\"cc-icon-info\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\"\r\n        stroke-linecap=\"round\" stroke-linejoin=\"round\">\r\n        <circle cx=\"12\" cy=\"12\" r=\"10\"></circle>\r\n        <line x1=\"12\" y1=\"16\" x2=\"12\" y2=\"12\"></line>\r\n        <line x1=\"12\" y1=\"8\" x2=\"12.01\" y2=\"8\"></line>\r\n    </symbol>\r\n    <symbol id=\"cc-icon-image\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\"\r\n        stroke-linecap=\"round\" stroke-linejoin=\"round\">\r\n        <rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\" ry=\"2\"></rect>\r\n        <circle cx=\"8.5\" cy=\"8.5\" r=\"1.5\"></circle>\r\n        <polyline points=\"21 15 16 10 5 21\"></polyline>\r\n    </symbol>\r\n    <symbol id=\"cc-icon-menu-logo\" viewBox=\"0 0 24 24\" fill=\"none\">\r\n        <text x=\"12\" y=\"12\" text-anchor=\"middle\" dominant-baseline=\"central\" fill=\"currentColor\" font-size=\"11\"\r\n            font-weight=\"800\" letter-spacing=\"0.2\">CC</text>\r\n    </symbol>\r\n    <symbol id=\"cc-icon-download\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\"\r\n        stroke-linecap=\"round\" stroke-linejoin=\"round\">\r\n        <path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"></path>\r\n        <polyline points=\"7 10 12 15 17 10\"></polyline>\r\n        <line x1=\"12\" y1=\"15\" x2=\"12\" y2=\"3\"></line>\r\n    </symbol>\r\n    <symbol id=\"cc-icon-star\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\"\r\n        stroke-linecap=\"round\" stroke-linejoin=\"round\">\r\n        <polygon\r\n            points=\"12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2\">\r\n        </polygon>\r\n    </symbol>\r\n    <symbol id=\"cc-icon-cloud\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\"\r\n        stroke-linecap=\"round\" stroke-linejoin=\"round\">\r\n        <path d=\"M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z\"></path>\r\n    </symbol>\r\n    <symbol id=\"cc-icon-chevron\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\"\r\n        stroke-linecap=\"round\" stroke-linejoin=\"round\">\r\n        <polyline points=\"6 9 12 15 18 9\"></polyline>\r\n    </symbol>\r\n</svg>\r\n\r\n<a href=\"javascript:void(0)\" rel=\"dropdownContent\" class=\"user-link csfd-compare-menu initialized\">\r\n    <svg class=\"cc-menu-icon\" width=\"24\" height=\"24\">\r\n        <use href=\"#cc-icon-menu-logo\"></use>\r\n    </svg>\r\n    <span class=\"cc-menu-update-pill\" id=\"cc-menu-update-pill\" aria-hidden=\"true\">1</span>\r\n</a>\r\n\r\n<div id=\"dropdown-compare-menu\" class=\"dropdown-content cc-settings\">\r\n    <div class=\"cc-settings-shell\">\r\n        <div class=\"cc-settings-shell-head\">\r\n            <div class=\"dropdown-content-head\">\r\n                <div class=\"left-head\">\r\n                    <h2>CSFD-Compare</h2>\r\n                    <div class=\"cc-version-row\">\r\n                        <a class=\"cc-version-link\" id=\"cc-version-value\"\r\n                            href=\"https://greasyfork.org/cs/scripts/425054-%C4%8Dsfd-compare\" target=\"_blank\"\r\n                            rel=\"noopener noreferrer\">v0.12.0</a>\r\n                        <a class=\"cc-version-status\" id=\"cc-version-status\"\r\n                            href=\"https://greasyfork.org/cs/scripts/425054-%C4%8Dsfd-compare\" target=\"_blank\"\r\n                            rel=\"noopener noreferrer\" tabindex=\"-1\" aria-hidden=\"true\"></a>\r\n                    </div>\r\n                </div>\r\n                <div class=\"right-head cc-ml-auto cc-head-right\">\r\n                    <div class=\"cc-head-tools\">\r\n                        <div class=\"cc-badges-pill\" title=\"Tvá uložená hodnocení\">\r\n                            <span id=\"cc-badge-red\" class=\"cc-badge cc-badge-red\"\r\n                                title=\"Uloženo / Celkem: Počet přímo načtených hodnocení\">0 / 0</span>\r\n                            <span id=\"cc-badge-black\" class=\"cc-badge cc-badge-black\"\r\n                                title=\"Spočtená hodnocení: Počet hodnocení automaticky dopočítaných pro seriály\">0</span>\r\n                        </div>\r\n\r\n                        <button type=\"button\" class=\"cc-sync-icon-btn\" id=\"cc-sync-cloud-btn\"\r\n                            title=\"Synchronizace s cloudem\">\r\n                            <svg width=\"14\" height=\"14\">\r\n                                <use href=\"#cc-icon-cloud\"></use>\r\n                            </svg>\r\n                        </button>\r\n\r\n                        <button type=\"button\" class=\"cc-sync-icon-btn cc-version-info-btn\" id=\"cc-version-info-btn\"\r\n                            title=\"Informace o verzi\">\r\n                            <svg width=\"14\" height=\"14\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\"\r\n                                stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\r\n                                <circle cx=\"12\" cy=\"12\" r=\"10\"></circle>\r\n                                <line x1=\"12\" y1=\"16\" x2=\"12\" y2=\"12\"></line>\r\n                                <line x1=\"12\" y1=\"8\" x2=\"12.01\" y2=\"8\"></line>\r\n                            </svg>\r\n                        </button>\r\n\r\n                        <button type=\"button\" class=\"cc-sync-icon-btn cc-settings-pin-close\"\r\n                            id=\"cc-settings-pinned-close-btn\" title=\"Zavřít připnuté menu\"\r\n                            aria-label=\"Zavřít připnuté menu\">\r\n                            <svg width=\"14\" height=\"14\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\"\r\n                                stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\r\n                                <line x1=\"18\" y1=\"6\" x2=\"6\" y2=\"18\"></line>\r\n                                <line x1=\"6\" y1=\"6\" x2=\"18\" y2=\"18\"></line>\r\n                            </svg>\r\n                        </button>\r\n                    </div>\r\n                </div>\r\n            </div>\r\n\r\n            <div class=\"cc-settings-section\">\r\n                <div class=\"cc-settings-section-content\">\r\n                    <h3 class=\"cc-section-title cc-load-title\" id=\"cc-load-title\">Načíst z ČSFD</h3>\r\n                    <div class=\"cc-settings-actions\" role=\"group\" aria-labelledby=\"cc-load-title\">\r\n                        <button id=\"cc-load-ratings-btn\" class=\"cc-button cc-button-red cc-grow cc-button-iconed\"\r\n                            title=\"Načte vaše hodnocení. Shift+klik: načte znovu všechna.\">\r\n                            <span class=\"cc-button-icon\" aria-hidden=\"true\"><svg width=\"14\" height=\"14\">\r\n                                    <use href=\"#cc-icon-download\"></use>\r\n                                </svg></span>\r\n                            <span>Hodnocení</span>\r\n                        </button>\r\n                        <button id=\"cc-load-computed-btn\" class=\"cc-button cc-button-black cc-button-iconed\"\r\n                            title=\"Doplní spočtená hodnocení seriálů a sérií.\">\r\n                            <span class=\"cc-button-icon\" aria-hidden=\"true\"><svg width=\"14\" height=\"14\">\r\n                                    <use href=\"#cc-icon-star\"></use>\r\n                                </svg></span>\r\n                            <span>Spočtené</span>\r\n                        </button>\r\n                        <button id=\"cc-load-reviews-btn\" class=\"cc-button cc-button-outline cc-button-iconed\"\r\n                            title=\"Uloží vaše recenze. Shift+klik: načte znovu všechny.\">\r\n                            <span class=\"cc-button-icon\" aria-hidden=\"true\"><svg width=\"14\" height=\"14\"\r\n                                    viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.5\"\r\n                                    stroke-linecap=\"round\" stroke-linejoin=\"round\">\r\n                                    <path d=\"M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z\"></path>\r\n                                </svg></span>\r\n                            <span>Recenze</span>\r\n                        </button>\r\n                        <button id=\"cc-open-ratings-table-btn\"\r\n                            class=\"cc-button cc-button-outline cc-button-iconed cc-span-all\"\r\n                            title=\"Hledání, filtry a export hodnocení i recenzí.\">\r\n                            <span class=\"cc-button-icon\" aria-hidden=\"true\"><svg width=\"14\" height=\"14\"\r\n                                    viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.5\"\r\n                                    stroke-linecap=\"round\" stroke-linejoin=\"round\">\r\n                                    <line x1=\"8\" y1=\"6\" x2=\"21\" y2=\"6\"></line>\r\n                                    <line x1=\"8\" y1=\"12\" x2=\"21\" y2=\"12\"></line>\r\n                                    <line x1=\"8\" y1=\"18\" x2=\"21\" y2=\"18\"></line>\r\n                                    <line x1=\"3\" y1=\"6\" x2=\"3.01\" y2=\"6\"></line>\r\n                                    <line x1=\"3\" y1=\"12\" x2=\"3.01\" y2=\"12\"></line>\r\n                                    <line x1=\"3\" y1=\"18\" x2=\"3.01\" y2=\"18\"></line>\r\n                                </svg></span>\r\n                            <span>Tabulka všech hodnocení</span>\r\n                            <span class=\"cc-ratings-check-alert\" hidden\r\n                                title=\"Poslední kontrola hodnocení našla rozdíl. Detail v tabulce pod tlačítkem Kontrola.\">!</span>\r\n                        </button>\r\n                    </div>\r\n                </div>\r\n            </div>\r\n        </div>\r\n\r\n        <div class=\"cc-settings-shell-body\">\r\n            <div class=\"cc-settings-scroll-region\">\r\n                <div class=\"cc-settings-section\" hidden>\r\n                    <div class=\"cc-settings-section-content\">\r\n                        <div id=\"cc-ratings-progress\" class=\"cc-ratings-progress\" role=\"status\" hidden>\r\n                            <div class=\"cc-ratings-progress-head\">\r\n                                <svg class=\"cc-ratings-progress-icon\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\"\r\n                                    fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.6\" stroke-linecap=\"round\"\r\n                                    stroke-linejoin=\"round\" aria-hidden=\"true\">\r\n                                    <path />\r\n                                </svg>\r\n                                <span id=\"cc-ratings-progress-label\">Připravuji načítání…</span>\r\n                                <span id=\"cc-ratings-progress-count\">0 / 0</span>\r\n                                <button type=\"button\" id=\"cc-ratings-progress-close\" title=\"Zavřít\"\r\n                                    aria-label=\"Zavřít\">×</button>\r\n                            </div>\r\n                            <div class=\"cc-ratings-progress-track\">\r\n                                <div id=\"cc-ratings-progress-bar\" class=\"cc-ratings-progress-bar\" style=\"width: 0%\">\r\n                                </div>\r\n                            </div>\r\n                            <div class=\"cc-ratings-progress-actions\">\r\n                                <button id=\"cc-cancel-ratings-loader-btn\" class=\"cc-ratings-cancel-link\" hidden>Zrušit\r\n                                    načítání</button>\r\n                            </div>\r\n                        </div>\r\n                    </div>\r\n                </div>\r\n\r\n                <div class=\"cc-settings-section\">\r\n                    <div class=\"cc-menu-tools\">\r\n                        <div class=\"cc-menu-search\">\r\n                            <svg width=\"14\" height=\"14\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\"\r\n                                stroke-width=\"2.2\" stroke-linecap=\"round\" aria-hidden=\"true\">\r\n                                <circle cx=\"11\" cy=\"11\" r=\"7\"></circle>\r\n                                <line x1=\"21\" y1=\"21\" x2=\"16\" y2=\"16\"></line>\r\n                            </svg>\r\n                            <input type=\"text\" id=\"cc-menu-search\" placeholder=\"Hledat v nastavení…\"\r\n                                aria-label=\"Hledat v nastavení\" autocomplete=\"off\" spellcheck=\"false\" />\r\n                            <button type=\"button\" id=\"cc-menu-search-clear\" title=\"Smazat hledání\"\r\n                                aria-label=\"Smazat hledání\" hidden>×</button>\r\n                        </div>\r\n                        <button type=\"button\" id=\"cc-menu-toggle-all\">\r\n                            <svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\"\r\n                                stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\">\r\n                                <path />\r\n                            </svg>\r\n                        </button>\r\n                    </div>\r\n                    <div class=\"cc-settings-section-content cc-menu-categories\" id=\"cc-dynamic-settings-container\">\r\n                    </div>\r\n                </div>\r\n            </div>\r\n        </div>\r\n\r\n        <div class=\"cc-settings-shell-foot\">\r\n            <div class=\"cc-settings-section\">\r\n                <div class=\"cc-settings-section-content\">\r\n                    <div class=\"cc-maint-actions cc-dev-only\">\r\n                        <button type=\"button\" class=\"cc-button cc-button-red cc-button-small\"\r\n                            id=\"cc-maint-clear-lc-btn\" title=\"Otevře okno pro manuální smazání dat z LocalStorage.\">\r\n                            LC\r\n                        </button>\r\n                        <button type=\"button\" class=\"cc-button cc-button-red cc-button-small\"\r\n                            id=\"cc-maint-clear-db-btn\"\r\n                            title=\"Smaže lokální CC hodnocení (IndexedDB). CSFD.cz hodnocení zůstanou nedotčena.\">\r\n                            Smazat hodnocení\r\n                        </button>\r\n                        <button type=\"button\" class=\"cc-button cc-button-red cc-button-small\"\r\n                            id=\"cc-maint-clear-reviews-btn\"\r\n                            title=\"Smaže uložené recenze (IndexedDB). Recenze na ČSFD zůstanou nedotčeny.\">\r\n                            Smazat recenze\r\n                        </button>\r\n                    </div>\r\n                    <div class=\"cc-maint-actions\" style=\"width: 100%;\">\r\n                        <button type=\"button\" class=\"cc-button cc-button-quiet cc-button-small\" id=\"cc-maint-reset-btn\"\r\n                            title=\"Vrátí veškeré přepínače a nastavení tohoto doplňku (včetně skrytých uživatelů) do původního, výchozího stavu.\">\r\n                            Reset\r\n                        </button>\r\n                        <button type=\"button\" class=\"cc-button cc-button-quiet cc-button-small\" id=\"cc-maint-log-btn\" aria-label=\"Log aktivity\"\r\n                            title=\"Zobrazí, co skript naposledy udělal (načítání hodnocení, synchronizace, chyby). Data zůstávají jen v tomto prohlížeči.\">\r\n                            Log\r\n                        </button>\r\n                        <div style=\"flex-grow: 1;\"></div>\r\n\r\n                        <button type=\"button\" class=\"cc-button cc-button-quiet cc-button-small\" id=\"cc-maint-dev-btn\"\r\n                            title=\"Zapne/vypne vývojářský režim (skryje nebo zobrazí testovací prvky).\">DEV:\r\n                            OFF</button>\r\n                    </div>\r\n                </div>\r\n            </div>\r\n        </div>\r\n    </div>\r\n\r\n</div>";

  /*
   * "Načíst z ČSFD → Recenze": backs up the user's own reviews from their ČSFD profile to IndexedDB. Goes from
   * the newest, stops by itself once nothing changed and the count matches ČSFD; Shift+click reads all
   * pages. A review that is no longer on ČSFD keeps its text and is only marked as deleted.
   */

  const BUTTON_LABELS = { idle: 'Recenze', running: 'Zastavit', stopping: 'Čekejte…' };

  async function loadReviewsForCurrentUser(
    onProgress = () => {},
    { sweepToEnd = false, shouldStop = () => false } = {},
  ) {
    const profilePath = getCurrentProfilePath();
    const userSlug = extractUserSlug(profilePath);
    if (!userSlug) throw new Error('Profil uživatele nebyl nalezen.');

    const buildPageUrl = (page, mode) =>
      buildRatingsPageUrlWithMode(profilePath, page, mode, getCsfdPathSegment('reviews'));
    const firstDoc = await fetchRatingsPageDocument(buildPageUrl(1));
    const total = parseTotalReviews(firstDoc);
    const totalPages = parseMaxPaginationPageFromDocument(firstDoc);
    const paginationMode = detectPaginationModeFromDocument(firstDoc);

    const allStored = await getAllFromIndexedDB(REVIEWS_DB_NAME, REVIEWS_STORE_NAME);
    const stored = new Map(allStored.filter((review) => review.userSlug === userSlug).map((review) => [review.id, review]));
    const getActive = () => [...stored.values()].filter((review) => review.deleted !== true);
    const countActive = () => getActive().length;

    const seenIds = new Set();
    let loadedPages = 0;
    let changed = 0;
    let unreadable = 0;
    let endReason = 'completed';

    for (let page = 1; page <= totalPages; page++) {
      if (page > 1 && shouldStop()) {
        endReason = 'stopped';
        break;
      }
      const doc =
        page === 1
          ? firstDoc
          : await fetchRatingsPageDocument(buildPageUrl(page, paginationMode), { delayMs: getAllRatingsFetchDelayMs() });
      const pageResult = parseReviewsPage(doc, userSlug);
      unreadable += pageResult.unreadable;
      if (page > 1 && pageResult.reviews.length === 0) {
        if (page === totalPages) break;
        throw new Error(`stránka ${page}/${totalPages} přišla prázdná, zkuste to za chvíli`);
      }

      const lastUpdate = new Date().toISOString();
      const changedReviews = pageResult.reviews
        .filter((review) => hasReviewChanged(stored.get(review.id), review))
        .map((review) => ({ ...review, lastUpdate }));
      pageResult.reviews.forEach((review) => seenIds.add(review.id));
      changedReviews.forEach((review) => stored.set(review.id, review));
      if (changedReviews.length > 0) await saveToIndexedDB(REVIEWS_DB_NAME, REVIEWS_STORE_NAME, changedReviews);
      changed += changedReviews.length;
      loadedPages = page;

      const active = countActive();
      onProgress({ page, totalPages, changed, active, total });

      // Unlike ratings, an old review can be rewritten, so a matching count is not enough to stop.
      const pageUnchanged = pageResult.reviews.length > 0 && changedReviews.length === 0;
      // Reviews stored before the formatting was saved are read once more.
      const isInSync =
        isSweepInSync({ totalRatings: total, directRatingsCount: active }) &&
        getActive().every((review) => review.html !== undefined);
      if (!sweepToEnd && pageUnchanged && isInSync && page < totalPages) {
        endReason = 'in-sync';
        break;
      }
    }

    let markedDeleted = 0;
    const isWholeListRead = endReason === 'completed' && unreadable === 0;
    if (canReconcileDeletions({ completed: isWholeListRead, totalRatings: total, seenCount: seenIds.size })) {
      const lastUpdate = new Date().toISOString();
      const removed = [...stored.values()]
        .filter((review) => review.deleted !== true && !seenIds.has(review.id))
        .map((review) => ({ ...review, deleted: true, lastUpdate }));
      if (removed.length > 0) await saveToIndexedDB(REVIEWS_DB_NAME, REVIEWS_STORE_NAME, removed);
      removed.forEach((review) => stored.set(review.id, review));
      markedDeleted = removed.length;
    }

    const missing = endReason === 'completed' ? Math.max(0, total - seenIds.size) : 0;
    return { endReason, loadedPages, totalPages, changed, markedDeleted, missing, unreadable, active: countActive(), total };
  }

  /** What the user should know about the result besides the counts. */
  function describeProblems({ markedDeleted, missing, unreadable, total }) {
    return [
      missing > 0 ? `Pozor: ${missing} recenzí ČSFD v seznamu neukázalo` : '',
      markedDeleted > 0 ? `${markedDeleted} už na ČSFD není, text zůstal uložený` : '',
      unreadable > 0 ? `Pozor: ${unreadable} se nepodařilo přečíst` : '',
      total === 0 ? 'Pozor: celkový počet recenzí z ČSFD se nepodařilo přečíst' : '',
    ].filter(Boolean);
  }

  function summarizeResult(result) {
    return summarizeLoad({
      stopped: result.endReason === 'stopped',
      changed: result.changed,
      forms: ['nová nebo změněná recenze', 'nové nebo změněné recenze', 'nových nebo změněných recenzí'],
      nothing: 'nic nového',
      notes: describeProblems(result).map((note) => `${note}.`),
    });
  }

  function describeResult(result) {
    const { endReason, loadedPages, totalPages, changed, active, total } = result;
    const start = { stopped: 'Zastaveno', 'in-sync': 'Aktuální', completed: 'Hotovo' }[endReason];
    return [
      `${start}: uloženo ${active}${total ? ` z ${total}` : ''}, ${changed} nových/změněných (${loadedPages}/${totalPages} str.)`,
      ...describeProblems(result),
    ].join(' · ');
  }

  function initializeReviewsLoader(rootElement) {
    const button = rootElement.querySelector('#cc-load-reviews-btn');
    const progress = getProgressElements(rootElement);
    if (!button || !progress.container) return;

    const setMode = (mode) => {
      getButtonLabelElement(button).textContent = BUTTON_LABELS[mode];
      button.disabled = mode === 'stopping';
    };

    button.addEventListener('click', async (event) => {
      if (reviewsLoaderController.isRunning) {
        reviewsLoaderController.stopRequested = true;
        setMode('stopping');
        return;
      }
      // The loads share one progress bar.
      if (loaderController.isRunning || computedLoaderController.isRunning) return;

      const sweepToEnd = event.shiftKey === true;
      Object.assign(reviewsLoaderController, { isRunning: true, stopRequested: false });
      setMode('running');
      setOtherLoadButtonsDisabled(button, true);
      logActivity('reviews', `Loading reviews started${sweepToEnd ? ' (full sweep)' : ''}`);
      updateProgressUI(progress, { label: 'Načítám recenze…', current: 0, total: 1 });
      try {
        const result = await loadReviewsForCurrentUser(
          ({ page, totalPages, changed, active, total }) =>
            updateProgressUI(progress, {
              label: `Stránka ${page}/${totalPages}: ${changed} nových/změněných recenzí · uloženo ${active} / ${total}`,
              current: page,
              total: totalPages,
            }),
          { sweepToEnd, shouldStop: () => reviewsLoaderController.stopRequested },
        );
        const summary = describeResult(result);
        updateProgressUI(progress, {
          label: summarizeResult(result),
          detail: summary,
          status: result.endReason === 'stopped' ? 'stopped' : 'done',
        });
        logActivity('reviews', `Loading reviews finished: ${summary}`, result.unreadable + result.missing > 0 ? 'warn' : 'info');
      } catch (error) {
        updateProgressUI(progress, { label: `Chyba: ${error.message}`, status: 'error' });
        logActivity('reviews', `Loading reviews failed: ${error.message}`, 'error');
        console.error('[CC] Reviews loader failed:', error);
      } finally {
        reviewsLoaderController.isRunning = false;
        setMode('idle');
        setOtherLoadButtonsDisabled(button, false);
        window.dispatchEvent(new CustomEvent(REVIEWS_UPDATED_EVENT));
      }
    });
  }

  // supabase-api.js

  const SUPABASE_URL = 'https://ttbwkjnipnwqaujkyotc.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_Mb7Bm7xyq0yaHjhGeHS76w_CNvfcCjU';

  const HEADERS = {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    'Content-Type': 'application/json',
  };

  async function getOrCreateToken(userSlug) {
    if (!userSlug) return null;
    try {
      const getResponse = await fetch(`${SUPABASE_URL}/rest/v1/cloud_sync?user_slug=eq.${userSlug}&select=token`, {
        method: 'GET',
        headers: HEADERS,
      });
      if (!getResponse.ok) throw new Error('Failed to fetch existing token');
      const existingData = await getResponse.json();
      if (existingData && existingData.length > 0) return existingData[0].token;

      const postResponse = await fetch(`${SUPABASE_URL}/rest/v1/cloud_sync`, {
        method: 'POST',
        headers: { ...HEADERS, Prefer: 'return=representation' },
        body: JSON.stringify({
          user_slug: userSlug,
          ratings_data: {},
          updated_at: new Date().toISOString(),
        }),
      });
      if (!postResponse.ok) throw new Error('Failed to create new token');
      const newData = await postResponse.json();
      return newData[0].token;
    } catch (error) {
      console.error('[CC Sync] Error generating token:', error);
      return null;
    }
  }

  /**
   * Downloads the user's ratings from Supabase.
   */
  async function downloadFromCloud(userToken) {
    try {
      const response = await fetch(`${SUPABASE_URL}/rest/v1/cloud_sync?token=eq.${userToken}&select=ratings_data`, {
        method: 'GET',
        headers: HEADERS,
      });
      if (!response.ok) return null;
      const data = await response.json();
      return data.length > 0 ? data[0].ratings_data : null;
    } catch (error) {
      console.error('[CC Sync] Download error:', error);
      return null;
    }
  }

  /**
   * Uploads merged ratings to Supabase using an Upsert.
   */
  async function uploadToCloud(userToken, ratingsJson, userSlug) {
    try {
      const payload = {
        token: userToken,
        ratings_data: ratingsJson,
        updated_at: new Date().toISOString(),
      };

      // Include user_slug so Supabase's Upsert doesn't fail the Not-Null constraint
      if (userSlug) {
        payload.user_slug = userSlug;
      }

      const response = await fetch(`${SUPABASE_URL}/rest/v1/cloud_sync`, {
        method: 'POST',
        headers: { ...HEADERS, Prefer: 'resolution=merge-duplicates' },
        body: JSON.stringify(payload),
      });
      return response.ok;
    } catch (error) {
      console.error('[CC Sync] Upload error:', error);
      return false;
    }
  }

  const SYNC_ENABLED_KEY = 'cc_sync_enabled';
  const SYNC_ACCESS_KEY = 'cc_sync_access_key';

  let isSyncing = false; // Lock to prevent overlapping sync loops

  function getSyncSetupState() {
    return {
      enabled: localStorage.getItem(SYNC_ENABLED_KEY) === 'true',
      accessKey: localStorage.getItem(SYNC_ACCESS_KEY) || '',
    };
  }

  function saveSyncSetupState({ enabled, accessKey }) {
    const enabledSaved = trySetItem(SYNC_ENABLED_KEY, String(Boolean(enabled)));
    return trySetItem(SYNC_ACCESS_KEY, (accessKey || '').trim()) && enabledSaved;
  }

  function removeSyncModal() {
    document.querySelector('.cc-sync-modal-overlay')?.remove();
  }

  function getActiveUserSlugFallback() {
    const match = document
      .querySelector('a.profile.initialized, a.profile[href*="/uzivatel/"], .profile.initialized[href*="/uzivatel/"]')
      ?.getAttribute('href')
      ?.match(/^\/uzivatel\/(\d+-[^/]+)\//);
    return match ? match[1] : undefined;
  }

  /**
   * Creates the Conflict Modal to display differences and allow manual overrides.
   */
  function openConflictModal(conflicts, localData, cloudData, accessKey, currentUserSlug, onResolved) {
    const overlay = document.createElement('div');
    overlay.className = 'cc-sync-modal-overlay visible';
    overlay.style.zIndex = '10050'; // Zaručí, že překryje i původní sync okno

    // Helper pro krásné vykreslení hodnocení nebo "odpadu"
    const formatRating = (record) => {
      if (!record || record.deleted) {
        return '<span style="color: #aa2c16; font-weight: 600;">Smazáno</span>';
      }

      let ratingDisplay = '';
      if (record.rating === 0) {
        ratingDisplay = '<strong style="color: #000;">Odpad!</strong>';
      } else if (Number.isFinite(record.rating)) {
        const starsText = formatRatingStarsText(record.rating, { withEmpty: true });
        const filled = starsText.replace(/☆/g, '');
        const starsOn = filled;
        const starsOff = '★'.repeat(starsText.length - filled.length);
        ratingDisplay = `<span style="color: #b8321d; font-size: 14px; letter-spacing: 1px;">${starsOn}<span style="color: #ddd;">${starsOff}</span></span>`;
      } else {
        ratingDisplay = '<span style="color: #888;">Neznámé</span>';
      }

      const dateDisplay = record.date
        ? `<div style="color: #888; font-size: 10px; margin-top: 4px;">${record.date}</div>`
        : '';

      return `<div>${ratingDisplay}${dateDisplay}</div>`;
    };

    // Sestavení řádků do tabulky
    const rowsHtml = Object.entries(conflicts)
      .map(([id, item]) => {
        const title = item.local?.name || item.cloud?.name || id;
        return `
      <tr style="border-bottom: 1px solid #f0f0f0;">
        <td style="padding: 10px; font-size: 12px; color: #222; font-weight: 600; line-height: 1.3;">${title}</td>
        <td style="padding: 10px; border-left: 1px solid #f0f0f0; background: #fffdfd; text-align: center; vertical-align: middle;">${formatRating(item.local)}</td>
        <td style="padding: 10px; border-left: 1px solid #f0f0f0; background: #fbfbfb; text-align: center; vertical-align: middle;">${formatRating(item.cloud)}</td>
      </tr>
    `;
      })
      .join('');

    overlay.innerHTML = `
    <div class="cc-sync-modal" style="width: 680px; max-width: 95vw; border-radius: 12px; box-shadow: 0 16px 40px rgba(0,0,0,0.25); padding: 18px;">
      <div class="cc-sync-modal-head" style="border-bottom: 1px solid #eee; padding-bottom: 12px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: center;">
        <h3 style="color: #aa2c16; font-size: 16px; margin: 0; display: flex; align-items: center; gap: 8px;">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
          Zjištěn konflikt v hodnoceních
        </h3>
        <button type="button" class="cc-sync-close" aria-label="Zavřít" style="font-size: 24px; border: 0; background: transparent; cursor: pointer; color: #666; line-height: 1;">&times;</button>
      </div>

      <p style="font-size: 13px; color: #444; margin-bottom: 16px; line-height: 1.5;">
        Našli jsme rozdíly mezi tímto prohlížečem a zálohou v cloudu. Může to znamenat, že jste tyto filmy hodnotili na jiném zařízení. <strong>Kterou verzi si přejete zachovat?</strong>
      </p>

      <div style="max-height: 350px; max-height: 60vh; overflow-y: auto; border: 1px solid #e0e0e0; border-radius: 8px; margin-bottom: 20px; box-shadow: inset 0 2px 4px rgba(0,0,0,0.02);">
        <table style="width: 100%; border-collapse: collapse; text-align: left;">
          <thead style="background: #f5f5f5; position: sticky; top: 0; box-shadow: 0 1px 2px rgba(0,0,0,0.1); z-index: 1;">
            <tr>
              <th style="padding: 10px; font-size: 11px; font-weight: 700; color: #555; text-transform: uppercase;">Název filmu / seriálu</th>
              <th style="padding: 10px; font-size: 11px; font-weight: 700; color: #555; text-transform: uppercase; border-left: 1px solid #e0e0e0; text-align: center; width: 28%;">Tento prohlížeč</th>
              <th style="padding: 10px; font-size: 11px; font-weight: 700; color: #555; text-transform: uppercase; border-left: 1px solid #e0e0e0; text-align: center; width: 28%;">Záloha v cloudu</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      </div>

      <div style="display: flex; gap: 12px;">
        <button type="button" id="cc-conflict-download" class="cc-button cc-button-black" style="flex: 1; padding: 12px 10px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; border-radius: 8px; height: auto; transition: all 0.2s;">
          <span style="font-size: 13px; font-weight: 700; display: flex; align-items: center; gap: 6px;">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
            Přijmout cloudovou zálohu
          </span>
          <span style="font-size: 11px; color: #aaa; font-weight: normal;">Zahodí lokální úpravy a stáhne data z cloudu</span>
        </button>

        <button type="button" id="cc-conflict-upload" class="cc-button cc-button-red" style="flex: 1; padding: 12px 10px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; border-radius: 8px; height: auto; transition: all 0.2s;">
          <span style="font-size: 13px; font-weight: 700; display: flex; align-items: center; gap: 6px;">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>
            Ponechat lokální změny
          </span>
          <span style="font-size: 11px; color: rgba(255,255,255,0.7); font-weight: normal;">Nahraje tyto novější úpravy do cloudu</span>
        </button>
      </div>
    </div>
  `;

    document.body.appendChild(overlay);

    const closeModal = () => overlay.remove();
    overlay.querySelector('.cc-sync-close')?.addEventListener('click', closeModal);

    // Manual Download Overwrite
    overlay.querySelector('#cc-conflict-download')?.addEventListener('click', async (e) => {
      const btn = e.target.closest('button');
      btn.disabled = true;
      btn.querySelector('span').textContent = 'Stahuji...';
      try {
        for (const record of Object.values(cloudData)) {
          if (record.deleted) {
            await deleteItemFromIndexedDB(INDEXED_DB_NAME, RATINGS_STORE_NAME, record.id);
          } else {
            await saveToIndexedDB(INDEXED_DB_NAME, RATINGS_STORE_NAME, record);
          }
        }
        logActivity('sync', `Conflict resolved: local data replaced from the cloud (${Object.keys(cloudData).length} records)`);
        window.dispatchEvent(new CustomEvent('cc-ratings-updated'));
        onResolved('✅ Konflikt vyřešen: Data úspěšně přepsána z cloudu.');
        closeModal();
      } catch (err) {
        logActivity('sync', `Conflict: download from the cloud failed: ${err?.message || err}`, 'error');
        btn.querySelector('span').textContent = 'Chyba stahování';
        btn.style.background = '#aa2c16';
      }
    });

    // Manual Upload Overwrite
    overlay.querySelector('#cc-conflict-upload')?.addEventListener('click', async (e) => {
      const btn = e.target.closest('button');
      btn.disabled = true;
      btn.querySelector('span').textContent = 'Nahrávám...';
      try {
        const activeSlug = currentUserSlug || Object.values(localData)[0]?.userSlug;
        await uploadToCloud(accessKey, localData, activeSlug);
        logActivity('sync', `Conflict resolved: cloud replaced with local data (${Object.keys(localData).length} records)`);
        onResolved('✅ Konflikt vyřešen: Cloud úspěšně přepsán lokálními daty.');
        closeModal();
      } catch (err) {
        logActivity('sync', `Conflict: upload to the cloud failed: ${err?.message || err}`, 'error');
        btn.querySelector('span').textContent = 'Chyba nahrávání';
        btn.style.background = '#222';
      }
    });
  }

  /**
   * Creates and displays the primary Sync Setup modal.
   */
  function createSyncSetupModal(onSaveCallback, currentUserSlug) {
    removeSyncModal();

    const { enabled, accessKey } = getSyncSetupState();

    const overlay = document.createElement('div');
    overlay.className = 'cc-sync-modal-overlay';

    const modal = document.createElement('div');
    modal.className = 'cc-sync-modal';

    modal.innerHTML = `
    <div class="cc-sync-modal-head">
      <h3>Nastavení Cloud Sync <span style="color: #aa2c16; font-size: 11px; vertical-align: middle;">(BETA)</span></h3>
      <button type="button" class="cc-sync-close" aria-label="Zavřít">&times;</button>
    </div>

    <div style="font-size: 12px; color: #444; margin-bottom: 14px; line-height: 1.4;">
      <p style="margin-top: 0;">
        Zálohujte svá hodnocení a synchronizujte je napříč zařízeními.
        Pro spárování vložte svůj osobní <strong>Sync Token</strong>.
      </p>
    </div>

    <div style="background: #f9f9f9; border: 1px solid #eee; padding: 10px; border-radius: 8px; margin-bottom: 14px;">
      <label class="cc-sync-toggle-row" style="margin-bottom: 8px; display: flex; cursor: pointer;">
        <input id="cc-sync-enabled-input" type="checkbox" ${enabled ? 'checked' : ''} style="margin-right: 8px; accent-color: #aa2c16;">
        <span style="font-weight: 600; color: #222;">Povolit synchronizaci</span>
      </label>

      <div id="cc-sync-inputs-container" style="transition: opacity 0.2s ease;">
        <label class="cc-sync-label" for="cc-sync-key-input" style="font-weight: 600; margin-top: 8px; display: block;">Váš Sync Token</label>

        <div style="display: flex; gap: 6px; margin-top: 4px;">
          <input id="cc-sync-key-input" class="cc-sync-input" type="password" placeholder="Např. a1b2c3d4-e5f6..." value="${accessKey.replace(/"/g, '&quot;')}" style="flex: 1; min-width: 0; border: 1px solid #ccc; margin: 0;">
          <button type="button" id="cc-generate-token-btn" class="cc-button cc-button-black" style="white-space: nowrap;" ${!currentUserSlug ? 'title="Musíte být přihlášeni"' : ''}>
            Získat Token
          </button>
        </div>
        <div id="cc-sync-error" style="color: #aa2c16; font-size: 11px; margin-top: 4px; display: none;"></div>

        <div id="cc-smart-sync-section" style="margin-top: 16px; transition: opacity 0.2s ease;">
          <button type="button" id="cc-smart-sync-btn" class="cc-button cc-button-red" style="width: 100%; padding: 8px; font-size: 13px; font-weight: bold; display: flex; justify-content: center; align-items: center; gap: 8px;">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"></polyline><polyline points="1 20 1 14 7 14"></polyline><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path></svg>
            Synchronizovat Nyní
          </button>
          <div id="cc-smart-sync-status" style="color: #184e21; font-size: 11px; margin-top: 8px; text-align: center; font-weight: 600; min-height: 14px; white-space: pre-wrap;"></div>
        </div>
      </div>
    </div>

    <div class="cc-sync-actions">
      <button type="button" class="cc-sync-save cc-button cc-button-red">Zavřít</button>
    </div>
  `;

    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    requestAnimationFrame(() => {
      overlay.classList.add('visible');
      modal.querySelector('.cc-sync-close').focus();
    });

    const closeModal = () => {
      overlay.classList.remove('visible');
      setTimeout(removeSyncModal, 180);
    };

    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) closeModal();
    });
    modal.querySelector('.cc-sync-close')?.addEventListener('click', closeModal);
    modal.querySelector('.cc-sync-save')?.addEventListener('click', closeModal);

    // --- UI Elements ---
    const generateBtn = modal.querySelector('#cc-generate-token-btn');
    const keyInput = modal.querySelector('#cc-sync-key-input');
    const enabledInput = modal.querySelector('#cc-sync-enabled-input');
    const inputsContainer = modal.querySelector('#cc-sync-inputs-container');
    const errorText = modal.querySelector('#cc-sync-error');
    const smartSyncBtn = modal.querySelector('#cc-smart-sync-btn');
    const smartSyncStatus = modal.querySelector('#cc-smart-sync-status');

    const setStatus = (msg, isError = false) => {
      smartSyncStatus.textContent = msg;
      smartSyncStatus.style.color = isError ? '#aa2c16' : '#184e21';
    };

    const setError = (msg) => {
      errorText.textContent = msg;
      errorText.style.display = msg ? 'block' : 'none';
    };

    // --- Toggle & Auto-Save Logic ---
    const handleInputChange = () => {
      const isChecked = enabledInput.checked;
      const hasKey = keyInput.value.length > 0;

      keyInput.disabled = !isChecked;
      if (generateBtn) generateBtn.disabled = !isChecked || !currentUserSlug;

      inputsContainer.style.opacity = isChecked ? '1' : '0.5';
      inputsContainer.style.pointerEvents = isChecked ? 'auto' : 'none';

      const sectionsEnabled = isChecked && hasKey;
      smartSyncBtn.parentElement.style.opacity = sectionsEnabled ? '1' : '0.3';
      smartSyncBtn.parentElement.style.pointerEvents = sectionsEnabled ? 'auto' : 'none';

      const saved = saveSyncSetupState({
        enabled: Boolean(enabledInput.checked),
        accessKey: keyInput.value || '',
      });
      setError(saved ? '' : 'Nastavení se neuložilo, úložiště prohlížeče je plné.');
      if (onSaveCallback) onSaveCallback();
    };

    handleInputChange();
    enabledInput.addEventListener('change', handleInputChange);
    keyInput.addEventListener('input', handleInputChange);

    // --- Token Generation ---
    if (generateBtn) {
      generateBtn.addEventListener('click', async () => {
        if (!currentUserSlug) return;

        generateBtn.disabled = true;
        generateBtn.textContent = 'Načítám...';
        setError('');

        const token = await getOrCreateToken(currentUserSlug);

        if (token) {
          keyInput.type = 'text';
          keyInput.value = token;
          enabledInput.checked = true;
          generateBtn.textContent = 'Hotovo ✓';
          handleInputChange();
        } else {
          setError('Došlo k chybě při komunikaci se serverem.');
          generateBtn.disabled = false;
          generateBtn.textContent = 'Zkusit znovu';
        }
      });
    }

    // --- SMART SYNC NOW ---
    if (smartSyncBtn) {
      smartSyncBtn.addEventListener('click', async () => {
        smartSyncBtn.disabled = true;
        const originalText = smartSyncBtn.innerHTML;
        smartSyncBtn.textContent = 'Prověřuji data...';
        smartSyncStatus.textContent = '';

        // true = we are running manually, so it checks for conflicts!
        const result = await performCloudSync(true);

        if (result.status === 'conflict') {
          logActivity('sync', `Conflict found: ${Object.keys(result.conflicts || {}).length} differing ratings`, 'warn');
          setStatus('Zjištěny nesrovnalosti.', true);
          openConflictModal(
            result.conflicts,
            result.localData,
            result.cloudData,
            keyInput.value,
            currentUserSlug,
            (resolutionMsg) => {
              setStatus(resolutionMsg);
            },
          );
        } else if (result.status === 'success') {
          const { addedToLocal, updatedInLocal, addedToCloud, updatedInCloud } = result.stats;

          if (addedToLocal === 0 && updatedInLocal === 0 && addedToCloud === 0 && updatedInCloud === 0) {
            setStatus('✅ Všechna data jsou již aktuální.');
          } else {
            let msg = '✅ Synchronizace úspěšná.\n';
            if (addedToLocal > 0) msg += `Staženo nových: ${addedToLocal}. `;
            if (updatedInLocal > 0) msg += `Aktualizováno lokálně: ${updatedInLocal}. `;
            if (addedToCloud > 0) msg += `Nahráno do cloudu: ${addedToCloud}. `;
            if (updatedInCloud > 0) msg += `Aktualizováno v cloudu: ${updatedInCloud}.`;
            setStatus(msg);
          }
        } else {
          setStatus('Nastala chyba při synchronizaci.', true);
        }

        smartSyncBtn.disabled = false;
        smartSyncBtn.innerHTML = originalText;
      });
    }
  }

  function updateSyncButtonLabel(button) {
    const { enabled, accessKey } = getSyncSetupState();
    const isFullyEnabled = enabled && accessKey.length > 0;

    button.classList.toggle('is-enabled', isFullyEnabled);
    button.setAttribute('title', isFullyEnabled ? 'Cloud sync je aktivní' : 'Nastavit Cloud sync');
    button.setAttribute('aria-label', isFullyEnabled ? 'Cloud sync zapnutý' : 'Nastavit Cloud sync');
  }

  function initializeRatingsSync(rootElement, getCurrentUserSlug) {
    const syncButton = rootElement.querySelector('#cc-sync-cloud-btn');

    if (!syncButton || syncButton.dataset.ccSyncBound === 'true') return;

    syncButton.dataset.ccSyncBound = 'true';
    updateSyncButtonLabel(syncButton);

    // The conflict window opens over the setup one: close the last. The ratings check has its own handler.
    const getTopModal = () => [...document.querySelectorAll('.cc-sync-modal-overlay.visible:not(.cc-ratings-check-overlay)')].at(-1);
    closeOnEscape(getTopModal, () => getTopModal().querySelector('.cc-sync-close').click());

    syncButton.addEventListener('click', () => {
      const userSlug = getCurrentUserSlug();
      createSyncSetupModal(() => {
        updateSyncButtonLabel(syncButton);
      }, userSlug);
    });
  }

  /**
   * The main synchronization engine.
   * If isManualCheck is true, it strictly detects conflicts and pauses. Otherwise, it autosyncs.
   */
  async function performCloudSync(isManualCheck = false) {
    if (isSyncing) return { status: 'error' };

    const { enabled, accessKey } = getSyncSetupState();
    if (!enabled || !accessKey) return { status: 'error' };

    isSyncing = true;
    console.log('☁️ [CC Sync] Starting sync...');
    logActivity('sync', `Cloud sync started${isManualCheck ? ' (manual)' : ''}`);

    try {
      const localArray = await getAllFromIndexedDB(INDEXED_DB_NAME, RATINGS_STORE_NAME);
      const localData = {};
      localArray.forEach((record) => {
        if (record && record.movieId) localData[record.movieId] = record;
      });

      const cloudData = (await downloadFromCloud(accessKey)) || {};

      let hasLocalChanges = false;
      let hasCloudChanges = false;
      const mergedData = { ...localData };
      const stats = { addedToLocal: 0, updatedInLocal: 0, addedToCloud: 0, updatedInCloud: 0 };

      // ==========================================
      // 1. CONFLICT DETECTION (Manual Mode Only)
      // ==========================================
      if (isManualCheck) {
        const conflicts = {};
        let hasConflicts = false;

        for (const [movieId, cloudRecord] of Object.entries(cloudData)) {
          const localRecord = localData[movieId];

          if (!localRecord && !cloudRecord.deleted) {
            // It's a real record in the cloud, but totally missing here.
            hasConflicts = true;
            conflicts[movieId] = { local: null, cloud: cloudRecord };
          } else if (localRecord && cloudRecord.deleted && !localRecord.deleted) {
            // We have it, but cloud says it's deleted
            hasConflicts = true;
            conflicts[movieId] = { local: localRecord, cloud: cloudRecord };
          } else if (localRecord && !cloudRecord.deleted && localRecord.rating !== cloudRecord.rating) {
            // Ratings are just different
            hasConflicts = true;
            conflicts[movieId] = { local: localRecord, cloud: cloudRecord };
          }
        }

        if (hasConflicts) {
          return { status: 'conflict', conflicts, localData, cloudData };
        }
      }

      // ==========================================
      // 2. STANDARD MERGE (Timestamp Based with Tombstones)
      // ==========================================
      for (const [movieId, cloudRecord] of Object.entries(cloudData)) {
        const localRecord = mergedData[movieId];

        if (!localRecord) {
          // We don't have it locally.
          if (cloudRecord.deleted) {
            // It's a tombstone. Ignore it, we already don't have it.
          } else {
            // It's a real new movie from the cloud. Download it.
            mergedData[movieId] = cloudRecord;
            await saveToIndexedDB(INDEXED_DB_NAME, RATINGS_STORE_NAME, cloudRecord);
            hasLocalChanges = true;
            stats.addedToLocal++;
          }
        } else {
          const localTime = new Date(localRecord.lastUpdate || 0).getTime();
          const cloudTime = new Date(cloudRecord.lastUpdate || 0).getTime();

          if (cloudTime > localTime) {
            // Cloud is newer!
            mergedData[movieId] = cloudRecord;

            if (cloudRecord.deleted) {
              // Cloud says it was deleted on another device! Remove it here.
              await deleteItemFromIndexedDB(INDEXED_DB_NAME, RATINGS_STORE_NAME, cloudRecord.id);
              stats.updatedInLocal++;
              hasLocalChanges = true;
            } else {
              await saveToIndexedDB(INDEXED_DB_NAME, RATINGS_STORE_NAME, cloudRecord);
              stats.updatedInLocal++;
              hasLocalChanges = true;
            }
          } else if (localTime > cloudTime) {
            // Local is newer! (Could be a local edit, OR a local tombstone)
            hasCloudChanges = true;
            stats.updatedInCloud++;
          }
        }
      }

      // Add entirely new local items to the cloud list
      for (const movieId of Object.keys(localData)) {
        if (!cloudData[movieId]) {
          hasCloudChanges = true;
          stats.addedToCloud++;
        }
      }

      // ==========================================
      // 3. UPLOAD & REFRESH
      // ==========================================
      if (hasCloudChanges || Object.keys(cloudData).length === 0) {
        console.log('☁️ [CC Sync] Uploading updated data to cloud...');
        const activeSlug = getActiveUserSlugFallback() || Object.values(localData)[0]?.userSlug;
        await uploadToCloud(accessKey, mergedData, activeSlug);
      }

      if (hasLocalChanges) {
        console.log('☁️ [CC Sync] Local DB updated. Refreshing UI.');
        window.dispatchEvent(new CustomEvent('cc-ratings-updated'));
      }

      console.log('☁️ [CC Sync] Sync complete!', stats);
      logActivity('sync', `Cloud sync complete: ${JSON.stringify(stats)}`);
      return { status: 'success', stats, hasLocalChanges, hasCloudChanges };
    } catch (error) {
      console.error('☁️ [CC Sync] Failed:', error);
      logActivity('sync', `Cloud sync failed: ${error?.message || error}`, 'error');
      return { status: 'error' };
    } finally {
      isSyncing = false;
    }
  }

  /*
   * Ratings check: compares the stored ratings with the user's ČSFD ratings list, keeps a report
   * in localStorage until the user clears it, and can fix what differs.
   */

  /** At most this many rows are kept in the stored report (the counts stay complete). */
  const RATINGS_CHECK_MAX_ISSUES = 500;

  /** Issue kinds in display order; fixable ones are written to IndexedDB by "Opravit". */
  const RATINGS_CHECK_ISSUE_KINDS = Object.freeze({
    missing: {
      label: 'Chybí v CC',
      advice: 'Na ČSFD je, v uložených hodnoceních chybí. Opraví „Opravit“.',
      fixable: true,
    },
    different: {
      label: 'Jiné hodnocení / datum',
      advice: 'Uložená verze je zastaralá. Opraví „Opravit“.',
      fixable: true,
    },
    extra: {
      label: 'Na ČSFD už není',
      advice: 'Hodnocení bylo na ČSFD smazané. „Opravit“ ho označí jako smazané.',
      fixable: true,
    },
    duplicate: {
      label: 'Na ČSFD dvakrát',
      advice: 'Seznam se během kontroly posunul (nové nebo smazané hodnocení). Spusťte kontrolu znovu.',
      fixable: false,
    },
    unreadable: {
      label: 'Nečitelný řádek',
      advice: 'Tento řádek ČSFD seznamu skript neumí přečíst. Pošlete prosím jeho text autorovi.',
      fixable: false,
    },
  });

  const ISSUE_KIND_ORDER = Object.keys(RATINGS_CHECK_ISSUE_KINDS);

  const checkStatus = {
    running: false,
    stopRequested: false,
    page: 0,
    totalPages: 0,
    error: '',
  };

  function dispatchCheckUpdated() {
    window.dispatchEvent(new CustomEvent(RATINGS_CHECK_UPDATED_EVENT));
  }

  function ratingSnapshot(record) {
    if (!record) return null;
    return {
      rating: Number.isFinite(record.rating) ? record.rating : null,
      date: record.date || '',
      computed: record.computed === true,
      deleted: record.deleted === true,
    };
  }

  function sameRating(a, b) {
    return a === b || (!Number.isFinite(a) && !Number.isFinite(b));
  }

  function stripPage(record) {
    const { page, ...rest } = record;
    return rest;
  }

  /**
   * Pure: builds the check report from a ČSFD list scan and the locally stored records.
   * "extra" and the unlisted count are only trusted when the scan reached the last page.
   */
  function buildRatingsCheckReport({ scan, localRecords, checkedAt = new Date().toISOString() }) {
    const { userSlug, totalRatings, totalPages, loadedPages, completed, records, unreadableRows } = scan;
    const localByMovieId = reconcileUserRatingRecords(localRecords, userSlug).recordsByMovieId;
    const isDirect = (record) => record && record.computed !== true && record.deleted !== true;

    const issues = [];
    const csfdByMovieId = new Map();
    for (const record of records) {
      if (csfdByMovieId.has(record.movieId)) {
        issues.push({ kind: 'duplicate', movieId: record.movieId, name: record.name, url: record.fullUrl, page: record.page });
        continue;
      }
      csfdByMovieId.set(record.movieId, record);

      const local = localByMovieId.get(record.movieId);
      const base = {
        movieId: record.movieId,
        name: record.name,
        url: record.fullUrl,
        page: record.page,
        csfd: ratingSnapshot(record),
        local: ratingSnapshot(local),
      };
      if (!isDirect(local)) {
        issues.push({ kind: 'missing', ...base, record: stripPage(record) });
      } else if (!sameRating(local.rating, record.rating) || (local.date || '') !== (record.date || '')) {
        issues.push({ kind: 'different', ...base, record: stripPage(record) });
      }
    }

    if (completed) {
      for (const local of localByMovieId.values()) {
        if (!isDirect(local) || csfdByMovieId.has(local.movieId)) continue;
        issues.push({
          kind: 'extra',
          movieId: local.movieId,
          name: local.name,
          url: local.fullUrl,
          csfd: null,
          local: ratingSnapshot(local),
          record: local,
        });
      }
    }

    for (const row of unreadableRows) {
      issues.push({ kind: 'unreadable', name: row.text, page: row.page });
    }

    const counts = Object.fromEntries(ISSUE_KIND_ORDER.map((kind) => [kind, 0]));
    issues.forEach((issue) => (counts[issue.kind] += 1));
    issues.sort((a, b) => ISSUE_KIND_ORDER.indexOf(a.kind) - ISSUE_KIND_ORDER.indexOf(b.kind));

    const listedCount = csfdByMovieId.size;
    return {
      version: 1,
      userSlug,
      checkedAt,
      completed,
      totalRatings,
      totalPages,
      loadedPages,
      listedCount,
      localDirectCount: [...localByMovieId.values()].filter(isDirect).length,
      unlistedCount: completed && totalRatings > listedCount ? totalRatings - listedCount : 0,
      counts,
      totalIssues: issues.length,
      issues: issues.slice(0, RATINGS_CHECK_MAX_ISSUES),
      fixedCount: 0,
    };
  }

  function hasRatingsCheckProblems(report) {
    return Boolean(report) && (report.issues.length > 0 || report.unlistedCount > 0);
  }

  function loadRatingsCheckReport() {
    try {
      const report = JSON.parse(localStorage.getItem(RATINGS_CHECK_REPORT_KEY) || 'null');
      return report && Array.isArray(report.issues) ? report : null;
    } catch {
      return null;
    }
  }

  function saveRatingsCheckReport(report) {
    if (!trySetItem(RATINGS_CHECK_REPORT_KEY, JSON.stringify(report))) {
      console.warn('[CC] Could not save the ratings check report: storage is full');
    }
    dispatchCheckUpdated();
  }

  function clearRatingsCheckReport() {
    logActivity('check', 'Ratings check report cleared');
    localStorage.removeItem(RATINGS_CHECK_REPORT_KEY);
    dispatchCheckUpdated();
  }

  function getRatingsCheckStatus() {
    return { ...checkStatus };
  }

  /** Runs the check in the background; the report is saved and the event fired when it ends. */
  async function startRatingsCheck() {
    if (checkStatus.running) return;
    Object.assign(checkStatus, { running: true, stopRequested: false, page: 0, totalPages: 0, error: '' });
    logActivity('check', 'Ratings check started');
    dispatchCheckUpdated();

    try {
      const scan = await scanCsfdRatingsList({
        onProgress: ({ page, totalPages }) => {
          Object.assign(checkStatus, { page, totalPages });
          dispatchCheckUpdated();
        },
        shouldStop: () => checkStatus.stopRequested,
      });
      const localRecords = await getAllFromIndexedDB(INDEXED_DB_NAME, RATINGS_STORE_NAME);
      checkStatus.running = false;
      const report = buildRatingsCheckReport({ scan, localRecords });
      const counts = Object.entries(report.counts)
        .filter(([, count]) => count > 0)
        .map(([kind, count]) => `${kind} ${count}`)
        .join(', ');
      logActivity(
        'check',
        `Ratings check ${report.completed ? 'finished' : 'stopped'}: ${report.loadedPages}/${report.totalPages} pages, ` +
          `ČSFD ${report.totalRatings}, listed ${report.listedCount}, stored ${report.localDirectCount}` +
          `${report.unlistedCount ? `, unlisted ${report.unlistedCount}` : ''}; ${counts || 'no differences'}`,
        hasRatingsCheckProblems(report) ? 'warn' : 'info',
      );
      for (const issue of report.issues.filter((item) => item.kind === 'unreadable').slice(0, 5)) {
        logActivity('check', `Unreadable ČSFD row (page ${issue.page}): ${issue.name}`, 'warn');
      }
      saveRatingsCheckReport(report);
    } catch (error) {
      console.error('[CC] Ratings check failed:', error);
      Object.assign(checkStatus, { running: false, error: error?.message || String(error) });
      dispatchCheckUpdated();
    }
  }

  function stopRatingsCheck() {
    if (!checkStatus.running) return;
    checkStatus.stopRequested = true;
    logActivity('check', `Ratings check stop requested at page ${checkStatus.page}/${checkStatus.totalPages}`);
    dispatchCheckUpdated();
  }

  /**
   * Writes the fixable issues of the report to IndexedDB. A record changed locally after the
   * check (e.g. a newer load) is left alone, so an old report never overwrites newer data.
   */
  async function applyRatingsCheckFixes(report) {
    const fixable = report.issues.filter((issue) => RATINGS_CHECK_ISSUE_KINDS[issue.kind]?.fixable && issue.record);
    if (fixable.length === 0) return report;

    const localRecords = await getAllFromIndexedDB(INDEXED_DB_NAME, RATINGS_STORE_NAME);
    const localByMovieId = reconcileUserRatingRecords(localRecords, report.userSlug).recordsByMovieId;
    const checkedAtMs = Date.parse(report.checkedAt) || 0;
    const nowIso = new Date().toISOString();

    const toSave = [];
    const skipped = [];
    for (const issue of fixable) {
      const current = localByMovieId.get(issue.movieId);
      if (current && (Date.parse(current.lastUpdate || '') || 0) > checkedAtMs) {
        skipped.push(issue);
        continue;
      }
      toSave.push(
        issue.kind === 'extra' ? toDeletedRatingRecord(issue.record, nowIso) : { ...issue.record, lastUpdate: nowIso },
      );
    }

    if (toSave.length > 0) {
      await saveToIndexedDB(INDEXED_DB_NAME, RATINGS_STORE_NAME, toSave);
      window.dispatchEvent(new CustomEvent('cc-ratings-updated'));
    }

    const fixedSet = new Set(fixable.filter((issue) => !skipped.includes(issue)));
    const nextReport = {
      ...report,
      issues: report.issues.filter((issue) => !fixedSet.has(issue)),
      fixedCount: (report.fixedCount || 0) + toSave.length,
      skippedFixCount: skipped.length,
    };
    logActivity(
      'check',
      `Ratings check fix: ${toSave.length} written${skipped.length ? `, ${skipped.length} skipped (changed since the check)` : ''}`,
    );
    saveRatingsCheckReport(nextReport);
    return nextReport;
  }

  /** Shows/hides every "!" alert (settings menu button and ratings table button). */
  function syncRatingsCheckAlerts(root = document) {
    const show = hasRatingsCheckProblems(loadRatingsCheckReport());
    root.querySelectorAll('.cc-ratings-check-alert').forEach((alert) => {
      alert.hidden = !show;
    });
  }

  // ---------------------------------------------------------------- report modal

  function formatRating(snapshot) {
    if (!snapshot) return '<span class="cc-ratings-check-muted">nic</span>';
    if (snapshot.deleted) return '<span class="cc-ratings-check-muted">smazané</span>';
    let text = '—';
    if (snapshot.rating === 0) text = 'Odpad!';
    else if (Number.isFinite(snapshot.rating)) text = formatRatingStarsText(snapshot.rating, { withEmpty: true });
    const computed = snapshot.computed ? ' <span class="cc-ratings-check-muted">(spočtené)</span>' : '';
    const date = snapshot.date ? `<div class="cc-ratings-check-muted">${escapeHtml(snapshot.date)}</div>` : '';
    return `<span class="cc-ratings-check-stars">${text}</span>${computed}${date}`;
  }

  function formatDateTime(iso) {
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('cs-CZ');
  }

  function buildIssueRowHtml(issue) {
    const kind = RATINGS_CHECK_ISSUE_KINDS[issue.kind];
    const name = escapeHtml(issue.name || `#${issue.movieId}`);
    const title = issue.url ? `<a href="${escapeHtml(issue.url)}" target="_blank" rel="noopener noreferrer">${name}</a>` : name;
    const page = issue.page ? `<div class="cc-ratings-check-muted">ČSFD str. ${issue.page}</div>` : '';
    return `
    <tr>
      <td class="cc-ratings-check-name">${title}${page}</td>
      <td>${issue.kind === 'unreadable' || issue.kind === 'duplicate' ? '—' : formatRating(issue.csfd)}</td>
      <td>${issue.kind === 'unreadable' || issue.kind === 'duplicate' ? '—' : formatRating(issue.local)}</td>
      <td><strong>${escapeHtml(kind.label)}</strong><div class="cc-ratings-check-muted">${escapeHtml(kind.advice)}</div></td>
    </tr>`;
  }

  function buildAdviceHtml(report) {
    const notes = [];
    if (!report.completed) {
      notes.push(
        `Kontrola nedoběhla (${report.loadedPages}/${report.totalPages} str.), hodnocení smazaná na ČSFD a počet nejsou ověřené.`,
      );
    }
    if (report.unlistedCount > 0) {
      notes.push(
        `ČSFD uvádí ${report.totalRatings} hodnocení, ale v seznamu jich ukazuje jen ${report.listedCount}. ` +
          `Chybějící (${report.unlistedCount}) nejde dohledat ani opravit: ČSFD je počítá, ale nikde je nezobrazuje ` +
          '(skrytý nebo smazaný film, případně chybný počet na ČSFD). Na načítání hodnocení to už vliv nemá.' +
          (report.counts.unreadable > 0 ? ' Nejspíš jde o nečitelný řádek v tabulce níže.' : ''),
      );
    }
    if (report.totalIssues > report.issues.length + (report.fixedCount || 0)) {
      notes.push(
        `Report ukazuje prvních ${RATINGS_CHECK_MAX_ISSUES} rozdílů z ${report.totalIssues}. Po opravě spusťte kontrolu znovu.`,
      );
    }
    if (report.fixedCount > 0) notes.push(`Opraveno ${report.fixedCount} hodnocení.`);
    if (report.skippedFixCount > 0) {
      notes.push(`${report.skippedFixCount} hodnocení se od kontroly změnilo, neopraveno. Spusťte kontrolu znovu.`);
    }
    if (report.completed && !hasRatingsCheckProblems(report) && !report.fixedCount) {
      notes.push('Vše sedí: uložená hodnocení odpovídají seznamu na ČSFD.');
    }
    return notes.map((note) => `<p class="cc-ratings-check-note">${escapeHtml(note)}</p>`).join('');
  }

  function buildModalBodyHtml() {
    const status = getRatingsCheckStatus();
    const report = loadRatingsCheckReport();
    const parts = [];

    if (status.running) {
      const label = status.stopRequested
        ? 'Zastavuji…'
        : `Kontroluji stránku ${status.page || 1} / ${status.totalPages || '?'}… (můžete okno zavřít, kontrola běží dál)`;
      parts.push(`<p class="cc-ratings-check-status">${escapeHtml(label)}</p>`);
    } else if (status.error) {
      parts.push(`<p class="cc-ratings-check-note is-error">Kontrola selhala: ${escapeHtml(status.error)}</p>`);
    }

    if (!report) {
      if (!status.running) {
        parts.push(
          '<p class="cc-ratings-check-note">Kontrola projde celý váš seznam hodnocení na ČSFD (u velkých profilů pár minut) a porovná ho s uloženými hodnoceními. Výsledek zůstane uložený, dokud ho nesmažete.</p>',
        );
      }
      return parts.join('');
    }

    const stats = [
      ['ČSFD uvádí', report.totalRatings],
      ['V seznamu ČSFD', report.listedCount],
      ['Uloženo v CC', report.localDirectCount],
      ['Zkontrolováno', formatDateTime(report.checkedAt)],
    ];
    parts.push(
      `<div class="cc-ratings-check-stats">${stats
      .map(([label, value]) => `<span><b>${escapeHtml(String(value))}</b> ${escapeHtml(label)}</span>`)
      .join('')}</div>`,
    );
    parts.push(buildAdviceHtml(report));

    if (report.issues.length > 0) {
      parts.push(`
      <div class="cc-ratings-check-table-wrap">
        <table class="cc-ratings-check-table">
          <thead><tr><th>Název</th><th>Na ČSFD</th><th>V CC</th><th>Problém</th></tr></thead>
          <tbody>${report.issues.map(buildIssueRowHtml).join('')}</tbody>
        </table>
      </div>`);
    }
    return parts.join('');
  }

  function renderModal(overlay) {
    const status = getRatingsCheckStatus();
    const report = loadRatingsCheckReport();
    const fixableCount = report
      ? report.issues.filter((issue) => RATINGS_CHECK_ISSUE_KINDS[issue.kind]?.fixable && issue.record).length
      : 0;

    overlay.querySelector('.cc-ratings-check-body').innerHTML = buildModalBodyHtml();

    const runBtn = overlay.querySelector('.cc-ratings-check-run');
    runBtn.textContent = status.running ? 'Zastavit kontrolu' : report ? 'Zkontrolovat znovu' : 'Zkontrolovat';
    runBtn.disabled = status.running && status.stopRequested;

    const fixBtn = overlay.querySelector('.cc-ratings-check-fix');
    fixBtn.hidden = fixableCount === 0;
    fixBtn.disabled = status.running;
    fixBtn.textContent = `Opravit (${fixableCount})`;

    const clearBtn = overlay.querySelector('.cc-ratings-check-clear');
    clearBtn.hidden = !report;
    clearBtn.disabled = status.running;
  }

  function createModal() {
    const overlay = document.createElement('div');
    overlay.id = 'cc-ratings-check-overlay';
    overlay.className = 'cc-sync-modal-overlay cc-ratings-check-overlay';
    overlay.innerHTML = `
    <div class="cc-sync-modal cc-ratings-check-modal" role="dialog" aria-modal="true" aria-labelledby="cc-ratings-check-title">
      <div class="cc-ratings-check-head">
        <h3 id="cc-ratings-check-title">Kontrola hodnocení</h3>
        <button type="button" class="cc-ratings-check-close" aria-label="Zavřít">&times;</button>
      </div>
      <div class="cc-ratings-check-body"></div>
      <div class="cc-ratings-check-actions">
        <button type="button" class="cc-button cc-button-red cc-ratings-check-run">Zkontrolovat</button>
        <button type="button" class="cc-button cc-button-black cc-ratings-check-fix" hidden>Opravit</button>
        <button type="button" class="cc-button cc-button-outline cc-ratings-check-clear" hidden>Smazat report</button>
      </div>
    </div>`;

    const close = () => {
      overlay.classList.remove('visible');
      opener?.focus();
    };
    overlay.querySelector('.cc-ratings-check-close').addEventListener('click', close);
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) close();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && overlay.classList.contains('visible')) {
        event.stopImmediatePropagation();
        close();
      }
    }, true);

    overlay.querySelector('.cc-ratings-check-run').addEventListener('click', () => {
      if (getRatingsCheckStatus().running) stopRatingsCheck();
      else startRatingsCheck();
    });
    overlay.querySelector('.cc-ratings-check-fix').addEventListener('click', async (event) => {
      const report = loadRatingsCheckReport();
      if (!report) return;
      event.currentTarget.disabled = true;
      try {
        await applyRatingsCheckFixes(report);
      } catch (error) {
        console.error('[CC] Ratings check fix failed:', error);
      }
      renderModal(overlay);
    });
    overlay.querySelector('.cc-ratings-check-clear').addEventListener('click', () => clearRatingsCheckReport());

    window.addEventListener(RATINGS_CHECK_UPDATED_EVENT, () => {
      if (overlay.classList.contains('visible')) renderModal(overlay);
    });

    document.body.appendChild(overlay);
    return overlay;
  }

  let opener = null;
  function openRatingsCheckModal() {
    const overlay = document.querySelector('#cc-ratings-check-overlay') || createModal();
    renderModal(overlay);
    overlay.classList.add('visible');
    opener = document.activeElement;
    overlay.querySelector('.cc-ratings-check-close').focus();
  }

  /** Keeps the "!" alerts in sync with the stored report (`root` may not be in the document yet). */
  function initializeRatingsCheckAlerts(root) {
    const sync = () => {
      syncRatingsCheckAlerts(document);
      if (root && !root.isConnected) syncRatingsCheckAlerts(root);
    };
    sync();
    window.addEventListener(RATINGS_CHECK_UPDATED_EVENT, sync);
  }

  const BUILD_CHANGELOG_BASE_URL = "https://raw.githubusercontent.com/SonGokussj4/greasyfork-scripts/refs/heads/dev/";
  const BUILD_CHANGELOG_MARKDOWN = "# Changelog\r\n\r\n## 0.12.0 - unreleased\r\n\r\n### Changed\r\n\r\n- Přehlednější menu CC: volby jsou rozdělené do kategorií, které lze sbalit, a dá se v nich hledat.\r\n- Po načtení hodnocení nebo recenzí je hned vidět, že je hotovo a kolik jich přibylo.\r\n\r\n## 0.11.0\r\n\r\n### Added\r\n\r\n- Ikona u filmů, ke kterým existuje vlastní recenze. Najetí myší ji ukáže celou, kliknutí ji otevře na ČSFD.\r\n- Záloha vlastních recenzí: v menu Načíst z ČSFD → Recenze. Teprve potom se objeví i ikony u filmů.\r\n- Náhled filmu ukazuje i odkazy do galerie, videí, zajímavostí a diskuze, u seriálu počet sérií a epizod.\r\n- Recenze vybraných lidí lze skrýt ikonou oka přímo u recenze (po zapnutí „Skrýt recenze lidí“).\r\n\r\n### Changed\r\n\r\n- Nová tabulka hodnocení: filtry, hledání, graf a uložení do souboru pro Excel (CSV) i s recenzemi.\r\n- Panely na hlavní stránce lze přesouvat myší nebo skrýt. Stačí tlačítko ⠿ u panelu nebo tužka v menu.\r\n- Do náhledu filmu lze přejet myší a klikat v něm. Špendlík v rohu ho nechá otevřený.\r\n- Vlastní hodnocení vedle cizího má jemný šedý podklad, takže je poznat na první pohled.\r\n\r\n### Fixed\r\n\r\n- Rozepsaná recenze se už neztratí, když se místo ní začne psát nová.\r\n- Okna skriptu jsou čitelná i v tmavém režimu ČSFD.\r\n\r\n## 0.10.9\r\n\r\n### Added\r\n\r\n- Správa LocalStorage (režim DEV → LC) je přehlednější: skupiny, české názvy, hledání a velikosti položek.\r\n\r\n### Changed\r\n\r\n- Skript je skoro o polovinu menší.\r\n\r\n### Fixed\r\n\r\n- Plné úložiště prohlížeče už nerozbije menu, počty hodnocení ani synchronizaci. Skript si místo uvolní sám.\r\n- Tabulka hodnocení je použitelná i na mobilu a okna lze zavřít klávesou Escape.\r\n\r\n## 0.10.8\r\n\r\n### Fixed\r\n\r\n- V podrobném vyhledávání se vlastní hodnocení už nezobrazuje dvakrát (u názvu i ve sloupci \"Mé hodn.\").\r\n\r\n## 0.10.7\r\n\r\n### Added\r\n\r\n- Pod filmem lze skrýt vybrané záložky (Filmy a seriály → Skrýt záložky u filmu), aby se ostatní vešly bez \"další\".\r\n\r\n### Fixed\r\n\r\n- Půlhvězdičky se zobrazují i ukládají správně (epizody, Aktivita oblíbených, % u filmů pod 10 hodnocení). První \"Načíst hodnocení\" jednou projde všechny stránky.\r\n- Šipky pro listování filmovou sérií už nemizí.\r\n\r\n## 0.10.6\r\n\r\n### Added\r\n\r\n- Podrobnější log (tlačítko LOG v menu): ukáže, co se na stránce dělo a kde nastala chyba. Lze filtrovat a bez obav vložit do diskuze.\r\n\r\n### Changed\r\n\r\n- Okno logu při filtrování neposkakuje a z patičky menu zmizel přepínač \"stick\".\r\n\r\n## 0.10.5\r\n\r\n### Fixed\r\n\r\n- \"Vrátit styl hvězd v hodnocení\" správně zobrazuje nové půlhvězdičky.\r\n\r\n## 0.10.4\r\n\r\n### Fixed\r\n\r\n- Filmy, které mají na ČSFD adresu bez názvu (např. `/film/410649/`, typicky některé hudební videoklipy), se konečně načítají: hodnocení se uloží po ohodnocení na stránce filmu, při \"Načíst hodnocení\" i v Kontrole (dřív to byl \"nečitelný řádek\" a v počtu pořád chybělo jedno hodnocení). Fungují u nich i hvězdičky u odkazů a náhledy po najetí myší. Kdo má v počtu o jedno hodnocení méně, ať jednou spustí \"Načíst hodnocení\" se Shift+klik.\r\n- Načítání hodnocení a Kontrola najdou seznam hodnocení i tehdy, když odkaz na profil v hlavičce nekončí `/prehled/` (csfd.cz i csfd.sk).\r\n\r\n### Added\r\n\r\n- Log aktivit zapisuje uložení a smazání hodnocení na stránce filmu a varování, když se z adresy filmu nepodaří přečíst jeho ID.\r\n\r\n## 0.10.3\r\n\r\n### Added\r\n\r\n- Tabulka všech hodnocení má nové tlačítko \"Kontrola\". Projde celý váš seznam hodnocení na ČSFD a porovná ho s uloženými hodnoceními: co chybí, co má jiné hodnocení nebo datum, co bylo na ČSFD smazané, řádky, které skript neumí přečíst, a kolik hodnocení ČSFD počítá, ale v seznamu neukazuje. U každého rozdílu poradí, co s ním.\r\n  Kontrola běží na pozadí, okno můžete zavřít. Report zůstane uložený, dokud ho nesmažete, tlačítko \"Opravit\" rozdíly zapíše. Když poslední kontrola něco našla, svítí u \"Kontrola\" i u \"Tabulka všech hodnocení\" červený vykřičník.\r\n\r\n### Fixed\r\n\r\n- \"Načíst hodnocení\" už neprochází pokaždé všechny stránky, když ČSFD v počtu hodnocení uvádí o pár víc, než jich ve vašem seznamu ukazuje (např. 31 015 uvedeno, 31 014 v seznamu). Načítání skončí na první stránce bez novinek.\r\n\r\n## 0.10.2\r\n\r\n### Added\r\n\r\n- Nápověda (ikona \"i\") v CC menu má teď ukázkový obrázek u nastavení: Odkaz na příspěvek v diskuzi, Skrývání vybraných \"Moje diskuze\", Skrýt tlačítka u filmu (před/po), Filmografie: jeden film na řádek, Automaticky ukládat rozepsané recenze a Vrátit styl hvězd v hodnocení.\r\n\r\n### Development\r\n\r\n- Stahování testovacích stránek podporuje csfd.sk (`make login SITE=sk`, `make download-pages SITE=sk`), Python nástroje běží přes `uv` na Windows, Linuxu i WSL.\r\n- `make drift-check` stáhne čerstvé stránky CZ i SK a ověří, že selektory, na které se skript spoléhá, stále fungují (`tests/selectorContract.test.cjs`).\r\n- Stahování stránek už nepřepisuje `tests/pages`, přihlášení na ČSFD správně odešle přihlašovací formulář.\r\n\r\n## 0.10.1\r\n\r\n### Added\r\n\r\n- Diskuze: u každého příspěvku nová ikona s odkazem přímo na daný příspěvek (nastavení: \"Odkaz na příspěvek v diskuzi\")\r\n  Příspěvek otevřený přes takový odkaz je zvýrazněný (červený proužek vlevo a krátké probliknutí), aby bylo jasné, který to je.\r\n  ![Odkaz na příspěvek](images/changelog/0.10.0-odkaz-na-prispevek.png)\r\n- Filmy: nové nastavení \"Skrýt tlačítka u filmu\" - skryje vybraná tlačítka pod názvem filmu (Recenze, Chci vidět, Oblíbené, Seznamy, Filmotéka)\r\n  ![Skrytá tlačítka u filmu](images/changelog/0.10.0-skryt-tlacitka-u-filmu.png)\r\n- Diskuze - Moje a sledované: u \"Moje diskuze\" lze skrýt vybrané diskuze (×) a kdykoli je obnovit přes \"Skryté (N)\" (nastavení: \"Skrývání vybraných Moje diskuze\")\r\n  ![Moje diskuze](images/changelog/0.10.0-moje-diskuze.png)\r\n- Profil tvůrce: nové nastavení \"Filmografie: jeden film na řádek\" - dlouhé názvy se zkrátí, celý název je v tooltipu\r\n  ![Filmografie na jeden řádek](images/changelog/0.10.0-filmografie-jeden-radek.png)\r\n- Náhled uživatele (najetí myší na jméno uživatele): nový řádek \"Poslední recenze\" s datem poslední napsané recenze\r\n  ![Poslední recenze](images/changelog/0.10.0-posledni-recenze.png)\r\n- CC menu - Další akce: nové tlačítko \"Log\" s posledními záznamy o činnosti skriptu (načítání a dopočet hodnocení, synchronizace, změny nastavení, selhání náhledů, chyby), s kopírováním a smazáním; data zůstávají jen v prohlížeči\r\n  ![Log aktivity](images/changelog/0.10.0-log-aktivity.png)\r\n\r\n### Fixed\r\n\r\n- Aktivita oblíbených: hodnocení vedle názvu filmu je zarovnané na střed textu\r\n- Vrátit styl hvězd v hodnocení: \"odpad!\" se zobrazuje správně (vykřičník na konci) a je zarovnaný s hvězdami\r\n\r\n## 0.10.0\r\n\r\n### Added\r\n\r\n- Okno s novinkami po aktualizaci označí červenou tečkou řádky changelogu, které přibyly od posledního zobrazení.\r\n- Notifikace o nové verzi skriptu nad CC menu\r\n- Do náhledové karty filmu přidáno - **Režie:**\r\n- Nové nastavení: vrácení stylu hvězdiček pro hodnocení u filmu (žádné šedé, zarovnání doprava)\r\n- Nový náhled: Odkaz na přímou recenzi na CSFD, včetně hodnocení, data a odkazu na recenzi\r\n  ![Recenze](images/changelog/0.9.1-nahledy-recenze.png)\r\n- Nové nastavení: Automatické ukládání rozepsaných recenzí. Text recenze (včetně tučného, kurzívy a odkazů) se průběžně ukládá do prohlížeče, takže přežije zavření stránky, obnovení, výpadek i chybu při odeslání. Po opětovném otevření formuláře lze koncept jedním kliknutím obnovit nebo zkopírovat do schránky. Koncept se sám smaže, jakmile se recenze úspěšně objeví v seznamu recenzí.\r\n\r\n### Changed\r\n\r\n- Načítání hodnocení je jedno projití od nejnovějších: jakmile počet sedí s ČSFD, samo skončí (typicky po 1. stránce), tlačítkem jde kdykoli zastavit a načtené zůstane uložené. Když máte uloženo víc hodnocení než ČSFD, projde vše až do konce a smazaná označí. Shift+klik projde všechny stránky. Pozastavení a pokračování načítání bylo zrušeno.\r\n- Rychlejší načítání stránek: celkový počet hodnocení pro odznak v CC menu se už nestahuje při každém zobrazení stránky, ale drží se 30 minut (a obnoví se hned při změně hodnocení).\r\n- Připínání náhledů: stačí krátce ťuknout na `Ctrl` (Ctrl+C, Ctrl+klik a jiné zkratky už náhled omylem nepřipnou), nebo bez klávesnice podržet tlačítko myši na odkazu. Připnutý náhled má křížek pro zavření, `Esc` zavře všechny. Při připnutých náhledech fungují náhledy dalších odkazů na stránce, takže jde porovnávat víc karet. Nový náhled ukazuje nápovědu, dokud poprvé nic nepřipnete.\r\n- Tabulka hodnocení se otevírá novým tlačítkem \"Tabulka všech hodnocení\" v CC menu (odstraněna ikona v liště a klikání na počítadla)\r\n  ![Tabulka hodnocení](images/changelog/0.10.0-tabulka-hodnoceni.png)\r\n- AniDB: Cloudflare blokuje načtení náhledu, místo prázdného náhledu se zobrazí krátká informace\r\n- Lepší notifikace o nové verzi skriptu v CC menu  \r\n  ![Notifikace](images/changelog/0.9.1-notifikace.png)\r\n\r\n### Fixed\r\n\r\n- Opraveno zobrazení Hrajů v náhledu filmu pro SK verzi\r\n- Opraveno schovávání panelu TV tipy dne - <den>\r\n- Už se nezobrazuje náhled svého profilu po přejetí myši přes profil v menu\r\n- New UI fix: Filmové postranní sekce (Oblíbené, Související) už zobrazují hvězdičky hodnocení\r\n- New UI fix: Odstraněno zobrazení hvězd hodnocení v panelu akcí filmu/seriálu vedle \"Recenze\"\r\n- New UI fix: Znovu zobrazení hodnocení filmu/seriálu z průměru oblíbených uživatelů\r\n- New UI fix: Odstraněno zobrazení hvězd hodnocení u série nad seznamem episod\r\n- Počet načtených hodnocení už nepřesahuje celkový počet na ČSFD (např. `2449 / 2448`). Načtení hodnocení teď označí jako smazaná ta, která už na ČSFD nejsou (smazaná na jiném zařízení), a odznak při přebytku ukáže varování.\r\n- Načítání hodnocení špatně četlo celkový počet hodnocení z ČSFD (bralo první nadpis stránky), takže se smazaná hodnocení nesrovnala a plné načtení (Shift+klik) nikdy neskončilo dřív.\r\n- Changelog v „Informace o verzi“ a v oznámení o aktualizaci teď u nevydaných změn ukazuje aktuální verzi skriptu.\r\n- Náhledy se zobrazí i při zaplněném úložišti prohlížeče (nejstarší uložené náhledy se uvolní).\r\n- Náhled recenze s hodnocením „odpad!“ teď hodnocení ukazuje (dřív se nezobrazilo žádné).\r\n- Když se z ČSFD nepodaří přečíst celkový počet hodnocení, načítání na to upozorní místo tichého pokračování.\r\n\r\n### Development\r\n\r\n- Rychlejší sledování změn stránky (jeden průchod místo tří) a odstraněno zbytečné opakování načítání hvězdiček\r\n- Makefile: bootstrap, install, build, dev, test, clean, doctor\r\n- Úprava logiky pro zobrazení changelogu po aktualizaci skriptu v dev prostředí\r\n- Zobrazení fotek z images/changelog v dev módu, přes github v release verzi\r\n- Optimalizace kódu, zbavení se duplikátů, atd...\r\n- CHANGELOG.md - předány sekce z minulých releasů\r\n- CHANGELOG.md - opraveny odkazy na github issues (#X)\r\n- Vylepšení README.md pro vývoj, přidány instrukce pro nastavení @require pro Chrome/Opera i Firefox\r\n- Vylepšení rozeznání SK vs CZ verze pro mechaniky skriptu\r\n  Nový skript pro stažení testovacích stránek z obou verzí pro vývoj a testování: `scripts/download-test-pages.js`\r\n\r\n## 0.9.0 - 2026-03-09\r\n\r\n### Added\r\n\r\n- Nova samostatna volba `Nahledy externich odkazu` pro zapinani externich hover preview provideru jako AniDB a MyAnimeList.\r\n- Doplneny nove ulozene stranky pro aktualni CSFD strukturu tvurcu a serialu pro presnejsi vyvoj a testovani.\r\n\r\n### Changed\r\n\r\n- Prejmenovany polozky hover preview v menu na jasnejsi varianty pro `csfd` tvurce, uzivatele a filmy / serialy / epizody.\r\n- Tooltipy informacnich ikon v CC-menu se vykresluji mimo scrollovatelne telo menu, takze zustavaji citelne i u hlavicky a paticky.\r\n- Changelog z GitHubu se po zmene verze nebo po kratke dobe nacita znovu, aby se nove release poznamky propsaly rychleji.\r\n\r\n### Fixedd\r\n\r\n- Opraveno klikani na info ikony se screenshoty v pripnutem CC-menu otevrenem pres `Ctrl+Alt+C`.\r\n- Opraveno skryvani tooltipu informacnich ikon za pevnou hlavickou a patickou CC-menu.\r\n- Zpresneno rozpoznani inline hodnoceni u vice CSFD kontextu, hlavne u serialovych a odvozenych stranek.\r\n\r\n## 0.8.24 - 2026-03-08\r\n\r\n### Added\r\n\r\n- Hover preview karty pro odkazy na CSFD filmy, tvurce a uzivatele i pro Steam, Wikipedii, AniDB a MyAnimeList.\r\n- Moznost pripnout hover preview klavesou Ctrl, presouvat pripnutou kartu a klikat na odkazy primo v ni.\r\n- Klavesovou zkratku Ctrl+Alt+C pro otevreni menu a novou sekci nastaveni pro hover preview.\r\n- Novy modal po aktualizaci skriptu s prehledem zmen pro novou verzi a plny changelog v informacnim modalu.\r\n\r\n### Changed\r\n\r\n- Prepracovano menu nastaveni do scrollovatelneho rozlozeni a sjednocena logika hover preview provideru.\r\n- Rozsireny a zkonfigurovany ikony odkazu pro CSFD, YouTube, Steam, Wikipedii, AniDB a MyAnimeList.\r\n- Changelog se nacita z GitHub repozitare a renderuje markdown vcetne obrazku a odkazu.\r\n- Logika zobrazeni novinek si pamatuje posledni potvrzenou verzi a umi zobrazit zmeny znovu i rucne z informacniho okna.\r\n\r\n### Fixed\r\n\r\n- Opraven konflikt pri ukladani hodnoceni pro ruzne uzivatele stejneho filmu pouzitim klice MovieID-UserSlug.\r\n- Stabilizovano nacitani a zobrazeni hodnoceni, ikon odkazu a hover preview po velkem refaktoru a rozsireni provideru.\r\n\r\n## 0.8.23 - 2026-03-07\r\n\r\n### Added\r\n\r\n- Detailni nahled hodnot v modalnim okne Sprava LocalStorage, vcetne rozbaleni strukturovanych dat.\r\n- Seskupeni cache polozek v LocalStorage a moznost hromadne smazat celou skupinu `cc_creator` cache.\r\n\r\n### Changed\r\n\r\n- Prepracovan modal Sprava LocalStorage pro lepsi citelnost, vetsi pracovni plochu a prehlednejsi tabulku hodnot.\r\n- Sjednocena znovupouzitelna detailni modal logika pro zobrazovani vnorenych dat v nastaveni.\r\n\r\n### Fixed\r\n\r\n- Po mazani jednotlivych nebo vsech LocalStorage polozek se znovu synchronizuji prepinace a navazany stav nastaveni.\r\n- Opraveno propisovani navazanych UI aktualizaci po zmenach v LocalStorage, napr. u galerie obrazkovych odkazu a dalsich prvku nastaveni.\r\n\r\n## 0.8.22 - 2026-03-05\r\n\r\n### Changed\r\n\r\n- Prvni vetsi refaktor hover preview provideru a logiky menu.\r\n\r\n### Added\r\n\r\n- Pridana nova testovaci pokryti pro inline hodnoceni, ikonky odkazu a hover preview controller.\r\n\r\n## v0.6.0.3 - 2025-03-29\r\n\r\n### Fixed\r\n\r\n- Upraven design tlačítek, rozšířen panel\r\n\r\n## v0.6.0.2 - 2022-12-28\r\n\r\n### Fixed\r\n\r\n- Opraveno ukládání správného uživatelského jména do LocalStorage, i když má mezery. Doteď se ukládalo bez mezer.\r\n\r\n## v0.6.0.1 - 2022-12-28\r\n\r\n### Fixed\r\n\r\n- Neukazovalo se tlačítko pro načtení hodnocení\r\n\r\n## v0.6.0 - 2022-12-28\r\n\r\nMenší vánoční update :-)\r\n\r\n### Added\r\n\r\n-- Přidána ikona pro IMDb link (tlačítko) u filmů/seriálů ([#18](https://github.com/SonGokussj4/greasyfork-scripts/issues/18))\r\n-- Přidána tlačítka pro `reset nastavení` a `reset přidaných filmů` ([#16](https://github.com/SonGokussj4/greasyfork-scripts/issues/16))\r\n-- V CC menu jsou nyní obrázkové nápovědy v sekci `Film/Seriál`, `Uživatelé` a `Herci` ([#4](https://github.com/SonGokussj4/greasyfork-scripts/issues/4))\r\n-- V diskuzích je nyní možné reagovat na sebe, nejen na ostatní uživatele ([#2](https://github.com/SonGokussj4/greasyfork-scripts/issues/2))\r\n    - OMEZENÍ:\r\n    1) nelze pak reagovat na první příspěvek\r\n    2) nelze reagovat na více \"svých\" příspěvků najednou\r\n- CC menu je trochu přepracováno, aby šetřilo místo:\r\n  - Snížen padding, je to více na sobě\r\n  - Tlačítko \"Načíst hodnocení\" bylo zbaveno počtu načtených filmů\r\n  - Počet načtených filmů je nyní zobrazeno v titulku\r\n- Pokud je načteno více filmů, než je shlédnutých, objeví se nabídka, zda přenačíst vše\r\n- Přidáno nové načítání filmů, je to \"experimentální\", dělá to víc stránek naráz\r\n  - To se pojí s novou databázovou strukturou v LocalStorage, **je třeba přenačíst vše znovu**\r\n- Při ohodnocení nebo odstranění hodnocení se nyní CC menu aktualizuje okamžitě, netřeba refreshovat stránku\r\n- Dočasná vánoční výzdoba\r\n\r\n### Fixed\r\n\r\n- Ukládání filmů by mělo být stabilnější\r\n- Opraveno pár okrajových případů, kdy script celý spadl\r\n- Opraveno zobrazování nabídky odkazů na obrázky v několika případech\r\n- Csfd opět někde změnilo styl a v případě, kdy byly skryty sekce hlavní stránky bylo CC menu zbytečně široké\r\n- Zobrazení \"vypočtených\" hodnocení - zobrazí se jako černé hvězdičky - by mělo být stabilnější\r\n- Zobrazování prvků v CC menu pro nepřihlášené uživatele\r\n-- Opraven update dopočítaných hodnocení ([#3](https://github.com/SonGokussj4/greasyfork-scripts/issues/3))\r\n\r\n## v0.5.12 - 2022-10-xx\r\n\r\n### Added\r\n\r\n- Pokud je seriál ohodnocen vypočtením průměrů episod, zobrazí se jako černé hvězdičky\r\n- Přidána kapota nových informací do individuálně uložených dat v Local Storage\r\n\r\n### Fixed\r\n\r\n- Srovnání hodnocených/uložených hodnocení nyní správně respektuje nová \"vypočtené\" hodnocení\r\n- Opraveno zobrazování srovnání hodnocení u jiného uživatele\r\n\r\n## v0.5.12 - 2022-10-01\r\n\r\n### Fixed\r\n\r\n-- Domácí stránka: tlačítko \"Skrýt\" už nepřeskakuje u boxu videa + přídáno u \"Partnerem čsfd...\" ([#12](https://github.com/SonGokussj4/greasyfork-scripts/issues/12)) ([#1](https://github.com/SonGokussj4/greasyfork-scripts/issues/1))\r\n-- Galerie tvůrců: zobrazení linků na různé velikosti fotky po přejetí myší, tak jak u galerii filmů ([#10](https://github.com/SonGokussj4/greasyfork-scripts/issues/10))\r\n- Hodnocení: znovu ukazuje % hodnocení i když hodnotilo méně jak 10 lidí\r\n- Hodnocení: znovu ukazuje dodatečné hodnocení jako průměr od oblíbených uživatelů\r\n\r\n## v0.5.11.1 - 2021-11-24\r\n\r\n### Fixed\r\n\r\n- 1-řádkový seznam filmů se nyní zobrazuje stabilněji (jde vidět hodnocení, skoro ve všech případech)\r\n\r\n## v0.5.11 - 2021-11-24\r\n\r\n### Added\r\n\r\n- Boxy na domácí stránce se nyní skrývají tlačítkem \"Skrýt\" u titulku, zpět zobrazují přes nastavení v CC\r\n- U herců jsou seznamy filmů na 1 řádek. Pokud by film přeskočil na řádek druhý, jsou zobrazeny \"...\" (experimentální)\r\n\r\n## v0.5.10 - 2021-11-10\r\n\r\n### Fixed\r\n\r\n- Pokud máte zaplé rozšíření csfd-movie-preview, nyní se již nebude zobrazovat náhled cachovaného filmu nad CC\r\n- Opraveno zobrazení ovládacího panelu po přejetí myší, pokud je okno prohlížeče menší jak 635px\r\n\r\n## v0.5.9 - 2021-07-20\r\n\r\n### Added\r\n\r\n- Přidáno zobrazování průměru hodnocení oblíbených uživatelů, pokud nějací hodnotili\r\n\r\n### Fixed\r\n\r\n- \"Datum hodnocení\" změněno defaultně jako vypnuté, protože jej zohledňuje CSFD-Extended\r\n\r\n## v0.5.8 - 2021-07-20\r\n\r\n### Added\r\n\r\n- Přidáno zobrazování \"Datum hodnocení\", protože to čsfd po 2 dnech odebrala\r\n\r\n### Fixed\r\n\r\n- Opravena funkce 'Zobrazit spočteno ze sérií', už se opět ukazuje pod 'Moje hodnocení'\r\n\r\n## v0.5.7 - 2021-07-16\r\n\r\n### Added\r\n\r\n- Přidáno nastavení pro zobrazování vypočtených % hodnocení, pokud to nehodnotilo ještě 10 uživatelů\r\n\r\n## v0.5.6 - 2021-07-14\r\n\r\n### Added\r\n\r\n- Přidáno nastavení pro zobrazování odkazů na jednotlivé velikosti obrázků v galerii\r\n\r\n### Removed\r\n\r\n- Odebrána klikatelnost obrázků/plakátů v plné kvalitě, nahrazeno zobrazením odkazů na velikosti\r\n- Odebráno zobrazování \"Datum hodnocení\", protože to čsfd konečně přidala\r\n\r\n## v0.5.5 - 2021-07-13\r\n\r\n### Added\r\n\r\n- Navrácení klikatelných obrázků/plakátů (v plné kvalitě) v galerii filmů či tvůrce\r\n\r\n## v0.5.4 - 2021-07-12\r\n\r\n### Added\r\n\r\n- Možnost přenačíst všechna hodnocení i po kliknutí na varovnou ikonu v nastavení\r\n\r\n### Fixed\r\n\r\n- Pokud má uživatel uloženo více hodnocení než existuje, tlačítko obnovení resetuje a obnoví vše\r\n- Duplikace uživatelského hodnocení na stránkách uživatele\r\n- Po najetí kurzorem na verzi už nyní zobrazuje správně changelog\r\n- Pár úprav, které by měly řešit načítání viděných filmů\r\n\r\n## v0.5.3 - 2021-07-01\r\n\r\n### Added\r\n\r\n- Rychlejší obnovení DB, pokud už je částečně načtena\r\n- Tlačítko pro obnovení přesunuto nahoru, zelenou fajfku teď zobrazuje i StarNames\r\n\r\n## v0.5.2 - 2021-06-30\r\n\r\n### Added\r\n\r\n- Přidáno zobrazování hodnocení (hvězd) u viděných filmů/sérií (StarNames obdoba)\r\n\r\n## v0.5.0 - 2021-06-27\r\n\r\n### Added\r\n\r\n- Zcela přepracovaná logika načítání a porovnávání hodnocení (rychlejší)\r\n- U porovnávání hodnocení přejetím myší nad mým hodnocením se zobrazí datum\r\n- Tlačítko pro obnovení hodnocení přesunuto do csfd-compare settings panelu (původně v uživ.)\r\n- Přidáno tlačítko do nastavení: \"Přenačíst hodnocení\" - zelená fajfka\r\n- Přidáno nastavení: Skrýt panel - Vítej na ČSFD\r\n- Vylepšené zjišťování updatů, nyní jednou za 5 minut, ale info si drží v mezipaměti\r\n\r\n### Fixed\r\n\r\n- Oprava detekce logovaného uživatele u Greasemonkey\r\n- Oprava skrytí registračního panelu v SK verzi\r\n\r\n## v0.4.5 - 2021-06-23\r\n\r\n### Added\r\n\r\n- Panel nastavení: Přidána sekce \"Domácí stránka\"\r\n- Přidáno nastavení: Zobrazit datum ohodnocení\r\n- Přidáno nastavení: Zobrazit spočteno ze sérií\r\n\r\n### Fixed\r\n\r\n- Chyby u načítání hodnocení sérií pro \"compare\" z vypočtených hodnocení\r\n\r\n### Quality\r\n\r\n- Nesrovnalost mezi uloženým/reálným počtem hodnocení pro \"compare\" nyní ukazuje stále\r\n\r\n## v0.4.4 - 2021-06-22\r\n\r\n### Added\r\n\r\n- Zobrazení data ohodnocení filmu/seriálu\r\n\r\n### Quality\r\n\r\n- Lepší načítání informací o nové verzi. Jen jednou za session\r\n\r\n## v0.4.3 - 2021-06-21\r\n\r\n### Fixed\r\n\r\n- Odebráno nastavení: Skrýt registrační box (čsfd to teď dělá defaultně)\r\n\r\n### Added\r\n\r\n- Přidáno nastavení: Skrýt panel - Soutěž\r\n- Přidáno nastavení: Skrýt panel - ČSFD sál\r\n- Přidáno nastavení: Skrýt panel - Nové trailery a rozhovory\r\n- Přidáno nastavení: Skrýt panel - Sledujte online / Žhavé DVD tipy\r\n- Upozornění na aktualizaci nyní ukazuje poslední changelog\r\n\r\n## v0.4.2 - 2021-06-15\r\n\r\n### Added\r\n\r\n- Kompatibilita s csfd.sk\r\n\r\n## v0.4.1 - 2021-06-14\r\n\r\n### Added\r\n\r\n- Nově funguje i pro nepřihlášené uživatele (omezeně)\r\n- Nastavení: zobrazit porovnání hodnocení MOJE x UŽIVATEL (v tabulce hodnocení)\r\n- Panel nastavení: přidána verze skriptu\r\n\r\n### Fixed\r\n\r\n- Zbavení se nepotřebného kódu\r\n\r\n## v0.4.0 - 2021-06-14\r\n\r\n### Added\r\n\r\n- U profilů uživatelů přidáno tlačítko pro zaslání zprávy (místo klikání v ovládacím panelu)\r\n- První nástřel \"nastavení\", kde si uživatel vybere, co zapne/vypne\r\n- Klikatelné boxy místo tlačítka \"VÍCE\"\r\n- Tlačítko pro přidání/odebrání z oblíbených na profilu uživatele\r\n- Možnost filtrovat uživatele, jejichž recenze nebudou zobrazeny\r\n- Klikatelný box se zprávou od uživatele místo tlačítka \"... více\"\r\n\r\n## v0.3.5 - 2021-06-08\r\n\r\n### Added\r\n\r\n- Už žádné vyskakovací okno když nejsou načteny filmy. Nyní jen vykřičník u uživatelského profilu\r\n- Tlačítko pro obnovení hodnocení se objeví jen pokud nesouhlasí počet uložených záznamů v prohlížeči (LocalStorage) vs počet v profilu uživatele\r\n\r\n### Fixed\r\n\r\n- Zjištění názvu série (předtím fungovalo jen pro filmy, ne jednotlivé série seriálu)\r\n- Při nenačteném hodnocení a navštívení profilu filmu/série, skript zkolaboval\r\n";
  const BUILD_CHANGELOG_ASSET_MAP = {};

  /*
   * Changelog rendering — version-string helpers, a small Markdown renderer
   * tuned for CHANGELOG.md, and section selection for "what's new" ranges.
   *
   * Pure module: no DOM access, no localStorage. Extracted from
   * settings-version.js, which handles fetching/caching and the modal UI.
   */

  const GITHUB_CHANGELOG_BASE_URL =
    'https://raw.githubusercontent.com/SonGokussj4/greasyfork-scripts/refs/heads/master/';

  const CHANGELOG_KIND_HEADINGS = new Map([
    ['added', 'is-added'],
    ['changed', 'is-changed'],
    ['development', 'is-development'],
    ['fixed', 'is-fixed'],
  ]);
  const CHANGELOG_KIND_LABELS = new Map([
    ['is-added', 'Novinka'],
    ['is-changed', 'Uprava'],
    ['is-development', 'Vyvoj'],
    ['is-fixed', 'Oprava'],
  ]);

  function parseVersionParts(version) {
    return String(version || '')
      .trim()
      .replace(/^v/i, '')
      .split(/[.-]/)
      .map((part) => Number.parseInt(part, 10))
      .filter((part) => Number.isFinite(part));
  }

  /** Compare two semver-like versions; returns 1 / 0 / -1. */
  function compareVersions(left, right) {
    const leftParts = parseVersionParts(left);
    const rightParts = parseVersionParts(right);
    const maxLen = Math.max(leftParts.length, rightParts.length);

    for (let index = 0; index < maxLen; index += 1) {
      const leftPart = leftParts[index] ?? 0;
      const rightPart = rightParts[index] ?? 0;
      if (leftPart > rightPart) return 1;
      if (leftPart < rightPart) return -1;
    }

    return 0;
  }

  /** Strip a leading "v" prefix and whitespace from a version string. */
  function parseCurrentVersionFromText(versionText) {
    return String(versionText || '')
      .replace(/^v/i, '')
      .trim();
  }

  /** Normalized version string for display, with an em-dash fallback. */
  function normalizeVersionLabel(version) {
    const normalized = parseCurrentVersionFromText(version);
    return normalized || '—';
  }

  function normalizeMarkdownAssetPath(url) {
    return String(url || '')
      .trim()
      .replace(/\\/g, '/');
  }

  function isRelativeMarkdownAssetPath(url) {
    const normalized = normalizeMarkdownAssetPath(url);
    if (!normalized || normalized.startsWith('#') || normalized.startsWith('/')) {
      return false;
    }

    return !/^(?:[a-z][a-z\d+.-]*:)?\/\//i.test(normalized) && !/^[a-z][a-z\d+.-]*:/i.test(normalized);
  }

  function resolveMarkdownUrl(url, baseUrl, assetMap) {
    const trimmedUrl = String(url || '').trim();
    if (!trimmedUrl) {
      return '';
    }

    const normalizedAssetPath = normalizeMarkdownAssetPath(trimmedUrl);
    // Bundled dev changelog mode can serve local relative resources from the
    // generated asset map before falling back to the GitHub raw URL.
    if (isRelativeMarkdownAssetPath(normalizedAssetPath) && assetMap?.[normalizedAssetPath]) {
      return assetMap[normalizedAssetPath];
    }

    try {
      return new URL(trimmedUrl, baseUrl).href;
    } catch {
      return trimmedUrl;
    }
  }

  function createCodePlaceholder(index) {
    return `@@CCCODE${index}@@`;
  }

  function getVersionHeadingParts(headingText) {
    const match = String(headingText || '')
      .trim()
      .match(/^(v?\d+(?:\.\d+)+)(?:\s*-\s*(.+))?$/i);
    if (!match) {
      return undefined;
    }

    return {
      versionLabel: normalizeVersionLabel(match[1]),
      dateLabel: String(match[2] || '').trim(),
    };
  }

  function renderChangelogKindHeading(text) {
    const label = String(text || '').trim();
    return CHANGELOG_KIND_HEADINGS.get(label.toLowerCase());
  }

  function renderChangelogKindItems(kindClass, items, baseUrl, assetMap) {
    const normalizedItems = items.map((item) => String(item || '').trim()).filter(Boolean);

    if (normalizedItems.length === 0) {
      return undefined;
    }

    const kindLabel = CHANGELOG_KIND_LABELS.get(kindClass) || '';

    return `
    <ul class="cc-version-markdown-kind-list ${kindClass}">
      ${normalizedItems
        .map(
          (item) => `
            <li class="cc-version-markdown-kind-item ${kindClass}">
              <span class="cc-version-markdown-kind-item-icon" title="${escapeHtml(kindLabel)}" aria-label="${escapeHtml(kindLabel)}">${renderChangelogKindIcon(kindClass)}</span>
              <span class="cc-version-markdown-kind-item-text">${renderInlineMarkdown(item, baseUrl, assetMap)}</span>
            </li>
          `,
        )
        .join('')}
    </ul>
  `.trim();
  }

  function renderChangelogKindIcon(kindClass) {
    if (kindClass === 'is-added') {
      return `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9"></circle>
        <path d="M12 8v8"></path>
        <path d="M8 12h8"></path>
      </svg>
    `.trim();
    }

    if (kindClass === 'is-development') {
      return `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect x="3" y="4" width="18" height="14" rx="2"></rect>
        <path d="m7 9 3 3-3 3"></path>
        <path d="M13 15h4"></path>
      </svg>
    `.trim();
    }

    if (kindClass === 'is-fixed') {
      return `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M12 20v-9"></path>
        <path d="M14 7a4 4 0 0 1 4 4v3a6 6 0 0 1-12 0v-3a4 4 0 0 1 4-4z"></path>
        <path d="M14.12 3.88 16 2"></path>
        <path d="M21 21a4 4 0 0 0-3.81-4"></path>
        <path d="M21 5a4 4 0 0 1-3.55 3.97"></path>
        <path d="M22 13h-4"></path>
        <path d="M3 21a4 4 0 0 1 3.81-4"></path>
        <path d="M3 5a4 4 0 0 0 3.55 3.97"></path>
        <path d="M6 13H2"></path>
        <path d="m8 2 1.88 1.88"></path>
        <path d="M9 7.13V6a3 3 0 1 1 6 0v1.13"></path>
      </svg>
    `.trim();
    }

    return `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 20h9"></path>
      <path d="m16.5 3.5 4 4"></path>
      <path d="M19 3a2.12 2.12 0 1 1 3 3L7 21l-4 1 1-4Z"></path>
    </svg>
  `.trim();
  }

  function renderInlineMarkdown(text, baseUrl, assetMap) {
    const codeSegments = [];
    let output = String(text || '').replace(/`([^`]+)`/g, (_, code) => {
      const placeholder = createCodePlaceholder(codeSegments.length);
      codeSegments.push(`<code>${escapeHtml(code)}</code>`);
      return placeholder;
    });

    output = escapeHtml(output);
    output = output.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]+)")?\)/g, (_, alt, url, title) => {
      const resolvedUrl = resolveMarkdownUrl(url, baseUrl, assetMap);
      const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
      return `<img class="cc-version-markdown-image" src="${escapeHtml(resolvedUrl)}" alt="${escapeHtml(alt)}"${titleAttr} loading="lazy" referrerpolicy="no-referrer" />`;
    });
    output = output.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"([^"]+)")?\)/g, (_, label, url, title) => {
      const resolvedUrl = resolveMarkdownUrl(url, baseUrl, assetMap);
      const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
      return `<a href="${escapeHtml(resolvedUrl)}" target="_blank" rel="noopener noreferrer"${titleAttr}>${label}</a>`;
    });
    output = output.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    output = output.replace(/__([^_]+)__/g, '<strong>$1</strong>');
    output = output.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    output = output.replace(/_([^_]+)_/g, '<em>$1</em>');

    codeSegments.forEach((segment, index) => {
      output = output.replaceAll(createCodePlaceholder(index), segment);
    });

    return output;
  }

  function renderMarkdownToHtml(markdown, baseUrl = GITHUB_CHANGELOG_BASE_URL, assetMap) {
    const lines = String(markdown || '')
      .replace(/\r\n/g, '\n')
      .split('\n');
    const htmlParts = [];
    let index = 0;
    let currentKindClass = '';

    while (index < lines.length) {
      const line = lines[index];
      const trimmed = line.trim();

      if (!trimmed) {
        index += 1;
        continue;
      }

      if (/^```/.test(trimmed)) {
        index += 1;
        const codeLines = [];
        while (index < lines.length && !/^```/.test(lines[index].trim())) {
          codeLines.push(lines[index]);
          index += 1;
        }
        if (index < lines.length) {
          index += 1;
        }
        htmlParts.push(`<pre class="cc-version-markdown-pre"><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
        continue;
      }

      if (/^---+$/.test(trimmed)) {
        htmlParts.push('<hr class="cc-version-markdown-rule" />');
        index += 1;
        continue;
      }

      const headingMatch = trimmed.match(/^(#{1,4})\s+(.*)$/);
      if (headingMatch) {
        const level = Math.min(4, headingMatch[1].length);
        const versionHeadingParts = level === 2 ? getVersionHeadingParts(headingMatch[2]) : undefined;
        const kindHeadingClass = level === 3 ? renderChangelogKindHeading(headingMatch[2]) : undefined;

        if (versionHeadingParts) {
          currentKindClass = '';
          htmlParts.push(
            `
            <h${level} class="cc-version-markdown-heading cc-version-markdown-heading-${level} cc-version-markdown-heading-version">
              <span class="cc-version-markdown-version">${escapeHtml(versionHeadingParts.versionLabel)}</span>
              ${versionHeadingParts.dateLabel ? `<span class="cc-version-markdown-date">${escapeHtml(versionHeadingParts.dateLabel)}</span>` : ''}
            </h${level}>
          `.trim(),
          );
          index += 1;
          continue;
        }

        if (kindHeadingClass) {
          currentKindClass = kindHeadingClass;
          index += 1;
          continue;
        }

        currentKindClass = '';
        htmlParts.push(
          `<h${level} class="cc-version-markdown-heading cc-version-markdown-heading-${level}">${renderInlineMarkdown(headingMatch[2], baseUrl, assetMap)}</h${level}>`,
        );
        index += 1;
        continue;
      }

      if (/^\s*[-*+]\s+/.test(line)) {
        const items = [];
        while (index < lines.length && /^\s*[-*+]\s+/.test(lines[index])) {
          items.push(lines[index].replace(/^\s*[-*+]\s+/, ''));
          index += 1;
        }

        if (currentKindClass) {
          htmlParts.push(renderChangelogKindItems(currentKindClass, items, baseUrl, assetMap));
          continue;
        }

        htmlParts.push(
          `<ul class="cc-version-markdown-list">${items.map((item) => `<li>${renderInlineMarkdown(item, baseUrl, assetMap)}</li>`).join('')}</ul>`,
        );
        continue;
      }

      if (/^\s*\d+\.\s+/.test(line)) {
        const items = [];
        while (index < lines.length && /^\s*\d+\.\s+/.test(lines[index])) {
          items.push(lines[index].replace(/^\s*\d+\.\s+/, ''));
          index += 1;
        }

        if (currentKindClass) {
          htmlParts.push(renderChangelogKindItems(currentKindClass, items, baseUrl, assetMap));
          continue;
        }

        htmlParts.push(
          `<ol class="cc-version-markdown-list cc-version-markdown-list-ordered">${items.map((item) => `<li>${renderInlineMarkdown(item, baseUrl, assetMap)}</li>`).join('')}</ol>`,
        );
        continue;
      }

      const paragraphLines = [];
      while (index < lines.length) {
        const candidate = lines[index];
        const candidateTrimmed = candidate.trim();
        if (!candidateTrimmed) break;
        if (/^(#{1,4})\s+/.test(candidateTrimmed)) break;
        if (/^```/.test(candidateTrimmed)) break;
        if (/^---+$/.test(candidateTrimmed)) break;
        if (/^\s*[-*+]\s+/.test(candidate)) break;
        if (/^\s*\d+\.\s+/.test(candidate)) break;
        paragraphLines.push(candidateTrimmed);
        index += 1;
      }

      const paragraphText = paragraphLines.join('\n').trim();
      if (currentKindClass && /^!\[[^\]]*\]\([^)]+\)$/.test(paragraphText)) {
        htmlParts.push(
          `<p class="cc-version-markdown-paragraph cc-version-markdown-paragraph-image">${renderInlineMarkdown(paragraphText, baseUrl, assetMap)}</p>`,
        );
        continue;
      }

      if (currentKindClass) {
        htmlParts.push(renderChangelogKindItems(currentKindClass, paragraphLines, baseUrl, assetMap));
        continue;
      }

      htmlParts.push(
        `<p class="cc-version-markdown-paragraph">${renderInlineMarkdown(paragraphLines.join('<br />'), baseUrl, assetMap)}</p>`,
      );
    }

    return htmlParts.join('');
  }

  function extractVersionFromHeading(headingText) {
    const match = String(headingText || '').match(/\bv?(\d+(?:\.\d+)+)\b/);
    return match ? match[1] : '';
  }

  function extractVersionSectionsFromMarkdown(markdown) {
    const lines = String(markdown || '')
      .replace(/\r\n/g, '\n')
      .split('\n');
    const sections = [];
    let currentSection = null;

    for (const line of lines) {
      const headingMatch = line.match(/^(#{1,4})\s+(.*)$/);
      const version = headingMatch ? extractVersionFromHeading(headingMatch[2]) : '';

      if (version) {
        if (currentSection) {
          sections.push({
            ...currentSection,
            markdown: currentSection.lines.join('\n').trim(),
          });
        }

        currentSection = {
          version,
          heading: headingMatch[2].trim(),
          lines: [line],
        };
        continue;
      }

      if (currentSection) {
        currentSection.lines.push(line);
      }
    }

    if (currentSection) {
      sections.push({
        ...currentSection,
        markdown: currentSection.lines.join('\n').trim(),
      });
    }

    return sections;
  }

  function selectChangelogSectionsForRange(markdown, fromVersion, toVersion) {
    const sections = extractVersionSectionsFromMarkdown(markdown);
    if (sections.length === 0) {
      return [];
    }

    const normalizedFromVersion = parseCurrentVersionFromText(fromVersion);
    const normalizedToVersion = parseCurrentVersionFromText(toVersion);

    if (!normalizedFromVersion && normalizedToVersion) {
      const matchingCurrentSection = sections.find(
        (section) => compareVersions(section.version, normalizedToVersion) === 0,
      );
      return matchingCurrentSection ? [matchingCurrentSection] : sections.slice(0, 1);
    }

    const filteredSections = sections.filter((section) => {
      if (normalizedToVersion && compareVersions(section.version, normalizedToVersion) > 0) {
        return false;
      }

      if (normalizedFromVersion && compareVersions(section.version, normalizedFromVersion) <= 0) {
        return false;
      }

      return true;
    });

    if (filteredSections.length > 0) {
      return filteredSections;
    }

    if (!normalizedToVersion) {
      return sections;
    }

    const currentSection = sections.find((section) => compareVersions(section.version, normalizedToVersion) === 0);
    return currentSection ? [currentSection] : sections.slice(0, 1);
  }

  /** Render only the sections between fromVersion (exclusive) and toVersion (inclusive). */
  function buildChangelogHtml(markdown, baseUrl, assetMap, fromVersion, toVersion) {
    const sections = selectChangelogSectionsForRange(markdown, fromVersion, toVersion);
    if (sections.length === 0) {
      return '<p class="cc-version-info-empty">Changelog není k dispozici.</p>';
    }

    return sections
      .map(
        (section) =>
          `<section class="cc-version-changelog-section">${renderMarkdownToHtml(section.markdown, baseUrl, assetMap)}</section>`,
      )
      .join('');
  }

  /** Render the entire changelog, one section per version heading. */
  function buildFullChangelogHtml(markdown, baseUrl, assetMap) {
    if (!String(markdown || '').trim()) {
      return '<p class="cc-version-info-empty">Changelog není k dispozici.</p>';
    }

    const sections = extractVersionSectionsFromMarkdown(markdown);
    if (sections.length === 0) {
      return `<section class="cc-version-changelog-section">${renderMarkdownToHtml(markdown, baseUrl, assetMap)}</section>`;
    }

    return sections
      .map(
        (section) =>
          `<section class="cc-version-changelog-section">${renderMarkdownToHtml(section.markdown, baseUrl, assetMap)}</section>`,
      )
      .join('');
  }

  function buildChangelogWarningHtml(message = 'Changelog se nepodařilo načíst.') {
    return `<p class="cc-version-info-warning">${escapeHtml(message)}</p>`;
  }

  const CHANGELOG_ITEM_SELECTOR = '.cc-version-markdown-kind-item, .cc-version-markdown-list > li';

  function getChangelogItemKey(item) {
    const textNode = item.querySelector('.cc-version-markdown-kind-item-text') || item;
    return String(textNode.textContent || '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * Marks changelog lines the user hasn't seen yet with `is-new`. Returns the keys of all lines.
   * Marks nothing unless some lines were seen before: after a normal release every line is new
   * and dots would be noise; they matter when an unreleased section grows between dev builds.
   */
  function markNewChangelogItems(container, seenKeys = []) {
    const items = Array.from(container.querySelectorAll(CHANGELOG_ITEM_SELECTOR));
    const keys = items.map(getChangelogItemKey);
    const seen = new Set(seenKeys);

    if (keys.some((key) => seen.has(key))) {
      items.forEach((item, index) => {
        if (seen.has(keys[index])) return;
        item.classList.add('is-new');
        item.setAttribute('title', 'Nové od posledního zobrazení');
      });
    }

    return keys;
  }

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
    const markdown = String(BUILD_CHANGELOG_MARKDOWN).trim();
    if (!markdown) {
      return undefined;
    }

    const baseUrl = String(BUILD_CHANGELOG_BASE_URL).trim() || GITHUB_CHANGELOG_BASE_URL;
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
    if (bundled) {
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

  function shouldShowWhatsNewModal(storedVersion, currentVersion) {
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
  function openInfoModal({ title, html }) {
    openVersionModal({ title, html });
    return getVersionModal().body;
  }

  async function openVersionInfoModal(menuRootElement) {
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

  async function initializeVersionUi(menuRootElement) {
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

  /*
   * Modal for the activity log (see activity-log.js). Uses the shared CC modal
   * opened through `openInfoModal`, which is passed in to keep this file free of
   * a dependency on the (large) settings-version module.
   */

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
  function filterActivityLog(entries, { minLevel = 'debug', area = '' } = {}) {
    const minRank = Math.max(0, ACTIVITY_LOG_LEVELS.indexOf(minLevel));
    return entries.filter(
      (e) => Math.max(0, ACTIVITY_LOG_LEVELS.indexOf(e.level)) >= minRank && (!area || e.area === area),
    );
  }

  function renderActivityLogHtml(entries) {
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

  function describeEntryCount(count) {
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
  function openActivityLogModal(openInfoModal, options = {}) {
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

  /*
   * Film profile action buttons (Recenze, Chci vidět, Oblíbené, Seznamy, Filmotéka).
   *
   * Hiding is done with body classes + CSS (see style.css), so it survives ČSFD
   * re-rendering the buttons through Nette snippets. No requests are made.
   */

  const FILM_ACTION_ITEMS = Object.freeze([
    { id: 'review', label: 'Recenze' },
    { id: 'watchlist', label: 'Chci vidět' },
    { id: 'fanclub', label: 'Oblíbené' },
    { id: 'lists', label: 'Seznamy' },
    { id: 'collection', label: 'Filmotéka' },
  ]);

  const getFilmActionStorageKey = (id) => `cc_film_action_hide_${id}`;

  const bodyClass$1 = (id) => `cc-hide-film-action-${id}`;

  function getFilmActionSettingsItems() {
    return FILM_ACTION_ITEMS.map((item) => ({
      type: 'toggle',
      id: `cc-film-action-hide-${item.id}`,
      storageKey: getFilmActionStorageKey(item.id),
      defaultValue: true,
      label: item.label,
      tooltip: '',
      eventName: FILM_ACTIONS_UPDATED_EVENT,
    }));
  }

  /** Sync the body classes with the stored settings. */
  function applyFilmActionVisibility() {
    const body = document.body;
    if (!body) return;

    const masterOn = getFeatureState(FILM_ACTIONS_HIDE_KEY, false);
    for (const item of FILM_ACTION_ITEMS) {
      const hide = masterOn && getFeatureState(getFilmActionStorageKey(item.id), true);
      body.classList.toggle(bodyClass$1(item.id), hide);
    }
  }

  /*
   * Film profile tabs under the film header (Přehled, Recenze, Zajímavosti, ..., Filmotéka, Diskuze).
   *
   * A film often has more tabs than fit on one line, so ČSFD moves the rest under "další".
   * Hiding the tabs the user never uses makes room for the others. Hiding is done with body
   * classes + CSS generated from FILM_TAB_ITEMS (matched by the tab link's path segment, both
   * csfd.cz and csfd.sk), so it survives ČSFD re-rendering the tabs. No requests are made.
   */

  // `segments`: the last path segment of the tab link on csfd.cz and csfd.sk.
  const FILM_TAB_ITEMS = Object.freeze([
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

  const FILM_TABS_UPDATED_EVENT = 'cc-film-tabs-updated';
  const getFilmTabStorageKey = (id) => `cc_film_tab_hide_${id}`;

  const bodyClass = (id) => `cc-hide-film-tab-${id}`;
  const STYLE_ID = 'cc-film-tabs-style';

  function getFilmTabSettingsItems() {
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
  function buildFilmTabsCss() {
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
  function applyFilmTabsVisibility() {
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

  const EMPTY_IMAGE_SRC = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  const CREATOR_PATHS_PATTERN = getCsfdPathAliasPattern('creator');
  const OVERVIEW_SEGMENTS_PATTERN = getCsfdPathSegmentPattern('overview');
  const REVIEWS_SEGMENTS_PATTERN = getCsfdPathSegmentPattern('reviews');
  const USER_PROFILE_SUBPATHS_PATTERN = getCsfdUserProfileSubpathPattern();

  function createUrl(href) {
    try {
      return new URL(href, location.origin);
    } catch {
      return null;
    }
  }

  function isUserLinkInsideAccountDropdown(anchor) {
    return anchor instanceof Element && anchor.closest('.dropdown-content.main-menu') !== null;
  }

  function isHeaderProfileLink(anchor) {
    return anchor instanceof Element && anchor.matches(PROFILE_LINK_SELECTOR) && anchor.closest('.header-bar') !== null;
  }

  function normalizeText(value) {
    return String(value || '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function formatCount(value) {
    const numericValue = Number.parseInt(String(value || '').replace(/[^\d]/g, ''), 10);
    return Number.isFinite(numericValue) ? new Intl.NumberFormat('cs-CZ').format(numericValue) : normalizeText(value);
  }

  const icon = (paths) =>
    `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

  // Raise when the film preview reads something new, so that older cached films load again.
  const FILM_PREVIEW_PARSER_VERSION = 2;

  /** Sections of a film offered as icons under its preview. */
  const FILM_QUICK_LINKS = Object.freeze([
    {
      pattern: /\/(?:galerie|galeria)\/$/i,
      icon: icon('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 16l-5-5L5 20"/>'),
    },
    { pattern: /\/videa\/$/i, icon: icon('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M10 8.5v7l6-3.5z"/>') },
    {
      pattern: /\/(?:zajimavosti|zaujimavosti)\/$/i,
      icon: icon('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>'),
    },
    {
      pattern: /\/(?:diskuze|diskusie|diskusia)\/$/i,
      icon: icon('<path d="M21 12a8 8 0 0 1-8 8H4l2-3a8 8 0 1 1 15-5z"/>'),
    },
  ]);

  const PLURALS = Object.freeze({
    cz: { series: ['série', 'série', 'sérií'], episodes: ['epizoda', 'epizody', 'epizod'] },
    sk: { series: ['séria', 'série', 'sérií'], episodes: ['epizóda', 'epizódy', 'epizód'] },
  });

  function formatPlural(count, forms) {
    const form = count === 1 ? forms[0] : count >= 2 && count <= 4 ? forms[1] : forms[2];
    return `${formatCount(count)} ${form}`;
  }

  /** Text of an element whose parts ČSFD divides by dots drawn in CSS. */
  function getDottedText(element) {
    if (!element) return '';
    const copy = element.cloneNode(true);
    copy.querySelectorAll('.bullet').forEach((bullet) => bullet.replaceWith(' · '));
    return normalizeText(copy.textContent);
  }

  /** Tabs of a film page that lead somewhere: ČSFD greys out the empty ones. */
  function parseFilmSections(doc) {
    const tabs = Array.from(doc.querySelectorAll('.tab-nav-item:not(.disabled):not(.not-active) a.tab-link[href]'));
    // The overview heads its sections "Galerie (172)"; the discussion has none there.
    const sectionCounts = new Map();
    doc.querySelectorAll('h2, h3').forEach((heading) => {
      const match = normalizeText(heading.textContent).match(/^(.+?)\s*\(([\d\s]+)\)$/);
      if (match) sectionCounts.set(match[1], Number(match[2].replace(/\s/g, '')));
    });
    const find = (pattern) => {
      const tab = tabs.find((link) => pattern.test(link.getAttribute('href')));
      if (!tab) return null;
      const label = normalizeText(tab.textContent);
      return { label, href: resolveAssetUrl(tab.getAttribute('href')), count: sectionCounts.get(label) || 0 };
    };

    // "Série (2) / Epizody (24)" over the list of episodes
    const heading = Array.from(doc.querySelectorAll('.box-header h3, .updated-box-header h3, .updated-box-header h2'))
      .map((el) => normalizeText(el.textContent))
      .find((text) => /^(?:S[ée]ri[ea]|Epiz[oó]dy)\s*\(/i.test(text));
    const readCount = (pattern) => Number((heading?.match(pattern)?.[1] || '').replace(/\s/g, '')) || 0;

    return {
      quickLinks: FILM_QUICK_LINKS.map(({ pattern }, index) => ({ index, ...find(pattern) })).filter(({ href }) => href),
      seriesCount: readCount(/S[ée]ri[ea]\s*\(([\d\s]+)\)/i),
      episodesCount: readCount(/Epiz[oó]dy\s*\(([\d\s]+)\)/i),
      episodesUrl: find(/\/epiz[oó]dy\/$/i)?.href || '',
    };
  }

  function renderEpisodesLine({ seriesCount, episodesCount, episodesUrl, locale }) {
    const forms = PLURALS[locale] || PLURALS.cz;
    const text = [
      seriesCount ? formatPlural(seriesCount, forms.series) : '',
      episodesCount ? formatPlural(episodesCount, forms.episodes) : '',
    ]
      .filter(Boolean)
      .join(' · ');
    if (!text) return '';
    return renderLine(
      episodesUrl
        ? `<a class="cc-hover-preview-link" data-cc-no-preview href="${escapeHtml(episodesUrl)}">${text}</a>`
        : text,
      'is-muted',
    );
  }

  function renderQuickLinks(quickLinks) {
    if (!quickLinks?.length) return '';
    const links = quickLinks.map(({ index, label, href, count }) => {
      const title = escapeHtml(count ? `${label} (${formatCount(count)})` : label);
      const badge = count ? `<span>${count > 99 ? '99+' : count}</span>` : '';
      return `<a href="${escapeHtml(href)}" title="${title}" aria-label="${title}">${FILM_QUICK_LINKS[index].icon}${badge}</a>`;
    });
    return `<div class="cc-hover-preview-links" data-cc-no-preview>${links.join('')}</div>`;
  }

  function resolveAssetUrl(url) {
    if (!url) return null;
    try {
      return new URL(url, location.origin).href;
    } catch {
      return url;
    }
  }

  function resolveUrlAgainst(url, baseHref) {
    if (!url) return null;
    try {
      return new URL(url, baseHref).href;
    } catch {
      return url;
    }
  }

  /**
   * Determines the CSFD locale of a document by checking the `<html lang>` attribute.
   * If the language cannot be determined from the document, it falls back to checking the hostname.
   *
   * @param {Document} doc - The document (or a document-like object)
   */
  function getDocumentCsfdLocale(doc) {
    const documentLang = normalizeText(doc.documentElement?.lang || doc.body?.dataset?.lang).toLowerCase();
    if (documentLang.startsWith('sk')) return 'sk';
    if (documentLang.startsWith('cs')) return 'cz';

    const documentHostname = createUrl(doc.URL || doc.baseURI)?.hostname;
    return getCsfdLocale(documentHostname || location.hostname);
  }

  function findCreatorBlockByRole(doc, roleKey) {
    const keywords = CSFD_CREATOR_ROLE_KEYWORDS[roleKey] || [];

    return Array.from(doc.querySelectorAll('#creators > div')).find((block) =>
      keywords.includes(normalizeText(block.querySelector('h4')?.textContent).replace(/:$/, '')),
    );
  }

  function normalizeCreatorUrl(href) {
    const url = createUrl(href);
    const match = url?.pathname.match(new RegExp(String.raw`^\/(${CREATOR_PATHS_PATTERN})\/(\d+-[^/]+)`, 'i'));
    if (!url || !match) return null;

    url.search = '';
    url.hash = '';
    url.pathname = `/${match[1]}/${match[2]}/${getCsfdPathSegment('overview', url.hostname)}/`;
    return url.toString();
  }

  function normalizeUserUrl(href) {
    const url = createUrl(href);
    const match = url?.pathname.match(/^\/uzivatel\/(\d+-[^/]+)/i);
    if (!url || !match) return null;

    url.search = '';
    url.hash = '';
    url.pathname = `/uzivatel/${match[1]}/${getCsfdPathSegment('overview', url.hostname)}/`;
    return url.toString();
  }

  function getUserReviewsUrl(href) {
    const url = createUrl(href);
    const match = url?.pathname.match(/^\/uzivatel\/(\d+-[^/]+)/i);
    if (!url || !match) return null;

    url.search = '';
    url.hash = '';
    url.pathname = `/uzivatel/${match[1]}/${getCsfdPathSegment('reviews', url.hostname)}/`;
    return url.toString();
  }

  function normalizeFilmUrl(href) {
    const url = createUrl(href);
    const match = url?.pathname.match(/^\/film\/(\d+(?:-[^/]+)?)(?:\/(\d+(?:-[^/]+)?))?(?=\/|$)/i);
    if (!url || !match) return null;

    url.search = '';
    url.hash = '';
    url.pathname = `/film/${match[1]}/${match[2] ? `${match[2]}/` : ''}${getCsfdPathSegment('overview', url.hostname)}/`;
    return url.toString();
  }

  function normalizeReviewUrl(href) {
    const url = createUrl(href);
    // String.raw is required — in a plain template literal `\d` cooks to `d`
    // and the regex would never match a real film path.
    const match = url?.pathname.match(
      new RegExp(String.raw`^/film/(\d+(?:-[^/]+)?)(?:/(\d+(?:-[^/]+)?))?/(${REVIEWS_SEGMENTS_PATTERN})/?$`, 'i'),
    );
    const reviewId = url?.searchParams.get('review') || '';
    if (!url || !match || !/^\d+$/.test(reviewId)) return null;

    url.hash = '';
    url.search = '';
    url.searchParams.set('review', reviewId);
    url.pathname = `/film/${match[1]}/${match[2] ? `${match[2]}/` : ''}${getCsfdPathSegment('reviews', url.hostname)}/`;
    return url.toString();
  }

  /**
   * Normalizes a MyAnimeList character URL into a stable cache key URL.
   *
   * Example:
   * - `/character/233866/Klein_Moretti/pics?x=1` -> `/character/233866/Klein_Moretti`
   */
  function normalizeMyAnimeListCharacterUrl(href) {
    const url = createUrl(href);
    const match = url?.pathname.match(/^\/character\/(\d+)(?:\/([^/?#]+))?/i);
    if (!url || !match) return null;

    url.search = '';
    url.hash = '';
    url.pathname = `/character/${match[1]}${match[2] ? `/${match[2]}` : ''}`;
    return url.toString();
  }

  /**
   * Normalizes a MyAnimeList anime URL so direct detail links share one cache entry.
   */
  function normalizeMyAnimeListAnimeUrl(href) {
    const url = createUrl(href);
    const match = url?.pathname.match(/^\/anime\/(\d+)(?:\/([^/?#]+))?/i);
    if (!url || !match) return null;

    url.search = '';
    url.hash = '';
    url.pathname = `/anime/${match[1]}${match[2] ? `/${match[2]}` : ''}`;
    return url.toString();
  }

  /**
   * Normalizes an AniDB character URL so all supported links map to one canonical target.
   */
  function normalizeAniDbCharacterUrl(href) {
    const url = createUrl(href);
    const match = url?.pathname.match(/^\/character\/(\d+)/i);
    if (!url || !match) return null;

    url.search = '';
    url.hash = '';
    url.pathname = `/character/${match[1]}`;
    return url.toString();
  }

  /**
   * Normalizes an AniDB anime URL so nested hovers for related anime reuse one cache entry.
   */
  function normalizeAniDbAnimeUrl(href) {
    const url = createUrl(href);
    const match = url?.pathname.match(/^\/anime\/(\d+)/i);
    if (!url || !match) return null;

    url.search = '';
    url.hash = '';
    url.pathname = `/anime/${match[1]}`;
    return url.toString();
  }

  function getCreatorEntityKey(url) {
    return (
      createUrl(url)?.pathname.match(new RegExp(String.raw`^\/(?:${CREATOR_PATHS_PATTERN})\/(\d+-[^/]+)`, 'i'))?.[1] ||
      null
    );
  }

  function getUserEntityKey(url) {
    return createUrl(url)?.pathname.match(/^\/uzivatel\/(\d+-[^/]+)/i)?.[1] || null;
  }

  function getFilmEntityKey(url) {
    const match = createUrl(url)?.pathname.match(/^\/film\/(\d+(?:-[^/]+)?)(?:\/(\d+(?:-[^/]+)?))?(?=\/|$)/i);
    if (!match) return null;
    return match[2] ? `${match[1]}__${match[2]}` : match[1];
  }

  function getReviewEntityKey(url) {
    const normalizedUrl = createUrl(url);
    const reviewId = normalizedUrl?.searchParams.get('review') || '';
    const filmEntityKey = getFilmEntityKey(url);
    if (!filmEntityKey || !/^\d+$/.test(reviewId)) return null;
    return `${filmEntityKey}__review__${reviewId}`;
  }

  /**
   * Extracts the MAL character id used for cache grouping and request deduplication.
   */
  function getMyAnimeListCharacterEntityKey(url) {
    return createUrl(url)?.pathname.match(/^\/character\/(\d+)(?:\/[^/]+)?\/?$/i)?.[1] || null;
  }

  /**
   * Extracts the MAL anime id used for cache grouping and request deduplication.
   */
  function getMyAnimeListAnimeEntityKey(url) {
    return createUrl(url)?.pathname.match(/^\/anime\/(\d+)(?:\/[^/]+)?\/?$/i)?.[1] || null;
  }

  /**
   * Extracts the AniDB character id used for cache grouping and request deduplication.
   */
  function getAniDbCharacterEntityKey(url) {
    return createUrl(url)?.pathname.match(/^\/character\/(\d+)\/?$/i)?.[1] || null;
  }

  /**
   * Extracts the AniDB anime id used for cache grouping and request deduplication.
   */
  function getAniDbAnimeEntityKey(url) {
    return createUrl(url)?.pathname.match(/^\/anime\/(\d+)\/?$/i)?.[1] || null;
  }

  function isCurrentFilmEntity(url) {
    if (!/^\/film\//i.test(location.pathname || '')) return false;
    return getFilmEntityKey(url) === getFilmEntityKey(location.href);
  }

  function isCurrentCreatorEntity(url) {
    if (!new RegExp(String.raw`^\/(?:${CREATOR_PATHS_PATTERN})\/`, 'i').test(location.pathname || '')) return false;
    return getCreatorEntityKey(url) === getCreatorEntityKey(location.href);
  }

  function isCurrentUserEntity(url) {
    if (!/^\/uzivatel\//i.test(location.pathname || '')) return false;
    return getUserEntityKey(url) === getUserEntityKey(location.href);
  }

  function isCurrentReviewEntity(url) {
    if (!/^\/film\//i.test(location.pathname || '')) return false;
    if (!new RegExp(`\/(${REVIEWS_SEGMENTS_PATTERN})\/?$`, 'i').test(location.pathname || '')) return false;
    return getReviewEntityKey(url) === getReviewEntityKey(location.href);
  }

  function cloneWithout(selectorList, element) {
    if (!element) return null;
    const clone = element.cloneNode(true);
    selectorList.forEach((selector) => {
      clone.querySelectorAll(selector).forEach((node) => node.remove());
    });
    return normalizeText(clone.textContent);
  }

  function parseJsonLd(doc) {
    const scripts = Array.from(doc.querySelectorAll('script[type="application/ld+json"]'));

    for (const script of scripts) {
      try {
        const parsed = JSON.parse(script.textContent || 'null');
        if (parsed && !Array.isArray(parsed)) {
          return parsed;
        }
      } catch {
        // Ignore malformed embedded JSON-LD blocks.
      }
    }

    return null;
  }

  /**
   * Loads raw HTML for same-site and external hover previews.
   *
   * For external sites we prefer userscript requests because they bypass normal
   * page CORS limits. If that API is not available, we fall back to regular `fetch()`.
   */
  const CLOUDFLARE_CHALLENGE_CODE = 'cc-cloudflare-challenge';

  async function requestHtml(url) {
    const gmRequest = globalThis.GM_xmlhttpRequest || globalThis.GM?.xmlHttpRequest;

    if (typeof gmRequest === 'function') {
      try {
        return await new Promise((resolve, reject) => {
          gmRequest({
            method: 'GET',
            url,
            onload: (response) => {
              if (response?.status === 403 && /<title>\s*Just a moment/i.test(response.responseText || '')) {
                logActivity('hover', `Blocked by a Cloudflare challenge: ${new URL(url).hostname}`, 'warn');
                const error = new Error('Blocked by a Cloudflare challenge');
                error.code = CLOUDFLARE_CHALLENGE_CODE;
                reject(error);
                return;
              }

              if (response?.status >= 200 && response?.status < 400) {
                resolve(response.responseText || '');
                return;
              }

              reject(new Error(`Request failed with status ${response?.status || 'unknown'}`));
            },
            onerror: reject,
          });
        });
      } catch (err) {
        // A challenge page cannot be bypassed by a plain fetch() either, so surface it to the caller.
        if (err?.code === CLOUDFLARE_CHALLENGE_CODE) throw err;
        // Fall back to fetch when a userscript request is unavailable.
        logActivity('hover', `Userscript request failed, trying fetch: ${err?.message || 'error'} (${url})`, 'debug');
      }
    }

    const response = await fetch(url);
    if (!response.ok) {
      logActivity('hover', `Preview request failed: ${url} (HTTP ${response.status})`, 'warn');
      return null;
    }

    return response.text();
  }

  /**
   * Convenience wrapper around `requestHtml()` that returns a parsed HTML document.
   */
  async function requestHtmlDocument(url) {
    const html = await requestHtml(url);
    return html ? new DOMParser().parseFromString(html, 'text/html') : null;
  }

  /**
   * AniDB sits behind a Cloudflare challenge that userscript requests cannot pass.
   * Return a marker so the hover card can say so instead of silently not showing.
   */
  async function requestAniDbDocument(url, parse) {
    try {
      const documentNode = await requestHtmlDocument(url);
      return documentNode ? parse(documentNode) : null;
    } catch (err) {
      if (err?.code === CLOUDFLARE_CHALLENGE_CODE) return { blocked: true, url };
      throw err;
    }
  }

  function renderAniDbBlockedPreview() {
    return `
    <div class="cc-hover-preview-card is-anidb-blocked">
      <div class="cc-hover-preview-top">${renderLine('anidb.net', 'is-primary')}</div>
      <div class="cc-hover-preview-meta">${renderLine('Náhled není dostupný - AniDB vyžaduje ověření prohlížeče.', 'is-muted')}</div>
    </div>
  `;
  }

  function countCareerTitles(table) {
    return Array.from(table?.querySelectorAll('tr') || []).filter((row) => row.querySelector('td.name a.film-title-name'))
      .length;
  }

  function calculateAge(birthStr, deathStr) {
    const extractDate = (value) => {
      const match = String(value || '').match(/(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/);
      return match ? new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1])) : null;
    };

    const birthDate = extractDate(birthStr);
    if (!birthDate) return null;

    const endDate = extractDate(deathStr) || new Date();
    let age = endDate.getFullYear() - birthDate.getFullYear();
    if (
      endDate.getMonth() < birthDate.getMonth() ||
      (endDate.getMonth() === birthDate.getMonth() && endDate.getDate() < birthDate.getDate())
    ) {
      age--;
    }

    return age;
  }

  function renderImage(imageUrl, altText) {
    if (imageUrl) {
      return `<img class="cc-hover-preview-image" src="${escapeHtml(imageUrl)}" alt="${escapeHtml(altText || '')}" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${EMPTY_IMAGE_SRC}';this.classList.add('empty-image');" />`;
    }

    return `<img class="cc-hover-preview-image empty-image" src="${EMPTY_IMAGE_SRC}" alt="" referrerpolicy="no-referrer" />`;
  }

  function renderCardWithTop({ providerClass, topHtml = '', imageUrl, title, titleExtraHtml = '', metaHtml = '' }) {
    return `
    <div class="cc-hover-preview-card ${providerClass}">
      ${topHtml ? `<div class="cc-hover-preview-top">${topHtml}</div>` : ''}
      ${renderImage(imageUrl, title)}
      <div class="cc-hover-preview-title">
        <span>${escapeHtml(title)}</span>
        ${titleExtraHtml}
      </div>
      <div class="cc-hover-preview-meta" ${metaHtml ? '' : 'hidden'}>
        ${metaHtml}
      </div>
    </div>
  `;
  }

  function renderLine(text, className = '') {
    if (!text) return '';
    return `<div class="cc-hover-preview-line ${className}">${text}</div>`;
  }

  function renderLabelValue(label, value, className = '') {
    if (!value) return '';
    return renderLine(
      `<span class="cc-hover-preview-label-strong">${escapeHtml(label)}</span> ${escapeHtml(value)}`,
      className,
    );
  }

  function parseCreatorLinks(block, limit = Infinity) {
    return Array.from(block?.querySelectorAll('a') || [])
      .slice(0, limit)
      .map((link) => ({
        name: normalizeText(link.textContent),
        href: resolveAssetUrl(link.getAttribute('href')),
      }))
      .filter((person) => person.name && person.href);
  }

  function renderLinkedPeopleLine(label, people) {
    if (!Array.isArray(people) || people.length === 0) return '';

    const peopleHtml = people
      .map(
        (person) => `<a class="cc-hover-preview-link" href="${escapeHtml(person.href)}">${escapeHtml(person.name)}</a>`,
      )
      .join(', ');

    return renderLine(
      `<span class="cc-hover-preview-clamp-2"><span class="cc-hover-preview-label">${escapeHtml(label)}:</span> ${peopleHtml}</span>`,
    );
  }

  function getReviewExcerpt(text, maxLength = 320) {
    const normalized = normalizeText(text);
    if (!normalized) return '';
    if (normalized.length <= maxLength) return normalized;
    return `${normalized.slice(0, maxLength).replace(/[\s,.!?;:-]+$/u, '')}...`;
  }

  function getReviewRatingValue(article) {
    const rating = parseRatingFromStars(article?.querySelector('.star-rating .stars'));
    return Number.isFinite(rating) ? rating : null;
  }

  function renderReviewRating(rating) {
    if (!Number.isFinite(rating) || rating < 0) return '';
    if (rating === 0) return '<span class="cc-hover-preview-review-stars is-trash">odpad!</span>';

    const clampedRating = Math.max(0.5, Math.min(5, rating));
    const text = formatRatingStarsText(clampedRating, { withEmpty: true });
    const filled = text.replace(/☆/g, '');
    return `
    <span class="cc-hover-preview-review-stars" aria-label="${escapeHtml(String(clampedRating).replace('.', ','))} z 5 hvězdiček">
      <span class="is-filled">${filled}</span><span class="is-empty">${'☆'.repeat(text.length - filled.length)}</span>
    </span>
  `;
  }

  function sanitizeReviewContent(contentNode, baseHref) {
    if (!contentNode) return '';

    const clone = contentNode.cloneNode(true);
    const allowedTags = new Set([
      'A',
      'B',
      'BLOCKQUOTE',
      'BR',
      'DIV',
      'EM',
      'I',
      'LI',
      'OL',
      'P',
      'SPAN',
      'STRONG',
      'UL',
    ]);

    Array.from(clone.querySelectorAll('*'))
      .reverse()
      .forEach((node) => {
        const tagName = node.tagName;

        if (tagName === 'A') {
          const href = resolveUrlAgainst(node.getAttribute('href'), baseHref);
          if (!href) {
            node.replaceWith(...node.childNodes);
            return;
          }

          Array.from(node.attributes).forEach((attribute) => node.removeAttribute(attribute.name));
          node.setAttribute('href', href);
          node.className = 'cc-hover-preview-link';
          return;
        }

        if (allowedTags.has(tagName)) {
          Array.from(node.attributes).forEach((attribute) => node.removeAttribute(attribute.name));
          return;
        }

        node.replaceWith(...node.childNodes);
      });

    return clone.innerHTML.trim();
  }

  function parseCreatorPreviewDocument(doc) {
    const name = normalizeText(doc.querySelector('h1')?.textContent) || 'Tvůrce';
    const imageElement = doc.querySelector('.creator-profile figure img, .creator-profile-header figure img');
    let imageUrl = resolveAssetUrl(imageElement?.getAttribute('src'));

    if (imageUrl && (imageUrl.startsWith('data:image') || imageElement?.classList.contains('empty-image'))) {
      imageUrl = null;
    }

    const flagUrl = resolveAssetUrl(doc.querySelector('.creator-profile-details img.flag')?.getAttribute('src'));
    const details = Array.from(doc.querySelectorAll('.creator-profile-details p'));
    const birthElement = details.find((item) => /nar\.|born|naroden/i.test(item.textContent));
    const deathElement = details.find((item) => /zem\.|zom\.|died/i.test(item.textContent));
    const birthText = cloneWithout(['.info-place', '.info'], birthElement);
    const deathText = cloneWithout(['.info-place', '.info'], deathElement);

    const footer = doc.querySelector('.creator-profile-footer');
    const movieLink = footer?.querySelector('a.item-movie');
    const copyrightText = normalizeText(footer?.querySelector('.item-text')?.textContent);
    const fanclubCount = normalizeText(
      doc.querySelector('#snippet--fanclubCountDesktop, #snippet--fanclubCountMobile')?.textContent,
    ).replace(/[()]/g, '');
    const careerTables = Array.from(doc.querySelectorAll('.updated-box-table'));
    const moviesTable = careerTables.find(
      (table) => normalizeText(table.querySelector('thead th')?.textContent).toLowerCase() === 'filmy',
    );
    const seriesTable = careerTables.find(
      (table) => normalizeText(table.querySelector('thead th')?.textContent).toLowerCase() === 'seriály',
    );

    let photoSource = null;
    let photoType = null;

    if (movieLink) {
      photoSource = normalizeText(`${movieLink.textContent} ${movieLink.nextElementSibling?.textContent || ''}`);
      photoType = 'movie';
    } else if (copyrightText) {
      photoSource = copyrightText.replace(/^(?:photo|foto|copyright|\(c\)|©|:|-|\s)+/gi, '').trim();
      photoType = 'copyright';
    }

    return {
      name,
      imageUrl,
      flagUrl,
      birthText,
      deathText,
      photoSource,
      photoType,
      photoSourceHref: resolveAssetUrl(movieLink?.getAttribute('href')),
      fanclubCount,
      movieCount: countCareerTitles(moviesTable),
      seriesCount: countCareerTitles(seriesTable),
    };
  }

  /**
   * ČSFD prints recent review dates as "dnes 13:51" / "včera 22:35". The preview may be cached
   * for hours, so turn those into a real date; absolute dates are kept (date part only).
   * Uses the browser's local date, so it can be off by one near midnight for users outside Prague.
   */
  function normalizeReviewDate(text, now = new Date()) {
    const value = normalizeText(text);
    const formatDate = (date) =>
      `${String(date.getDate()).padStart(2, '0')}.${String(date.getMonth() + 1).padStart(2, '0')}.${date.getFullYear()}`;

    if (/^dnes(?:\s|$)/i.test(value)) return formatDate(now);
    if (/^včera(?:\s|$)/i.test(value)) return formatDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));

    return value.match(/\d{1,2}\.\s*\d{1,2}\.\s*\d{4}/)?.[0].replace(/\s+/g, '') || '';
  }

  // Bump when the parsed user data changes, so previews cached by an older parser are fetched again.
  const USER_PREVIEW_PARSER_VERSION = 2;

  function parseUserPreviewDocument(doc) {
    const profile = doc.querySelector('.user-profile');
    if (!profile) return null;

    const imageUrl = resolveAssetUrl(
      profile.querySelector('.user-profile-header figure img, .user-profile-header img')?.src,
    );
    const name = normalizeText(profile.querySelector('.user-profile-header h1')?.textContent) || 'Uživatel';
    const contentParagraph = profile.querySelector('.user-profile-content p');
    const realName = normalizeText(contentParagraph?.querySelector('strong')?.textContent);

    const stats = Array.from(profile.querySelectorAll('.fans-box-mobile-count p'))
      .map((item) => ({
        label: normalizeText(
          Array.from(item.childNodes)
            .filter((node) => node.nodeType === Node.TEXT_NODE)
            .map((node) => node.textContent)
            .join(' '),
        ),
        value: normalizeText(item.querySelector('strong')?.textContent),
      }))
      .filter((item) => item.label || item.value);

    const fans = stats.find((item) => /^fanoušk/i.test(item.label));
    const points = stats.find((item) => /^bod/i.test(item.label));

    const footer = profile.querySelector('.user-profile-footer');
    const memberSince = normalizeText(
      Array.from(footer?.childNodes || [])
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent)
        .join(' '),
    );
    const lastLogin = normalizeText(footer?.querySelector('.p-last-login')?.textContent);
    // The owner's reviews are the `data-film-review` articles in the main "Recenze" box. Other `article`
    // elements on the page (favourites activity, site-wide boxes) belong to other people.
    const lastReviewDate = normalizeReviewDate(
      doc
        .querySelector('article [data-film-review]')
        ?.closest('article')
        ?.querySelector('.article-header-date-content .info')?.textContent,
    );
    const reviewCount = normalizeText(
      Array.from(doc.querySelectorAll('.updated-box-header h2, .box-header h2'))
        .find((heading) => matchesCsfdTextVariant('reviewHeading', normalizeText(heading.textContent)))
        ?.querySelector('.count')?.textContent,
    ).replace(/[()]/g, '');

    return {
      name,
      imageUrl,
      realName,
      fans,
      points,
      memberSince,
      lastLogin,
      lastReviewDate,
      parserVersion: USER_PREVIEW_PARSER_VERSION,
      reviewCount,
    };
  }

  function parseFilmPreviewDocument(doc) {
    const locale = getDocumentCsfdLocale(doc);
    const schemaData = parseJsonLd(doc);
    const title = normalizeText(doc.querySelector('h1')?.textContent) || 'Film';
    const imageUrl =
      resolveAssetUrl(doc.querySelector('.film-posters img, #poster img')?.getAttribute('src')) ||
      resolveAssetUrl(schemaData?.image);
    const rating = normalizeText(doc.querySelector('.film-rating-average')?.textContent);
    const genres = getDottedText(doc.querySelector('.genres'));
    const origin = getDottedText(doc.querySelector('.origin'));
    const ratingCount = schemaData?.aggregateRating?.ratingCount || null;
    const reviewCount = schemaData?.aggregateRating?.reviewCount || null;
    const actorsBlock = findCreatorBlockByRole(doc, 'actors');
    const actors = parseCreatorLinks(actorsBlock, 18);
    const directedByBlock = findCreatorBlockByRole(doc, 'directors');
    const directors = parseCreatorLinks(directedByBlock, 18);

    return {
      title,
      imageUrl,
      rating,
      ratingCount,
      reviewCount,
      genres,
      origin,
      actors,
      directors,
      locale,
      parserVersion: FILM_PREVIEW_PARSER_VERSION,
      ...parseFilmSections(doc),
      posters: imageUrl ? [{ imageUrl, label: title }] : [],
    };
  }

  /**
   * Reads the main content of a film review, along with some basic metadata about the review and its author.
   */
  function parseReviewPreviewDocument(doc, reviewUrl = location.href) {
    const normalizedUrl = createUrl(reviewUrl);
    const reviewId = normalizedUrl?.searchParams.get('review') || '';
    const articleId = /^\d+$/.test(reviewId) ? `review-${reviewId}` : '';
    const article =
      (articleId ? doc.getElementById(articleId) : null) ||
      doc.querySelector(`.tabs-review-content[data-highlight="${articleId}"] article[data-film-review]`) ||
      doc.querySelector('article[data-film-review].highlight') ||
      doc.querySelector('article[data-film-review]');

    if (!article) return null;

    const authorLink = article.querySelector(
      'h3.user-title a.user-title-name, .article-header-review-name .user-title-name',
    );
    const authorName = normalizeText(authorLink?.textContent) || 'Uživatel';
    const authorUrl = resolveAssetUrl(authorLink?.getAttribute('href'));
    const titleDateText = normalizeText(article.querySelector('[title*="Vloženo v "]')?.getAttribute('title')).replace(
      /^.*Vloženo v\s*/i,
      '',
    );
    const dateText = normalizeText(
      article.querySelector(
        '.review-date time, .review-date, .comment-date time, .comment-date, .header-right-info .info time, .header-right-info time',
      )?.textContent || titleDateText,
    ).replace(/^\((.*)\)$/, '$1');
    const reviewContentNode = article.querySelector(
      '[data-film-review-content], .article-review .comment, .comment[data-film-review-content]',
    );
    const reviewText = normalizeText(reviewContentNode?.textContent);
    const filmTitle = normalizeText(doc.querySelector('h1')?.textContent) || 'Recenze';
    const filmUrl = normalizeFilmUrl(reviewUrl);

    return {
      filmTitle,
      filmUrl,
      authorName,
      authorUrl,
      reviewId,
      dateText,
      rating: getReviewRatingValue(article),
      excerptText: getReviewExcerpt(reviewText),
      previewReviewHtml: sanitizeReviewContent(reviewContentNode, normalizedUrl?.href || reviewUrl),
      fullReviewHtml: sanitizeReviewContent(reviewContentNode, normalizedUrl?.href || reviewUrl),
    };
  }

  function parseFilmPosterGalleryDocument(doc) {
    return Array.from(doc.querySelectorAll('.gallery-item .box.box-media.poster'))
      .map((item) => {
        const bestLink = item.querySelector('.cc-gallery-size-links a[href]');
        const imageUrl = resolveAssetUrl(
          bestLink?.getAttribute('href') || item.querySelector('picture img')?.getAttribute('src'),
        );
        const label = normalizeText(item.querySelector('.figcaption-poster-title h3')?.textContent);
        return imageUrl ? { imageUrl, label } : null;
      })
      .filter(Boolean);
  }

  /**
   * Reads the minimum data needed for a MAL character hover card.
   *
   * Current v1 behavior is intentionally simple: title + portrait image.
   */
  function parseMyAnimeListCharacterPreviewDocument(doc) {
    const imageUrl =
      resolveAssetUrl(doc.querySelector('meta[property="og:image"]')?.getAttribute('content')) ||
      resolveAssetUrl(
        doc.querySelector('#content img.portrait-225x350, #content a[href*="/pics"] img')?.getAttribute('src'),
      ) ||
      resolveAssetUrl(
        doc.querySelector('#content img.portrait-225x350, #content a[href*="/pics"] img')?.getAttribute('data-src'),
      );
    const title =
      normalizeText(doc.querySelector('meta[property="og:title"]')?.getAttribute('content')) ||
      normalizeText(doc.querySelector('#content h1, #content h2')?.textContent) ||
      normalizeText(doc.querySelector('#content img[alt]')?.getAttribute('alt')) ||
      'Character';

    const animeographyTable = doc.querySelector('#content .character-anime + table');
    const animeography = Array.from(animeographyTable?.querySelectorAll('tr') || [])
      .map((row) => {
        const link = Array.from(row.querySelectorAll('a[href*="/anime/"]')).find((candidate) =>
          normalizeText(candidate.textContent),
        );
        const name = normalizeText(link?.textContent);
        const href = link?.href || resolveUrlAgainst(link?.getAttribute('href'), 'https://myanimelist.net');
        const role = normalizeText(row.querySelector('small')?.textContent);

        return name && href ? { name, href, role } : null;
      })
      .filter(Boolean)
      .slice(0, 5);

    return { title, imageUrl, animeography };
  }

  /**
   * Reads the main poster and a few compact stats for a MAL anime hover card.
   */
  function parseMyAnimeListAnimePreviewDocument(doc) {
    const imageUrl =
      resolveAssetUrl(doc.querySelector('meta[property="og:image"]')?.getAttribute('content')) ||
      resolveAssetUrl(doc.querySelector('#content td img[itemprop="image"], #content td img')?.getAttribute('src')) ||
      resolveAssetUrl(doc.querySelector('#content td img[itemprop="image"], #content td img')?.getAttribute('data-src'));
    const title =
      normalizeText(doc.querySelector('meta[property="og:title"]')?.getAttribute('content')) ||
      normalizeText(doc.querySelector('#content h1, #content h2')?.textContent) ||
      normalizeText(doc.querySelector('#content img[itemprop="image"]')?.getAttribute('alt')) ||
      'Anime';
    const score =
      normalizeText(doc.querySelector('.score-label')?.textContent) ||
      normalizeText(doc.querySelector('[itemprop="ratingValue"]')?.textContent);
    const scoreCount =
      normalizeText(doc.querySelector('[itemprop="ratingCount"]')?.getAttribute('content')) ||
      normalizeText(doc.querySelector('.score[data-user]')?.getAttribute('data-user')).replace(/\s*users?$/i, '');

    const infoRows = Array.from(doc.querySelectorAll('#content .leftside .spaceit_pad'));
    const getInfoValue = (label) => {
      const row = infoRows.find(
        (item) => normalizeText(item.querySelector('.dark_text')?.textContent).replace(/:$/, '') === label,
      );
      if (!row) return '';

      const clone = row.cloneNode(true);
      clone.querySelectorAll('.dark_text').forEach((node) => node.remove());
      return normalizeText(clone.textContent).replace(/^:\s*/, '');
    };

    return {
      title,
      imageUrl,
      score,
      scoreCount,
      episodes: getInfoValue('Episodes'),
      type: getInfoValue('Type'),
      aired: getInfoValue('Aired'),
    };
  }

  /**
   * Reads the minimum data needed for an AniDB character hover card.
   *
   * We prefer `og:image` when present because it is usually the most stable image source.
   */
  function parseAniDbCharacterPreviewDocument(doc) {
    const imageUrl =
      resolveAssetUrl(doc.querySelector('meta[property="og:image"]')?.getAttribute('content')) ||
      resolveAssetUrl(
        doc
          .querySelector('.g_section.info picture img[itemprop="image"], .g_section.info picture img')
          ?.getAttribute('src'),
      );
    const title =
      normalizeText(doc.querySelector('.mainname [itemprop="name"]')?.textContent) ||
      normalizeText(doc.querySelector('h1')?.textContent).replace(/^Character:\s*/i, '') ||
      normalizeText(doc.querySelector('img[itemprop="image"]')?.getAttribute('alt')) ||
      'Character';
    const relatedAnime = Array.from(
      doc.querySelectorAll(
        '#tab_main_2_1_pane table.animelist tbody tr, .pane.anime_appearance table.animelist tbody tr',
      ),
    )
      .map((row) => {
        const link = row.querySelector('td.name.anime a[href^="/anime/"]');
        const name = normalizeText(link?.textContent);
        const href = resolveUrlAgainst(link?.getAttribute('href'), 'https://anidb.net');
        const rating = normalizeText(row.querySelector('td.rating')?.childNodes?.[0]?.textContent);

        return name && href
          ? {
              name,
              href,
              rating,
            }
          : null;
      })
      .filter(Boolean)
      .slice(0, 4);

    return { title, imageUrl, relatedAnime };
  }

  /**
   * Reads the minimum data needed for an AniDB anime hover card.
   *
   * Current v1 shows poster, title, rating and a short year/type summary.
   */
  function parseAniDbAnimePreviewDocument(doc) {
    const imageUrl =
      resolveAssetUrl(doc.querySelector('meta[property="og:image"]')?.getAttribute('content')) ||
      resolveAssetUrl(
        doc
          .querySelector('.g_section.info picture img[itemprop="image"], .g_section.info picture img')
          ?.getAttribute('src'),
      );
    const title =
      normalizeText(doc.querySelector('.romaji [itemprop="name"]')?.textContent) ||
      normalizeText(doc.querySelector('h1')?.textContent).replace(/^Anime:\s*/i, '') ||
      normalizeText(doc.querySelector('img[itemprop="image"]')?.getAttribute('alt')) ||
      'Anime';
    const type = normalizeText(doc.querySelector('tr.type td.value')?.textContent).replace(/\s+/g, ' ');
    const year = normalizeText(doc.querySelector('tr.year td.value')?.textContent).replace(/\s+/g, ' ');
    const rating = normalizeText(doc.querySelector('tr.rating .value .value, tr.rating td.value .value')?.textContent);

    return {
      title,
      imageUrl,
      rating,
      type,
      year,
    };
  }

  function getFilmPosterGalleryUrl(url) {
    const parsed = createUrl(url);
    const match = parsed?.pathname.match(/^\/film\/(\d+(?:-[^/]+)?)(?:\/(\d+(?:-[^/]+)?))?(?=\/|$)/i);
    if (!parsed || !match) return null;

    parsed.search = '';
    parsed.hash = '';
    parsed.pathname = `/film/${match[1]}/${match[2] ? `${match[2]}/` : ''}galerie/plakaty/`;
    return parsed.toString();
  }

  async function fetchFilmPosterGallery(url) {
    const galleryUrl = getFilmPosterGalleryUrl(url);
    if (!galleryUrl) return [];

    try {
      const galleryResponse = await fetch(galleryUrl);
      if (!galleryResponse.ok) return [];

      const galleryHtml = await galleryResponse.text();
      const galleryDocument = new DOMParser().parseFromString(galleryHtml, 'text/html');
      return parseFilmPosterGalleryDocument(galleryDocument);
    } catch {
      return [];
    }
  }

  function renderCreatorPreview(data) {
    const age = calculateAge(data.birthText, data.deathText);

    let lifeHtml = '';
    const birthDate = data.birthText?.match(/(\d{1,2}\.\s*\d{1,2}\.\s*\d{4}|\d{4})/)?.[1]?.replace(/\s/g, '');
    const deathDate = data.deathText?.match(/(\d{1,2}\.\s*\d{1,2}\.\s*\d{4}|\d{4})/)?.[1]?.replace(/\s/g, '');

    if (data.deathText && birthDate) {
      lifeHtml = [
        renderLine(`nar. ${escapeHtml(birthDate)} → ${escapeHtml(deathDate || '?')}`, 'is-primary is-center'),
        age ? renderLine(`(${escapeHtml(String(age))} let)`, 'is-center') : '',
      ].join('');
    } else if (data.birthText) {
      lifeHtml = renderLine(
        `${escapeHtml(data.birthText)}${!data.deathText && age ? ` <span class="cc-hover-preview-inline-note">(${escapeHtml(String(age))} let)</span>` : ''}`,
        'is-primary',
      );
    }

    const photoHtml = data.photoSource
      ? renderLine(
          data.photoType === 'movie' && data.photoSourceHref
            ? `<a class="cc-hover-preview-link cc-hover-preview-photo-source" href="${escapeHtml(data.photoSourceHref)}">${escapeHtml(data.photoSource)}</a>`
            : `<span class="cc-hover-preview-photo-source">${escapeHtml(data.photoSource)}</span>`,
          `is-photo ${data.photoType === 'movie' ? 'is-movie' : 'is-copyright'}`,
        )
      : '';

    const topHtml =
      data.movieCount || data.seriesCount
        ? `
      <div class="cc-hover-preview-stats">
        <div class="cc-hover-preview-stat is-primary">
          <span class="cc-hover-preview-stat-value">${escapeHtml(formatCount(data.movieCount || '0'))}</span>
          <span class="cc-hover-preview-stat-label">filmů</span>
        </div>
        <div class="cc-hover-preview-stat is-secondary">
          <span class="cc-hover-preview-stat-value">${escapeHtml(formatCount(data.seriesCount || '0'))}</span>
          <span class="cc-hover-preview-stat-label">seriálů</span>
        </div>
      </div>
    `
        : data.fanclubCount
          ? `
      <div class="cc-hover-preview-stats">
        <div class="cc-hover-preview-stat is-primary is-wide">
          <span class="cc-hover-preview-stat-value">${escapeHtml(formatCount(data.fanclubCount))}</span>
          <span class="cc-hover-preview-stat-label">fanoušků</span>
        </div>
      </div>
    `
          : '';

    return renderCardWithTop({
      providerClass: 'is-creator',
      topHtml,
      imageUrl: data.imageUrl,
      title: data.name,
      titleExtraHtml: data.flagUrl
        ? `<img class="cc-hover-preview-title-flag" src="${escapeHtml(data.flagUrl)}" alt="" />`
        : '',
      metaHtml: `${lifeHtml}${photoHtml}`,
    });
  }

  function renderUserPreview(data) {
    const topHtml =
      data.points?.value || data.fans?.value
        ? `
      <div class="cc-hover-preview-stats">
        <div class="cc-hover-preview-stat is-primary">
          <span class="cc-hover-preview-stat-value">${escapeHtml(formatCount(data.points?.value || '0'))}</span>
          <span class="cc-hover-preview-stat-label">bodů</span>
        </div>
        <div class="cc-hover-preview-stat is-secondary">
          <span class="cc-hover-preview-stat-value">${escapeHtml(formatCount(data.fans?.value || '0'))}</span>
          <span class="cc-hover-preview-stat-label">fanoušků</span>
        </div>
      </div>
    `
        : '';

    const lines = [
      data.realName ? renderLine(escapeHtml(data.realName), 'is-strong') : '',
      data.lastLogin
        ? renderLabelValue('Viděn', data.lastLogin.replace(/^Poslední\s+přihlášení\s*/i, ''), 'is-muted')
        : '',
      data.lastLogin && (data.memberSince || data.reviewCount || data.lastReviewDate)
        ? '<div class="cc-hover-preview-divider is-subtle"></div>'
        : '',
      data.memberSince
        ? renderLabelValue('Na ČSFD od', data.memberSince.replace(/^Na\s+ČSFD\s+od\s*/i, ''), 'is-muted')
        : '',
      data.reviewCount ? renderLabelValue('Recenzí', formatCount(data.reviewCount), 'is-muted') : '',
      data.lastReviewDate ? renderLabelValue('Poslední recenze', data.lastReviewDate, 'is-muted') : '',
    ].join('');

    return renderCardWithTop({
      providerClass: 'is-user',
      topHtml,
      imageUrl: data.imageUrl,
      title: data.name,
      metaHtml: lines,
    });
  }

  function renderFilmPreview(data) {
    const directorsLine = renderLinkedPeopleLine(getCsfdCreatorRoleLabel('directors', data.locale), data.directors);
    const actorsLine = renderLinkedPeopleLine(getCsfdCreatorRoleLabel('actors', data.locale), data.actors);

    const topHtml = [
      data.rating || data.ratingCount
        ? renderLine(
            [
              data.rating ? escapeHtml(data.rating) : '',
              data.ratingCount
                ? `<span class="cc-hover-preview-inline-note">(${escapeHtml(formatCount(data.ratingCount))})</span>`
                : '',
            ]
              .filter(Boolean)
              .join(' '),
            'is-rating',
          )
        : '',
      data.reviewCount ? renderLine(`${escapeHtml(formatCount(data.reviewCount))} recenzí`, 'is-muted is-center') : '',
    ].join('');

    const lines = [
      data.genres ? renderLine(escapeHtml(data.genres), 'is-primary') : '',
      data.origin ? renderLine(escapeHtml(data.origin), 'is-muted') : '',
      renderEpisodesLine(data),
      directorsLine || actorsLine ? '<div class="cc-hover-preview-divider"></div>' : '',
      directorsLine,
      actorsLine,
      renderQuickLinks(data.quickLinks),
    ].join('');

    return renderCardWithTop({
      providerClass: 'is-film',
      topHtml,
      imageUrl: data.posters?.[0]?.imageUrl || data.imageUrl,
      title: data.title,
      titleExtraHtml:
        Array.isArray(data.posters) && data.posters.length > 1
          ? `
          <button type="button" class="cc-hover-preview-poster-nav is-prev" data-cc-hover-poster-dir="-1" aria-label="Předchozí plakát"><i class="icon icon-arrow-left"></i></button>
          <span class="cc-hover-preview-poster-index">1/${escapeHtml(String(data.posters.length))}</span>
          <button type="button" class="cc-hover-preview-poster-nav is-next" data-cc-hover-poster-dir="1" aria-label="Další plakát"><i class="icon icon-arrow-right"></i></button>
        `
          : '',
      metaHtml: lines,
    });
  }

  function renderReviewPreview(data) {
    const authorHtml = data.authorUrl
      ? `<a class="cc-hover-preview-link" href="${escapeHtml(data.authorUrl)}">${escapeHtml(data.authorName)}</a>`
      : escapeHtml(data.authorName || 'Uživatel');
    const isDeferred = Boolean(data.deferredLoaded);
    const bodyHtml = isDeferred
      ? data.fullReviewHtml || data.previewReviewHtml || escapeHtml(data.excerptText || '')
      : data.previewReviewHtml || data.fullReviewHtml || escapeHtml(data.excerptText || '');
    const bodyClassName = isDeferred ? 'is-full' : 'is-compact';

    return `
    <div class="cc-hover-preview-card is-review ${isDeferred ? 'is-expanded' : ''}">
      <div class="cc-hover-preview-title">
        ${data.filmUrl ? `<a class="cc-hover-preview-link" href="${escapeHtml(data.filmUrl)}">${escapeHtml(data.filmTitle || 'Recenze')}</a>` : `<span>${escapeHtml(data.filmTitle || 'Recenze')}</span>`}
      </div>
      <div class="cc-hover-preview-meta">
        <div class="cc-hover-preview-review-header">
          <div class="cc-hover-preview-review-author-wrap">
            <span class="cc-hover-preview-line is-primary">${authorHtml}</span>
            ${renderReviewRating(data.rating)}
          </div>
          ${data.dateText ? `<span class="cc-hover-preview-line is-muted cc-hover-preview-review-date">${escapeHtml(data.dateText)}</span>` : ''}
        </div>
        <div class="cc-hover-preview-divider"></div>
        <div class="cc-hover-preview-review-body ${bodyClassName}">${bodyHtml}</div>
        ${!isDeferred && data.fullReviewHtml ? renderLine('Celá recenze po připnutí', 'is-muted is-small is-center') : ''}
      </div>
    </div>
  `;
  }

  function renderMyAnimeListCharacterPreview(data) {
    const animeographyHtml = Array.isArray(data.animeography)
      ? data.animeography
          .map((item) =>
            renderLine(
              `<a class="cc-hover-preview-link" href="${escapeHtml(item.href)}">${escapeHtml(item.name)}</a>${item.role ? ` <span class="cc-hover-preview-inline-note">(${escapeHtml(item.role)})</span>` : ''}`,
              'is-muted',
            ),
          )
          .join('')
      : '';

    return renderCardWithTop({
      providerClass: 'is-external-character is-myanimelist-character',
      topHtml: `
      <div class="cc-hover-preview-stats">
        <div class="cc-hover-preview-stat is-primary is-wide">
          <span class="cc-hover-preview-stat-label">myanimelist.net</span>
        </div>
      </div>
    `,
      imageUrl: data.imageUrl,
      title: data.title || 'Character',
      metaHtml: animeographyHtml ? `<div class="cc-hover-preview-divider"></div>${animeographyHtml}` : '',
    });
  }

  function renderAniDbCharacterPreview(data) {
    if (data.blocked) return renderAniDbBlockedPreview();
    const relatedAnimeHtml = Array.isArray(data.relatedAnime)
      ? data.relatedAnime
          .map((item) => {
            const ratingSuffix = item.rating ? ` - ${escapeHtml(item.rating)}/10` : '';
            return renderLine(
              `<a class="cc-hover-preview-link" href="${escapeHtml(item.href)}">${escapeHtml(item.name)}</a>${ratingSuffix}`,
              'is-muted',
            );
          })
          .join('')
      : '';

    return renderCardWithTop({
      providerClass: 'is-external-character is-anidb-character',
      topHtml: `
      <div class="cc-hover-preview-stats">
        <div class="cc-hover-preview-stat is-primary is-wide">
          <span class="cc-hover-preview-stat-label">anidb.net</span>
        </div>
      </div>
    `,
      imageUrl: data.imageUrl,
      title: data.title || 'Character',
      metaHtml: relatedAnimeHtml ? `<div class="cc-hover-preview-divider"></div>${relatedAnimeHtml}` : '',
    });
  }

  function renderAniDbAnimePreview(data) {
    if (data.blocked) return renderAniDbBlockedPreview();
    const topHtml = data.rating ? renderLine(`${escapeHtml(data.rating)}/10`, 'is-rating') : '';
    const metaHtml = [
      data.year ? renderLine(escapeHtml(data.year), 'is-muted') : '',
      data.type ? renderLine(escapeHtml(data.type), 'is-primary') : '',
    ].join('');

    return renderCardWithTop({
      providerClass: 'is-external-anime is-anidb-anime',
      topHtml,
      imageUrl: data.imageUrl,
      title: data.title || 'Anime',
      metaHtml,
    });
  }

  function renderMyAnimeListAnimePreview(data) {
    const topHtml = data.score
      ? renderLine(
          [
            `${escapeHtml(data.score)}/10`,
            data.scoreCount
              ? `<span class="cc-hover-preview-inline-note">(${escapeHtml(formatCount(data.scoreCount))})</span>`
              : '',
          ]
            .filter(Boolean)
            .join(' '),
          'is-rating',
        )
      : '';
    const metaHtml = [
      data.episodes ? renderLabelValue('Episodes', data.episodes, 'is-muted') : '',
      data.type ? renderLabelValue('Type', data.type, 'is-primary') : '',
      data.aired ? renderLabelValue('Aired', data.aired, 'is-muted') : '',
    ].join('');

    return renderCardWithTop({
      providerClass: 'is-external-anime is-myanimelist-anime',
      topHtml,
      imageUrl: data.imageUrl,
      title: data.title || 'Anime',
      metaHtml,
    });
  }

  const EXTERNAL_HOVER_PREVIEW_SETTINGS = {
    settingsId: 'cc-hover-preview-external',
    settingsLabel: 'Náhledy externích odkazů',
    settingsInfoIcon: {
      url: 'https://i.imgur.com/wsMMjOo.png',
      text: 'Zobrazí náhledy externích odkazů. Aktuálně podporuje:\n - 🟢 AniDB a MyAnimeList\n - 🔴 Wiki, Steam\nPřipnutí: CTRL nebo špendlík v rohu.\n\n👉 Klikni pro ukázku',
    },
  };

  const HOVER_PREVIEW_PROVIDERS = [
    // =====================================
    // Internal providers for CSFD entities
    // =====================================
    {
      id: 'creator',
      storageKey: HOVER_PREVIEW_CREATOR_ENABLED_KEY,
      settingsId: 'cc-hover-preview-creators',
      settingsLabel: 'Náhledy ČSFD tvůrců',
      settingsInfoIcon: {
        url: 'https://i.imgur.com/oX5vYjZ.png',
        text: 'Zobrazí fotku a základní informace o herci nebo tvůrci.\nPřipnutí: CTRL nebo špendlík v rohu.\n\n👉 Klikni pro ukázku',
      },
      matches(anchor) {
        const url = createUrl(anchor.getAttribute('href') || anchor.href || '');
        return Boolean(
          url &&
          !url.search &&
          !url.hash &&
          !isCurrentCreatorEntity(url) &&
          new RegExp(
            String.raw`^\/(${CREATOR_PATHS_PATTERN})\/\d+-[^/]+(?:\/(?:${OVERVIEW_SEGMENTS_PATTERN}))?\/?$`,
            'i',
          ).test(url.pathname || ''),
        );
      },
      normalizeUrl: normalizeCreatorUrl,
      getEntityKey: getCreatorEntityKey,
      parseDocument: parseCreatorPreviewDocument,
      render: renderCreatorPreview,
    },
    {
      id: 'user',
      storageKey: HOVER_PREVIEW_USER_ENABLED_KEY,
      settingsId: 'cc-hover-preview-users',
      settingsLabel: 'Náhledy ČSFD uživatelů',
      settingsInfoIcon: {
        url: 'https://i.imgur.com/jg6bUCM.png',
        text: 'Zobrazí avatar a stručné informace o uživateli ČSFD.\nPřipnutí: CTRL nebo špendlík v rohu.\n\n👉 Klikni pro ukázku',
      },
      matches(anchor) {
        if (isUserLinkInsideAccountDropdown(anchor) || isHeaderProfileLink(anchor)) {
          return false;
        }

        const url = createUrl(anchor.getAttribute('href') || anchor.href || '');
        return Boolean(
          url &&
          !url.search &&
          !url.hash &&
          !isCurrentUserEntity(url) &&
          new RegExp(
            String.raw`^\/uzivatel\/\d+-[^/]+(?:\/(?:${USER_PROFILE_SUBPATHS_PATTERN})|\/oblibene(?:\/[^/]+)*)?\/?$`,
            'i',
          ).test(url.pathname || ''),
        );
      },
      normalizeUrl: normalizeUserUrl,
      getEntityKey: getUserEntityKey,
      isCacheCurrent: (data) => data?.parserVersion === USER_PREVIEW_PARSER_VERSION,
      async fetchData({ url }) {
        const response = await fetch(getUserReviewsUrl(url) || url);
        if (!response.ok) return null;

        const html = await response.text();
        const documentNode = new DOMParser().parseFromString(html, 'text/html');
        return parseUserPreviewDocument(documentNode);
      },
      parseDocument: parseUserPreviewDocument,
      render: renderUserPreview,
    },
    {
      id: 'review',
      storageKey: HOVER_PREVIEW_REVIEW_ENABLED_KEY,
      settingsId: 'cc-hover-preview-reviews',
      settingsLabel: 'Náhledy ČSFD recenzí',
      settingsInfoIcon: {
        url: 'https://raw.githubusercontent.com/SonGokussj4/greasyfork-scripts/refs/heads/master/images/changelog/0.9.1-nahledy-recenze.png',
        text: 'Zobrazí autora, hodnocení, datum a ukázku z konkrétní recenze ČSFD. Připnutí (CTRL nebo špendlík) rozbalí celou recenzi.\n\n👉 Klikni pro ukázku',
      },
      matches(anchor) {
        // The whole review stands beside its film there; the link gets the preview of the film instead.
        if (isOnFavoritesActivityPage()) return false;
        const url = createUrl(anchor.getAttribute('href') || anchor.href || '');
        return Boolean(
          url &&
          /^\/film\//i.test(url.pathname || '') &&
          new RegExp(`\/(${REVIEWS_SEGMENTS_PATTERN})\/?$`, 'i').test(url.pathname || '') &&
          /^\d+$/.test(url.searchParams.get('review') || '') &&
          !isCurrentReviewEntity(url),
        );
      },
      normalizeUrl: normalizeReviewUrl,
      getEntityKey: getReviewEntityKey,
      async fetchData({ url }) {
        const response = await fetch(url);
        if (!response.ok) return null;

        const html = await response.text();
        const detailDocument = new DOMParser().parseFromString(html, 'text/html');
        return parseReviewPreviewDocument(detailDocument, url);
      },
      async loadDeferredData({ data }) {
        return data;
      },
      parseDocument: parseReviewPreviewDocument,
      render: renderReviewPreview,
    },
    {
      id: 'film',
      storageKey: HOVER_PREVIEW_FILM_ENABLED_KEY,
      settingsId: 'cc-hover-preview-films',
      settingsLabel: 'Náhledy ČSFD filmů / seriálů / epizod',
      settingsInfoIcon: {
        url: 'https://i.imgur.com/aejN8f7.png',
        text: 'Zobrazí plakát a stručné informace o filmu, seriálu nebo epizodě.\nPřipnutí: CTRL nebo špendlík v rohu.\n\n👉 Klikni pro ukázku',
      },
      matches(anchor) {
        const url = createUrl(anchor.getAttribute('href') || anchor.href || '');
        return Boolean(url && /^\/film\//i.test(url.pathname || '') && !isCurrentFilmEntity(url));
      },
      normalizeUrl: normalizeFilmUrl,
      getEntityKey: getFilmEntityKey,
      isCacheCurrent: (data) => data?.parserVersion === FILM_PREVIEW_PARSER_VERSION,
      async fetchData({ url }) {
        const response = await fetch(url);
        if (!response.ok) return null;

        const html = await response.text();
        const detailDocument = new DOMParser().parseFromString(html, 'text/html');
        return parseFilmPreviewDocument(detailDocument);
      },
      async loadDeferredData({ url, data }) {
        if (!data || (Array.isArray(data.posters) && data.posters.length > 1)) {
          return data;
        }

        const posters = await fetchFilmPosterGallery(url);
        if (posters.length === 0) return data;

        return {
          ...data,
          posters,
        };
      },
      parseDocument: parseFilmPreviewDocument,
      render: renderFilmPreview,
    },
    {
      id: 'myanimelist-character',
      storageKey: HOVER_PREVIEW_EXTERNAL_ENABLED_KEY,
      ...EXTERNAL_HOVER_PREVIEW_SETTINGS,
      matches(anchor) {
        const url = createUrl(anchor.getAttribute('href') || anchor.href || '');
        return Boolean(
          url &&
          /^([^.]+\.)?myanimelist\.net$/i.test(url.hostname || '') &&
          /^\/character\/\d+(?:\/[^/?#]+)?\/?$/i.test(url.pathname || ''),
        );
      },
      normalizeUrl: normalizeMyAnimeListCharacterUrl,
      getEntityKey: getMyAnimeListCharacterEntityKey,
      async fetchData({ url }) {
        const documentNode = await requestHtmlDocument(url);
        return documentNode ? parseMyAnimeListCharacterPreviewDocument(documentNode) : null;
      },
      parseDocument: parseMyAnimeListCharacterPreviewDocument,
      render: renderMyAnimeListCharacterPreview,
    },
    {
      id: 'myanimelist-anime',
      storageKey: HOVER_PREVIEW_EXTERNAL_ENABLED_KEY,
      ...EXTERNAL_HOVER_PREVIEW_SETTINGS,
      matches(anchor) {
        const url = createUrl(anchor.getAttribute('href') || anchor.href || '');
        return Boolean(
          url &&
          /^([^.]+\.)?myanimelist\.net$/i.test(url.hostname || '') &&
          /^\/anime\/\d+(?:\/[^/?#]+)?\/?$/i.test(url.pathname || ''),
        );
      },
      normalizeUrl: normalizeMyAnimeListAnimeUrl,
      getEntityKey: getMyAnimeListAnimeEntityKey,
      async fetchData({ url }) {
        const documentNode = await requestHtmlDocument(url);
        return documentNode ? parseMyAnimeListAnimePreviewDocument(documentNode) : null;
      },
      parseDocument: parseMyAnimeListAnimePreviewDocument,
      render: renderMyAnimeListAnimePreview,
    },
    {
      id: 'anidb-character',
      storageKey: HOVER_PREVIEW_EXTERNAL_ENABLED_KEY,
      ...EXTERNAL_HOVER_PREVIEW_SETTINGS,
      matches(anchor) {
        const url = createUrl(anchor.getAttribute('href') || anchor.href || '');
        return Boolean(
          url && /^([^.]+\.)?anidb\.net$/i.test(url.hostname || '') && /^\/character\/\d+\/?$/i.test(url.pathname || ''),
        );
      },
      normalizeUrl: normalizeAniDbCharacterUrl,
      getEntityKey: getAniDbCharacterEntityKey,
      async fetchData({ url }) {
        return requestAniDbDocument(url, parseAniDbCharacterPreviewDocument);
      },
      parseDocument: parseAniDbCharacterPreviewDocument,
      render: renderAniDbCharacterPreview,
    },
    {
      id: 'anidb-anime',
      storageKey: HOVER_PREVIEW_EXTERNAL_ENABLED_KEY,
      ...EXTERNAL_HOVER_PREVIEW_SETTINGS,
      matches(anchor) {
        const url = createUrl(anchor.getAttribute('href') || anchor.href || '');
        return Boolean(
          url && /^([^.]+\.)?anidb\.net$/i.test(url.hostname || '') && /^\/anime\/\d+\/?$/i.test(url.pathname || ''),
        );
      },
      normalizeUrl: normalizeAniDbAnimeUrl,
      getEntityKey: getAniDbAnimeEntityKey,
      async fetchData({ url }) {
        return requestAniDbDocument(url, parseAniDbAnimePreviewDocument);
      },
      parseDocument: parseAniDbAnimePreviewDocument,
      render: renderAniDbAnimePreview,
    },
  ];

  function getHoverPreviewSettingsItems() {
    const settingsItems = new Map();

    HOVER_PREVIEW_PROVIDERS.filter((provider) => provider.settingsId).forEach((provider) => {
      if (settingsItems.has(provider.settingsId)) {
        return;
      }

      settingsItems.set(provider.settingsId, {
        type: 'toggle',
        id: provider.settingsId,
        storageKey: provider.storageKey,
        defaultValue: true,
        label: provider.settingsLabel,
        tooltip: '',
        infoIcon: provider.settingsInfoIcon,
        callback: 'updateHoverPreviewUI',
      });
    });

    return Array.from(settingsItems.values());
  }

  // Export a pure data-driven MENU_CONFIG. Callback handlers are exported as
  // string names so the main module can resolve them to actual function refs.
  // Help screenshots live in the repo; the raw GitHub URL serves them once they are on master.
  const HELP_IMAGE_BASE = 'https://raw.githubusercontent.com/SonGokussj4/greasyfork-scripts/refs/heads/master/images/';

  // `keywords`: other words the search in the menu finds the item by (its former name, options without a switch).
  const MENU_CONFIG = [
    {
      id: 'home',
      category: 'Hlavní stránka',
      iconPath: 'M3 11l9-8 9 8M5 9v12h14V9M10 21v-6h4v6',
      items: [
        {
          type: 'toggle',
          id: 'cc-hide-home-panels',
          storageKey: 'cc_hide_home_panels',
          defaultValue: true,
          requiresLogin: false,
          label: 'Přesouvat a skrývat panely',
          keywords: 'domácí stránka boxy',
          tooltip: '',
          infoIcon: {
            url: 'https://i.imgur.com/HkXrw6N.png',
            text: 'Panely na hlavní stránce lze skrýt a přesunout.\n\n👉 Klikni pro ukázku',
          },
          eventName: 'cc-hidden-panels-updated',
          action: { id: 'cc-edit-home-btn', label: 'Upravit hlavní stránku', iconPath: 'M4 20h4L19 9l-4-4L4 16z' },
        },
        {
          type: 'toggle',
          id: 'cc-enable-clickable-header-boxes',
          storageKey: CLICKABLE_HEADER_BOXES_KEY,
          defaultValue: true,
          requiresLogin: false,
          label: 'Klikací celé záhlaví panelů',
          keywords: 'boxy',
          infoIcon: {
            url: 'https://i.imgur.com/sV23XS2.png',
            text: 'U boxů s tlačítkem „VÍCE“ jde kliknout na celé záhlaví, ne jen na tlačítko.\n\n👉 Klikni pro ukázku',
          },
          tooltip: '',
          eventName: 'cc-clickable-header-boxes-toggled',
        },
      ],
    },
    {
      id: 'mine',
      category: 'Moje hodnocení a recenze',
      iconPath: 'M12 2l3.1 6.3 6.9 1-5 4.8 1.2 6.9L12 17.8 5.8 21 7 14.1 2 9.3l6.9-1z',
      items: [
        {
          type: 'group',
          id: 'cc-show-ratings',
          storageKey: SHOW_RATINGS_KEY,
          defaultValue: true,
          requiresLogin: true,
          label: 'Moje hvězdičky u filmů',
          tooltip: '',
          infoIcon: {
            url: 'https://i.imgur.com/X23QwLN.png',
            text: 'Zobrazí hodnocení (hvězdičky) filmů vedle jejich názvů.\n\n👉 Klikni pro ukázku',
          },
          eventName: 'cc-ratings-updated',
          groupToggleId: 'cc-show-ratings-group-toggle',
          groupBodyId: 'cc-show-ratings-group-body',
          collapsedKey: SHOW_RATINGS_SECTION_COLLAPSED_KEY,
          callback: 'updateShowRatingsUI',
          childrenItems: [
            {
              type: 'toggle',
              id: 'cc-show-review-icons',
              storageKey: SHOW_REVIEW_ICONS_KEY,
              defaultValue: true,
              label: 'Ikona u filmů s mou recenzí',
              tooltip: '',
              infoIcon: {
                url: `${HELP_IMAGE_BASE}help/ikona-recenze.png`,
                text: 'Ukáže ikonu u filmů s vlastní recenzí. Nejdřív je nutné recenze načíst (Načíst z ČSFD → Recenze).\n\n👉 Klikni pro ukázku',
              },
              eventName: 'cc-ratings-updated',
              callback: 'updateShowRatingsUI',
            },
            {
              type: 'toggle',
              id: 'cc-show-review-icons-in-texts',
              storageKey: SHOW_REVIEW_ICONS_IN_TEXTS_KEY,
              defaultValue: true,
              label: 'Ikona recenze i v textech',
              tooltip: '',
              infoIcon: {
                url: `${HELP_IMAGE_BASE}help/ikona-recenze-v-textech.png`,
                text: 'Ukáže ikonu vlastní recenze i u odkazů uvnitř textů recenzí, deníčků, diskuzí a novinek.\n\n👉 Klikni pro ukázku',
              },
              eventName: 'cc-ratings-updated',
              callback: null,
            },
            {
              type: 'toggle',
              id: 'cc-show-ratings-in-reviews',
              storageKey: SHOW_RATINGS_IN_REVIEWS_KEY,
              defaultValue: true,
              label: 'Hvězdičky v textech recenzí',
              tooltip: '',
              infoIcon: {
                url: 'https://i.imgur.com/Bmisvc5.jpeg',
                text: 'Zobrazí hodnocení (hvězdičky) i u odkazů uvnitř textů recenzí a komentářů.\n\n👉 Klikni pro ukázku',
              },
              eventName: 'cc-ratings-updated',
              callback: null,
            },
            {
              type: 'toggle',
              id: 'cc-show-ratings-in-foreign-reviews',
              storageKey: SHOW_RATINGS_IN_FOREIGN_REVIEWS_KEY,
              defaultValue: true,
              label: 'Hvězdičky na cizích profilech',
              tooltip: '',
              infoIcon: {
                url: 'https://i.imgur.com/GB3H0JU.png',
                text: 'Zobrazí hodnocení (hvězdičky) i u odkazů uvnitř textů a recenzí cizího profilu.\n\n👉 Klikni pro ukázku',
              },
              eventName: 'cc-ratings-updated',
              callback: null,
            },
            {
              type: 'toggle',
              id: 'cc-show-ratings-in-diaries',
              storageKey: SHOW_RATINGS_IN_DIARIES_KEY,
              defaultValue: true,
              label: 'Hvězdičky v deníčcích',
              tooltip: '',
              infoIcon: {
                url: 'https://i.imgur.com/QanJiLQ.png',
                text: 'Zobrazí hodnocení (hvězdičky) i u odkazů na filmy uvnitř textů deníčků.\n\n👉 Klikni pro ukázku',
              },
              eventName: 'cc-ratings-updated',
              callback: null,
            },
          ],
        },
        {
          type: 'toggle',
          id: 'cc-add-ratings-date',
          storageKey: ADD_RATINGS_DATE_KEY,
          defaultValue: true,
          requiresLogin: true,
          label: 'Datum mého hodnocení',
          tooltip: '',
          eventName: 'cc-add-ratings-date-toggled',
          infoIcon: {
            url: 'https://i.imgur.com/B5evwT4.png',
            text: 'Zobrazí datum, kdy jste film hodnotili.\n\n👉 Klikni pro ukázku',
          },
        },
        {
          type: 'toggle',
          id: 'cc-review-draft-autosave',
          storageKey: REVIEW_DRAFT_AUTOSAVE_ENABLED_KEY,
          defaultValue: true,
          requiresLogin: true,
          label: 'Ukládat rozepsané recenze',
          keywords: 'automaticky koncept',
          tooltip: '',
          eventName: REVIEW_DRAFT_AUTOSAVE_TOGGLED_EVENT,
          infoIcon: {
            url: `${HELP_IMAGE_BASE}help/ukladani-konceptu-recenze.png`,
            text: 'Průběžně ukládá rozepsanou recenzi do prohlížeče, takže se neztratí při zavření stránky, obnovení, výpadku nebo chybě odeslání. Po návratu na stránku ji můžeš jedním kliknutím obnovit. Koncept se sám smaže, jakmile se recenze úspěšně přidá do seznamu.\n\n👉 Klikni pro ukázku',
          },
        },
      ],
    },
    {
      id: 'film',
      category: 'Stránka filmu',
      iconPath: 'M3 4h18v16H3zM8 4v16M16 4v16M3 9h5M3 15h5M16 9h5M16 15h5',
      items: [
        {
          type: 'toggle',
          id: 'cc-ratings-from-favorites',
          storageKey: RATINGS_FROM_FAVORITES_KEY,
          defaultValue: true,
          requiresLogin: true,
          label: 'Průměr od oblíbených',
          tooltip: '',
          eventName: 'cc-ratings-from-favorites-toggled',
          infoIcon: {
            url: 'https://i.imgur.com/99jlBJd.png',
            text: 'Přidá doplňující průměrné hodnocení vypočítané z oblíbených uživatelů.\n\n👉 Klikni pro ukázku',
          },
        },
        {
          type: 'toggle',
          id: 'cc-ratings-estimate',
          storageKey: RATINGS_ESTIMATE_KEY,
          defaultValue: true,
          requiresLogin: true,
          label: 'Procenta i pod 10 hodnocení',
          keywords: 'vypočtení %',
          tooltip: '',
          eventName: 'cc-ratings-estimate-toggled',
          infoIcon: {
            url: 'https://i.imgur.com/ySdMhXt.png',
            text: 'Dopočítá a zobrazí hodnocení i u filmů s méně než 10 hodnoceními.\n\n👉 Klikni pro ukázku',
          },
        },
        {
          type: 'toggle',
          id: 'cc-revert-star-style',
          storageKey: REVERT_STAR_STYLE_KEY,
          defaultValue: true,
          requiresLogin: false,
          label: 'Hvězdičky bez šedého pozadí',
          keywords: 'vrátit styl hvězd',
          tooltip: '',
          eventName: 'cc-revert-star-style-toggled',
          infoIcon: {
            url: `${HELP_IMAGE_BASE}help/vratit-styl-hvezd.png`,
            text: 'Zobrazení hvězdiček v hodnocení bez šedého pozadí.\n\n👉 Klikni pro ukázku',
          },
        },
        {
          type: 'toggle',
          id: 'cc-enable-gallery-image-links',
          storageKey: GALLERY_IMAGE_LINKS_ENABLED_KEY,
          defaultValue: true,
          requiresLogin: false,
          label: 'Velikosti obrázků v galerii',
          keywords: 'formáty',
          tooltip: '',
          eventName: 'cc-gallery-image-links-toggled',
          infoIcon: {
            url: 'https://i.imgur.com/2KEixfW.png',
            text: 'U obrázků v galerii filmu zobrazí tlačítka pro otevření v různých velikostech.\n\n👉 Klikni pro ukázku',
          },
        },
        {
          type: 'group',
          id: 'cc-hide-film-actions',
          storageKey: FILM_ACTIONS_HIDE_KEY,
          defaultValue: false,
          requiresLogin: false,
          label: 'Skrýt tlačítka',
          tooltip: '',
          infoIcon: {
            url: `${HELP_IMAGE_BASE}help/skryt-tlacitka-u-filmu.png`,
            text: 'Skryje vybraná tlačítka pod názvem filmu (Recenze, Chci vidět, Oblíbené, Seznamy, Filmotéka).\n\n👉 Klikni pro ukázku',
          },
          eventName: FILM_ACTIONS_UPDATED_EVENT,
          groupToggleId: 'cc-film-actions-group-toggle',
          groupBodyId: 'cc-film-actions-group-body',
          collapsedKey: FILM_ACTIONS_SECTION_COLLAPSED_KEY,
          callback: 'updateFilmActionsUI',
          childrenItems: getFilmActionSettingsItems(),
        },
        {
          type: 'group',
          id: 'cc-hide-film-tabs',
          storageKey: FILM_TABS_HIDE_KEY,
          defaultValue: false,
          requiresLogin: false,
          label: 'Skrýt záložky',
          tooltip: '',
          infoIcon: {
            url: `${HELP_IMAGE_BASE}help/skryt-zalozky-u-filmu.png`,
            text: 'Skryje vybrané záložky pod filmem. Ostatní se pak vejdou na řádek a neschovávají se pod „další“.\n\n👉 Klikni pro ukázku',
          },
          eventName: FILM_TABS_UPDATED_EVENT,
          groupToggleId: 'cc-film-tabs-group-toggle',
          groupBodyId: 'cc-film-tabs-group-body',
          collapsedKey: FILM_TABS_SECTION_COLLAPSED_KEY,
          callback: 'updateFilmTabsUI',
          childrenItems: getFilmTabSettingsItems(),
        },
        {
          type: 'group',
          id: 'cc-hide-selected-reviews',
          storageKey: HIDE_SELECTED_REVIEWS_KEY,
          defaultValue: false,
          requiresLogin: false,
          label: 'Skrýt recenze vybraných lidí',
          keywords: 'uživatelé',
          tooltip: '',
          infoIcon: {
            url: 'https://i.imgur.com/bk53rbW.png',
            text: 'Skryje recenze lidí, které nechcete číst. Jméno přidáte tady, nebo ikonou oka u recenze.\n\n👉 Klikni pro ukázku',
          },
          eventName: 'cc-hide-selected-reviews-updated',
          groupToggleId: 'cc-hide-reviews-group-toggle',
          groupBodyId: 'cc-hide-reviews-group-body',
          collapsedKey: HIDE_REVIEWS_SECTION_COLLAPSED_KEY,
          callback: 'updateHideReviewsUI',
          childrenHtml: `
            <label class="cc-form-field">
                <span>Jména uživatelů (potvrďte Enterem)</span>
                <div class="cc-pill-input-container" id="cc-hide-reviews-pill-container">
                    <div class="cc-pills" id="cc-hide-reviews-pills"></div>
                    <input type="text" data-bwignore="true" id="cc-hide-reviews-pill-input" placeholder="Přidat jméno..." />
                </div>
            </label>`,
        },
      ],
    },
    {
      id: 'discussions',
      category: 'Diskuze',
      iconPath: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
      items: [
        {
          type: 'toggle',
          id: 'cc-enable-self-reply',
          storageKey: SELF_REPLY_IN_DISCUSSIONS_KEY,
          defaultValue: true,
          requiresLogin: true,
          label: 'Reagovat i na vlastní příspěvky',
          infoIcon: {
            url: 'https://i.imgur.com/1U1Zz5z.jpeg',
            text: 'Možnost reagovat na vlastní příspěvky v diskuzích.',
          },
          tooltip: '',
          eventName: 'cc-self-reply-toggled',
        },
        {
          type: 'toggle',
          id: 'cc-enable-post-permalink',
          storageKey: POST_PERMALINK_KEY,
          defaultValue: true,
          requiresLogin: false,
          label: 'Odkaz na příspěvek',
          infoIcon: {
            url: `${HELP_IMAGE_BASE}changelog/0.10.0-odkaz-na-prispevek.png`,
            text: 'Přidá k příspěvkům v diskuzi ikonu s odkazem přímo na daný příspěvek.\n\n👉 Klikni pro ukázku',
          },
          tooltip: '',
          eventName: 'cc-post-permalink-toggled',
        },
        {
          type: 'toggle',
          id: 'cc-enable-hide-my-discussions',
          storageKey: MY_DISCUSSIONS_HIDE_KEY,
          defaultValue: true,
          requiresLogin: false,
          label: 'Skrývat vybrané moje diskuze',
          infoIcon: {
            url: `${HELP_IMAGE_BASE}changelog/0.10.0-moje-diskuze.png`,
            text: 'Na stránce Diskuze - Moje a sledované přidá k vlastním diskuzím tlačítko pro skrytí. Skryté diskuze lze kdykoli obnovit přes "Skryté (N)" v záhlaví seznamu.\n\n👉 Klikni pro ukázku',
          },
          tooltip: '',
          eventName: MY_DISCUSSIONS_UPDATED_EVENT,
        },
      ],
    },
    {
      id: 'links',
      category: 'Odkazy a náhledy',
      iconPath: 'M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1.5 1.5M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1.5-1.5',
      items: [
        {
          type: 'group',
          id: 'cc-enable-hover-previews',
          storageKey: HOVER_PREVIEW_ENABLED_KEY,
          defaultValue: true,
          requiresLogin: false,
          label: 'Náhledy po najetí myší',
          keywords: 'délka mezipaměti cache',
          tooltip: '',
          infoIcon: {
            url: 'https://i.imgur.com/HNJ2TiA.png',
            text: 'Po najetí myší zobrazí náhled u vybraných ČSFD i externích odkazů.\n\n👉 Klikni pro ukázku',
          },
          eventName: null,
          groupToggleId: 'cc-hover-preview-group-toggle',
          groupBodyId: 'cc-hover-preview-group-body',
          collapsedKey: HOVER_PREVIEW_SECTION_COLLAPSED_KEY,
          callback: 'updateHoverPreviewUI',
          childrenItems: getHoverPreviewSettingsItems(),
          childrenHtml: `
            <div class="cc-setting-row" style="margin-top: 2px;" title="Určuje, jak dlouho si prohlížeč bude pamatovat stažené náhledy. Delší čas šetří data a zrychluje web.">
                <span class="cc-setting-label cc-grow">Délka mezipaměti (Cache)</span>
                <select id="cc-hover-preview-cache-hours" class="cc-select-compact">
                    <option value="1">1 hodina</option>
                    <option value="24">24 hodin</option>
                    <option value="168">7 dní</option>
                    <option value="720">1 měsíc</option>
                </select>
            </div>`,
        },
        {
          type: 'group',
          id: 'cc-enable-link-icons',
          storageKey: LINK_ICONS_ENABLED_KEY,
          defaultValue: true,
          requiresLogin: false,
          label: 'Ikony u odkazů',
          keywords: 'pozice před za',
          tooltip: '',
          infoIcon: {
            url: 'https://i.imgur.com/rmx1u8n.jpeg',
            text: 'Přidá ikonky před vybrané odkazy v textu recenzí, komentářů a diskuzí. Podporuje odkazy na filmy, tvůrce, uživatele, YouTube, Steam, Wikipedii, AniDB a MyAnimeList.\n\n👉 Klikni pro ukázku',
          },
          eventName: LINK_ICONS_UPDATED_EVENT,
          groupToggleId: 'cc-link-icons-group-toggle',
          groupBodyId: 'cc-link-icons-group-body',
          collapsedKey: LINK_ICONS_SECTION_COLLAPSED_KEY,
          callback: 'updateLinkIconsUI',
          childrenItems: getLinkIconSettingsItems(),
          childrenHtml: `
            <div class="cc-form-field cc-sub-inline-field">
              <div class="cc-sub-inline-control">
                <label for="cc-link-icons-position" class="cc-sub-inline-label">Pozice ikon</label>
                <select id="cc-link-icons-position" class="cc-select-compact">
                  <option value="before">Před odkazem</option>
                  <option value="after">Za odkazem</option>
                </select>
              </div>
            </div>`,
        },
      ],
    },
    {
      id: 'creators',
      category: 'Herci a tvůrci',
      iconPath: 'M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM3.5 21a8.5 8.5 0 0 1 17 0',
      items: [
        {
          type: 'toggle',
          id: 'cc-show-all-creator-tabs',
          storageKey: SHOW_ALL_CREATOR_TABS_KEY,
          defaultValue: true,
          requiresLogin: false,
          label: 'Všechny záložky vedle sebe',
          tooltip: '',
          eventName: 'cc-show-all-creator-tabs-toggled',
          infoIcon: {
            url: 'https://i.imgur.com/4VxTL3j.png',
            text: 'Na profilu herce automaticky zobrazí všechny záložky (Videa, Galerie, Diskuze) vedle sebe bez klikání na "další 🔻".\n\n👉 Klikni pro ukázku',
          },
        },
        {
          type: 'toggle',
          id: 'cc-creator-one-line',
          storageKey: CREATOR_ONE_LINE_KEY,
          defaultValue: false,
          requiresLogin: false,
          label: 'Jeden film na řádek',
          keywords: 'filmografie',
          tooltip: '',
          eventName: CREATOR_ONE_LINE_UPDATED_EVENT,
          infoIcon: {
            url: `${HELP_IMAGE_BASE}changelog/0.10.0-filmografie-jeden-radek.png`,
            text: 'V profilu tvůrce zkrátí dlouhé názvy filmů na jeden řádek (celý název se zobrazí po najetí myší).\n\n👉 Klikni pro ukázku',
          },
        },
      ],
    },
  ];

  const HOVER_CACHE_GROUP = 'Cache náhledů';
  const DRAFTS = 'Rozepsané recenze';
  const RATINGS = 'Hodnocení a synchronizace';
  const SYSTEM = 'Systém a verze';
  const MENU_GROUPS = new Map(MENU_CONFIG.map(({ id, category }) => [id, `Menu: ${category}`]));
  const [HOME, MINE, FILM, DISCUSSIONS, LINKS] = ['home', 'mine', 'film', 'discussions', 'links'].map((id) => MENU_GROUPS.get(id));
  const GROUP_ORDER = [...MENU_GROUPS.values(), RATINGS, DRAFTS, HOVER_CACHE_GROUP, SYSTEM];

  // Keys that aren't a switch in the menu: key → [group, name].
  const KNOWN_KEYS = new Map(
    Object.entries({
      cc_hidden_panels_list: [HOME, 'Seznam skrytých panelů'],
      cc_home_panels_order: [HOME, 'Pořadí panelů na hlavní stránce'],
      cc_home_trailers_wide: [HOME, 'Šířka trailerů'],
      cc_profile_no_ad: [MINE, 'Profil bez reklamy'],
      cc_hidden_my_discussions: [DISCUSSIONS, 'Seznam skrytých diskuzí'],
      cc_link_icons_position: [LINKS, 'Ikony u odkazů: pozice'],
      cc_hide_selected_user_reviews_list: [FILM, 'Seznam skrytých autorů recenzí'],
      cc_hover_preview_cache_hours: [LINKS, 'Délka mezipaměti náhledů (h)'],
      cc_hover_preview_pin_hint_seen: [LINKS, 'Nápověda k připnutí už zobrazena'],
      cc_sync_enabled: [RATINGS, 'Synchronizace zapnutá'],
      cc_sync_access_key: [RATINGS, 'Token synchronizace'],
      cc_last_startup_sync: [RATINGS, 'Poslední automatická synchronizace'],
      cc_ratings_total_cache_v1: [RATINGS, 'Počet hodnocení na ČSFD'],
      cc_ratings_check_report_v1: [RATINGS, 'Výsledek kontroly hodnocení'],
      cc_computed_loader_state_v1: [RATINGS, 'Rozpracovaný dopočet seriálů'],
      [RATINGS_TABLE_SEARCH_FIELDS_KEY]: [RATINGS, 'Tabulka hodnocení: kde hledat'],
      cc_half_star_resweep_done: [RATINGS, 'Půlhvězdičky už načteny'],
      cc_activity_log_v1: [SYSTEM, 'Log aktivity'],
      [MENU_OPEN_CATEGORIES_KEY]: [SYSTEM, 'Menu: otevřené kategorie'],
      cc_dev_mode: [SYSTEM, 'Režim DEV'],
      cc_repo_changelog_cache_v1: [SYSTEM, 'Stažený seznam změn'],
      cc_update_check_cache_v1: [SYSTEM, 'Kontrola nové verze'],
      cc_version_details_cache_v1: [SYSTEM, 'Informace o verzi'],
      cc_migration_reminder_shown_v1: [SYSTEM, 'Připomínka pro vývojáře už zobrazena'],
      cc_whats_new_version: [SYSTEM, 'Co je nového: zobrazená verze'],
      cc_whats_new_seen_items_v1: [SYSTEM, 'Co je nového: přečtené položky'],
    }),
  );

  // The switches take their group and name from the menu itself.
  for (const { id, items } of MENU_CONFIG) {
    const group = MENU_GROUPS.get(id);
    for (const item of items) {
      KNOWN_KEYS.set(item.storageKey, [group, item.label]);
      if (item.collapsedKey) KNOWN_KEYS.set(item.collapsedKey, [group, `${item.label}: sbalená sekce`]);
      for (const child of item.childrenItems || []) {
        KNOWN_KEYS.set(child.storageKey, [group, `${item.label}: ${child.label}`]);
      }
    }
  }

  function describeKey({ key, value }) {
    if (key.startsWith(HOVER_PREVIEW_CACHE_GROUP_PREFIX)) return [HOVER_CACHE_GROUP, ''];
    if (key.startsWith(REVIEW_DRAFT_STORAGE_PREFIX)) {
      try {
        return [DRAFTS, JSON.parse(value).title || ''];
      } catch {
        return [DRAFTS, ''];
      }
    }
    return KNOWN_KEYS.get(key) || [SYSTEM, ''];
  }

  /** Data the user can't get back by clicking around in the menu. */
  const isIrreplaceableKey = (key) => key === 'cc_sync_access_key' || key.startsWith(REVIEW_DRAFT_STORAGE_PREFIX);

  /** Sorts localStorage entries into named groups; `search` keeps entries whose name, key, group or value has all its words. */
  function groupStorageEntries(entries, search = '') {
    const words = normalizeSearch(search).split(/\s+/).filter(Boolean);
    const groups = new Map(GROUP_ORDER.map((label) => [label, []]));
    for (const entry of entries) {
      const [label, name] = describeKey(entry);
      const haystack = normalizeSearch(`${label} ${name} ${entry.key} ${entry.value.slice(0, 500)}`);
      if (words.every((word) => haystack.includes(word))) groups.get(label).push({ ...entry, name });
    }
    return [...groups]
      .filter(([, items]) => items.length > 0)
      .map(([label, items]) => ({
        label,
        entries: items.sort((a, b) => (a.name || a.key).localeCompare(b.name || b.key, 'cs')),
      }));
  }

  /** 1 položka, 3 položky, 12 položek */
  const formatItemCount = (count) => `${count} polož${count === 1 ? 'ka' : count > 1 && count < 5 ? 'ky' : 'ek'}`;

  // Browsers don't expose the localStorage limit; Chrome and Firefox both stop around 5 M characters.
  const STORAGE_LIMIT = 5 * 1024 * 1024;

  /** 512 → "512 B", 12288 → "12 kB", 3565158 → "3,4 MB". */
  function formatStorageSize(size) {
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${Math.round(size / 1024)} kB`;
    return `${(size / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
  }

  const getEntrySize = ({ key, value }) => key.length + value.length;

  /** The limit is only a guess, so find out by writing whether anything still fits. */
  function isStorageFull() {
    const key = 'cc_storage_probe';
    try {
      localStorage.setItem(key, 'x'.repeat(1024));
      return false;
    } catch {
      return true;
    } finally {
      localStorage.removeItem(key);
    }
  }

  /** Sizes in characters: everything on this site, the part that isn't CC's, and the hover-preview cache. */
  function getStorageUsage(managedEntries) {
    const sum = (entries) => entries.reduce((total, entry) => total + getEntrySize(entry), 0);
    const total = sum(Object.keys(localStorage).map((key) => ({ key, value: localStorage.getItem(key) ?? '' })));
    return {
      total,
      other: total - sum(managedEntries),
      hoverCache: sum(managedEntries.filter(({ key }) => key.startsWith(HOVER_PREVIEW_CACHE_GROUP_PREFIX))),
      full: isStorageFull(),
    };
  }

  /** Meter and summary line above the LocalStorage table. */
  function buildStorageUsageHtml({ total, other, hoverCache, full }) {
    const advice = hoverCache > total / 5 ? 'Místo uvolníte smazáním cache náhledů.' : 'Nastavení se nemusí ukládat.';
    return `<meter max="${STORAGE_LIMIT}" low="${STORAGE_LIMIT * 0.7}" high="${STORAGE_LIMIT * 0.9}" optimum="0" value="${full ? STORAGE_LIMIT : total}"></meter>
    Obsazeno ${formatStorageSize(total)} z cca 5 MB (z toho ostatní data ČSFD ${formatStorageSize(other)})
    ${full ? `<b class="cc-lc-full">Úložiště je plné. ${advice}</b>` : ''}`;
  }

  function getCurrentUserSlugFromProfile() {
    return extractUserSlug(getProfileLinkElement()?.getAttribute('href'));
  }

  function getUserSlugFromPath(pathname) {
    return extractUserSlug(pathname);
  }

  function getCurrentUserRatingsUrl() {
    const profileHref = getProfileLinkElement()?.getAttribute('href');
    if (!profileHref) {
      return undefined;
    }

    const url = new URL(profileHref, location.origin);
    const segment = getCsfdPathSegment('ratings');
    const overviewPattern = new RegExp(`\/(${getCsfdPathSegmentValues('overview').join('|')})\/?$`, 'i');
    if (overviewPattern.test(url.pathname)) {
      url.pathname = url.pathname.replace(overviewPattern, `/${segment}/`);
    } else {
      url.pathname = url.pathname.endsWith('/') ? `${url.pathname}${segment}/` : `${url.pathname}/${segment}/`;
    }
    url.search = '';
    return url.toString();
  }

  // The ČSFD total is cached in localStorage so ordinary page views don't each download the
  // whole /hodnoceni/ page. Any local ratings change invalidates it (see settings.js).
  const RATINGS_TOTAL_CACHE_TTL_MS = 30 * 60 * 1000;
  let inflightTotalRequest = null;

  function readCachedRatingsTotal(ratingsUrl, now = Date.now()) {
    try {
      const cached = JSON.parse(localStorage.getItem(RATINGS_TOTAL_CACHE_KEY));
      if (cached?.url === ratingsUrl && cached.total > 0 && now - cached.timestamp < RATINGS_TOTAL_CACHE_TTL_MS) {
        return cached.total;
      }
    } catch {}
    return null;
  }

  function writeCachedRatingsTotal(ratingsUrl, total) {
    if (!ratingsUrl || !(total > 0)) return;
    trySetItem(RATINGS_TOTAL_CACHE_KEY, JSON.stringify({ url: ratingsUrl, total, timestamp: Date.now() }));
  }

  function invalidateRatingsTotalCache() {
    localStorage.removeItem(RATINGS_TOTAL_CACHE_KEY);
  }

  function getTotalRatingsFromCurrentPageForCurrentUser() {
    const path = location.pathname || '';
    const ratingsPattern = new RegExp(`\/(${getCsfdPathSegmentValues('ratings').join('|')})\/?$`, 'i');
    if (!/\/uzivatel\//.test(path) || !ratingsPattern.test(path)) {
      return 0;
    }

    const currentUserSlug = getCurrentUserSlugFromProfile();
    const pageUserSlug = getUserSlugFromPath(path);
    if (!currentUserSlug || !pageUserSlug || currentUserSlug !== pageUserSlug) {
      return 0;
    }

    return parseTotalRatingsFromDocument(document);
  }

  async function fetchTotalRatingsForCurrentUser() {
    const ratingsUrl = getCurrentUserRatingsUrl();
    const currentPageTotal = getTotalRatingsFromCurrentPageForCurrentUser();
    if (currentPageTotal > 0) {
      writeCachedRatingsTotal(ratingsUrl, currentPageTotal);
      return currentPageTotal;
    }

    if (!ratingsUrl) {
      return 0;
    }

    const cachedTotal = readCachedRatingsTotal(ratingsUrl);
    if (cachedTotal !== null) {
      return cachedTotal;
    }

    // Share one request between the badge refreshes that run right after page load.
    inflightTotalRequest ??= (async () => {
      const response = await fetch(ratingsUrl, {
        credentials: 'include',
        method: 'GET',
      });
      if (!response.ok) {
        return 0;
      }

      const html = await response.text();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const total = parseTotalRatingsFromDocument(doc);
      writeCachedRatingsTotal(ratingsUrl, total);
      return total;
    })().finally(() => {
      inflightTotalRequest = null;
    });

    return inflightTotalRequest;
  }

  function updateSyncButtonAuthState(rootElement, isLoggedIn) {
    const syncButton = rootElement.querySelector('#cc-sync-cloud-btn');
    if (!syncButton) {
      return;
    }

    if (!isLoggedIn) {
      syncButton.classList.add('cc-sync-icon-btn-disabled');
      syncButton.setAttribute('title', 'Cloud sync je dostupný po přihlášení.');
      syncButton.setAttribute('aria-label', 'Cloud sync je dostupný po přihlášení.');
      return;
    }

    syncButton.classList.remove('cc-sync-icon-btn-disabled');
  }

  async function refreshRatingsBadges(rootElement, options) {
    const redBadge = rootElement.querySelector('#cc-badge-red');
    const blackBadge = rootElement.querySelector('#cc-badge-black');
    if (!redBadge || !blackBadge) {
      return;
    }

    const isLoggedIn = options.isUserLoggedIn();
    if (!isLoggedIn) {
      redBadge.textContent = '- / -';
      blackBadge.textContent = '-';
      redBadge.title = 'Pro načtení hodnocení se přihlaste.';
      blackBadge.title = 'Pro načtení hodnocení se přihlaste.';
      redBadge.classList.add('cc-badge-disabled');
      redBadge.classList.remove('cc-badge-warning');
      blackBadge.classList.add('cc-badge-disabled');
      updateSyncButtonAuthState(rootElement, false);
      return;
    }

    redBadge.classList.remove('cc-badge-disabled');
    redBadge.classList.remove('cc-badge-warning');
    blackBadge.classList.remove('cc-badge-disabled');
    redBadge.title = 'Zobrazit načtená hodnocení';
    blackBadge.title = 'Zobrazit spočtená hodnocení';
    updateSyncButtonAuthState(rootElement, true);

    const records = await getAllFromIndexedDB(INDEXED_DB_NAME, RATINGS_STORE_NAME);
    const userSlug = options.getCurrentUserSlug() || options.getMostFrequentUserSlug(records);
    if (!userSlug) {
      redBadge.textContent = '0 / 0';
      blackBadge.textContent = '0';
      return;
    }

    // Count how many ratings user has in total (including computed) but excluding deleted
    const userRecords = reconcileUserRatingRecords(records, userSlug).normalizedRecords.filter(
      (record) => record.deleted !== true,
    );
    const computedCount = userRecords.filter((record) => record.computed === true).length;
    const directRatingsCount = userRecords.length - computedCount;
    // Without the ČSFD total (e.g. offline) still show how many ratings are stored.
    const fetchedTotalRatings = await fetchTotalRatingsForCurrentUser().catch((err) => {
      console.warn('[CC] Failed to load the ČSFD ratings total:', err);
      return 0;
    });
    const totalRatings = fetchedTotalRatings > 0 ? fetchedTotalRatings : directRatingsCount;

    redBadge.textContent = `${directRatingsCount} / ${totalRatings}`;
    if (directRatingsCount < totalRatings) {
      redBadge.classList.add('cc-badge-warning');
      redBadge.title = `Nenačtená hodnocení: ${totalRatings - directRatingsCount}. Klikněte na načtení.`;
    } else if (directRatingsCount > totalRatings) {
      redBadge.classList.add('cc-badge-warning');
      redBadge.title = `Uloženo o ${directRatingsCount - totalRatings} víc, než je na ČSFD (hodnocení smazaná na ČSFD). Klikněte na načtení pro srovnání.`;
    }
    blackBadge.textContent = `${computedCount}`;
  }

  const DETAIL_FIELD_ORDER = Object.freeze([
    'id',
    'userSlug',
    'movieId',
    'name',
    'url',
    'fullUrl',
    'type',
    'year',
    'rating',
    'date',
    'parentId',
    'parentName',
    'computed',
    'computedCount',
    'computedFromText',
    'lastUpdate',
  ]);

  function formatRecordValue(value) {
    return value !== null && typeof value === 'object' ? JSON.stringify(value) : formatDetailValue(value);
  }

  function compactRows(rows) {
    return rows.filter(({ value }) => value != null && !['', 'undefined', 'null', 'NaN'].includes(String(value)));
  }

  function createDetailGroup(label, rows) {
    const visibleRows = compactRows(rows);
    if (visibleRows.length === 0) return null;
    return {
      type: 'group',
      label,
      rows: visibleRows,
    };
  }

  function createStatusValue(row, record) {
    if (row?.isUnrated) return 'Bez hodnocení';
    if (row?.isDeleted) return 'Smazané hodnocení';
    if (row?.isComputed) return 'Spočtené hodnocení';
    if (record?.computed === true) return 'Spočtené hodnocení';
    return 'Přímo hodnocené';
  }

  function buildGroupedDetailItems(row) {
    const record = row?.rawRecord || {};
    const groupedKeys = new Set([
      'name',
      'type',
      'year',
      'rating',
      'date',
      'url',
      'fullUrl',
      'parentId',
      'parentName',
      'computed',
      'computedCount',
      'computedFromText',
      'movieId',
      'id',
      'userSlug',
      'lastUpdate',
      'seriesToken',
      'text',
      'html',
      'deleted',
    ]);

    const { review } = row || {};
    const groups = [
      review && {
        type: 'group',
        label: 'Recenze',
        note: review.isDeleted ? `${review.date} · na ČSFD už není` : review.date,
        html: openLinksInNewTab(review.html),
      },
      createDetailGroup('Přehled', [
        { key: 'Název', value: row?.name || record.name || '' },
        { key: 'Typ', value: row?.typeDisplay || record.type || '' },
        { key: 'Rok', value: Number.isFinite(row?.yearValue) ? row.yearValue : record.year },
        { key: 'Hodnocení', value: row?.ratingText || formatRecordValue(record.rating) },
        { key: 'Ohodnoceno', value: row?.date || record.date || '' },
        { key: 'Stav', value: createStatusValue(row, record) },
      ]),
      createDetailGroup('Odkazy a vazby', [
        { key: 'ČSFD URL', value: row?.url || record.fullUrl || record.url || '' },
        { key: 'Původní URL', value: record.url },
        { key: 'Nadřazený titul', value: record.parentName },
        { key: 'Nadřazené ID', value: record.parentId },
        { key: 'Token série/epizody', value: record.seriesToken },
      ]),
      record.computed === true
        ? createDetailGroup('Spočtené hodnocení', [
            { key: 'Počet položek', value: record.computedCount },
            { key: 'Zdroj výpočtu', value: record.computedFromText },
          ])
        : null,
      createDetailGroup('Technické údaje', [
        { key: 'ID záznamu', value: record.id },
        { key: 'ID filmu', value: record.movieId },
        { key: 'Uživatel', value: record.userSlug },
        { key: 'Poslední změna', value: record.lastUpdate },
      ]),
    ].filter(Boolean);

    const extraRows = Array.from(new Set([...DETAIL_FIELD_ORDER, ...Object.keys(record)]))
      .filter((key) => !groupedKeys.has(key))
      .map((key) => ({ key, value: formatRecordValue(record[key]) }));

    const extraGroup = createDetailGroup('Ostatní pole', extraRows);
    if (extraGroup) groups.push(extraGroup);

    return groups;
  }

  function createRatingDetailsController() {
    const controller = createDetailsModalController({
      defaultTitle: 'Detail záznamu',
      titleId: 'cc-rating-detail-title',
    });

    const open = (row) => {
      controller.open(
        row?.name ? `Detail: ${row.name}` : 'Detail záznamu',
        buildGroupedDetailItems(row),
      );
    };

    return {
      ...controller,
      open,
    };
  }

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

  function openRatingsTableView({ rows, modalTitle, initialScope = 'all' }) {
    getRatingsTableModal().openWithData({ rows, modalTitle, initialScope });
  }

  function isRatingsTableOpen() {
    return Boolean(document.querySelector('#cc-ratings-table-modal-overlay.is-open'));
  }

  function updateRatingsTableRows(rows) {
    getRatingsTableModal().updateRows(rows);
  }

  const ratingsModalCache = {
    userSlug: '',
    userRecords: null,
    allRows: null,
  };

  async function getCachedUserRecords(userSlug) {
    if (
      ratingsModalCache.userSlug === userSlug &&
      Array.isArray(ratingsModalCache.userRecords) &&
      ratingsModalCache.userRecords.length >= 0
    ) {
      return ratingsModalCache.userRecords;
    }

    const records = await getAllFromIndexedDB(INDEXED_DB_NAME, RATINGS_STORE_NAME);
    const userRecords = reconcileUserRatingRecords(records, userSlug).normalizedRecords;
    ratingsModalCache.userSlug = userSlug;
    ratingsModalCache.userRecords = userRecords;
    ratingsModalCache.allRows = null;

    return userRecords;
  }

  async function getCachedAllRows(userSlug) {
    if (ratingsModalCache.userSlug === userSlug && Array.isArray(ratingsModalCache.allRows)) {
      return ratingsModalCache.allRows;
    }
    const userRecords = await getCachedUserRecords(userSlug);
    const reviews = await getAllFromIndexedDB(REVIEWS_DB_NAME, REVIEWS_STORE_NAME);
    const userReviews = reviews.filter((review) => review.userSlug === userSlug);
    const rows = toModalRows(userRecords, undefined, userReviews);
    ratingsModalCache.allRows = rows;
    return rows;
  }

  function invalidateRatingsModalCache() {
    ratingsModalCache.userSlug = '';
    ratingsModalCache.userRecords = null;
    ratingsModalCache.allRows = null;
  }

  let shownUserSlug = '';

  // Every tab keeps its own cached rows, so the others are told to read the data again.
  const otherTabs = window.BroadcastChannel && new BroadcastChannel('cc-ratings-table');
  if (otherTabs) otherTabs.onmessage = () => reloadRows().catch((error) => console.error('[CC] Ratings table refresh failed:', error));

  /** Ratings or reviews in IndexedDB changed: an open table shows them right away, in other tabs too. */
  function refreshRatingsTable() {
    otherTabs?.postMessage('changed');
    return reloadRows();
  }

  async function reloadRows() {
    invalidateRatingsModalCache();
    if (!isRatingsTableOpen()) return;
    const rows = await getCachedAllRows(shownUserSlug);
    if (isRatingsTableOpen()) updateRatingsTableRows(rows);
  }

  async function openRatingsTableModal(rootElement, scope, callbacks) {
    const getCurrentUserSlug = callbacks?.getCurrentUserSlug;
    const getMostFrequentUserSlug = callbacks?.getMostFrequentUserSlug;

    let userSlug = getCurrentUserSlug?.();
    if (!userSlug) {
      const records = await getAllFromIndexedDB(INDEXED_DB_NAME, RATINGS_STORE_NAME);
      userSlug = getMostFrequentUserSlug?.(records);
    }
    if (!userSlug) return;
    shownUserSlug = userSlug;

    const rows = await getCachedAllRows(userSlug);
    runLogged(
      'feature',
      'ratings table',
      () => openRatingsTableView({ rows, modalTitle: 'Tabulka hodnocení', initialScope: scope }),
      () => `${rows.length} rows`,
    );

    const redBadge = rootElement.querySelector('#cc-badge-red');
    const blackBadge = rootElement.querySelector('#cc-badge-black');
    redBadge?.blur();
    blackBadge?.blur();
  }

  const HOVER_TOGGLE_DELAY_MS = 200;

  let normalListeners = [];

  // OPTIMIZATION: Only modify the specific menu button, preventing CSFD native scripts
  // from freezing the browser by trying to open all native dropdowns at once.
  function setHoverState(menuButton, isHovered) {
    if (isHovered) {
      menuButton.classList.add('hovered', 'active');
      document.body.classList.add('cc-menu-open');
    } else {
      menuButton.classList.remove('hovered', 'active');
      document.body.classList.remove('cc-menu-open');
    }
  }

  function clearNormalListeners() {
    normalListeners.forEach(({ el, type, handler }) => el.removeEventListener(type, handler));
    normalListeners = [];
  }

  function clearPendingTimeouts(timeoutState) {
    clearTimeout(timeoutState.hoverTimeout);
    clearTimeout(timeoutState.hideTimeout);
  }

  function bindHoverHandlers(menuButton, timeoutState) {
    clearNormalListeners();

    // OPTIMIZATION: We only need to listen on the parent wrapper.
    // 'mouseenter' and 'mouseleave' naturally cover child elements like the dropdown.
    const onEnter = () => {
      clearTimeout(timeoutState.hideTimeout);
      timeoutState.hoverTimeout = setTimeout(() => {
        setHoverState(menuButton, true);
      }, HOVER_TOGGLE_DELAY_MS);
    };

    const onLeave = () => {
      clearTimeout(timeoutState.hoverTimeout);
      timeoutState.hideTimeout = setTimeout(() => {
        setHoverState(menuButton, false);
      }, HOVER_TOGGLE_DELAY_MS);
    };

    menuButton.addEventListener('mouseenter', onEnter);
    menuButton.addEventListener('mouseleave', onLeave);
    normalListeners.push({ el: menuButton, type: 'mouseenter', handler: onEnter });
    normalListeners.push({ el: menuButton, type: 'mouseleave', handler: onLeave });
  }

  function initializeSettingsMenuHover(menuButton) {
    if (typeof menuButton === 'string') {
      menuButton = document.querySelector(menuButton);
    }
    // Handle jQuery objects if they accidentally get passed
    if (!(menuButton instanceof Element) && menuButton && menuButton.jquery) {
      menuButton = menuButton[0];
    }

    if (!menuButton) return;

    let hoverTimeout;
    let hideTimeout;
    let pinnedOpen = false;
    let dragCleanup;
    const dropdown = menuButton.querySelector('.dropdown-content.cc-settings');
    const originalDropdownParent = dropdown?.parentNode;
    const originalDropdownNextSibling = dropdown?.nextSibling || null;

    const timeoutState = {
      get hoverTimeout() {
        return hoverTimeout;
      },
      set hoverTimeout(value) {
        hoverTimeout = value;
      },
      get hideTimeout() {
        return hideTimeout;
      },
      set hideTimeout(value) {
        hideTimeout = value;
      },
    };

    const enableNormalHover = () => {
      if (pinnedOpen) return;
      bindHoverHandlers(menuButton, timeoutState);
    };

    const resetPinnedPosition = () => {
      if (!dropdown) return;
      dropdown.style.left = '';
      dropdown.style.right = '30px';
      dropdown.style.top = '30px';
    };

    const attachDropdownToBody = () => {
      if (!dropdown || dropdown.parentNode === document.body) return;
      document.body.appendChild(dropdown);
    };

    const restoreDropdownToMenu = () => {
      if (!dropdown || !originalDropdownParent || dropdown.parentNode === originalDropdownParent) return;

      if (originalDropdownNextSibling && originalDropdownNextSibling.parentNode === originalDropdownParent) {
        originalDropdownParent.insertBefore(dropdown, originalDropdownNextSibling);
        return;
      }

      originalDropdownParent.appendChild(dropdown);
    };

    const destroyDragBehavior = () => {
      if (typeof dragCleanup === 'function') {
        dragCleanup();
        dragCleanup = undefined;
      }
    };

    const enablePinnedDragging = () => {
      if (!dropdown) return;

      destroyDragBehavior();

      const dragHandle = dropdown.querySelector('.left-head');
      if (!dragHandle) return;

      const onMouseDown = (event) => {
        if (!pinnedOpen) return;
        if (event.button !== 0) return;
        if (event.target instanceof Element && event.target.closest('a, button, input, select, textarea, label')) return;

        event.preventDefault();
        const rect = dropdown.getBoundingClientRect();
        const startOffsetX = event.clientX - rect.left;
        const startOffsetY = event.clientY - rect.top;

        dropdown.style.right = 'auto';
        dropdown.style.left = `${rect.left}px`;
        dropdown.style.top = `${rect.top}px`;

        const onMouseMove = (moveEvent) => {
          const maxLeft = Math.max(0, window.innerWidth - rect.width);
          const maxTop = Math.max(0, window.innerHeight - rect.height);
          const nextLeft = Math.min(maxLeft, Math.max(0, moveEvent.clientX - startOffsetX));
          const nextTop = Math.min(maxTop, Math.max(0, moveEvent.clientY - startOffsetY));

          dropdown.style.left = `${nextLeft}px`;
          dropdown.style.top = `${nextTop}px`;
        };

        const onMouseUp = () => {
          window.removeEventListener('mousemove', onMouseMove, true);
          window.removeEventListener('mouseup', onMouseUp, true);
        };

        window.addEventListener('mousemove', onMouseMove, true);
        window.addEventListener('mouseup', onMouseUp, true);
      };

      dragHandle.addEventListener('mousedown', onMouseDown);
      dragCleanup = () => {
        dragHandle.removeEventListener('mousedown', onMouseDown);
      };
    };

    const openPinned = () => {
      pinnedOpen = true;
      clearPendingTimeouts(timeoutState);
      clearNormalListeners();
      attachDropdownToBody();
      dropdown?.classList.add('cc-settings-pinned-root');
      resetPinnedPosition();
      enablePinnedDragging();
      setHoverState(menuButton, true);
    };

    const closePinned = () => {
      pinnedOpen = false;
      clearPendingTimeouts(timeoutState);
      destroyDragBehavior();
      dropdown?.classList.remove('cc-settings-pinned-root');
      resetPinnedPosition();
      restoreDropdownToMenu();
      setHoverState(menuButton, false);
      enableNormalHover();
    };

    const togglePinned = () => {
      if (pinnedOpen) {
        closePinned();
        return false;
      }

      openPinned();
      return true;
    };

    menuButton.__ccSettingsMenuController = {
      openPinned,
      closePinned,
      togglePinned,
      isPinnedOpen() {
        return pinnedOpen;
      },
    };

    enableNormalHover();
  }

  /**
   * Categories of the CC menu: opening and closing (remembered), "open / close all", counts of the switches
   * that are on, and the search.
   */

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
  function searchMenuConfig(config, query) {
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
  function buildCategoryHeadHtml({ id, category, iconPath }) {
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
  function initializeMenuCategories(menu, { config, groupCollapsers }) {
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

    const updateShowRatingsUI = () => {
      const enabled = getBoolSetting(SHOW_RATINGS_KEY, true);
      const groupConfig = findMenuConfigItem('cc-show-ratings');
      const body = queryMenu('#cc-show-ratings-group-body');
      const areReviewIconsOn = getBoolSetting(SHOW_REVIEW_ICONS_KEY, true);

      for (const child of groupConfig?.childrenItems || []) {
        const childToggle = queryMenu(`#${child.id}`);
        const isIdle = child.storageKey === SHOW_REVIEW_ICONS_IN_TEXTS_KEY && !areReviewIconsOn;
        if (childToggle) childToggle.disabled = !enabled || isIdle;
      }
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
            item.action
              ? `
              <button type="button" class="cc-setting-action" id="${item.action.id}" title="${escapeHtml(item.action.label)}" aria-label="${escapeHtml(item.action.label)}">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="${item.action.iconPath}"/></svg>
              </button>`
              : ''
          }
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
      <div class="cc-setting-group ${wrapperClass}" id="${item.id}-group">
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
      MENU_CONFIG.forEach((cat) => {
        generatedHtml += buildCategoryHeadHtml(cat);
        cat.items.forEach((item) => {
          if (item.type === 'toggle') generatedHtml += buildToggleHtml(item);
          else if (item.type === 'group') generatedHtml += buildGroupHtml(item);
        });
        generatedHtml += `</div></section>`;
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
        if (callback) callback();
      });
    }

    const groupCollapsers = new Map(); // group element id → opening for the search and back
    function bindGroupCollapse(groupId, toggleId, bodyId, storageKey) {
      const group = queryMenu(`#${groupId}`);
      const toggle = queryMenu(`#${toggleId}`);
      const body = queryMenu(`#${bodyId}`);
      if (!toggle || !body) return;

      const setCollapsed = (collapsed) => {
        if (group) group.classList.toggle('is-collapsed', collapsed);
        toggle.setAttribute('aria-expanded', String(!collapsed));
        body.hidden = collapsed;
      };

      const restoreCollapsed = () => setCollapsed(getBoolSetting(storageKey, true));
      groupCollapsers.set(groupId, { expand: () => setCollapsed(false), restore: restoreCollapsed });
      restoreCollapsed();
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

    const menuCategories = initializeMenuCategories(settingsButton.querySelector('.cc-settings'), {
      config: MENU_CONFIG,
      groupCollapsers,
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
      if (name) showSettingsInfoToast(`Recenze uživatele ${name} jsou skryté. Vrátit je lze v menu CC.`);
    });

    renderPills();
    updateHoverPreviewUI();
    updateHideReviewsUI();
    updateLinkIconsUI();
    updateFilmActionsUI();
    updateFilmTabsUI();
    updateShowRatingsUI();

    queryMenu('#cc-edit-home-btn')?.addEventListener('click', () => {
      closeSettingsShortcutMenu();
      openHomeEdit();
    });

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
      updateLinkIconsUI();
      updateFilmActionsUI();
      updateFilmTabsUI();
      updateShowRatingsUI();
      updateDevState();
      menuCategories.refresh();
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
      localStorage.removeItem(MENU_OPEN_CATEGORIES_KEY);
      localStorage.removeItem(HIDE_HOME_PANELS_KEY);
      localStorage.removeItem(HIDDEN_PANELS_LIST_KEY);
      localStorage.removeItem(HOME_PANELS_ORDER_KEY);
      localStorage.removeItem(HOME_TRAILERS_WIDE_KEY);
      localStorage.removeItem(PROFILE_NO_AD_KEY);
      localStorage.removeItem(MY_DISCUSSIONS_HIDDEN_LIST_KEY);
      localStorage.removeItem('cc_dev_mode');
      localStorage.removeItem('cc_creator_preview_cache_hours');
      localStorage.removeItem('cc_creator_preview_enabled');
      localStorage.removeItem('cc_creator_preview_show_birth');
      localStorage.removeItem('cc_creator_preview_show_photo_from');
      localStorage.removeItem('cc_creator_preview_section_collapsed');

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
  function createModifierTapDetector(key = 'Control') {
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
  function getCardPosition(link, card, pointerX, viewport) {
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

    applyReviewTextLinkIcons(root, '.cc-hover-preview-review-body a[href]');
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

  function initializeHoverPreviews() {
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

  /*
   * Click logging for the activity log: clicks on CC's own UI (menu buttons, modal buttons,
   * info icons...) and on ČSFD's rating stars, so a log shows what the user did right before
   * a problem. Clicks anywhere else on the page are not logged. Checkboxes are left out:
   * setting changes are logged with their value by settings.js.
   */

  const CLICKABLE_SELECTOR = 'button, a, [role="button"], summary, .cc-info-icon, .cc-switch';
  const CC_UI_SELECTOR = '[id^="cc-"], [class^="cc-"], [class*=" cc-"]';
  const MAX_LABEL_LENGTH = 50;

  function shorten(text) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    return clean.length > MAX_LABEL_LENGTH ? `${clean.slice(0, MAX_LABEL_LENGTH - 1)}…` : clean;
  }

  /** Visible text only: hidden badges (e.g. the "!" alert) are left out. */
  function visibleText(node) {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent;
    if (node.nodeType !== Node.ELEMENT_NODE || node.hidden) return '';
    return Array.from(node.childNodes, visibleText).join('');
  }

  /** Human-readable name of a clicked CC control: its text, aria-label or title, plus its id. */
  function describeClickTarget(element) {
    const text = shorten(element.getAttribute('aria-label') || visibleText(element) || element.getAttribute('title'));
    const id = element.id ? `#${element.id}` : '';
    const className = !id
      ? Array.from(element.classList || [])
          .filter((name) => name.startsWith('cc-'))
          .slice(0, 2)
          .map((name) => `.${name}`)
          .join('')
      : '';
    // Without an id or a CC class of its own, name the nearest CC container ("in #cc-badge-red").
    const container = !id && !className ? element.parentElement?.closest('[id^="cc-"]') : null;
    const where = id || className || (container ? `in #${container.id}` : '');
    return [text ? `"${text}"` : '', where].filter(Boolean).join(' ') || element.tagName.toLowerCase();
  }

  /** The log line for a click, or null when the click is not one we log. */
  function describeClick(target) {
    if (!(target instanceof Element)) return null;

    // ČSFD's own rating stars and "delete rating" on a film page.
    const star = target.closest('.stars-rating a.star[data-rating]');
    if (star) {
      const value = Number.parseInt(star.getAttribute('data-rating'), 10);
      const rating = value === 0 ? 'odpad' : `${ratingFromPercent(value)}*`;
      return `Clicked rating stars: ${rating} on ${location.pathname}`;
    }
    if (target.closest('a.delete-rating')) {
      return `Clicked "delete rating" on ${location.pathname}`;
    }

    const control = target.closest(CLICKABLE_SELECTOR);
    if (!control || !control.closest(CC_UI_SELECTOR)) return null;
    if (control.matches('.cc-switch') || control.querySelector?.('input[type="checkbox"]')) return null;
    return `Clicked ${describeClickTarget(control)}`;
  }

  let installed = false;

  function installClickLogging(root = document) {
    if (installed || !root?.addEventListener) return;
    installed = true;

    // Capture phase, so clicks are logged even when a handler stops propagation.
    root.addEventListener(
      'click',
      (event) => {
        try {
          const line = describeClick(event.target);
          if (line) logActivity('click', line);
        } catch {
          // Logging must never break a click.
        }
      },
      true,
    );
  }

  /*
   * "Moje diskuze" on the discussions overview page (/diskuze/sledovane/):
   * lets the user hide discussions they do not want to see there, and bring
   * them back later. Hidden ids are only stored locally; no requests are made.
   */

  const WATCHED_PAGE_REGEX = new RegExp(String.raw`/(?:${getCsfdPathAliasPattern('discussion')})/sledovan[eé]/`, 'i');
  const BOX_TITLES = ['moje diskuze', 'moje diskusie'];
  const DISCUSSION_ID_REGEX = /\/(\d+)-[^/]+\/?/;

  let showHidden = false;

  function readHiddenDiscussionIds() {
    try {
      const parsed = JSON.parse(localStorage.getItem(MY_DISCUSSIONS_HIDDEN_LIST_KEY) || '[]');
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  }

  function writeHiddenDiscussionIds(ids) {
    if (trySetItem(MY_DISCUSSIONS_HIDDEN_LIST_KEY, JSON.stringify([...new Set(ids)]))) {
      logActivity('settings', `My discussions: ${new Set(ids).size} hidden`);
    }
  }

  function findMyDiscussionsBox() {
    return [...document.querySelectorAll('section.box-discussion')].find((box) =>
      BOX_TITLES.includes((box.querySelector('h2')?.textContent || '').trim().toLowerCase()),
    );
  }

  function getRowDiscussionId(row) {
    const href = row.querySelector('a[href*="/diskuze/"], a[href*="/diskusie/"]')?.getAttribute('href') || '';
    return href.match(DISCUSSION_ID_REGEX)?.[1] || null;
  }

  function makeButton(className, text, title, onClick, ariaLabel = title) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.textContent = text;
    button.title = title;
    button.setAttribute('aria-label', ariaLabel);
    button.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      onClick();
    });
    return button;
  }

  /** (Re)builds the buttons and the hidden state of the "Moje diskuze" box. Safe to call repeatedly. */
  function applyMyDiscussions() {
    clearMyDiscussions();
    if (!WATCHED_PAGE_REGEX.test(window.location.pathname || '')) return;
    if (!getFeatureState(MY_DISCUSSIONS_HIDE_KEY, true)) return;

    const box = findMyDiscussionsBox();
    if (!box) return;

    const hidden = new Set(readHiddenDiscussionIds());
    let hiddenCount = 0;

    box.querySelectorAll('tr').forEach((row) => {
      const id = getRowDiscussionId(row);
      if (!id) return;

      const isHidden = hidden.has(id);
      row.classList.toggle('cc-md-hidden', isHidden && !showHidden);
      row.classList.toggle('cc-md-hidden-preview', isHidden && showHidden);
      if (isHidden) hiddenCount += 1;

      const cell = row.querySelector('td');
      const name = (row.querySelector('a')?.textContent || '').trim();
      cell?.append(
        isHidden
          ? makeButton('cc-md-btn cc-md-restore', '↺', 'Obnovit diskuzi (CC)', () => {
              writeHiddenDiscussionIds(readHiddenDiscussionIds().filter((x) => x !== id));
              applyMyDiscussions();
            }, `Obnovit diskuzi ${name}`)
          : makeButton('cc-md-btn cc-md-hide', '×', 'Skrýt diskuzi (CC)', () => {
              writeHiddenDiscussionIds([...readHiddenDiscussionIds(), id]);
              applyMyDiscussions();
            }, `Skrýt diskuzi ${name}`),
      );
    });

    if (hiddenCount === 0) showHidden = false;

    if (hiddenCount > 0) {
      const label = showHidden ? `Zavřít skryté (${hiddenCount})` : `Skryté (${hiddenCount})`;
      box.querySelector('h2')?.after(
        makeButton('cc-md-toggle', label, 'Zobrazit nebo skrýt vámi skryté diskuze (CC)', () => {
          showHidden = !showHidden;
          applyMyDiscussions();
        }),
      );
    }
  }

  /** Removes everything this module added and shows all rows again. */
  function clearMyDiscussions() {
    document.querySelectorAll('.cc-md-btn, .cc-md-toggle').forEach((el) => el.remove());
    document.querySelectorAll('.cc-md-hidden, .cc-md-hidden-preview').forEach((row) => {
      row.classList.remove('cc-md-hidden', 'cc-md-hidden-preview');
    });
  }

  /*
   * Creator (actor, director...) filmography: keep every film on a single line.
   * Long titles are cut with an ellipsis (CSS, see style.css) and the full title
   * is available as a tooltip. Page-only change, no requests.
   */

  const BODY_CLASS = 'cc-creator-one-line';
  const TITLE_MARKER = 'data-cc-title';

  function isEnabled() {
    return getFeatureState(CREATOR_ONE_LINE_KEY, false) && /\/(?:tvurce|tvorca)\//i.test(location.pathname);
  }

  // Tooltips are added lazily on hover, so rows loaded later (tabs, AJAX) work too.
  function addTitleOnHover(event) {
    const link = event.target instanceof Element ? event.target.closest('a.film-title-name') : null;
    if (!link || !document.body.classList.contains(BODY_CLASS) || link.hasAttribute('title')) return;

    link.setAttribute('title', link.textContent.trim());
    link.setAttribute(TITLE_MARKER, '');
  }

  let listening = false;

  function applyCreatorOneLine() {
    const body = document.body;
    if (!body) return;

    const enabled = isEnabled();
    body.classList.toggle(BODY_CLASS, enabled);

    if (enabled && !listening) {
      document.addEventListener('mouseover', addTitleOnHover);
      listening = true;
    } else if (!enabled && listening) {
      document.removeEventListener('mouseover', addTitleOnHover);
      listening = false;
    }

    if (!enabled) {
      document.querySelectorAll(`a[${TITLE_MARKER}]`).forEach((link) => {
        link.removeAttribute('title');
        link.removeAttribute(TITLE_MARKER);
      });
    }
  }

  /*
   * Pure data helpers for the "review draft autosave" feature.
   *
   * These functions are framework-free and DOM-free so they can be unit tested in
   * isolation (see tests/reviewDraftData.test.cjs). The DOM / localStorage
   * controller lives in review-draft.js and delegates here.
   */

  /** Minimum normalized length below which we require an exact match to call a draft "published". */
  const PUBLISH_MATCH_MIN_LENGTH = 15;

  /**
   * Derive a stable, page-scoped draft id.
   *
   * Prefers ČSFD's own `data-tinymce-autosave-id` (e.g. "film-comment-953802-lang1"),
   * stripping the trailing language suffix so all languages of one review share a
   * single record. Falls back to the film/season id parsed from the URL, which
   * resolves to the same number ČSFD uses for the autosave id.
   *
   * @param {string} [autosaveId] - value of a textarea's data-tinymce-autosave-id
   * @param {string} [pathname] - location.pathname, used as a fallback
   * @returns {string|null} draft id like "film-comment-953802", or null if undeterminable
   */
  function deriveDraftId(autosaveId, pathname = '') {
    const raw = String(autosaveId || '').trim();
    if (raw) {
      return raw.replace(/-lang\d+$/i, '');
    }

    const movieId = getMovieIdFromUrl(pathname);
    return Number.isFinite(movieId) ? `film-comment-${movieId}` : null;
  }

  /**
   * Parse the language index from a review textarea name like "languages[3][text]".
   * @param {string} name
   * @returns {string|null} the numeric index as a string ("1"|"2"|"3"), or null
   */
  function parseLanguageIndex(name) {
    const match = String(name || '').match(/languages\[(\d+)\]/);
    return match ? match[1] : null;
  }

  /** TinyMCE writes accented letters as named entities (&iacute;), a textarea decodes them all. */
  function decodeEntities(text) {
    if (!text.includes('&')) return text;
    const area = document.createElement('textarea');
    area.innerHTML = text;
    return area.value;
  }

  /**
   * Collapse rich-text review HTML to a comparable plain-text signature:
   * decode the handful of entities ČSFD emits, drop tags, collapse whitespace,
   * lowercase. Used both for "is this draft empty" and "was this draft published"
   * comparisons.
   * @param {string} html
   * @returns {string}
   */
  function normalizeReviewText(html) {
    const text = String(html ?? '')
      .replace(/<br\s*\/?>(?=\s*\S)/gi, ' ')
      .replace(/<\/(p|div|li|h[1-6])>/gi, ' ')
      .replace(/<[^>]*>/g, ' ');
    return decodeEntities(text)
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  /**
   * Convert review HTML to plain text suitable for the clipboard (keeps line
   * breaks from block-level tags, drops markup and decodes basic entities).
   * @param {string} html
   * @returns {string}
   */
  function htmlToPlainText(html) {
    const text = String(html ?? '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
      .replace(/<[^>]*>/g, '');
    return decodeEntities(text)
      .replace(/\u00a0/g, ' ')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  /**
   * Does any language of this draft contain real text?
   * @param {Record<string, string>} languages - map of langIndex -> HTML
   * @returns {boolean}
   */
  function draftHasContent(languages) {
    if (!languages || typeof languages !== 'object') return false;
    return Object.values(languages).some((html) => normalizeReviewText(html).length > 0);
  }

  /**
   * Return the language index of the first non-empty language in priority order
   * (Czech → Slovak → English → whatever else is present), or null if all empty.
   * @param {Record<string, string>} languages
   * @returns {string|null}
   */
  function getPrimaryLanguageIndex(languages) {
    if (!languages || typeof languages !== 'object') return null;
    const order = ['1', '2', '3', ...Object.keys(languages)];
    for (const lang of order) {
      if (normalizeReviewText(languages[lang]).length > 0) return lang;
    }
    return null;
  }

  /**
   * Decide whether a draft has been published, by comparing the rendered review
   * text on the page against each saved language of the draft.
   *
   * For non-trivial drafts a containment match is enough (the page may wrap or
   * truncate). Very short drafts require exact equality to avoid false positives.
   *
   * @param {string} publishedText - text content of the user's review on the page
   * @param {Record<string, string>} languages - draft languages map
   * @returns {boolean}
   */
  function isDraftPublished(publishedText, languages) {
    const normalizedPublished = normalizeReviewText(publishedText);
    if (!normalizedPublished || !languages) return false;

    return Object.values(languages).some((html) => {
      const normalizedDraft = normalizeReviewText(html);
      if (!normalizedDraft) return false;

      if (normalizedDraft.length < PUBLISH_MATCH_MIN_LENGTH) {
        return normalizedPublished === normalizedDraft;
      }

      // A draft longer than the published text is an edit that was not sent yet.
      const withoutSpaces = (text) => text.replace(/\s/g, '');
      return withoutSpaces(normalizedPublished).includes(withoutSpaces(normalizedDraft));
    });
  }

  /**
   * Build the localStorage key for a draft id.
   * @param {string} prefix
   * @param {string} draftId
   * @returns {string}
   */
  function buildDraftStorageKey(prefix, draftId) {
    return `${prefix}${draftId}`;
  }

  /**
   * Czech relative-time label for "saved X ago" UI. Falls back to an absolute
   * clock time once the draft is older than a day.
   * @param {number} savedAt - epoch ms
   * @param {number} [now] - epoch ms (injectable for tests)
   * @returns {string}
   */
  function formatDraftAge(savedAt, now = Date.now()) {
    const diffMs = Math.max(0, now - Number(savedAt || 0));
    const diffSec = Math.floor(diffMs / 1000);

    if (diffSec < 10) return 'právě teď';
    if (diffSec < 60) return `před ${diffSec} s`;

    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `před ${diffMin} min`;

    const diffHour = Math.floor(diffMin / 60);
    if (diffHour < 24) return `před ${diffHour} h`;

    try {
      return new Date(Number(savedAt)).toLocaleString('cs-CZ', {
        day: 'numeric',
        month: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  }

  /**
   * Format an absolute clock time (HH:MM:SS) for the "saved at" status pill.
   * @param {number} savedAt - epoch ms
   * @returns {string}
   */
  function formatClockTime(savedAt) {
    try {
      return new Date(Number(savedAt)).toLocaleTimeString('cs-CZ', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      return '';
    }
  }

  /*
   * Review draft autosave.
   *
   * Continuously persists a half-written film review to localStorage so it
   * survives refreshes, crashes, power loss and failed submits. When the user
   * reopens the review form a small banner offers to restore (or copy) the saved
   * draft. A draft on offer is never overwritten: new text is stored next to it
   * until the user restores or discards it. The draft is cleared automatically
   * once the review is detected at the top of the review list (i.e. the submit
   * actually succeeded).
   *
   * The Csfd page logic stays untouched — this module self-gates on the reviews
   * page and wires itself to ČSFD's native (TinyMCE) review form.
   */

  const REVIEWS_PAGE_REGEX = new RegExp(String.raw`/(?:${getCsfdPathSegmentPattern('reviews')})/`, 'i');
  const SAVE_DEBOUNCE_MS = 800;
  const MAX_SHOWN_DRAFTS = 3;
  const ATTACH_POLL_INTERVAL_MS = 300;
  const ATTACH_POLL_MAX_TICKS = 40; // ~12s — TinyMCE can be slow to initialise
  const PUBLISH_CHECK_DELAYS_MS = [700, 1500, 3000, 5000, 8000];

  let controller = null;

  function isReviewsPage() {
    return REVIEWS_PAGE_REGEX.test(globalThis.location?.pathname || '');
  }

  /** TinyMCE editor instance, if the page global is reachable in this userscript sandbox. */
  function getEditor(textareaId) {
    const tm = globalThis.tinymce;
    if (!tm || typeof tm.get !== 'function') return null;
    const editor = tm.get(textareaId);
    if (!editor || editor.removed) return null;
    return editor;
  }

  function getIframeBody(textareaId) {
    const iframe = document.getElementById(`${textareaId}_ifr`);
    try {
      return iframe?.contentDocument?.body || null;
    } catch {
      return null;
    }
  }

  function getFilmTitle() {
    const el = document.querySelector('.film-header-name h1, h1.film-title-name, .film-header h1, h1');
    return el?.textContent?.trim() || '';
  }

  function createController() {
    let enabled = getFeatureState(REVIEW_DRAFT_AUTOSAVE_ENABLED_KEY, true);
    let draftId = computeDraftId();
    let attachedForm = null;
    let entries = []; // [{ lang, textareaId, textarea }]
    const attachedEditors = new Set();
    const attachedBodies = new Set();
    let attachPollTimer = null;
    let attachPollTicks = 0;
    let saveTimer = null;
    let current = null; // { draftKey, languages, updatedAt, base } written in this form
    let offered = []; // drafts from earlier, newest first, waiting for Obnovit or Zahodit
    const removedIds = new Set(); // published, discarded or emptied; must not come back from the storage
    let indicatorEl = null;
    let bannerEl = null;
    let publishTimers = [];
    let observer = null;
    let observerDebounce = null;

    // ---- storage -----------------------------------------------------------
    function computeDraftId() {
      const autosaveId = document
        .querySelector('#review-form textarea[data-tinymce-autosave-id], textarea[data-tinymce-autosave-id]')
        ?.getAttribute('data-tinymce-autosave-id');
      return deriveDraftId(autosaveId, globalThis.location?.pathname || '');
    }

    function storageKey() {
      return draftId ? buildDraftStorageKey(REVIEW_DRAFT_STORAGE_PREFIX, draftId) : null;
    }

    function readDraft() {
      const key = storageKey();
      if (!key) return null;
      try {
        return JSON.parse(localStorage.getItem(key) || 'null');
      } catch {
        return null;
      }
    }

    /** Everything stored for this film, newest first. */
    function readStoredDrafts() {
      const record = readDraft();
      if (!record) return [];
      return [record, ...(record.older || [])]
        .map(({ draftKey, languages, updatedAt, base }) => ({
          draftKey: draftKey || String(updatedAt),
          languages,
          updatedAt,
          base,
        }))
        .filter((draft) => draftHasContent(draft.languages));
    }

    function forgetDraft(draft) {
      removedIds.add(draft.draftKey);
      offered = offered.filter((item) => item !== draft);
      if (current === draft) current = null;
    }

    /** The newest text is the record itself, the ones still on offer wait in "older". */
    function persist() {
      const key = storageKey();
      if (!key) return;

      // Another tab with the same film may have stored its own text since: keep it.
      const waiting = new Map([...offered, ...readStoredDrafts()].map((draft) => [draft.draftKey, draft]));
      offered = [...waiting.values()]
        .filter((draft) => draft.draftKey !== current?.draftKey && !removedIds.has(draft.draftKey))
        .sort((a, b) => b.updatedAt - a.updatedAt);

      const drafts = current ? [current, ...offered] : offered;
      if (drafts.length === 0) {
        removeDraft();
        return;
      }
      const record = {
        id: draftId,
        url: globalThis.location?.pathname || '',
        title: getFilmTitle(),
        ...drafts[0],
        older: drafts.slice(1),
      };
      if (!trySetItem(key, JSON.stringify(record))) console.error('[CC] Failed to persist review draft: storage is full');
    }

    /** "base" is the review published while this was written: as long as it is there, the draft was not sent. */
    function storeCurrent(languages) {
      current = {
        draftKey: current?.draftKey || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        languages,
        updatedAt: Date.now(),
        base: normalizeReviewText(getPublishedReviewText()),
      };
      persist();
    }

    function removeDraft() {
      const key = storageKey();
      if (!key) return;
      try {
        localStorage.removeItem(key);
      } catch {}
    }

    // ---- editor content I/O ------------------------------------------------
    function readLangHtml(entry) {
      const editor = getEditor(entry.textareaId);
      if (editor && typeof editor.getContent === 'function') {
        try {
          return editor.getContent() || '';
        } catch {}
      }
      const body = getIframeBody(entry.textareaId);
      if (body) return body.innerHTML || '';
      return entry.textarea?.value || '';
    }

    function writeLangHtml(entry, html) {
      const value = typeof html === 'string' ? html : '';
      const editor = getEditor(entry.textareaId);
      if (editor && typeof editor.setContent === 'function') {
        try {
          editor.setContent(value);
          editor.fire?.('change');
        } catch {}
      } else {
        const body = getIframeBody(entry.textareaId);
        if (body) body.innerHTML = value;
      }
      if (entry.textarea) entry.textarea.value = value;
    }

    function collectLanguages() {
      const languages = {};
      for (const entry of entries) {
        languages[entry.lang] = readLangHtml(entry);
      }
      return languages;
    }

    // ---- save flow ---------------------------------------------------------
    function onUserEdit() {
      if (!enabled || !attachedForm) return;
      setStatus('saving');
      clearTimeout(saveTimer);
      saveTimer = window.setTimeout(doSave, SAVE_DEBOUNCE_MS);
    }

    /** An arrow key or an opened form is not writing: the text is still what ČSFD put there. */
    function isFormUntouched(languages) {
      return entries.every((entry) => normalizeReviewText(languages[entry.lang]) === entry.originalText);
    }

    function doSave() {
      clearTimeout(saveTimer);
      saveTimer = null;
      if (!enabled || !attachedForm) return;
      const languages = collectLanguages();
      if (!draftHasContent(languages) || isFormUntouched(languages)) {
        if (current) {
          forgetDraft(current);
          persist();
        }
        setStatus('idle');
        return;
      }
      storeCurrent(languages);
      logActivity('draft', `Review draft saved (${draftId})`, 'debug');
      setStatus('saved', current.updatedAt);
    }

    // ---- status indicator --------------------------------------------------
    function ensureIndicator() {
      if (!attachedForm) return null;
      if (indicatorEl && attachedForm.contains(indicatorEl)) return indicatorEl;

      indicatorEl = document.createElement('span');
      indicatorEl.className = 'cc-review-draft-status';
      indicatorEl.setAttribute('aria-live', 'polite');

      const footer = attachedForm.querySelector('.box-footer-post') || attachedForm.querySelector('.box-footer');
      if (footer) {
        footer.classList.add('cc-review-draft-footer');
        // Append last so ČSFD's native "Zavřít / Přidat recenzi" buttons keep their
        // original left position and the save status sits on the right.
        footer.appendChild(indicatorEl);
      } else {
        attachedForm.appendChild(indicatorEl);
      }
      return indicatorEl;
    }

    function setStatus(state, time) {
      const el = ensureIndicator();
      if (!el) return;

      const map = {
        idle: { cls: 'is-idle', text: '💾 Koncept se ukládá automaticky' },
        saving: { cls: 'is-saving', text: '💾 Ukládám…' },
        saved: { cls: 'is-saved', text: `✓ Koncept uložen${time ? ` v ${formatClockTime(time)}` : ''}` },
        submitting: { cls: 'is-saving', text: '↑ Odesílám recenzi…' },
        published: { cls: 'is-saved', text: '✓ Recenze odeslána – koncept smazán' },
        restored: { cls: 'is-saved', text: '✓ Koncept obnoven' },
        copied: { cls: 'is-saved', text: '✓ Zkopírováno do schránky' },
      };
      const conf = map[state] || map.idle;
      el.className = `cc-review-draft-status ${conf.cls}`;
      el.textContent = conf.text;
    }

    // ---- restore banner ----------------------------------------------------
    function renderBanner() {
      hideBanner();
      if (!enabled || !attachedForm || offered.length === 0) return;

      bannerEl = document.createElement('div');
      bannerEl.className = 'cc-review-draft-banner';
      bannerEl.innerHTML = offered
        .slice(0, MAX_SHOWN_DRAFTS)
        .map(
          (draft, index) => `
      <div class="cc-review-draft-banner-row">
        <span class="cc-review-draft-banner-icon" aria-hidden="true">📝</span>
        <span class="cc-review-draft-banner-text">
          ${index === 0 ? 'Máte uložený rozepsaný koncept' : 'Starší koncept'}
          (<span class="cc-review-draft-banner-age">${formatDraftAge(draft.updatedAt)}</span>).
        </span>
        <span class="cc-review-draft-banner-actions">
          <button type="button" class="cc-review-draft-btn cc-review-draft-btn-primary" data-cc-draft-action="restore" data-index="${index}">Obnovit</button>
          <button type="button" class="cc-review-draft-btn" data-cc-draft-action="copy" data-index="${index}">Kopírovat</button>
          <button type="button" class="cc-review-draft-btn cc-review-draft-btn-ghost" data-cc-draft-action="discard" data-index="${index}">Zahodit</button>
        </span>
      </div>`,
        )
        .join('');

      bannerEl.addEventListener('click', (e) => {
        const button = e.target.closest('[data-cc-draft-action]');
        if (!button) return;
        e.preventDefault();
        const index = Number(button.dataset.index);
        const action = button.dataset.ccDraftAction;
        if (action === 'restore') restoreDraft(index);
        else if (action === 'copy') copyDraft(index);
        else if (action === 'discard') discardDraft(index);
      });

      attachedForm.insertBefore(bannerEl, attachedForm.firstChild);
    }

    function hideBanner() {
      bannerEl?.remove();
      bannerEl = null;
    }

    function restoreDraft(index) {
      doSave(); // text written since the last save
      const [draft] = offered.splice(index, 1);
      if (!draft) return;
      // What is in the form now stays on offer, so neither text is lost.
      if (current) offered.unshift(current);
      current = draft;
      for (const entry of entries) {
        const html = draft.languages?.[entry.lang];
        if (typeof html === 'string') writeLangHtml(entry, html);
      }
      persist();
      activatePrimaryLanguageTab(draft);
      logActivity('draft', `Review draft restored into the form (${draftId})`);
      renderBanner();
      setStatus('restored');
    }

    function activatePrimaryLanguageTab(draft) {
      const lang = getPrimaryLanguageIndex(draft.languages);
      if (!lang || !attachedForm) return;
      const tabLink = attachedForm.querySelector(`.tab-nav a[data-href=".language_${lang}"]`);
      if (tabLink) tabLink.click();
    }

    function copyDraft(index) {
      const draft = offered[index];
      if (!draft) return;
      const lang = getPrimaryLanguageIndex(draft.languages);
      const text = htmlToPlainText(draft.languages?.[lang] || '');
      if (!text) return;

      const done = () => setStatus('copied');
      try {
        if (navigator.clipboard?.writeText) {
          navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
        } else {
          fallbackCopy(text, done);
        }
      } catch {
        fallbackCopy(text, done);
      }
    }

    function fallbackCopy(text, done) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        done?.();
      } catch {}
      ta.remove();
    }

    function discardDraft(index) {
      logActivity('draft', `Review draft discarded by the user (${draftId})`);
      forgetDraft(offered[index]);
      persist();
      renderBanner();
      if (!current) setStatus('idle');
    }

    // ---- submit & publish detection ---------------------------------------
    function onSubmit() {
      if (!enabled || !attachedForm) return;
      const languages = collectLanguages();
      // Persist immediately — the network may drop during submit.
      clearTimeout(saveTimer);
      saveTimer = null;
      if (draftHasContent(languages) && !isFormUntouched(languages)) storeCurrent(languages);
      logActivity('draft', `Review submitted, waiting for it to appear (${draftId})`);
      setStatus('submitting');
      schedulePublishChecks();
    }

    function schedulePublishChecks() {
      clearPublishTimers();
      for (const delay of PUBLISH_CHECK_DELAYS_MS) {
        publishTimers.push(window.setTimeout(checkPublished, delay));
      }
    }

    function clearPublishTimers() {
      publishTimers.forEach((t) => clearTimeout(t));
      publishTimers = [];
    }

    function getPublishedReviewText() {
      const myReview = document.querySelector('article.my-review[data-film-review], article.my-review');
      if (!myReview) return '';
      const contentEl = myReview.querySelector('[data-film-review-content], .comment');
      return (contentEl || myReview).innerHTML;
    }

    /** Clears the stored drafts whose text is in the published review; the others stay. */
    function dropPublishedDrafts() {
      const publishedText = getPublishedReviewText();
      if (!publishedText) return false;
      const base = normalizeReviewText(publishedText);
      const published = readStoredDrafts().filter(
        (draft) => draft.base !== base && isDraftPublished(publishedText, draft.languages),
      );
      if (published.length === 0) return false;

      for (const { draftKey } of published) {
        removedIds.add(draftKey);
        if (current?.draftKey === draftKey) current = null;
      }
      persist();
      return true;
    }

    function checkPublished() {
      if (!dropPublishedDrafts()) return;
      logActivity('draft', `Review published, draft cleared (${draftId})`);
      renderBanner();
      setStatus('published');
      clearPublishTimers();
    }

    // ---- form wiring -------------------------------------------------------
    function attachToForm(form) {
      if (!enabled || !form) return;
      if (attachedForm === form) {
        // The same form after the feature was switched off and on again.
        if (!indicatorEl) {
          setStatus('idle');
          startAttachPolling();
          renderBanner();
        }
        return;
      }
      detachForm();

      attachedForm = form;
      draftId = computeDraftId();

      const textareas = form.querySelectorAll('textarea[name^="languages["]');
      entries = [];
      textareas.forEach((textarea) => {
        const lang = parseLanguageIndex(textarea.getAttribute('name'));
        if (!lang || !textarea.id) return;
        entries.push({ lang, textareaId: textarea.id, textarea, originalText: normalizeReviewText(textarea.defaultValue) });
        // Native textarea fallback (covers the pre-TinyMCE window and sandboxes
        // where the page's tinymce global is unreachable).
        textarea.addEventListener('input', onUserEdit);
      });

      form.addEventListener('submit', onSubmit);

      startAttachPolling();
      setStatus('idle');
      offered = readStoredDrafts();
      if (offered.length > 0) logActivity('draft', `Saved review draft offered for restore (${draftId})`);
      renderBanner();
    }

    function detachForm() {
      clearTimeout(saveTimer);
      saveTimer = null;
      stopAttachPolling();
      clearPublishTimers();
      if (attachedForm) {
        attachedForm.removeEventListener('submit', onSubmit);
        for (const entry of entries) entry.textarea?.removeEventListener('input', onUserEdit);
      }
      indicatorEl?.remove();
      indicatorEl = null;
      hideBanner();
      attachedEditors.clear();
      attachedBodies.clear();
      entries = [];
      attachedForm = null;
      current = null;
      offered = [];
    }

    function startAttachPolling() {
      stopAttachPolling();
      attachPollTicks = 0;
      const tick = () => {
        attachPollTicks += 1;
        const allReady = tryAttachLiveEditors();
        if (allReady || attachPollTicks >= ATTACH_POLL_MAX_TICKS) stopAttachPolling();
      };
      tick();
      attachPollTimer = window.setInterval(tick, ATTACH_POLL_INTERVAL_MS);
    }

    function stopAttachPolling() {
      if (attachPollTimer) clearInterval(attachPollTimer);
      attachPollTimer = null;
    }

    /** Attach live capture to each editor; returns true when every entry is wired. */
    function tryAttachLiveEditors() {
      let allReady = true;
      for (const entry of entries) {
        let ready = false;

        const editor = getEditor(entry.textareaId);
        if (editor && !attachedEditors.has(entry.textareaId)) {
          editor.on('input keyup paste cut Undo Redo', onUserEdit);
          attachedEditors.add(entry.textareaId);
        }
        if (attachedEditors.has(entry.textareaId)) ready = true;

        const body = getIframeBody(entry.textareaId);
        if (body && !attachedBodies.has(entry.textareaId)) {
          body.addEventListener('input', onUserEdit);
          body.addEventListener('keyup', onUserEdit);
          attachedBodies.add(entry.textareaId);
        }
        if (attachedBodies.has(entry.textareaId)) ready = true;

        if (!ready) allReady = false;
      }
      return allReady;
    }

    // ---- DOM observation ---------------------------------------------------
    function handleMutations() {
      if (observerDebounce) return;
      observerDebounce = window.setTimeout(() => {
        observerDebounce = null;

        const form = document.getElementById('review-form');
        if (form) {
          if (enabled) attachToForm(form);
        } else if (attachedForm) {
          detachForm();
        }

        if (readDraft()) checkPublished();
      }, 150);
    }

    // ---- public lifecycle --------------------------------------------------
    function start() {
      // Clear a draft that was already published before this page loaded
      // (e.g. submitted, then the page reloaded).
      reconcileOnLoad();

      const form = document.getElementById('review-form');
      if (form && enabled) attachToForm(form);

      // Reopening the form (native "Přidat/Upravit recenzi" / edit pencil) should
      // re-surface the restore banner for a draft saved earlier this session.
      document.addEventListener('click', onPossibleOpenClick, true);

      // Text typed just before leaving the page.
      window.addEventListener('pagehide', () => {
        if (saveTimer) doSave();
      });

      const root = document.querySelector('div.page-content') || document.body;
      observer = new MutationObserver(handleMutations);
      observer.observe(root, { childList: true, subtree: true });
    }

    function onPossibleOpenClick(e) {
      if (!enabled) return;
      if (!e.target.closest('#review-add-button, [data-open-review-form]')) return;
      window.setTimeout(() => {
        const form = document.getElementById('review-form');
        if (form) attachToForm(form);
      }, 350);
    }

    function reconcileOnLoad() {
      if (dropPublishedDrafts()) {
        logActivity('draft', `Review found published after reload, draft cleared (${draftId})`);
      }
    }

    function setEnabled(next) {
      enabled = !!next;
      if (enabled) {
        const form = document.getElementById('review-form');
        if (form) attachToForm(form);
      } else {
        clearTimeout(saveTimer);
        saveTimer = null;
        stopAttachPolling();
        clearPublishTimers();
        indicatorEl?.remove();
        indicatorEl = null;
        hideBanner();
      }
    }

    return { start, setEnabled };
  }

  /** Wire up review draft autosave (no-op outside the reviews page). */
  function initializeReviewDraftAutosave() {
    if (controller) return controller;
    if (!isReviewsPage()) return null;
    controller = createController();
    controller.start();
    return controller;
  }

  /** Toggle handler — called from main.js when the settings switch changes. */
  function setReviewDraftAutosaveEnabled(enabled) {
    controller?.setEnabled(enabled);
  }

  /** Short page description for the log, e.g. "film /film/410649/recenze/" (no user names, see activity-log.js). */
  function describePage(csfd) {
    const path = location.pathname || '/';
    let type = 'other';
    if (path === '/') type = 'homepage';
    else if (path.startsWith('/film/')) type = 'film';
    else if (csfd.isOnCreatorPage()) type = 'creator';
    else if (csfd.isOnUserProfilePage()) type = csfd.isOnOtherUserProfilePage() ? 'foreign profile' : 'own profile';
    else if (/^\/(?:diskuze|diskusie)\//i.test(path)) type = 'discussion';
    else if (/^\/(?:zebricky|rebricky)\//i.test(path)) type = 'charts';
    return `${type} ${path}${location.search ? ' (with query)' : ''}`;
  }

  (async () => {
    console.debug('🟣 Script started');
    installConsoleCapture();
    installErrorCapture();

    runLogged('startup', 'homepage panels before paint', () => startHomeLayoutEarly());
    runLogged('startup', 'profile layout before paint', () => startProfileLayoutEarly());

    await delay(20);

    if (document.readyState === 'loading') {
      await new Promise((resolve) => window.addEventListener('DOMContentLoaded', resolve));
    }

    // Initialise the CSFD helper and add the settings button in parallel so neither
    // blocks the other — the button DOM insertion now happens immediately inside
    // addSettingsButton(), so it appears as soon as jQuery can find the header bar.
    const csfd = new Csfd(document.querySelector('div.page-content'));
    console.debug('🟣 Adding main button + initialising CSFD-Compare in parallel');
    logActivity('page', `Page: ${describePage(csfd)} · ${getProfileLinkElement() ? 'logged in' : 'not logged in'}`);
    installClickLogging();
    await Promise.all([
      runLogged('startup', 'settings menu', () => addSettingsButton()),
      runLogged('startup', 'ratings and page features', () => csfd.initialize()),
    ]);

    // The stored preference is honoured inside csfd.initialize(); no need
    // to invoke showAllCreatorTabs here unconditionally.  The toggle listener
    // below will react if the user changes the setting later.

    window.addEventListener('cc-show-all-creator-tabs-toggled', (ev) => {
      try {
        const enabled = !!ev?.detail?.enabled;
        if (enabled) {
          csfd.showAllCreatorTabs();
        } else {
          csfd.restoreCreatorTabs();
        }
      } catch (err) {
        console.error('[CC] show-all-creator-tabs toggle handler failed:', err);
      }
    });

    window.addEventListener(
      'cc-revert-star-style-toggled',
      loggedHandler('feature', 'revert star style (setting changed)', (ev) => {
        if (ev?.detail?.enabled) {
          csfd.revertStarStyle();
        } else {
          csfd.restoreStarStyle();
        }
      }),
    );

    const countStars = () => `${document.querySelectorAll('a[data-cc-star-added="true"]').length} links with stars`;
    await runLogged('feature', 'film buttons visibility', () => applyFilmActionVisibility());
    const describeHiddenTabs = (hidden) => (hidden.length ? `hidden: ${hidden.join(', ')}` : 'none hidden');
    await runLogged('feature', 'film tabs visibility', () => applyFilmTabsVisibility(), describeHiddenTabs);
    window.addEventListener(
      FILM_TABS_UPDATED_EVENT,
      loggedHandler('feature', 'film tabs visibility (setting changed)', () => applyFilmTabsVisibility()),
    );
    await runLogged('feature', 'my discussions', () => applyMyDiscussions());
    await runLogged('feature', 'creator one line', () => applyCreatorOneLine());
    window.addEventListener(
      CREATOR_ONE_LINE_UPDATED_EVENT,
      loggedHandler('feature', 'creator one line (setting changed)', () => applyCreatorOneLine()),
    );
    window.addEventListener(
      MY_DISCUSSIONS_UPDATED_EVENT,
      loggedHandler('feature', 'my discussions (setting changed)', () => applyMyDiscussions()),
    );
    window.addEventListener(
      FILM_ACTIONS_UPDATED_EVENT,
      loggedHandler('feature', 'film buttons visibility (setting changed)', () => applyFilmActionVisibility()),
    );

    console.debug('🟣 Adding stars (first pass)');
    await runLogged('feature', 'stars', () => csfd.addStars(), countStars);
    await runLogged('feature', 'review card', () => initializeReviewIconCard((movieId) => csfd.stars[movieId]));
    await runLogged('feature', 'gallery image links', () => csfd.addGalleryImageFormatLinks());
    await runLogged('feature', 'link icons', () => csfd.addConfiguredLinkIcons());
    await runLogged('feature', 'hover previews', () => initializeHoverPreviews());
    await runLogged('feature', 'profile layout', () => initializeProfileLayout());
    await runLogged('feature', 'review draft autosave', () => initializeReviewDraftAutosave());
    await runLogged('feature', 'review backup', () => initializeReviewBackup());

    // CSFD loads some page sections asynchronously (Nette snippets, TV-tips table,
    // etc.).  Re-run addStars once the page is fully loaded and once more a bit
    // later to catch any sections that arrive after the load event.
    let addStarsRunning = false;
    let addStarsQueued = false;
    let linkIconObserverTimer = null;
    const rerunStars = () => {
      if (addStarsRunning) {
        addStarsQueued = true;
        return;
      }

      addStarsRunning = true;
      runLogged('feature', 'stars (page update)', () => csfd.addStars(), countStars)
        .finally(() => {
          addStarsRunning = false;
          if (addStarsQueued) {
            addStarsQueued = false;
            window.setTimeout(rerunStars, 0);
          }
        });
    };
    if (document.readyState === 'complete') {
      rerunStars();
    } else {
      window.addEventListener('load', rerunStars, { once: true });
    }

    // Watch for content injected into the DOM after initial load (e.g. pagination
    // clicks, lazy-loaded boxes and AJAX-replies in discussions) and add stars to any new film links.
    // Debounced so that the star elements addStars() itself inserts don't trigger
    // an infinite loop of observer → addStars → insert → observer → ...
    let starObserverTimer = null;
    let forumObserverTimer = null;

    const FILM_LINK_SELECTOR = 'a[href*="/film/"]';
    const RATING_BOX_SELECTOR = '.film-rating-average, .my-rating, .mobile-film-rating-detail';
    const REVIEW_HEADER_SELECTOR = '.article-header-review-name';
    const GALLERY_PICTURE_SELECTOR = '.gallery-item picture';
    const MY_DISCUSSION_SELECTOR = '.box-discussion tr';
    const FORUM_POST_SELECTOR = '.article-forum-item, article.article-forum';
    const LINK_ICON_SELECTOR =
      'a[href*="/film/"], a[href*="/tvurce/"], a[href*="/tvorca/"], a[href*="/uzivatel/"], a[href*="youtube.com"], a[href*="youtu.be"], a[href*="store.steampowered.com"], a[href*="wikipedia.org"], a[href*="anidb.net"], a[href*="myanimelist.net"], .article-content.article-content-justify, .article-content.article-content-icons, .article-news-content.article-content-justify, span.comment';

    const CONTENT_SELECTORS = {
      film: FILM_LINK_SELECTOR,
      forum: FORUM_POST_SELECTOR,
      linkIcon: LINK_ICON_SELECTOR,
      ratingBox: RATING_BOX_SELECTOR,
      review: REVIEW_HEADER_SELECTOR,
      gallery: GALLERY_PICTURE_SELECTOR,
      myDiscussion: MY_DISCUSSION_SELECTOR,
    };

    // Which kinds of content were added to the page.
    const classifyMutations = (mutationList) => {
      const found = Object.fromEntries(Object.keys(CONTENT_SELECTORS).map((kind) => [kind, false]));
      const hit = (node, selector) => node.matches(selector) || node.querySelector(selector) !== null;

      for (const mutation of mutationList) {
        for (const node of mutation.addedNodes) {
          if (!(node instanceof Element)) continue;
          for (const [kind, selector] of Object.entries(CONTENT_SELECTORS)) {
            found[kind] = found[kind] || hit(node, selector);
          }
        }
      }

      return found;
    };

    const contentObserver = new MutationObserver((mutationList) => {
      const changes = classifyMutations(mutationList);
      // These four only add what is missing, so they need no debounce to avoid a loop.
      if (changes.ratingBox) runLogged('feature', 'rating box (page update)', () => csfd.refreshRatingBox());
      if (changes.review) runLogged('feature', 'hide selected reviews (page update)', () => applyHiddenReviewers());
      if (changes.gallery) runLogged('feature', 'gallery links (page update)', () => csfd.addGalleryImageFormatLinks());
      if (changes.myDiscussion) runLogged('feature', 'my discussions (page update)', () => applyMyDiscussions());
      if (changes.film) {
        if (starObserverTimer === null) {
          starObserverTimer = window.setTimeout(() => {
            starObserverTimer = null;
            rerunStars();
          }, 200);
        }
      }

      // If the DOM update contained a forum post, redraw the self-reply buttons!
      if (changes.forum) {
        if (forumObserverTimer === null) {
          forumObserverTimer = window.setTimeout(() => {
            forumObserverTimer = null;
            runLogged('feature', 'self-reply button (page update)', () => csfd.enableSelfReplyInDiscussions());
            runLogged('feature', 'post permalinks (page update)', () => csfd.addPostPermalinks());
          }, 200);
        }
      }

      if (changes.linkIcon) {
        if (linkIconObserverTimer === null) {
          linkIconObserverTimer = window.setTimeout(() => {
            linkIconObserverTimer = null;
            runLogged('feature', 'link icons (page update)', () => csfd.addConfiguredLinkIcons(pageContent));
          }, 200);
        }
      }
    });

    const pageContent = document.querySelector('div.page-content') || document.body;
    contentObserver.observe(pageContent, { childList: true, subtree: true });

    window.addEventListener(
      'cc-gallery-image-links-toggled',
      loggedHandler('feature', 'cc-gallery-image-links-toggled', () => {
        return csfd.addGalleryImageFormatLinks();
      }),
    );

    window.addEventListener(
      'cc-link-icons-updated',
      loggedHandler('feature', 'cc-link-icons-updated', () => {
        csfd.refreshLinkIcons(pageContent);
      }),
    );

    // wire up legacy‑style toggles
    window.addEventListener(
      'cc-clickable-header-boxes-toggled',
      loggedHandler('feature', 'cc-clickable-header-boxes-toggled', (ev) => {
        if (ev?.detail?.enabled) {
          csfd.clickableHeaderBoxes();
        } else {
          csfd.clearClickableHeaderBoxes();
        }
      }),
    );
    window.addEventListener(
      'cc-ratings-estimate-toggled',
      loggedHandler('feature', 'cc-ratings-estimate-toggled', (ev) => {
        if (ev?.detail?.enabled) {
          csfd.ratingsEstimate();
        } else {
          csfd.clearRatingsEstimate();
        }
      }),
    );
    window.addEventListener(
      'cc-ratings-from-favorites-toggled',
      loggedHandler('feature', 'cc-ratings-from-favorites-toggled', (ev) => {
        if (ev?.detail?.enabled) {
          csfd.ratingsFromFavorites();
        } else {
          csfd.clearRatingsFromFavorites();
        }
      }),
    );
    window.addEventListener(
      'cc-add-ratings-date-toggled',
      loggedHandler('feature', 'cc-add-ratings-date-toggled', (ev) => {
        if (ev?.detail?.enabled) {
          csfd.addRatingsDate();
        } else {
          csfd.clearRatingsDate();
        }
      }),
    );
    window.addEventListener(
      'cc-self-reply-toggled',
      loggedHandler('feature', 'cc-self-reply-toggled', (ev) => {
        if (ev?.detail?.enabled) {
          csfd.enableSelfReplyInDiscussions();
        } else {
          csfd.clearSelfReplyInDiscussions();
        }
      }),
    );

    window.addEventListener(
      'cc-post-permalink-toggled',
      loggedHandler('feature', 'cc-post-permalink-toggled', (ev) => {
        if (ev?.detail?.enabled) {
          csfd.addPostPermalinks();
        } else {
          csfd.clearPostPermalinks();
        }
      }),
    );

    window.addEventListener(
      'cc-review-draft-autosave-toggled',
      loggedHandler('feature', 'cc-review-draft-autosave-toggled', (ev) => {
        setReviewDraftAutosaveEnabled(!!ev?.detail?.enabled);
      }),
    );

    // Disable Option 2 if not logged in (now using utility)
    setControlsDisabledByLoginState(csfd.getIsLoggedIn(), ['option2']);
  })();

})();
