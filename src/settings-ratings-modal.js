import { runLogged } from './activity-log.js';
import { INDEXED_DB_NAME, RATINGS_STORE_NAME, REVIEWS_DB_NAME, REVIEWS_STORE_NAME } from './config.js';
import { reconcileUserRatingRecords } from './ratings-records.js';
import { toModalRows } from './settings-ratings-modal-data.js';
import { isRatingsTableOpen, openRatingsTableView, updateRatingsTableRows } from './settings-ratings-modal-view.js';
import { getAllFromIndexedDB } from './storage.js';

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

export function invalidateRatingsModalCache() {
  ratingsModalCache.userSlug = '';
  ratingsModalCache.userRecords = null;
  ratingsModalCache.allRows = null;
}

let shownUserSlug = '';

// Every tab keeps its own cached rows, so the others are told to read the data again.
const otherTabs = window.BroadcastChannel && new BroadcastChannel('cc-ratings-table');
if (otherTabs) otherTabs.onmessage = () => reloadRows().catch((error) => console.error('[CC] Ratings table refresh failed:', error));

/** Ratings or reviews in IndexedDB changed: an open table shows them right away, in other tabs too. */
export function refreshRatingsTable() {
  otherTabs?.postMessage('changed');
  return reloadRows();
}

async function reloadRows() {
  invalidateRatingsModalCache();
  if (!isRatingsTableOpen()) return;
  const rows = await getCachedAllRows(shownUserSlug);
  if (isRatingsTableOpen()) updateRatingsTableRows(rows);
}

export async function openRatingsTableModal(rootElement, scope, callbacks) {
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
