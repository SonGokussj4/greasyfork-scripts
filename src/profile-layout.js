/*
 * User profile overview: the "Poslední hodnocení" table shares its row with an ad.
 * When the ad is empty or blocked, the table takes the whole row, so film names fit on one line.
 */
const AD_LOAD_GRACE_MS = 1500;

/** An ad counts as shown once its slot holds something that takes up space. */
function isAdShown(slot) {
  return slot.offsetHeight > 0 && Array.from(slot.children).some((child) => child.offsetHeight > 1);
}

export function initializeProfileLayout() {
  const lastRatings = document.querySelector('.last-ratings');
  const adColumn = lastRatings?.querySelector('.column-300');
  // Anything else in that column is not ours to hide.
  if (!adColumn || adColumn.querySelector('section:not(.box-banner)')) return;

  const slot = adColumn.querySelector('.ad-pmg');
  const update = () => lastRatings.classList.toggle('cc-no-ad', !slot || !isAdShown(slot));

  // An ad blocker leaves no space for the slot, no need to wait for an ad then.
  if (!slot || adColumn.offsetHeight === 0 || slot.offsetHeight === 0) lastRatings.classList.add('cc-no-ad');

  const start = () =>
    window.setTimeout(() => {
      update();
      // The ad may still come later. While the column is hidden nothing in it has a size,
      // so show it again for the measurement.
      if (!slot) return;
      new MutationObserver(() => {
        lastRatings.classList.remove('cc-no-ad');
        update();
      }).observe(slot, { childList: true, subtree: true, attributes: true });
    }, AD_LOAD_GRACE_MS);

  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}
