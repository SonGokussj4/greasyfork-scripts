/*
 * Local activity log: a ring buffer in localStorage that records what the user and
 * the script did (page loads, clicks in CC, settings, ratings, sync, errors), so a
 * problem can be inspected or copied into a bug report. Nothing is ever sent anywhere.
 *
 * Levels: debug < info < warn < error. Debug entries (feature runs, previews opened)
 * are only stored while DEV mode is on, so normal use doesn't flood the log.
 */
import { ACTIVITY_LOG_KEY, SCRIPTNAME, VERSION } from './config.js';

export const ACTIVITY_LOG_MAX_ENTRIES = 2000;
export const ACTIVITY_LOG_LEVELS = Object.freeze(['debug', 'info', 'warn', 'error']);
const MAX_MESSAGE_LENGTH = 300;
const DEDUPE_WINDOW_MS = 5000;
const DEV_MODE_KEY = 'cc_dev_mode';

/** True while the CC DEV mode is on (debug entries are kept only then). */
export function isDevModeOn() {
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
export function sanitizeMessage(message) {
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
  try {
    localStorage.setItem(ACTIVITY_LOG_KEY, JSON.stringify(entries.slice(-ACTIVITY_LOG_MAX_ENTRIES)));
  } catch {
    // Storage unavailable or full: logging must never break the script.
  }
}

/** Appends one entry. level: 'debug' | 'info' | 'warn' | 'error'; debug is kept only in DEV mode. */
export function logActivity(area, message, level = 'info') {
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

export function getActivityLog() {
  return readEntries();
}

export function clearActivityLog() {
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
export async function runLogged(area, label, fn, describe) {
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
export function loggedHandler(area, label, handler) {
  return (...args) => runLogged(area, label, () => handler(...args));
}

const SETTING_RECHECK_DELAY_MS = 2000;

/**
 * Logs a settings change (before → after) and checks that it stuck: right away that the
 * value was saved, and again after a moment that nothing changed it back (in storage or
 * on the switch). Problems are logged as error / warn.
 */
const settingChangeTokens = new Map();

export function logSettingChange({ name, storageKey, before, after, element = null }) {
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

export function formatActivityTimestamp(timestamp) {
  const d = new Date(timestamp);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** Browser name + major version from the user agent, e.g. "Chrome 131" or "Firefox 133". */
export function describeBrowser(userAgent = globalThis.navigator?.userAgent || '') {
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
export function describeScriptHandler() {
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
export function getActivityLogHeader({ loggedIn } = {}) {
  const host = globalThis.location?.hostname || '';
  const site = host.endsWith('.sk') ? 'csfd.sk' : host.endsWith('.cz') ? 'csfd.cz' : host || 'unknown site';
  const login = loggedIn === undefined ? '' : `, ${loggedIn ? 'přihlášen' : 'nepřihlášen'}`;
  return [
    `${SCRIPTNAME} ${VERSION} · ${site}${login}`,
    `${describeBrowser()} · ${describeScriptHandler()} · DEV ${isDevModeOn() ? 'zapnutý' : 'vypnutý'}`,
  ].join('\n');
}

/** Plain-text version for the "Copy" button (newest last, one line per entry). */
export function formatActivityLogText(entries = readEntries(), { header = '' } = {}) {
  const lines = entries.map(
    (e) => `${formatActivityTimestamp(e.t)} ${String(e.level).toUpperCase().padEnd(5)} [${e.area}] ${e.msg}`,
  );
  return header ? `${header}\n\n${lines.join('\n')}` : lines.join('\n');
}

let consoleCaptureInstalled = false;
let errorCaptureInstalled = false;

/** Test helper: allows installConsoleCapture() / installErrorCapture() to run again. */
export function resetConsoleCaptureForTests() {
  consoleCaptureInstalled = false;
  errorCaptureInstalled = false;
}

/**
 * Mirrors console.warn / console.error calls that start with a "[CC" tag into the log,
 * so existing error reporting shows up without touching every call site.
 */
export function installConsoleCapture() {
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
export function isOwnError(error, filename = '') {
  const stack = error instanceof Error ? String(error.stack || '') : '';
  return OWN_STACK_REGEX.test(stack) || OWN_STACK_REGEX.test(String(filename || ''));
}

/** Logs uncaught errors and unhandled promise rejections that come from CC. */
export function installErrorCapture(target = globalThis.window) {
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
