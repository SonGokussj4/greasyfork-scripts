import { PROFILE_LINK_SELECTOR, USER_SLUG_REGEX } from './config.js';

export function delay(t) {
  return new Promise((resolve) => setTimeout(resolve, t));
}

// Escape HTML to prevent XSS from weird CSFD data
export const escapeHtml = (str) =>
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
export function extractUserSlug(href) {
  return String(href || '').match(USER_SLUG_REGEX)?.[1];
}

/**
 * Extract the readable username from a user slug.
 * @param {string} slug - slug like "12345-username"
 * @returns {string|undefined}
 */
export function extractUsernameFromUserSlug(slug) {
  return String(slug || '').match(/^\d+-(.+)$/)?.[1];
}

/**
 * Extract the readable username directly from a ČSFD profile href.
 * @param {string} href - path like "/uzivatel/12345-username/"
 * @returns {string|undefined}
 */
export function extractUsernameFromHref(href) {
  return extractUsernameFromUserSlug(extractUserSlug(href));
}

/** Returns the profile link element for the logged-in user, or null. */
export function getProfileLinkElement() {
  return document.querySelector(PROFILE_LINK_SELECTOR);
}

/**
 * Parse a star-rating value from a ČSFD `.stars` element.
 * ČSFD rates in half stars: "stars stars-3 stars-half" is 3.5, "stars stars-0 stars-half" is 0.5,
 * "stars trash" is odpad (0). "stars-0-withtrash" is the empty placeholder of an unrated film.
 * @param {Element|null} starsEl
 * @returns {number} 0-5 in 0.5 steps, or NaN if unparseable
 */
export function parseRatingFromStars(starsEl) {
  if (!starsEl) return NaN;
  const classes = Array.from(starsEl.classList || String(starsEl.className || '').split(/\s+/));
  if (classes.includes('trash')) return 0;
  const full = classes.map((name) => name.match(/^stars-([0-5])$/)?.[1]).find((value) => value !== undefined);
  if (full === undefined) return NaN;
  const rating = Number.parseInt(full, 10) + (classes.includes('stars-half') ? 0.5 : 0);
  return rating > 0 && rating <= 5 ? rating : NaN;
}

/** Rating from a ČSFD star-widget value (data-rating 0-100 in steps of 10): 70 → 3.5, 0 → 0 (odpad). */
export function ratingFromPercent(percent) {
  if (!Number.isFinite(percent)) return NaN;
  return Math.max(0, Math.min(5, Math.round(percent / 10) / 2));
}

/** Classes for a ".stars" element showing `rating` (1-5, half steps): 3.5 → ["stars-3", "stars-half"]. */
export function ratingToStarClasses(rating) {
  const clamped = Math.max(0.5, Math.min(5, Math.round(rating * 2) / 2));
  const full = Math.floor(clamped);
  return clamped > full ? [`stars-${full}`, 'stars-half'] : [`stars-${full}`];
}

/** Text stars for tables and modals: 3.5 → "★★★½", with `withEmpty` → "★★★½☆". Odpad and NaN → "". */
export function formatRatingStarsText(rating, { withEmpty = false } = {}) {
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
export function getFeatureState(key, defaultValue = true) {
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
export function parseFilmPath(url) {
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
export function getMovieIdFromUrl(url) {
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
export const normalizeSearch = (text) =>
  String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
