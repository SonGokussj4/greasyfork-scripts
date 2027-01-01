/*
 * The card with the whole review shown when the mouse points at a review icon, in the ratings table
 * and by the ratings on the page (review-icons.js). The mouse may move onto the card to scroll it or
 * to use its links.
 */
import { applyReviewTextLinkIcons } from './link-icons.js';
import { openLinksInNewTab } from './reviews-data.js';
import { escapeHtml } from './utils.js';

const SHOW_DELAY_MS = 150;
const HIDE_DELAY_MS = 200;
// This long the mouse may only be crossing the card on its way to an icon under it.
const CROSSING_MS = 1000;
const GAP_PX = 6;
const MAX_HEIGHT_PX = 460;
const MIN_WIDTH_PX = 280; // Beside the icon the card may be narrower than usual.

const EDIT_ICON = `
  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <path d="M4 20H8L19 9L15 5L4 16ZM12.5 7.5L16.5 11.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
`;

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
  const editLink = row.editUrl
    ? `<a class="cc-rt-review-edit" data-cc-no-preview href="${escapeHtml(row.editUrl)}" title="Upravit recenzi" aria-label="Upravit recenzi">${EDIT_ICON}</a>`
    : '';
  return `
    <div class="cc-rt-review-head">
      <span class="cc-rt-review-film">
        <strong>${row.reviewUrl ? `<a href="${escapeHtml(row.reviewUrl)}">${name}</a>` : name}</strong>
        ${row.isRatingHidden ? '' : `<span class="cc-rt-review-rating ${ratingClass}">${rating}</span>`}
      </span>
      <span>${escapeHtml(date)}${editLink}</span>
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
    applyReviewTextLinkIcons(card);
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
  let enteredAt = 0;
  card.addEventListener('pointerenter', () => {
    clearTimeout(timer);
    enteredAt = Date.now();
  });
  // The card may cover the icon the mouse is heading for: resting over that icon opens its card.
  card.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    const covered =
      Date.now() - enteredAt < CROSSING_MS
        ? document
            .elementsFromPoint?.(event.clientX, event.clientY)
            .map((element) => element.closest(iconSelector))
            .find((icon) => icon && icon !== shownButton && area.contains(icon))
        : null;
    if (covered && covered === waitingButton) return;
    clearTimeout(timer);
    waitingButton = covered || null;
    if (covered) timer = setTimeout(() => show(covered), SHOW_DELAY_MS);
  });
  // A finger "leaves" after every tap and scroll.
  card.addEventListener('pointerleave', (event) => {
    if (event.pointerType !== 'mouse') return;
    // The card of a covered icon has just opened beside the resting mouse.
    if (shownButton?.contains(event.relatedTarget)) clearTimeout(timer);
    else hideSoon();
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
