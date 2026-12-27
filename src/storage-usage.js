import { HOVER_PREVIEW_CACHE_GROUP_PREFIX } from './config.js';

// Browsers don't expose the localStorage limit; Chrome and Firefox both stop around 5 M characters.
export const STORAGE_LIMIT = 5 * 1024 * 1024;

/** 512 → "512 B", 12288 → "12 kB", 3565158 → "3,4 MB". */
export function formatStorageSize(size) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} kB`;
  return `${(size / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
}

export const getEntrySize = ({ key, value }) => key.length + value.length;

/** The limit is only a guess, so find out by writing whether anything still fits. */
function isStorageFull() {
  const key = 'cc_storage_probe';
  try {
    localStorage.setItem(key, 'x'.repeat(1024));
    return false;
  } catch {
    return true;
  } finally {
    localStorage.removeItem(key);
  }
}

/** Sizes in characters: everything on this site, the part that isn't CC's, and the hover-preview cache. */
export function getStorageUsage(managedEntries) {
  const sum = (entries) => entries.reduce((total, entry) => total + getEntrySize(entry), 0);
  const total = sum(Object.keys(localStorage).map((key) => ({ key, value: localStorage.getItem(key) ?? '' })));
  return {
    total,
    other: total - sum(managedEntries),
    hoverCache: sum(managedEntries.filter(({ key }) => key.startsWith(HOVER_PREVIEW_CACHE_GROUP_PREFIX))),
    full: isStorageFull(),
  };
}

/** Meter and summary line above the LocalStorage table. */
export function buildStorageUsageHtml({ total, other, hoverCache, full }) {
  const advice = hoverCache > total / 5 ? ' Smažte cache náhledů (cc_hover_cache*).' : '';
  return `<meter max="${STORAGE_LIMIT}" low="${STORAGE_LIMIT * 0.7}" high="${STORAGE_LIMIT * 0.9}" optimum="0" value="${full ? STORAGE_LIMIT : total}"></meter>
    Obsazeno ${formatStorageSize(total)} z cca 5 MB (z toho ostatní data ČSFD ${formatStorageSize(other)})
    ${full ? `<b class="cc-lc-full">Úložiště je plné, nastavení se nemusí ukládat.${advice}</b>` : ''}`;
}
