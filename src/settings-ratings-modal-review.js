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
const MIN_WIDTH_PX = 280; // Beside the icon the card may be narrower than usual.

/** The rating as stars, the missing ones grey. */
export function buildStarsHtml(row) {
  const missing = row.ratingValue > 0 ? '★'.repeat(5 - Math.ceil(row.ratingValue)) : '';
  return escapeHtml(row.ratingText) + (missing && `<span aria-hidden="true">${missing}</span>`);
}

function buildCardHtml(row) {
  const rating = row.isUnrated ? 'Nehodnoceno' : buildStarsHtml(row);
  const ratingClass = row.isComputed || !(row.ratingValue > 0) ? 'is-dark' : '';
  const date = row.review.isDeleted ? `${row.review.date} · na ČSFD už není` : row.review.date;
  const name = escapeHtml(row.name);
  return `
    <div class="cc-rt-review-head ${row.isRatingHidden ? 'is-one-line' : ''}">
      <strong>${row.reviewUrl ? `<a href="${escapeHtml(row.reviewUrl)}">${name}</a>` : name}</strong>
      ${row.isRatingHidden ? '' : `<span class="cc-rt-review-rating ${ratingClass}">${rating}</span>`}
      <span>${escapeHtml(date)}</span>
    </div>
    <div class="cc-review-text">${openLinksInNewTab(row.review.html)}</div>`;
}

/**
 * @param {Element} container where the card is put
 * @param {EventTarget} area element with the icons
 * @param {string} iconSelector
 * @param {(icon: HTMLElement) => Element} [getBesideElement] the card opens beside this element, by default the icon,
 *   so the icons in other rows stay free; below only without room there
 * @param {(icon: HTMLElement) => object | undefined} getRow row of the ratings table for the icon
 */
export function attachReviewCard({ container, area, iconSelector, getBesideElement = (icon) => icon, getRow }) {
  const card = document.createElement('div');
  card.className = 'cc-rt-review-card';
  card.hidden = true;
  container.append(card);

  let timer = null;
  // The icon whose card is open, and the one whose card is about to open.
  let shownButton = null;
  let waitingButton = null;

  /** @returns {boolean} whether a card was open */
  const hide = () => {
    clearTimeout(timer);
    const wasOpen = !card.hidden;
    card.hidden = true;
    shownButton = null;
    waitingButton = null;
    return wasOpen;
  };

  /** @returns {boolean} false without room on either side */
  const placeBeside = (button) => {
    const icon = button.getBoundingClientRect();
    const right = getBesideElement(button).getBoundingClientRect().right + GAP_PX;
    const left = icon.left - GAP_PX - card.offsetWidth;
    const roomRight = innerWidth - right - GAP_PX;
    const fitsRight = roomRight >= Math.min(MIN_WIDTH_PX, card.offsetWidth);
    // On the left it would cover the stars, unless they come after the icon.
    if (!fitsRight && (left < GAP_PX || button.previousElementSibling)) return false;
    if (fitsRight && roomRight < card.offsetWidth) card.style.width = `${roomRight}px`;
    card.style.maxHeight = `${Math.min(MAX_HEIGHT_PX, innerHeight - 2 * GAP_PX)}px`;
    card.style.left = `${fitsRight ? right : left}px`;
    const lowestTop = innerHeight - GAP_PX - card.offsetHeight;
    card.style.top = `${Math.max(GAP_PX, Math.min(icon.top - GAP_PX, lowestTop))}px`;
    return true;
  };

  const show = (button) => {
    waitingButton = null;
    const row = button.isConnected ? getRow(button) : undefined;
    if (!row?.review) return;
    shownButton = button;
    card.innerHTML = buildCardHtml(row);
    card.hidden = false;

    card.scrollTop = 0;
    card.style.width = '';
    if (placeBeside(button)) return;

    // Below the icon, or above it when there is more room.
    const icon = button.getBoundingClientRect();
    const spaceBelow = innerHeight - icon.bottom - 2 * GAP_PX;
    const spaceAbove = icon.top - 2 * GAP_PX;
    card.style.maxHeight = `${MAX_HEIGHT_PX}px`;
    const isBelow = card.offsetHeight <= spaceBelow || spaceBelow >= spaceAbove;
    card.style.maxHeight = `${Math.min(MAX_HEIGHT_PX, isBelow ? spaceBelow : spaceAbove)}px`;
    card.style.top = `${isBelow ? icon.bottom + GAP_PX : icon.top - GAP_PX - card.offsetHeight}px`;
    card.style.left = `${Math.max(GAP_PX, Math.min(icon.left, innerWidth - card.offsetWidth - GAP_PX))}px`;
  };

  // Not "pointerover": that also comes to a resting mouse when the detail closes or the rows scroll under it.
  area.addEventListener('pointermove', (event) => {
    const button = event.target.closest?.(iconSelector);
    if (!button || event.pointerType !== 'mouse') return;
    if (button === waitingButton) return;
    clearTimeout(timer);
    waitingButton = null;
    if (button === shownButton) return;
    waitingButton = button;
    timer = setTimeout(() => show(button), SHOW_DELAY_MS);
  });
  const hideSoon = () => {
    clearTimeout(timer);
    waitingButton = null;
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
      show(button);
    },
    /** For scrolling: a card that is just about to open under a resting mouse still opens. */
    hideShown: () => {
      if (!card.hidden) hide();
    },
  };
}
