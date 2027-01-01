const path = require('path');
const { pathToFileURL } = require('url');

const load = (file) => import(pathToFileURL(path.resolve(__dirname, '../src', file)).href);

const asyncRequest = (result) => {
  const request = { result };
  setTimeout(() => request.onsuccess?.(), 0);
  return request;
};

let Csfd;
let config;
let icons;
let reviews;

beforeAll(async () => {
  // Only what reading single records needs.
  const store = { get: (id) => asyncRequest(reviews[id]) };
  const db = {
    objectStoreNames: { contains: () => true },
    transaction: () => ({ objectStore: () => store }),
  };
  global.indexedDB = { open: () => asyncRequest(db) };
  ({ Csfd } = await load('csfd.js'));
  config = await load('config.js');
  icons = await load('review-icons.js');
});

afterAll(() => {
  delete global.indexedDB;
});

beforeEach(() => {
  localStorage.clear();
  icons.forgetReviewIcons();
  window.history.replaceState({}, '', '/televize/');
  reviews = {
    '1-me:10': { date: '01.02.2024' },
    '1-me:20': { date: '03.02.2024' },
    '1-me:30': { date: '04.02.2024', deleted: true },
  };
  document.body.innerHTML = [10, 20, 30, 40]
    .map((id) => `<p id="f${id}"><a class="film-title-name" href="/film/${id}-film/">Film</a></p>`)
    .join('');
});

async function draw() {
  const csfd = new Csfd(document.body);
  csfd.userSlug = '1-me';
  csfd.stars = { 10: { rating: 4 }, 30: { rating: 3 }, 40: { rating: 2 } };
  await csfd.addStars();
  await csfd.addStars();
}

const count = (selector) => document.querySelectorAll(selector).length;

describe('icon of the own review', () => {
  test('is next to the rating, or alone at a film without a rating', async () => {
    await draw();
    expect(count('#f10 .stars-4')).toBe(1);
    expect(document.querySelector('#f10 .cc-review-icon').getAttribute('aria-label')).toBe('Vlastní recenze (01.02.2024)');
    expect(count('#f20 .stars')).toBe(0);
    expect(count('#f20 .cc-review-icon')).toBe(1);
    expect(count('.cc-review-icon')).toBe(2);
    expect(count('.cc-own-rating')).toBe(4);
  });

  test('can be switched off, ratings stay', async () => {
    localStorage.setItem(config.SHOW_REVIEW_ICONS_KEY, 'false');
    await draw();
    expect(count('.cc-review-icon')).toBe(0);
    expect(count('.cc-own-rating')).toBe(3);
  });

  test('can be switched off inside texts only', async () => {
    document.body.insertAdjacentHTML('beforeend', '<span class="comment"><a id="text" href="/film/10-film/">Film</a></span>');
    await draw();
    expect(count('span.comment .cc-review-icon')).toBe(1);
    document.body.querySelectorAll('.cc-own-rating-inline, .cc-own-rating').forEach((element) => element.remove());
    document.querySelectorAll('a').forEach((link) => delete link.dataset.ccStarAdded);

    localStorage.setItem(config.SHOW_REVIEW_ICONS_IN_TEXTS_KEY, 'false');
    await draw();
    expect(count('span.comment .stars-4')).toBe(1);
    expect(count('span.comment .cc-review-icon')).toBe(0);
    expect(count('#f10 .cc-review-icon')).toBe(1);
  });

  test('is also at ratings shown by ČSFD itself: charts, own ratings, search', async () => {
    const stars = '<span class="star-rating"><span class="stars stars-4"></span></span>';
    const title = (id) => `<a class="film-title-name" href="/film/${id}-film/">Film</a>`;
    document.body.innerHTML = `
      <article>${title(10)}<div class="rating-mine">${stars}</div></article>
      <article>${title(40)}<div class="rating-mine">${stars}</div></article>
      <table><thead><tr><th class="rating">Mé hodn.</th></tr></thead>
        <tbody><tr><td>${title(20)}</td><td class="rating">${stars}</td></tr></tbody></table>`;
    await icons.addNativeRatingReviewIcons('1-me');
    await icons.addNativeRatingReviewIcons('1-me');
    expect(count('.rating-mine .cc-review-icon')).toBe(1);
    expect(count('td.rating .cc-review-icon')).toBe(1);

    document.body.innerHTML = `<table><tbody><tr><td>${title(10)}</td><td class="star-rating-only">${stars}</td></tr></tbody></table>`;
    await icons.addNativeRatingReviewIcons('1-me');
    expect(count('.cc-review-icon')).toBe(0); // ratings of somebody else
    window.history.replaceState({}, '', '/uzivatel/1-me/hodnoceni/');
    await icons.addNativeRatingReviewIcons('1-me');
    expect(count('.star-rating-only .cc-review-icon')).toBe(1);
  });

  test('a tap opens a card with the formatted review, without following the link around it', async () => {
    reviews['1-me:10'] = { movieId: 10, name: 'Duna', fullUrl: 'https://www.csfd.sk/film/10-duna/', date: '01.02.2024', html: '<strong>Skvělé</strong> <a href="https://x.cz/">odkaz</a> <a href="/film/9499-matrix/">Matrix</a>' };
    await draw();
    icons.initializeReviewIconCard(() => ({ movieId: 10, rating: 4 }));
    const card = document.querySelector('.cc-rt-review-card');
    const onLinkClick = jest.fn();
    document.body.addEventListener('click', onLinkClick);

    document.body.dispatchEvent(Object.assign(new Event('pointerdown', { bubbles: true }), { pointerType: 'touch' }));
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    document.querySelector('#f10 .cc-review-icon path').dispatchEvent(click);
    expect(card.hidden).toBe(false);
    expect(click.defaultPrevented).toBe(true);
    expect(onLinkClick).not.toHaveBeenCalled();
    expect(card.textContent).toContain('★★★★');
    expect(card.querySelector('.cc-rt-review-head a').getAttribute('href')).toBe(
      `${location.origin}/film/10-duna/recenze/${config.OWN_REVIEW_HASH}`,
    );
    // The preview of the film would open there instead of the title of the pencil.
    expect(card.querySelector('.cc-rt-review-edit').matches('[title][data-cc-no-preview]')).toBe(true);
    expect(card.querySelector('.cc-rt-review-edit').href).toMatch(/\/film\/10-duna\/recenze\/#open-review-form$/);
    expect(card.querySelector('.cc-review-text strong').textContent).toBe('Skvělé');
    expect(card.querySelector('.cc-review-text a').target).toBe('_blank');
    expect(Array.from(card.querySelectorAll('.cc-link-icon'), (icon) => icon.nextElementSibling.textContent)).toEqual(['Matrix']);

    // Scrolling the card with a finger must not close it.
    jest.useFakeTimers();
    card.dispatchEvent(Object.assign(new Event('pointerleave'), { pointerType: 'touch' }));
    jest.advanceTimersByTime(1000);
    jest.useRealTimers();
    expect(card.hidden).toBe(false);

    document.querySelector('#f40').click();
    expect(card.hidden).toBe(true);

    // The middle button of a mouse opens the review on ČSFD in a new tab instead.
    const open = jest.spyOn(window, 'open').mockImplementation(() => null);
    document.body.dispatchEvent(Object.assign(new Event('pointerdown', { bubbles: true }), { pointerType: 'mouse' }));
    document
      .querySelector('#f10 .cc-review-icon')
      .dispatchEvent(new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }));
    expect(open.mock.calls[0][0]).toMatch(/\/film\/10-duna\/recenze\/#cc-own-review$/);
    expect(card.hidden).toBe(true);
    open.mockRestore();
  });
});
