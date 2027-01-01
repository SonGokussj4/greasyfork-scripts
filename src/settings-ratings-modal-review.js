/*
 * The card with the whole review shown when the mouse points at a review icon, in the ratings table
 * and by the ratings on the page (review-icons.js). The mouse may move onto the card to scroll it or
 * to use its links.
 */
import { openLinksInNewTab } from './reviews-data.js';
import { escapeHtml } from './utils.js';

const SHOW_DELAY_MS = 150;
const HIDE_DELAY_MS = 200;
const GAP_PX = 6;
const MAX_HEIGHT_PX = 460;

/** The rating as stars, the missing ones grey. */
export function buildStarsHtml(row) {
  const missing = row.ratingValue > 0 ? '★'.repeat(5 - Math.ceil(row.ratingValue)) : '';
  return escapeHtml(row.ratingText) + (missing && `<span aria-hidden="true">${missing}</span>`);
}

function buildCardHtml(row) {
  let rating = row.isUnrated ? 'Bez hodnocení' : buildStarsHtml(row);
  if (row.isRatingHidden) rating = '';
  const date = row.review.isDeleted ? `${row.review.date} · na ČSFD už není` : row.review.date;
  return `
    <div class="cc-rt-review-head">
      <strong>${escapeHtml(row.name)}</strong>
      <span class="${row.isComputed || !(row.ratingValue > 0) ? 'is-dark' : ''}">${rating}</span>
      <span>${escapeHtml(date)}</span>
    </div>
    <div class="cc-review-text">${openLinksInNewTab(row.review.html)}</div>`;
}

/**
 * @param {Element} container where the card is put
 * @param {EventTarget} area element with the icons
 * @param {string} iconSelector
 * @param {(icon: HTMLElement) => object | undefined} getRow row of the ratings table for the icon
 */
export function attachReviewCard({ container, area, iconSelector, getRow }) {
  const card = document.createElement('div');
  card.className = 'cc-rt-review-card';
  card.hidden = true;
  container.append(card);

  let timer = null;
  let pointedButton = null;

  /** @returns {boolean} whether a card was open */
  const hide = () => {
    clearTimeout(timer);
    const wasOpen = !card.hidden;
    card.hidden = true;
    pointedButton = null;
    return wasOpen;
  };

  const show = (button) => {
    const row = button.isConnected ? getRow(button) : undefined;
    if (!row?.review) return;
    card.innerHTML = buildCardHtml(row);
    card.hidden = false;

    // Below the icon, or above it when there is more room.
    const icon = button.getBoundingClientRect();
    const spaceBelow = innerHeight - icon.bottom - 2 * GAP_PX;
    const spaceAbove = icon.top - 2 * GAP_PX;
    card.style.maxHeight = `${MAX_HEIGHT_PX}px`;
    const isBelow = card.offsetHeight <= spaceBelow || spaceBelow >= spaceAbove;
    card.style.maxHeight = `${Math.min(MAX_HEIGHT_PX, isBelow ? spaceBelow : spaceAbove)}px`;
    card.style.top = `${isBelow ? icon.bottom + GAP_PX : icon.top - GAP_PX - card.offsetHeight}px`;
    card.style.left = `${Math.max(GAP_PX, Math.min(icon.left, innerWidth - card.offsetWidth - GAP_PX))}px`;
    card.scrollTop = 0;
  };

  // Not "pointerover": that also comes to a resting mouse when the detail closes or the rows scroll under it.
  area.addEventListener('pointermove', (event) => {
    const button = event.target.closest?.(iconSelector);
    if (!button || event.pointerType !== 'mouse') return;
    if (button === pointedButton && !card.hidden) clearTimeout(timer);
    if (button === pointedButton) return;
    clearTimeout(timer);
    pointedButton = button;
    timer = setTimeout(() => show(button), SHOW_DELAY_MS);
  });
  const hideSoon = () => {
    clearTimeout(timer);
    // Nothing to wait for before the card opens; coming back starts over.
    if (card.hidden) hide();
    else timer = setTimeout(hide, HIDE_DELAY_MS);
  };
  area.addEventListener('pointerout', (event) => {
    const button = event.target.closest?.(iconSelector);
    // Also fires between the button and the picture inside it, which is not leaving.
    if (button && !button.contains(event.relatedTarget)) hideSoon();
  });
  card.addEventListener('pointerenter', () => clearTimeout(timer));
  // A finger "leaves" after every tap and scroll.
  card.addEventListener('pointerleave', (event) => {
    if (event.pointerType === 'mouse') hideSoon();
  });

  return {
    card,
    hide,
    /** For a click or a tap: opens right away. */
    showNow: (button) => {
      hide();
      pointedButton = button;
      show(button);
    },
    /** For scrolling: a card that is just about to open under a resting mouse still opens. */
    hideShown: () => {
      if (!card.hidden) hide();
    },
  };
}
