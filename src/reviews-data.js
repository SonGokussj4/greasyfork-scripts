/*
 * Pure helpers for the backup of the user's own reviews: reading them from ČSFD pages and comparing
 * them with the stored ones. No storage and no network here.
 */
import { normalizeCsfdShowType } from './config.js';
import { buildRatingRecordId } from './ratings-records.js';
import { escapeHtml, parseFilmPath } from './utils.js';

const REVIEW_CONTENT_SELECTOR = '[data-film-review-content]';
const REVIEW_HEADING_REGEX = /recenz[^(]*\(([\d\s]+)\)/i;
// Icons and stars the script itself adds to links in a review.
const INJECTED_SELECTOR = '.cc-link-icon, .cc-own-rating-inline, .cc-own-rating';

const KEPT_TAGS = { STRONG: 'strong', B: 'strong', EM: 'em', I: 'em', U: 'u', S: 's' };

// Our star injection swaps the hyphens in rated film titles for non-breaking ones (addStars in csfd.js).
const readText = (node) => node.textContent.replaceAll('\u2011', '-');

// Quotes stay readable in the CSV export; only what could start a tag or an entity is escaped.
const escapeText = (text) => text.replace(/[&<>]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[char]);

/** Rebuilt from a list of allowed tags, never copied, so the result is safe to show as HTML. */
function serializeNode(node) {
  if (node.nodeType === Node.TEXT_NODE) return escapeText(readText(node));
  if (node.nodeType !== Node.ELEMENT_NODE || node.matches(INJECTED_SELECTOR)) return '';
  if (node.tagName === 'BR') return '\u2028';
  const content = Array.from(node.childNodes, serializeNode).join('');
  if (!content.trim()) return content;
  const tag = KEPT_TAGS[node.tagName];
  if (tag) return `<${tag}>${content}</${tag}>`;
  if (node.tagName !== 'A' || !node.hasAttribute('href')) return content;
  let url;
  try {
    url = new URL(node.getAttribute('href'), location.origin);
  } catch {
    return content;
  }
  return /^https?:$/.test(url.protocol) ? `<a href="${escapeHtml(url.href)}">${content}</a>` : content;
}

/** The review with its bold text, italics, links and line breaks; no other markup. */
export function readReviewHtml(contentElement) {
  return Array.from(contentElement?.childNodes || [], serializeNode)
    .join('')
    .replace(/[^\S\u2028]+/g, ' ')
    .replace(/ ?\u2028 ?/g, '<br>')
    .trim();
}

/** The formatted review; one stored before the formatting was saved has only its text. */
export function getReviewHtml(review) {
  return review.html ?? escapeText(review.text).replaceAll('\n', '<br>');
}

/** For showing a review in our windows, so a link does not leave the page with the table. */
export function openLinksInNewTab(html) {
  return html.replaceAll('<a href=', '<a target="_blank" rel="noopener noreferrer" href=');
}

/** Plain text of a review as the user wrote it: line breaks stay, everything else is one space. */
export function readReviewText(contentElement) {
  if (!contentElement) return '';
  const copy = contentElement.cloneNode(true);
  copy.querySelectorAll(INJECTED_SELECTOR).forEach((element) => element.remove());
  copy.querySelectorAll('br').forEach((element) => element.replaceWith('\u2028'));
  return readText(copy)
    .replace(/[^\S\u2028]+/g, ' ')
    .replace(/ ?\u2028 ?/g, '\n')
    .trim();
}

function findReviewDate(article) {
  return article.querySelector('time')?.textContent?.trim() || '';
}

/** The ids and links shared by every stored review, from a film path like "/film/1-serial/2-season-1/". */
export function createReviewRecord(filmUrl, userSlug) {
  const filmPath = parseFilmPath(filmUrl);
  if (!filmPath) return null;
  const { ids, segments } = filmPath;
  const movieId = ids.at(-1);
  return {
    id: buildRatingRecordId(userSlug, movieId),
    userSlug,
    movieId,
    url: segments.at(-1),
    fullUrl: new URL(`/film/${segments.join('/')}/`, location.origin).toString(),
    parentId: ids.length > 1 ? ids[0] : NaN,
    parentName: segments.length > 1 ? segments[0] : '',
  };
}

function parseReviewArticle(article, userSlug) {
  const titleLink = article.querySelector('a.film-title-name');
  const record = createReviewRecord(titleLink?.getAttribute('href'), userSlug);
  const content = article.querySelector(REVIEW_CONTENT_SELECTOR);
  const text = readReviewText(content);
  if (!record || !text) return null;

  const infoValues = Array.from(article.querySelectorAll('.film-title-info .info'), (el) => el.textContent.trim());
  const isYear = (value) => /^\d{4}$/.test(value);
  return {
    ...record,
    name: titleLink.textContent.trim(),
    year: Number.parseInt(infoValues.find(isYear), 10),
    type: normalizeCsfdShowType(infoValues.find((value) => !isYear(value)), 'movie'),
    date: findReviewDate(article),
    text,
    html: readReviewHtml(content),
  };
}

/** Reviews on one page of "/uzivatel/123-name/recenze/"; `unreadable` counts those that could not be read. */
export function parseReviewsPage(doc, userSlug) {
  const articles = Array.from(doc.querySelectorAll('article')).filter((article) =>
    article.querySelector(`a.film-title-name`) && article.querySelector(REVIEW_CONTENT_SELECTOR),
  );
  const reviews = articles.map((article) => parseReviewArticle(article, userSlug)).filter(Boolean);
  return { reviews, unreadable: articles.length - reviews.length };
}

/** "Recenze (1 844)" → 1844, 0 when the page does not say. */
export function parseTotalReviews(doc) {
  for (const heading of doc.querySelectorAll('h2')) {
    const match = heading.textContent.match(REVIEW_HEADING_REGEX);
    if (match) return Number.parseInt(match[1].replace(/\s+/g, ''), 10) || 0;
  }
  return 0;
}

/**
 * The user's own review on a film's review page.
 * @returns {{ status: 'found', text: string, html: string, date: string } | { status: 'none' } | { status: 'unknown' }}
 * `none` only when ČSFD itself offers to write one, so an unfinished page never looks like a deleted review.
 */
export function readOwnReview(doc) {
  const article = doc.querySelector('article.my-review');
  if (article) {
    const content = article.querySelector(REVIEW_CONTENT_SELECTOR);
    const text = readReviewText(content);
    if (!text) return { status: 'unknown' };
    return { status: 'found', text, html: readReviewHtml(content), date: findReviewDate(article) };
  }
  const addButton = doc.querySelector('#review-add-button');
  const offersNewReview = addButton && !/uprav/i.test(addButton.textContent);
  return { status: offersNewReview ? 'none' : 'unknown' };
}

// Links to ČSFD itself carry the domain the review was read on.
const withoutCsfdDomain = (html) => html?.replace(/csfd\.(?:cz|sk)/g, 'csfd');

export function hasReviewChanged(existing, next) {
  return (
    !existing ||
    existing.deleted === true ||
    existing.date !== next.date ||
    withoutCsfdDomain(existing.html) !== withoutCsfdDomain(next.html)
  );
}
