import MENU_CONFIG from './settings-config.js';
import { HOVER_PREVIEW_CACHE_GROUP_PREFIX, RATINGS_TABLE_SEARCH_FIELDS_KEY, REVIEW_DRAFT_STORAGE_PREFIX } from './config.js';

export const HOVER_CACHE_GROUP = 'Cache náhledů';
const DRAFTS = 'Rozepsané recenze';
const RATINGS = 'Hodnocení a synchronizace';
const SYSTEM = 'Systém a verze';
const [GLOBAL, FILMS, PREVIEWS, CREATORS] = MENU_CONFIG.map(({ category }) => `Menu: ${category}`);
const GROUP_ORDER = [GLOBAL, FILMS, PREVIEWS, CREATORS, RATINGS, DRAFTS, HOVER_CACHE_GROUP, SYSTEM];

// Keys that aren't a switch in the menu: key → [group, name].
const KNOWN_KEYS = new Map(
  Object.entries({
    cc_hidden_panels_list: [GLOBAL, 'Seznam skrytých panelů'],
    cc_home_panels_order: [GLOBAL, 'Pořadí panelů na hlavní stránce'],
    cc_home_trailers_wide: [GLOBAL, 'Šířka trailerů'],
    cc_profile_no_ad: [GLOBAL, 'Profil bez reklamy'],
    cc_hidden_my_discussions: [GLOBAL, 'Seznam skrytých diskuzí'],
    cc_link_icons_position: [GLOBAL, 'Ikony u odkazů: pozice'],
    cc_hide_selected_user_reviews_list: [FILMS, 'Seznam skrytých autorů recenzí'],
    cc_hover_preview_cache_hours: [PREVIEWS, 'Délka mezipaměti náhledů (h)'],
    cc_hover_preview_pin_hint_seen: [PREVIEWS, 'Nápověda k připnutí už zobrazena'],
    cc_sync_enabled: [RATINGS, 'Synchronizace zapnutá'],
    cc_sync_access_key: [RATINGS, 'Token synchronizace'],
    cc_last_startup_sync: [RATINGS, 'Poslední automatická synchronizace'],
    cc_ratings_total_cache_v1: [RATINGS, 'Počet hodnocení na ČSFD'],
    cc_ratings_check_report_v1: [RATINGS, 'Výsledek kontroly hodnocení'],
    cc_computed_loader_state_v1: [RATINGS, 'Rozpracovaný dopočet seriálů'],
    [RATINGS_TABLE_SEARCH_FIELDS_KEY]: [RATINGS, 'Tabulka hodnocení: kde hledat'],
    cc_half_star_resweep_done: [RATINGS, 'Půlhvězdičky už načteny'],
    cc_activity_log_v1: [SYSTEM, 'Log aktivity'],
    cc_dev_mode: [SYSTEM, 'Režim DEV'],
    cc_repo_changelog_cache_v1: [SYSTEM, 'Stažený seznam změn'],
    cc_update_check_cache_v1: [SYSTEM, 'Kontrola nové verze'],
    cc_version_details_cache_v1: [SYSTEM, 'Informace o verzi'],
    cc_migration_reminder_shown_v1: [SYSTEM, 'Připomínka pro vývojáře už zobrazena'],
    cc_whats_new_version: [SYSTEM, 'Co je nového: zobrazená verze'],
    cc_whats_new_seen_items_v1: [SYSTEM, 'Co je nového: přečtené položky'],
  }),
);

// The switches take their group and name from the menu itself.
for (const { category, items } of MENU_CONFIG) {
  const group = `Menu: ${category}`;
  for (const item of items) {
    KNOWN_KEYS.set(item.storageKey, [group, item.label]);
    if (item.collapsedKey) KNOWN_KEYS.set(item.collapsedKey, [group, `${item.label}: sbalená sekce`]);
    for (const child of item.childrenItems || []) {
      KNOWN_KEYS.set(child.storageKey, [group, `${item.label}: ${child.label}`]);
    }
  }
}

function describeKey({ key, value }) {
  if (key.startsWith(HOVER_PREVIEW_CACHE_GROUP_PREFIX)) return [HOVER_CACHE_GROUP, ''];
  if (key.startsWith(REVIEW_DRAFT_STORAGE_PREFIX)) {
    try {
      return [DRAFTS, JSON.parse(value).title || ''];
    } catch {
      return [DRAFTS, ''];
    }
  }
  return KNOWN_KEYS.get(key) || [SYSTEM, ''];
}

/** Data the user can't get back by clicking around in the menu. */
export const isIrreplaceableKey = (key) => key === 'cc_sync_access_key' || key.startsWith(REVIEW_DRAFT_STORAGE_PREFIX);

const normalizeSearch = (text) =>
  String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** Sorts localStorage entries into named groups; `search` keeps entries whose name, key, group or value has all its words. */
export function groupStorageEntries(entries, search = '') {
  const words = normalizeSearch(search).split(/\s+/).filter(Boolean);
  const groups = new Map(GROUP_ORDER.map((label) => [label, []]));
  for (const entry of entries) {
    const [label, name] = describeKey(entry);
    const haystack = normalizeSearch(`${label} ${name} ${entry.key} ${entry.value.slice(0, 500)}`);
    if (words.every((word) => haystack.includes(word))) groups.get(label).push({ ...entry, name });
  }
  return [...groups]
    .filter(([, items]) => items.length > 0)
    .map(([label, items]) => ({
      label,
      entries: items.sort((a, b) => (a.name || a.key).localeCompare(b.name || b.key, 'cs')),
    }));
}

/** 1 položka, 3 položky, 12 položek */
export const formatItemCount = (count) => `${count} polož${count === 1 ? 'ka' : count > 1 && count < 5 ? 'ky' : 'ek'}`;
