/*
 * "Skrýt recenze lidí": hides reviews written by the people on the user's list
 * and adds a small eye icon next to each reviewer's name that puts them on it.
 */
import { HIDE_SELECTED_REVIEWS_KEY, HIDE_SELECTED_REVIEWS_LIST_KEY } from './config.js';
import { logActivity } from './activity-log.js';
import { trySetItem } from './storage.js';
import { getFeatureState } from './utils.js';

const UPDATED_EVENT = 'cc-hide-selected-reviews-updated';
const EYE_OFF_SVG =
  '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 22 12a17 17 0 0 1-2.6 3.5M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';

/** Names as the user entered them. */
export function readHiddenReviewers() {
  try {
    const names = JSON.parse(localStorage.getItem(HIDE_SELECTED_REVIEWS_LIST_KEY) || '[]');
    return Array.isArray(names) ? names.map(String) : [];
  } catch {
    return [];
  }
}

/** Returns false when the storage is full. */
export function saveHiddenReviewers(names, detail = {}) {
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
export function applyHiddenReviewers() {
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
