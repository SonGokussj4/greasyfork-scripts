/*
 * "Načíst z ČSFD → Recenze": backs up the user's own reviews from their ČSFD profile to IndexedDB. Goes from
 * the newest, stops by itself once nothing changed and the count matches ČSFD; Shift+click reads all
 * pages. A review that is no longer on ČSFD keeps its text and is only marked as deleted.
 */
import { logActivity } from './activity-log.js';
import { REVIEWS_DB_NAME, REVIEWS_STORE_NAME, REVIEWS_UPDATED_EVENT, getCsfdPathSegment } from './config.js';
import {
  buildRatingsPageUrlWithMode,
  computedLoaderController,
  detectPaginationModeFromDocument,
  fetchRatingsPageDocument,
  getAllRatingsFetchDelayMs,
  getButtonLabelElement,
  getCurrentProfilePath,
  getProgressElements,
  isSweepInSync,
  loaderController,
  parseMaxPaginationPageFromDocument,
  reviewsLoaderController,
  setOtherLoadButtonsDisabled,
  summarizeLoad,
  updateProgressUI,
} from './ratings-loader.js';
import { canReconcileDeletions } from './ratings-records.js';
import { hasReviewChanged, parseReviewsPage, parseTotalReviews } from './reviews-data.js';
import { getAllFromIndexedDB, saveToIndexedDB } from './storage.js';
import { extractUserSlug } from './utils.js';

const BUTTON_LABELS = { idle: 'Recenze', running: 'Zastavit', stopping: 'Čekejte…' };

export async function loadReviewsForCurrentUser(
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

export function initializeReviewsLoader(rootElement) {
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
