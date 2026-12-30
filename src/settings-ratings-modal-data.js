import { normalizeCsfdShowType } from './config.js';
import { getReviewHtml } from './reviews-data.js';
import { formatRatingStarsText } from './utils.js';

const TYPE_LABELS = Object.freeze({
  episode: 'Epizoda',
  series: 'Seriál',
  season: 'Série',
  movie: 'Film',
});

const csCollator = new Intl.Collator('cs', { sensitivity: 'base' });

function resolveRecordUrl(record, baseOrigin = globalThis.location?.origin || '') {
  if (record?.fullUrl) return record.fullUrl;
  if (!record?.url) return '';

  try {
    const value = String(record.url);
    if (/^https?:\/\//i.test(value)) return value;
    if (value.startsWith('/')) return new URL(value, baseOrigin).toString();
    return new URL(`/film/${value.replace(/^\/+|\/+$/g, '')}/`, baseOrigin).toString();
  } catch {
    return '';
  }
}

function normalizeModalType(rawType) {
  const normalized = normalizeCsfdShowType(rawType, 'movie');
  if (normalized === 'episode') return { key: 'episode', label: TYPE_LABELS.episode };
  if (normalized === 'serial') return { key: 'series', label: TYPE_LABELS.series };
  if (normalized === 'season') return { key: 'season', label: TYPE_LABELS.season };
  return { key: 'movie', label: TYPE_LABELS.movie };
}

function formatRatingForModal(ratingValue, isDeleted, isUnrated) {
  if (isUnrated) return { text: '—', bucket: 'none', isOdpad: false };
  if (isDeleted) return { text: 'SMAZÁNO', bucket: 'unknown', isOdpad: false };
  if (!Number.isFinite(ratingValue)) return { text: 'Odpad!', bucket: '0', isOdpad: true };
  if (ratingValue === 0) return { text: 'Odpad!', bucket: '0', isOdpad: true };

  // Filter buckets are ČSFD's half-star steps: "3.5".
  const bucket = String(Math.min(5, Math.max(0.5, Math.round(ratingValue * 2) / 2)));
  return { text: formatRatingStarsText(ratingValue), bucket, isOdpad: false };
}

function getRatingSquareClass(ratingValue, isDeleted) {
  if (isDeleted || !Number.isFinite(ratingValue)) return 'is-unknown';
  if (ratingValue === 0) return 'is-0';
  return `is-${Math.min(5, Math.max(1, Math.round(ratingValue)))}`;
}

function parseCzechDateToSortableValue(dateStr) {
  if (!dateStr) return 0;
  const match = String(dateStr).match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (!match) return 0;
  const day = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const year = Number.parseInt(match[3], 10);
  return year * 10000 + month * 100 + day;
}

function stripDiacritics(text) {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function normalizeRatingsSearchText(text) {
  return stripDiacritics(String(text || '').toLowerCase());
}

/** "2982-dvanact-opic" → "dvanact opic": ČSFD builds the slug from the local (Czech or Slovak) title. */
function slugToSearchText(slug) {
  return normalizeRatingsSearchText(slug).replace(/^\d+-?/, '').replaceAll('-', ' ');
}

function buildTypeDisplay(record, { key, label }) {
  const isPartOfSeries = key === 'season' || key === 'episode';
  return isPartOfSeries && record.seriesToken ? `${label} · ${record.seriesToken}` : label;
}

/**
 * Rows for the table: every rating with the user's review of the same title, then the reviewed
 * titles without a rating.
 */
export function toModalRows(records, baseOrigin = globalThis.location?.origin || '', reviews = []) {
  if (!Array.isArray(records)) return [];

  const reviewsByMovieId = new Map(reviews.map((review) => [review.movieId, review]));
  const ratedIds = new Set(records.filter((record) => record.deleted !== true).map((record) => record.movieId));
  const unratedReviews = reviews.filter((review) => !ratedIds.has(review.movieId));

  return [...records, ...unratedReviews.map((review) => ({ ...review, date: '', deleted: false }))].map((record, index) => {
    const isUnrated = index >= records.length;
    // A deleted rating leaves the review to its own row, which is not hidden with the deleted ones.
    const review = record.deleted === true ? undefined : reviewsByMovieId.get(record.movieId);
    const normalizedType = normalizeModalType(record.type);
    const typeDisplay = buildTypeDisplay(record, normalizedType);
    const parsedYear = Number.parseInt(record.year, 10);
    const ratingValue = Number.isFinite(record.rating) ? record.rating : NaN;
    const formattedRating = formatRatingForModal(ratingValue, record.deleted === true, isUnrated);

    return {
      name: (record.name || '').trim(),
      url: resolveRecordUrl(record, baseOrigin),
      typeKey: normalizedType.key,
      typeDisplay,
      yearValue: parsedYear,
      ratingText: formattedRating.text,
      ratingBucket: formattedRating.bucket,
      ratingIsOdpad: formattedRating.isOdpad,
      ratingValue,
      ratingSquareClass: getRatingSquareClass(ratingValue, record.deleted === true),
      date: (record.date || '').trim(),
      dateSortValue: parseCzechDateToSortableValue(record.date),
      isComputed: record.computed === true,
      isDeleted: record.deleted === true,
      isUnrated,
      review: review && { html: getReviewHtml(review), date: review.date, isDeleted: review.deleted === true },
      searchText: {
        name: normalizeRatingsSearchText(record.name),
        local: slugToSearchText(record.url),
        parent: slugToSearchText(record.parentName),
        review: normalizeRatingsSearchText(review?.text),
      },
      rawRecord: record,
    };
  });
}

function isInScope(row, scope) {
  if (scope === 'deleted') return row.isDeleted;
  if (row.isDeleted) return false;
  if (scope === 'direct') return !row.isComputed && !row.isUnrated;
  if (scope === 'computed') return row.isComputed;
  return true;
}

/**
 * Turns the typed text into a row test. Words are matched without diacritics and all of them must
 * be found, each in any of the chosen fields. Text written as /pattern/ is a regular expression.
 * @returns {{ test: (row) => boolean, isInvalid: boolean }}
 */
function compileSearch(search, fields) {
  const text = String(search || '').trim();
  const pattern = text.match(/^\/(.+)\/i?$/)?.[1];
  if (pattern) {
    try {
      const regex = new RegExp(pattern, 'i');
      const plainRegex = new RegExp(stripDiacritics(pattern), 'i');
      return {
        test: (row) =>
          fields.some((field) => plainRegex.test(row.searchText[field])) ||
          (fields.includes('name') && regex.test(row.name)),
        isInvalid: false,
      };
    } catch {
      return { test: () => true, isInvalid: true };
    }
  }

  // Slugs have no punctuation, so "duna:" also has to match "duna" and "spider-man" "spider man".
  const words = normalizeRatingsSearchText(text)
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => ({ word, plain: word.replace(/[^\p{L}\p{N}]+/gu, ' ').trim() }));
  // A lone dash between words says nothing.
  const required = words.some(({ plain }) => plain) ? words.filter(({ plain }) => plain) : words;
  return {
    test: (row) =>
      required.every(({ word, plain }) =>
        fields.some((field) => {
          const value = row.searchText[field];
          // Only from the start of a word: "E.T." must not match "the thing".
          return value.includes(word) || (plain !== '' && ` ${value}`.includes(` ${plain}`));
        }),
      ),
    isInvalid: false,
  };
}

/** Test for a from-to range; either end may be missing and a swapped range still works. */
function compileRange(from, to, getValue) {
  if (!from && !to) return () => true;
  const [min, max] = from && to && from > to ? [to, from] : [from || -Infinity, to || Infinity];
  return (row) => {
    const value = getValue(row);
    return Number.isFinite(value) && value > 0 && value >= min && value <= max;
  };
}

/** "5/3/2024", "05.03.2024", "05032024" or "2024-03-05" (calendar) → 20240305; anything else → 0. */
export function parseDate(text) {
  const iso = text.replace(/^\s*(\d{1,2})(\D+|(?=\d{6}\s*$))(\d{1,2})\D*(\d{4})\s*$/, '$4-$3-$1');
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  const isReal = year >= 1900 && year <= 9999 && date.getMonth() === month - 1 && date.getDate() === day;
  return isReal ? year * 10000 + month * 100 + day : 0;
}

const getReviewKey = (row) => (row.review ? 'with' : 'without');

/**
 * Filters the rows in one pass (their order is kept) and counts what the filter menus offer. The
 * count next to an option says how many rows it would show with all the other filters applied.
 */
export function filterRatingsRows(
  rows,
  { scope = 'all', search = '', fields = ['name', 'local', 'parent'], types, ratings, reviews, yearFrom, yearTo, dateFrom, dateTo },
) {
  const { test: matchesSearch, isInvalid: isSearchInvalid } = compileSearch(search, fields);
  const facets = [
    { counts: {}, getKey: (row) => row.typeKey, test: (row) => !types?.size || types.has(row.typeKey) },
    { counts: {}, getKey: (row) => row.ratingBucket, test: (row) => !ratings?.size || ratings.has(row.ratingBucket) },
    { counts: {}, getKey: getReviewKey, test: (row) => !reviews?.size || reviews.has(getReviewKey(row)) },
    {
      counts: {},
      getKey: (row) => Math.floor(row.yearValue / 10) * 10,
      test: compileRange(yearFrom, yearTo, (row) => row.yearValue),
    },
    {
      counts: {},
      getKey: (row) => Math.floor(row.dateSortValue / 10000),
      test: compileRange(dateFrom, dateTo, (row) => row.dateSortValue),
    },
  ];
  const visible = [];
  let scopeCount = 0;
  let ratingSum = 0;
  let ratedCount = 0;

  for (const row of rows) {
    if (!isInScope(row, scope)) continue;
    scopeCount += 1;
    if (!matchesSearch(row)) continue;

    const failed = facets.filter((facet) => !facet.test(row));
    if (failed.length > 1) continue;
    for (const facet of failed.length ? failed : facets) {
      const key = facet.getKey(row);
      if (key || key === '0') facet.counts[key] = (facet.counts[key] || 0) + 1;
    }
    if (failed.length) continue;
    visible.push(row);
    ratingSum += row.ratingValue || 0;
    if (!row.isUnrated) ratedCount += 1;
  }

  const [typeCounts, ratingCounts, reviewCounts, decadeCounts, ratedYearCounts] = facets.map((facet) => facet.counts);
  return {
    rows: visible,
    scopeCount,
    average: ratedCount && scope !== 'deleted' ? ratingSum / ratedCount : NaN,
    isSearchInvalid,
    typeCounts,
    ratingCounts,
    reviewCounts,
    decadeCounts,
    ratedYearCounts,
  };
}

function compareNullableNumbers(left, right, direction) {
  const leftFinite = Number.isFinite(left);
  const rightFinite = Number.isFinite(right);
  if (leftFinite && rightFinite) return (left - right) * direction;
  if (leftFinite) return -1;
  if (rightFinite) return 1;
  return 0;
}

export function sortRows(rows, sortKey, sortDir) {
  const direction = sortDir === 'desc' ? -1 : 1;
  const sorted = [...rows].sort((a, b) => {
    let result;
    if (sortKey === 'type') result = csCollator.compare(a.typeDisplay, b.typeDisplay) * direction;
    else if (sortKey === 'year') result = compareNullableNumbers(a.yearValue, b.yearValue, direction);
    else if (sortKey === 'rating') result = compareNullableNumbers(a.ratingValue, b.ratingValue, direction);
    else if (sortKey === 'date') result = compareNullableNumbers(a.dateSortValue || NaN, b.dateSortValue || NaN, direction);
    else result = csCollator.compare(a.name, b.name) * direction;

    if (result === 0 && sortKey !== 'name') return csCollator.compare(a.name, b.name);
    return result;
  });

  return sorted;
}

function csvEscape(value) {
  return `"${(value != null ? String(value) : '').replace(/"/g, '""')}"`;
}

function getCsvStatus(row) {
  if (row.isUnrated) return 'unrated';
  if (row.isDeleted) return 'deleted';
  return row.isComputed ? 'computed' : 'direct';
}

export function createRatingsCsv(rows) {
  // The review is by far the longest value: it stays the last column, whatever else is added.
  const header = [
    'Název',
    'Typ',
    'Rok',
    'Hodnocení',
    'Datum hodnocení',
    'URL',
    'movieID',
    'Stav',
    'Datum recenze',
    'Recenze',
  ];
  const lines = [header.map(csvEscape).join(',')];

  for (const row of rows) {
    let ratingNum = '';
    if (Number.isFinite(row.ratingValue)) ratingNum = row.ratingValue;
    else if (row.ratingBucket === '0') ratingNum = 0;

    lines.push(
      [
        row.name,
        row.typeDisplay,
        Number.isFinite(row.yearValue) ? row.yearValue : '',
        ratingNum,
        row.date,
        row.rawRecord?.fullUrl || row.url || '',
        row.rawRecord?.movieId || '',
        getCsvStatus(row),
        row.review?.date,
        row.review?.html,
      ]
        .map(csvEscape)
        .join(','),
    );
  }

  return `\uFEFF${lines.join('\r\n')}`;
}

export const __ratingsModalDataTestApi = {
  normalizeModalType,
  parseCzechDateToSortableValue,
  resolveRecordUrl,
};
