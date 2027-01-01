/*
 * Keeps the review backup up to date from the film's review page: the user's own review is added,
 * updated, or marked as deleted there, without any request of our own.
 */
import { logActivity } from './activity-log.js';
import { OWN_REVIEW_HASH, REVIEWS_DB_NAME, REVIEWS_STORE_NAME, REVIEWS_UPDATED_EVENT, getCsfdPathSegmentPattern } from './config.js';
import { getCurrentProfilePath, parsePageName, parsePageType, parsePageYear } from './ratings-loader.js';
import { createReviewRecord, hasReviewChanged, readOwnReview } from './reviews-data.js';
import { getItemFromIndexedDB, saveToIndexedDB } from './storage.js';
import { extractUserSlug } from './utils.js';

// Only the plain review page: "/recenze/k-serialu/" and the like list reviews of other titles too.
const FILM_REVIEWS_PATH_REGEX = new RegExp(
  String.raw`^/film/\d[^/]*/(?:\d[^/]*/)?(?:${getCsfdPathSegmentPattern('reviews')})/?$`,
  'i',
);
const RECHECK_DELAY_MS = 400;

/** @returns {Promise<'added' | 'updated' | 'deleted' | 'unchanged'>} */
export async function syncReviewFromPage() {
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
export function scrollToOwnReview() {
  const article = document.querySelector('article.my-review');
  if (!article?.getClientRects().length) return false;
  article.scrollIntoView({ block: 'start' });
  return true;
}

export async function initializeReviewBackup() {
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
