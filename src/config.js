/*
 * Config and constants for CSFD-Compare
 */
export const VERSION = '0.12.0';
export const SCRIPTNAME = 'CSFD-Compare';
export const SETTINGSNAME = 'CSFD-Compare-settings';
export const GREASYFORK_URL = 'https://greasyfork.org/cs/scripts/425054-%C4%8Dsfd-compare';
export const WHATS_NEW_VERSION_KEY = 'cc_whats_new_version';
export const NUM_RATINGS_PER_PAGE = 50;
export const INDEXED_DB_NAME = 'CC-Ratings';
export const RATINGS_STORE_NAME = 'ratings';
// A database of its own: a new store in CC-Ratings would need an upgrade, and tabs still running an
// older version of the script would block it.
export const REVIEWS_DB_NAME = 'CC-Reviews';
export const REVIEWS_STORE_NAME = 'reviews';
export const REVIEWS_UPDATED_EVENT = 'cc-reviews-updated';
export const RATINGS_TOTAL_CACHE_KEY = 'cc_ratings_total_cache_v1';
export const RATINGS_CHECK_REPORT_KEY = 'cc_ratings_check_report_v1';
export const RATINGS_CHECK_UPDATED_EVENT = 'cc-ratings-check-updated';

export const GALLERY_IMAGE_LINKS_ENABLED_KEY = 'cc_gallery_image_links_enabled';
export const LINK_ICONS_ENABLED_KEY = 'cc_link_icons_enabled';
export const LINK_ICONS_REVIEW_ENABLED_KEY = 'cc_link_icons_review_enabled';
export const LINK_ICONS_FILM_ENABLED_KEY = 'cc_link_icons_film_enabled';
export const LINK_ICONS_CREATOR_ENABLED_KEY = 'cc_link_icons_creator_enabled';
export const LINK_ICONS_USER_ENABLED_KEY = 'cc_link_icons_user_enabled';
export const LINK_ICONS_YOUTUBE_ENABLED_KEY = 'cc_link_icons_youtube_enabled';
export const LINK_ICONS_STEAM_ENABLED_KEY = 'cc_link_icons_steam_enabled';
export const LINK_ICONS_WIKIPEDIA_ENABLED_KEY = 'cc_link_icons_wikipedia_enabled';
export const LINK_ICONS_ANIDB_ENABLED_KEY = 'cc_link_icons_anidb_enabled';
export const LINK_ICONS_MAL_ENABLED_KEY = 'cc_link_icons_myanimelist_enabled';
export const LINK_ICONS_POSITION_KEY = 'cc_link_icons_position';
export const LINK_ICONS_SECTION_COLLAPSED_KEY = 'cc_link_icons_section_collapsed';
export const LINK_ICONS_UPDATED_EVENT = 'cc-link-icons-updated';
export const HOVER_PREVIEW_CACHE_GROUP_PREFIX = 'cc_hover_cache_';
export const HOVER_PREVIEW_CACHE_PREFIX = 'cc_hover_cache_v1_';
export const HOVER_PREVIEW_CACHE_HOURS_KEY = 'cc_hover_preview_cache_hours';
export const HOVER_PREVIEW_ENABLED_KEY = 'cc_hover_preview_enabled';
export const HOVER_PREVIEW_CREATOR_ENABLED_KEY = 'cc_hover_preview_creator_enabled';
export const HOVER_PREVIEW_USER_ENABLED_KEY = 'cc_hover_preview_user_enabled';
export const HOVER_PREVIEW_REVIEW_ENABLED_KEY = 'cc_hover_preview_review_enabled';
export const HOVER_PREVIEW_FILM_ENABLED_KEY = 'cc_hover_preview_film_enabled';
export const HOVER_PREVIEW_EXTERNAL_ENABLED_KEY = 'cc_hover_preview_external_enabled';
export const HOVER_PREVIEW_SECTION_COLLAPSED_KEY = 'cc_hover_preview_section_collapsed';
export const HOVER_PREVIEW_SETTINGS_CHANGED_EVENT = 'cc-hover-preview-settings-changed';
export const HOVER_PREVIEW_PIN_HINT_SEEN_KEY = 'cc_hover_preview_pin_hint_seen';
export const SELF_REPLY_IN_DISCUSSIONS_KEY = 'cc_self_reply_discussions';
export const POST_PERMALINK_KEY = 'cc_discussion_post_permalink';
export const MY_DISCUSSIONS_HIDE_KEY = 'cc_hide_my_discussions';
export const MY_DISCUSSIONS_HIDDEN_LIST_KEY = 'cc_hidden_my_discussions';
export const MY_DISCUSSIONS_UPDATED_EVENT = 'cc-my-discussions-updated';
export const CREATOR_ONE_LINE_KEY = 'cc_creator_one_line';
export const CREATOR_ONE_LINE_UPDATED_EVENT = 'cc-creator-one-line-updated';
export const ACTIVITY_LOG_KEY = 'cc_activity_log_v1';
export const FILM_ACTIONS_HIDE_KEY = 'cc_film_actions_hide';
export const FILM_ACTIONS_UPDATED_EVENT = 'cc-film-actions-updated';
export const FILM_ACTIONS_SECTION_COLLAPSED_KEY = 'cc_film_actions_section_collapsed';
export const FILM_TABS_HIDE_KEY = 'cc_film_tabs_hide';
export const FILM_TABS_SECTION_COLLAPSED_KEY = 'cc_film_tabs_section_collapsed';

// Review draft autosave — persistently saves a half-written film review so it
// survives crashes, refreshes and failed submits.
export const REVIEW_DRAFT_AUTOSAVE_ENABLED_KEY = 'cc_review_draft_autosave_enabled';
export const REVIEW_DRAFT_STORAGE_PREFIX = 'cc_review_draft_v1_';
export const REVIEW_DRAFT_AUTOSAVE_TOGGLED_EVENT = 'cc-review-draft-autosave-toggled';
export const SHOW_ALL_CREATOR_TABS_KEY = 'cc_show_all_creator_tabs';
export const SHOW_RATINGS_KEY = 'cc_show_ratings';
export const SHOW_RATINGS_IN_REVIEWS_KEY = 'cc_show_ratings_in_reviews';
export const SHOW_RATINGS_IN_DIARIES_KEY = 'cc_show_ratings_in_diaries';
export const SHOW_RATINGS_IN_FOREIGN_REVIEWS_KEY = 'cc_show_ratings_in_foreign_reviews';
export const SHOW_REVIEW_ICONS_KEY = 'cc_show_review_icons';
export const SHOW_REVIEW_ICONS_IN_TEXTS_KEY = 'cc_show_review_icons_in_texts';
// Ours, unknown to ČSFD: reviews-page.js then scrolls to the user's review.
export const OWN_REVIEW_HASH = '#cc-own-review';
// JSON list of the menu categories left open (ids from MENU_CONFIG)
export const MENU_OPEN_CATEGORIES_KEY = 'cc_menu_open_categories';
export const SHOW_RATINGS_SECTION_COLLAPSED_KEY = 'cc_show_ratings_section_collapsed';

// Homepage panel hiding
export const HIDE_HOME_PANELS_KEY = 'cc_hide_home_panels';
export const HIDDEN_PANELS_LIST_KEY = 'cc_hidden_panels_list';
export const HOME_PANELS_ORDER_KEY = 'cc_home_panels_order';
// Set after a profile page whose ad was empty or blocked, so the next one is laid out without it from the start.
export const PROFILE_NO_AD_KEY = 'cc_profile_no_ad';
export const HOME_TRAILERS_WIDE_KEY = 'cc_home_trailers_wide';
export const HIDDEN_PANELS_UPDATED_EVENT = 'cc-hidden-panels-updated';

// feature flags copied from legacy script
export const CLICKABLE_HEADER_BOXES_KEY = 'cc_clickable_header_boxes';
export const RATINGS_ESTIMATE_KEY = 'cc_ratings_estimate';
export const RATINGS_FROM_FAVORITES_KEY = 'cc_ratings_from_favorites';
export const ADD_RATINGS_DATE_KEY = 'cc_add_ratings_date';
export const REVERT_STAR_STYLE_KEY = 'cc_revert_star_style';
export const HIDE_SELECTED_REVIEWS_KEY = 'cc_hide_selected_user_reviews';
export const HIDE_SELECTED_REVIEWS_LIST_KEY = 'cc_hide_selected_user_reviews_list';
export const HIDE_REVIEWS_SECTION_COLLAPSED_KEY = 'cc_hide_reviews_section_collapsed';

/** Selector for the logged-in user's profile link in the ČSFD header. */
export const PROFILE_LINK_SELECTOR =
  'a.profile.initialized, a.profile[href*="/uzivatel/"], .profile.initialized[href*="/uzivatel/"]';

/**
 * Regex to extract user slug (e.g. "12345-username") from a ČSFD user path or URL.
 * Not anchored so it also matches absolute URLs and paths without a trailing slash.
 */
export const USER_SLUG_REGEX = /\/uzivatel\/(\d+-[^/?#]+)/i;

// Ratings table ("Tabulka hodnocení")
export const RATINGS_TABLE_RENDER_CHUNK_SIZE = 100;
export const RATINGS_TABLE_SCROLL_PREFETCH_PX = 400;
export const RATINGS_TABLE_SEARCH_DEBOUNCE_MS = 200;
export const RATINGS_TABLE_SEARCH_FIELDS_KEY = 'cc_ratings_table_search_fields';

export const CSFD_SITE_CONFIG = Object.freeze({
  cz: Object.freeze({
    pathSegments: Object.freeze({
      overview: 'prehled',
      ratings: 'hodnoceni',
      reviews: 'recenze',
    }),
    creatorRoles: Object.freeze({
      actors: 'Hrají',
      directors: 'Režie',
    }),
  }),
  sk: Object.freeze({
    pathSegments: Object.freeze({
      overview: 'prehlad',
      ratings: 'hodnotenia',
      reviews: 'recenzie',
    }),
    creatorRoles: Object.freeze({
      actors: 'Hrajú',
      directors: 'Réžia',
    }),
  }),
});

export const CSFD_SHOW_TYPE_KEYWORDS = Object.freeze({
  episode: Object.freeze(['epizoda', 'epizóda', 'episode']),
  serial: Object.freeze(['seriál', 'serial']),
  season: Object.freeze(['série', 'séria', 'serie', 'season', 'series']),
  'tv movie': Object.freeze(['tv film', 'tv movie']),
  movie: Object.freeze(['film', 'movie']),
});

export const CSFD_CREATOR_ROLE_KEYWORDS = Object.freeze(
  Object.fromEntries(
    Object.keys(CSFD_SITE_CONFIG.cz.creatorRoles).map((roleKey) => [
      roleKey,
      Object.freeze(
        Array.from(new Set(Object.values(CSFD_SITE_CONFIG).map((localeConfig) => localeConfig.creatorRoles[roleKey]))),
      ),
    ]),
  ),
);

export const CSFD_TEXT_VARIANTS = Object.freeze({
  reviewHeading: Object.freeze(['recenze', 'recenzie']),
  recentReviewsOrRatingsHeading: Object.freeze([
    'poslední recenze',
    'posledne recenzie',
    'poslední hodnocení',
    'posledné hodnotenia',
  ]),
  recentDiaryHeading: Object.freeze(['poslední deníček', 'posledny dennik']),
});

export const CSFD_USER_PROFILE_SUBPATHS = Object.freeze([
  'o-mne',
  'denicek',
  'dennik',
  'seznamy',
  'filmoteka',
  'komentare',
  'komentare-filmy',
  'diskuze',
  'diskusia',
  'fanclub',
  'videa',
  'galerie',
  'galeria',
  'zajimavosti',
  'zaujimavosti',
  'biografie',
  'biografia',
  'obsahy',
  'videa-fotky',
]);

export const CSFD_PATH_ALIASES = Object.freeze({
  creator: Object.freeze(['tvurce', 'tvorca']),
  discussion: Object.freeze(['diskuze', 'diskusia', 'diskusie']),
  gallery: Object.freeze(['galerie', 'galeria']),
});

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function getCsfdLocale(hostname = globalThis.location?.hostname || '') {
  return String(hostname).endsWith('.sk') ? 'sk' : 'cz';
}

export function getCsfdPathSegment(segmentKey, localeOrHostname = getCsfdLocale()) {
  const locale = Object.hasOwn(CSFD_SITE_CONFIG, localeOrHostname) ? localeOrHostname : getCsfdLocale(localeOrHostname);
  return CSFD_SITE_CONFIG[locale]?.pathSegments?.[segmentKey] || CSFD_SITE_CONFIG.cz.pathSegments?.[segmentKey] || '';
}

export function getCsfdPathSegmentValues(segmentKey) {
  return Object.freeze(
    Array.from(
      new Set(Object.values(CSFD_SITE_CONFIG).map((localeConfig) => localeConfig.pathSegments?.[segmentKey])),
    ).filter(Boolean),
  );
}

export function getCsfdPathSegmentPattern(segmentKey) {
  return getCsfdPathSegmentValues(segmentKey).map(escapeRegExp).join('|');
}

/** "Aktivita oblíbených": ratings and whole reviews of the user's favourite people (csfd.sk may spell it in Slovak). */
export function isOnFavoritesActivityPage() {
  return /^\/(soukrome|sukromne)\/obl[iu]beni-/i.test(location.pathname || '');
}

export function getCsfdPathAliasPattern(aliasKey) {
  return (CSFD_PATH_ALIASES[aliasKey] || []).map(escapeRegExp).join('|');
}

export function getCsfdUserProfileSubpathPattern() {
  return [getCsfdPathSegmentPattern('overview'), ...CSFD_USER_PROFILE_SUBPATHS.map(escapeRegExp)].join('|');
}

export function getCsfdCreatorRoleLabel(roleKey, localeOrHostname = getCsfdLocale()) {
  const locale = Object.hasOwn(CSFD_SITE_CONFIG, localeOrHostname) ? localeOrHostname : getCsfdLocale(localeOrHostname);
  return CSFD_SITE_CONFIG[locale]?.creatorRoles?.[roleKey] || CSFD_SITE_CONFIG.cz.creatorRoles?.[roleKey] || '';
}

export function matchesCsfdTextVariant(variantKey, text = '') {
  const normalized = String(text || '')
    .trim()
    .toLowerCase();
  if (!normalized) return false;

  return (CSFD_TEXT_VARIANTS[variantKey] || []).some((variant) => normalized.includes(variant));
}

export function normalizeCsfdShowType(rawType, defaultType = 'movie') {
  const normalized = String(rawType || '')
    .trim()
    .toLowerCase();
  if (!normalized) return defaultType;

  for (const [typeKey, keywords] of Object.entries(CSFD_SHOW_TYPE_KEYWORDS)) {
    if (keywords.some((keyword) => normalized === keyword || normalized.includes(keyword))) {
      return typeKey;
    }
  }

  return normalized;
}
