/*
 * User profiles: the last ratings on the overview and the ratings page share their row with an ad.
 * When the ad is empty or blocked, the ratings take the whole row, so film names fit on one line.
 */
const AD_LOAD_GRACE_MS = 1500;
const PROFILE_PATH_REGEX = /^\/uzivatel\/\d/;

/** An ad counts as shown once its slot holds something that takes up space. */
function isAdShown(slot) {
  return slot.offsetHeight > 0 && Array.from(slot.children).some((child) => child.offsetHeight > 1);
}

function widenWithoutAd(adColumn) {
  const row = adColumn.parentElement;
  const slots = Array.from(adColumn.querySelectorAll('.ad-pmg'));
  const update = () => row.classList.toggle('cc-no-ad', !slots.some(isAdShown));

  // An ad blocker leaves no space for the slot, no need to wait for an ad then.
  if (adColumn.offsetHeight === 0 || slots.every((slot) => slot.offsetHeight === 0)) row.classList.add('cc-no-ad');

  const start = () =>
    window.setTimeout(() => {
      update();
      // The ad may still come later. While the column is hidden nothing in it has a size,
      // so show it again for the measurement.
      const observer = new MutationObserver(() => {
        row.classList.remove('cc-no-ad');
        update();
      });
      slots.forEach((slot) => observer.observe(slot, { childList: true, subtree: true, attributes: true }));
    }, AD_LOAD_GRACE_MS);

  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}

export function initializeProfileLayout() {
  if (!PROFILE_PATH_REGEX.test(location.pathname)) return;
  const known = new WeakSet();
  const widenNew = () => {
    // The columns differ: "column-minus-300" + "column-300" on the overview, "column-80" + "column-20" by the ratings.
    for (const banner of document.querySelectorAll('.page-content .column + .column .box-banner')) {
      const adColumn = banner.closest('.column');
      // Anything else in that column is not ours to hide.
      if (known.has(adColumn) || adColumn.parentElement.children.length !== 2 || adColumn.querySelector('section:not(.box-banner)')) continue;
      known.add(adColumn);
      adColumn.classList.add('cc-ad-column');
      widenWithoutAd(adColumn);
    }
  };
  widenNew();

  // Another page of the ratings may replace the whole row.
  const content = document.querySelector('.page-content');
  if (content) new MutationObserver(widenNew).observe(content, { childList: true, subtree: true });
}
