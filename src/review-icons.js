/*
 * Icon by the user's own rating of films they reviewed, with the review in a card (reviews stored by reviews-loader.js / reviews-page.js).
 * Only the reviews of films on the page are read: all of them can be several MB of text.
 */
import {
  OWN_REVIEW_HASH,
  REVIEWS_DB_NAME,
  REVIEWS_STORE_NAME,
  REVIEWS_UPDATED_EVENT,
  SHOW_REVIEW_ICONS_KEY,
  getCsfdPathSegment,
} from './config.js';
import { buildRatingRecordId } from './ratings-records.js';
import { toModalRows } from './settings-ratings-modal-data.js';
import { attachReviewCard } from './settings-ratings-modal-review.js';
import { scrollToOwnReview } from './reviews-page.js';
import { getItemsFromIndexedDB } from './storage.js';
import { getFeatureState, getMovieIdFromUrl } from './utils.js';

export const REVIEW_ICON = `
  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <path d="M20 15.5A1.5 1.5 0 0 1 18.5 17H8L4 21V5.5A1.5 1.5 0 0 1 5.5 4H18.5A1.5 1.5 0 0 1 20 5.5ZM8 8.5H16M8 12.5H13" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
`;

// ČSFD's own: its links "Upravit recenzi" lead there.
const EDIT_HASH = '#open-review-form';

// movieId → the stored review, null without one
let knownReviews = new Map();

export function forgetReviewIcons() {
  knownReviews = new Map();
}

/** Reads which of the films have a review; to be called before createReviewIcon(). */
export async function prepareReviewIcons(movieIds, userSlug) {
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
export function createReviewIcon(movieId) {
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
// The film page: the box with the stars to click, on a phone the line with the ratings.
const FILM_PAGE_RATINGS = '.my-rating .stars-rating, .mobile-film-rating-detail .star-rating';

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
    const box = rating.closest('.star-rating, .stars-rating');
    if (box.querySelector('.cc-review-icon')) continue;
    const icon = createReviewIcon(movieId);
    if (!icon) continue;
    icon.classList.add('is-beside');
    box.append(icon);
  }
}

/** The film's review page on the site the user is on, at their own review; with EDIT_HASH in the form to edit it. */
export function getOwnReviewUrl(review, hash = OWN_REVIEW_HASH) {
  const { pathname } = new URL(review.fullUrl, location.origin);
  return `${location.origin}${pathname.replace(/\/$/, '')}/${getCsfdPathSegment('reviews')}/${hash}`;
}

/**
 * The card with the review when the mouse points at an icon. A click opens the review on ČSFD;
 * a tap opens the card, whose title is a link there.
 * @param {(movieId: number) => object | number | undefined} getRating stored rating of the film
 */
export function initializeReviewIconCard(getRating) {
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
