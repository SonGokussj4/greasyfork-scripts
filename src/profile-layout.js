/*
 * User profiles: the last ratings on the overview and the ratings page share their row with an ad.
 * When the ad is empty or blocked, the ratings take the whole row, so film names fit on one line.
 */
import { PROFILE_NO_AD_KEY } from './config.js';
import { trySetItem } from './storage.js';

const AD_LOAD_GRACE_MS = 1500;
const PROFILE_PATH_REGEX = /^\/uzivatel\/\d/;
const EARLY_CLASS = 'cc-profile-no-ad';

/** An ad counts as shown once its slot holds something that takes up space. */
function isAdShown(slot) {
  return slot.offsetHeight > 0 && Array.from(slot.children).some((child) => child.offsetHeight > 1);
}

function widenWithoutAd(adColumn) {
  const row = adColumn.parentElement;
  const slots = Array.from(adColumn.querySelectorAll('.ad-pmg'));
  // While the column is hidden nothing in it has a size, so show it again for the measurement.
  const update = () => {
    row.classList.remove('cc-no-ad');
    const isEmpty = !slots.some(isAdShown);
    row.classList.toggle('cc-no-ad', isEmpty);
    if (isEmpty === (localStorage.getItem(PROFILE_NO_AD_KEY) !== null)) return;
    if (isEmpty) trySetItem(PROFILE_NO_AD_KEY, 'true');
    else localStorage.removeItem(PROFILE_NO_AD_KEY);
  };

  // An ad blocker leaves no space for the slot, no need to wait for an ad then.
  if (localStorage.getItem(PROFILE_NO_AD_KEY) !== null) row.classList.add('cc-no-ad');
  else if (adColumn.offsetHeight === 0 || slots.every((slot) => slot.offsetHeight === 0)) row.classList.add('cc-no-ad');

  const start = () =>
    window.setTimeout(() => {
      update();
      // The ad may still come later.
      const observer = new MutationObserver(update);
      slots.forEach((slot) => observer.observe(slot, { childList: true, subtree: true, attributes: true }));
    }, AD_LOAD_GRACE_MS);

  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}

/** At document-start: the style for this class applies as soon as the browser draws the ratings. */
export function startProfileLayoutEarly() {
  if (!PROFILE_PATH_REGEX.test(location.pathname) || localStorage.getItem(PROFILE_NO_AD_KEY) === null) return;
  document.documentElement.classList.add(EARLY_CLASS);
}

export function initializeProfileLayout() {
  if (!PROFILE_PATH_REGEX.test(location.pathname)) return;
  const known = new WeakSet();
  const widenNew = () => {
    // The columns differ: "column-minus-300" + "column-300" on the overview, "column-80" + "column-20" by the ratings.
    for (const banner of document.querySelectorAll('.page-content .column + .column .box-banner')) {
      const adColumn = banner.closest('.column');
      if (known.has(adColumn) || !adColumn.querySelector('.ad-pmg')) continue;
      // Anything else in that column is not ours to hide.
      if (adColumn.parentElement.children.length !== 2 || adColumn.querySelector(':scope > :not(.box-banner)')) continue;
      known.add(adColumn);
      adColumn.classList.add('cc-ad-column');
      widenWithoutAd(adColumn);
    }
  };
  widenNew();
  document.documentElement.classList.remove(EARLY_CLASS); // The rows have their own class now.

  // Another page of the ratings may replace the whole row.
  const content = document.querySelector('.page-content');
  if (content) new MutationObserver(widenNew).observe(content, { childList: true, subtree: true });
}
