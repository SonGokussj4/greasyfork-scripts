/*
 * The card with the whole review shown when the mouse points at the review icon in the ratings table.
 * The mouse may move onto the card to scroll it or to use its links. Touch opens the detail instead.
 */
import { openLinksInNewTab } from './reviews-data.js';
import { escapeHtml, formatRatingStarsText } from './utils.js';

const SHOW_DELAY_MS = 150;
const HIDE_DELAY_MS = 200;
const GAP_PX = 6;

function buildCardHtml(row) {
  const rating = row.ratingValue > 0 ? formatRatingStarsText(row.ratingValue, { withEmpty: true }) : row.ratingText;
  const date = row.review.isDeleted ? `${row.review.date} · na ČSFD už není` : row.review.date;
  return `
    <div class="cc-rt-review-head">
      <strong>${escapeHtml(row.name)}</strong>
      <span class="${row.isComputed || !(row.ratingValue > 0) ? 'is-dark' : ''}">${escapeHtml(rating)}</span>
      <span>${escapeHtml(date)}</span>
    </div>
    <div class="cc-review-text">${openLinksInNewTab(row.review.html)}</div>`;
}

export function attachReviewCard({ overlay, tbody, getRow }) {
  const card = document.createElement('div');
  card.className = 'cc-rt-review-card';
  card.hidden = true;
  overlay.append(card);

  let timer = null;
  let shownButton = null;

  /** @returns {boolean} whether a card was open */
  const hide = () => {
    clearTimeout(timer);
    const wasOpen = !card.hidden;
    card.hidden = true;
    shownButton = null;
    return wasOpen;
  };

  const show = (button) => {
    const row = getRow(button.dataset.rowIndex);
    if (!button.isConnected || !row?.review) return;
    card.innerHTML = buildCardHtml(row);
    card.hidden = false;
    shownButton = button;

    // Below the icon, or above it when there is more room.
    const icon = button.getBoundingClientRect();
    const spaceBelow = innerHeight - icon.bottom - 2 * GAP_PX;
    const spaceAbove = icon.top - 2 * GAP_PX;
    card.style.maxHeight = '';
    const isBelow = card.offsetHeight <= spaceBelow || spaceBelow >= spaceAbove;
    card.style.maxHeight = `${isBelow ? spaceBelow : spaceAbove}px`;
    card.style.top = `${isBelow ? icon.bottom + GAP_PX : icon.top - GAP_PX - card.offsetHeight}px`;
    card.style.left = `${Math.max(GAP_PX, Math.min(icon.left, innerWidth - card.offsetWidth - GAP_PX))}px`;
    card.scrollTop = 0;
  };

  tbody.addEventListener('pointerover', (event) => {
    const button = event.target.closest('.cc-ratings-table-review-btn');
    if (!button || event.pointerType !== 'mouse') return;
    clearTimeout(timer);
    if (button !== shownButton) timer = setTimeout(() => show(button), SHOW_DELAY_MS);
  });
  const hideSoon = () => {
    clearTimeout(timer);
    timer = setTimeout(hide, HIDE_DELAY_MS);
  };
  tbody.addEventListener('pointerout', (event) => {
    if (event.target.closest('.cc-ratings-table-review-btn')) hideSoon();
  });
  card.addEventListener('pointerenter', () => clearTimeout(timer));
  card.addEventListener('pointerleave', hideSoon);

  return {
    hide,
    /** For scrolling: a card that is just about to open under a resting mouse still opens. */
    hideShown: () => {
      if (!card.hidden) hide();
    },
  };
}
