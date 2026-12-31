/*
 * Icon by the user's own rating of films they reviewed (reviews stored by reviews-loader.js / reviews-page.js).
 * Only the reviews of films on the page are read: all of them can be several MB of text.
 */
import { REVIEWS_DB_NAME, REVIEWS_STORE_NAME, SHOW_REVIEW_ICONS_KEY } from './config.js';
import { buildRatingRecordId } from './ratings-records.js';
import { getItemsFromIndexedDB } from './storage.js';
import { getFeatureState, getMovieIdFromUrl } from './utils.js';

export const REVIEW_ICON = `
  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <path d="M20 15.5A1.5 1.5 0 0 1 18.5 17H8L4 21V5.5A1.5 1.5 0 0 1 5.5 4H18.5A1.5 1.5 0 0 1 20 5.5ZM8 8.5H16M8 12.5H13" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
`;

// movieId → date of the review, null without one
let reviewDates = new Map();

export function forgetReviewIcons() {
  reviewDates = new Map();
}

/** Reads which of the films have a review; to be called before createReviewIcon(). */
export async function prepareReviewIcons(movieIds, userSlug) {
  if (!userSlug || !getFeatureState(SHOW_REVIEW_ICONS_KEY, true)) return;
  const missing = [...new Set(movieIds)].filter((movieId) => movieId && !reviewDates.has(movieId));
  if (missing.length === 0) return;

  const dates = reviewDates; // A read that is still running must not fill the new map.
  try {
    const ids = missing.map((movieId) => buildRatingRecordId(userSlug, movieId));
    const reviews = await getItemsFromIndexedDB(REVIEWS_DB_NAME, REVIEWS_STORE_NAME, ids);
    missing.forEach((movieId, index) => {
      const review = reviews[index];
      dates.set(movieId, review && review.deleted !== true ? review.date || '' : null);
    });
  } catch (error) {
    // Ratings are shown even without the icons.
    console.error('[CC] Failed to read reviews for the icons:', error);
  }
}

/** @returns {HTMLElement | undefined} */
export function createReviewIcon(movieId) {
  const date = reviewDates.get(movieId) ?? null;
  if (date === null || !getFeatureState(SHOW_REVIEW_ICONS_KEY, true)) return undefined;
  const icon = document.createElement('span');
  icon.className = 'cc-review-icon';
  icon.title = date ? `Vlastní recenze (${date})` : 'Vlastní recenze';
  icon.setAttribute('role', 'img');
  icon.setAttribute('aria-label', icon.title);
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
// The film page: the box with the stars to click, on a phone the line with the ratings.
const FILM_PAGE_RATINGS = '.my-rating .stars-rating a.star:last-of-type, .mobile-film-rating-detail .star-rating';

/** Adds the icon to ratings that ČSFD shows itself. Not for profiles of other users. */
export async function addNativeRatingReviewIcons(userSlug) {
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
  const filmId = getMovieIdFromUrl(location.pathname);
  if (/^\/film\//.test(location.pathname)) {
    document.querySelectorAll(FILM_PAGE_RATINGS).forEach((rating) => found.push([rating, filmId]));
  }

  await prepareReviewIcons(
    found.map(([, movieId]) => movieId),
    userSlug,
  );
  for (const [rating, movieId] of found) {
    if (rating.parentElement?.querySelector(':scope > .cc-review-icon')) continue;
    const icon = createReviewIcon(movieId);
    if (icon) rating.after(icon);
  }
}
