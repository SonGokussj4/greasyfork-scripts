/**
 * Help card of the CC menu: shows beside the menu while the mouse is on an (i), so one can go through
 * the settings without leaving the menu. On touch screens a tap on the (i) opens it, a tap elsewhere closes it.
 */
import { HELP_IMAGES } from './help-images.js';
import { LOAD_HELP } from './settings-config.js';
import { escapeHtml } from './utils.js';

// The first branch that has the pictures is used: `dev` before a release, the feature branch while it is tested.
const IMAGE_BRANCHES = ['master', 'dev', 'feature/menu'];
const IMAGE_BASE = 'https://raw.githubusercontent.com/SonGokussj4/greasyfork-scripts/refs/heads';
const GAP = 8;

let imageBranch = 0;
const getImageUrl = (file, branch = imageBranch) => `${IMAGE_BASE}/${IMAGE_BRANCHES[branch]}/images/help/${file}.webp`;

export function buildHelpIconHtml({ id, help }) {
  return `
    <div class="cc-info-icon" role="img" tabindex="0" aria-label="${escapeHtml(help)}" data-cc-help="${id}">
      <svg width="14" height="14"><use href="#cc-icon-info"></use></svg>
    </div>`;
}

/** Loads a picture; a branch without it is skipped, and when none has it, `onMissing` is called. */
function loadImage(image, file, onMissing = () => {}) {
  let branch = imageBranch;
  image.onerror = () => {
    branch += 1;
    if (branch < IMAGE_BRANCHES.length) image.src = getImageUrl(file, branch);
    else onMissing();
  };
  image.onload = () => {
    imageBranch = branch;
  };
  image.src = getImageUrl(file, branch);
}

/** Pictures of a setting: with a "before" the two are captioned, one alone needs no caption. */
function getPictures(id) {
  const sizes = HELP_IMAGES[id];
  if (!sizes) return [];
  if (!sizes.off) return [{ file: id, size: sizes.on, isOn: true }];
  return [
    { file: `${id}-off`, size: sizes.off, caption: 'Vypnuto' },
    { file: id, size: sizes.on, caption: 'Zapnuto', isOn: true },
  ];
}

function buildCardHtml({ title, text, rows = [] }, pictures) {
  return `
    <div class="cc-help-title">${escapeHtml(title)}</div>
    ${text ? `<div>${escapeHtml(text)}</div>` : ''}
    ${rows.length ? `<dl>${rows.map(([term, meaning]) => `<dt>${escapeHtml(term)}</dt><dd>${escapeHtml(meaning)}</dd>`).join('')}</dl>` : ''}
    ${pictures
      .map(
        ({ size: [width, height], caption, isOn }) => `
          <figure class="${isOn ? 'is-on' : ''}">
            ${caption ? `<figcaption>${caption}</figcaption>` : ''}
            <img width="${width}" height="${height}" alt="">
          </figure>`,
      )
      .join('')}`;
}

/** Beside the menu, level with the icon; where neither side has room, under the icon. */
export function getHelpCardPosition({ icon, menu, card, viewport }) {
  const clamp = (value, max) => Math.max(GAP, Math.min(value, max));
  const top = clamp(icon.top - card.height / 3, viewport.height - card.height - GAP);
  if (menu.left - card.width - GAP >= GAP) return { left: menu.left - card.width - GAP, top };
  if (menu.right + GAP + card.width + GAP <= viewport.width) return { left: menu.right + GAP, top };

  // A card too tall for the space below the icon covers it: seeing both pictures matters more.
  return {
    left: clamp(icon.right - card.width, viewport.width - card.width - GAP),
    top: clamp(icon.bottom + GAP, viewport.height - card.height - GAP),
  };
}

export function initializeMenuHelp(menu, config) {
  if (!menu) return;

  const topics = new Map([['load', LOAD_HELP]]);
  const addTopic = ({ id, label, help }) => help && topics.set(id, { title: label, text: help });
  for (const { items } of config) {
    for (const item of items) {
      addTopic(item);
      (item.childrenItems || []).forEach(addTopic);
    }
  }

  const card = document.createElement('div');
  card.className = 'cc-help-card';
  card.hidden = true;
  document.body.append(card);

  // A tap opens the card by its click only: the mouse events browsers make up around it come too early and hide it.
  let isTouch = false;

  const hide = () => {
    card.hidden = true;
  };

  const place = (icon) => {
    const { left, top } = getHelpCardPosition({
      icon: icon.getBoundingClientRect(),
      menu: menu.getBoundingClientRect(),
      card: card.getBoundingClientRect(),
      viewport: { width: window.innerWidth, height: window.innerHeight },
    });
    card.style.left = `${left}px`;
    card.style.top = `${top}px`;
  };

  const show = (icon) => {
    const id = icon.dataset.ccHelp;
    const topic = topics.get(id);
    if (!topic) return;
    const pictures = getPictures(id);
    card.innerHTML = buildCardHtml(topic, pictures);
    card.querySelectorAll('img').forEach((image, index) => {
      loadImage(image, pictures[index].file, () => {
        image.closest('figure').hidden = true;
        if (!card.hidden) place(icon);
      });
    });
    card.hidden = false;
    place(icon);
  };

  // The pictures of the row under the mouse load ahead, so the card has them at once.
  const preloaded = new Set();
  const preload = (row) => {
    const id = row?.querySelector('[data-cc-help]')?.dataset.ccHelp;
    if (!id || preloaded.has(id)) return;
    preloaded.add(id);
    getPictures(id).forEach(({ file }) => loadImage(new Image(), file));
  };

  // Capture phase: settings.js stops mouseover at the menu so that it does not reach ČSFD's own dropdowns.
  menu.addEventListener(
    'mouseover',
    (event) => {
      if (isTouch) return;
      const icon = event.target.closest('[data-cc-help]');
      if (icon) show(icon);
      else preload(event.target.closest('.cc-setting-row'));
    },
    true,
  );
  menu.addEventListener('click', (event) => {
    const icon = event.target.closest('[data-cc-help]');
    if (icon) show(icon);
  });
  menu.addEventListener('mouseout', (event) => {
    const icon = event.target.closest('[data-cc-help]');
    if (icon && !isTouch && !icon.contains(event.relatedTarget)) hide();
  });
  menu.addEventListener('focusin', (event) => {
    if (event.target.matches('[data-cc-help]:focus-visible')) show(event.target);
  });
  menu.addEventListener('focusout', hide);
  document.addEventListener('pointerdown', (event) => {
    isTouch = event.pointerType === 'touch';
    if (!event.target.closest?.('[data-cc-help], .cc-help-card')) hide();
  });
  // Only a finger can hit the card (see style.css): the tap closes it and must not count as one outside the menu.
  ['pointerdown', 'mousedown', 'click'].forEach((type) => card.addEventListener(type, (event) => event.stopPropagation()));
  card.addEventListener('click', hide);
  menu.querySelector('.cc-settings-scroll-region')?.addEventListener('scroll', () => {
    // The wheel can bring another icon under a still mouse
    const icon = isTouch ? null : menu.querySelector('[data-cc-help]:hover');
    if (icon && !card.hidden) place(icon);
    else hide();
  });
  window.addEventListener('resize', hide);
}
