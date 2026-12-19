/*
 * Click logging for the activity log: clicks on CC's own UI (menu buttons, modal buttons,
 * info icons...) and on ČSFD's rating stars, so a log shows what the user did right before
 * a problem. Clicks anywhere else on the page are not logged. Checkboxes are left out:
 * setting changes are logged with their value by settings.js.
 */
import { logActivity } from './activity-log.js';
import { ratingFromPercent } from './utils.js';

const CLICKABLE_SELECTOR = 'button, a, [role="button"], summary, .cc-info-icon, .cc-switch';
const CC_UI_SELECTOR = '[id^="cc-"], [class^="cc-"], [class*=" cc-"]';
const MAX_LABEL_LENGTH = 50;

function shorten(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  return clean.length > MAX_LABEL_LENGTH ? `${clean.slice(0, MAX_LABEL_LENGTH - 1)}…` : clean;
}

/** Visible text only: hidden badges (e.g. the "!" alert) are left out. */
function visibleText(node) {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent;
  if (node.nodeType !== Node.ELEMENT_NODE || node.hidden) return '';
  return Array.from(node.childNodes, visibleText).join('');
}

/** Human-readable name of a clicked CC control: its text, aria-label or title, plus its id. */
export function describeClickTarget(element) {
  const text = shorten(element.getAttribute('aria-label') || visibleText(element) || element.getAttribute('title'));
  const id = element.id ? `#${element.id}` : '';
  const className = !id
    ? Array.from(element.classList || [])
        .filter((name) => name.startsWith('cc-'))
        .slice(0, 2)
        .map((name) => `.${name}`)
        .join('')
    : '';
  // Without an id or a CC class of its own, name the nearest CC container ("in #cc-badge-red").
  const container = !id && !className ? element.parentElement?.closest('[id^="cc-"]') : null;
  const where = id || className || (container ? `in #${container.id}` : '');
  return [text ? `"${text}"` : '', where].filter(Boolean).join(' ') || element.tagName.toLowerCase();
}

/** The log line for a click, or null when the click is not one we log. */
export function describeClick(target) {
  if (!(target instanceof Element)) return null;

  // ČSFD's own rating stars and "delete rating" on a film page.
  const star = target.closest('.stars-rating a.star[data-rating]');
  if (star) {
    const value = Number.parseInt(star.getAttribute('data-rating'), 10);
    const rating = value === 0 ? 'odpad' : `${ratingFromPercent(value)}*`;
    return `Clicked rating stars: ${rating} on ${location.pathname}`;
  }
  if (target.closest('a.delete-rating')) {
    return `Clicked "delete rating" on ${location.pathname}`;
  }

  const control = target.closest(CLICKABLE_SELECTOR);
  if (!control || !control.closest(CC_UI_SELECTOR)) return null;
  if (control.matches('.cc-switch') || control.querySelector?.('input[type="checkbox"]')) return null;
  return `Clicked ${describeClickTarget(control)}`;
}

let installed = false;

/** Test helper: allows installClickLogging() to run again. */
export function resetClickLoggingForTests() {
  installed = false;
}

export function installClickLogging(root = document) {
  if (installed || !root?.addEventListener) return;
  installed = true;

  // Capture phase, so clicks are logged even when a handler stops propagation.
  root.addEventListener(
    'click',
    (event) => {
      try {
        const line = describeClick(event.target);
        if (line) logActivity('click', line);
      } catch {
        // Logging must never break a click.
      }
    },
    true,
  );
}
