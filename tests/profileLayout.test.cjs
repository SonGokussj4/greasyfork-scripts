const path = require('path');
const { pathToFileURL } = require('url');

let mod;

beforeAll(async () => {
  mod = await import(pathToFileURL(path.resolve(__dirname, '../src/profile-layout.js')).href);
});

beforeEach(() => {
  jest.useFakeTimers();
  localStorage.clear();
  // jsdom has no layout: an element's height is what its data-h says
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
    configurable: true,
    get() {
      return Number(this.dataset.h || 0);
    },
  });
});

afterEach(() => jest.useRealTimers());

const OVERVIEW = ['column-minus-300', 'column-300'];
const RATINGS = ['column-80', 'column-20'];

const setup = (adContent, columns = OVERVIEW) => {
  window.history.replaceState({}, '', '/uzivatel/1-a/hodnoceni/');
  document.body.innerHTML = `<div class="page-content"><div class="row"><div class="column ${columns[0]}"></div>
    <div class="column ${columns[1]}" data-h="300"><section class="box box-banner"><div class="ad-pmg" data-h="300">${adContent}</div></section></div></div></div>`;
  mod.initializeProfileLayout();
  jest.advanceTimersByTime(2000);
  return document.querySelector('.row');
};

test('empty ad: the table gets the full width, a later ad gives the room back', async () => {
  expect(setup('', RATINGS).classList.contains('cc-no-ad')).toBe(true);
  const el = setup('');
  expect(el.classList.contains('cc-no-ad')).toBe(true);
  document.querySelector('.ad-pmg').innerHTML = '<div data-h="250"></div>';
  await Promise.resolve();
  expect(el.classList.contains('cc-no-ad')).toBe(false);
});

test('shown ad: the layout stays', () => {
  expect(setup('<div data-h="250"></div>').classList.contains('cc-no-ad')).toBe(false);
});

test('a row that replaces the old one is widened too, other pages and other content stay', async () => {
  const row = setup('');
  const next = row.cloneNode(true);
  next.classList.remove('cc-no-ad');
  row.replaceWith(next);
  await Promise.resolve();
  jest.advanceTimersByTime(2000);
  expect(next.classList.contains('cc-no-ad')).toBe(true);

  const other = row.cloneNode(true);
  other.classList.remove('cc-no-ad');
  other.querySelector('.cc-ad-column').insertAdjacentHTML('beforeend', '<section class="box"></section>');
  next.replaceWith(other);
  await Promise.resolve();
  jest.advanceTimersByTime(2000);
  expect(other.classList.contains('cc-no-ad')).toBe(false);
});

test('an empty ad is remembered for the next page, a shown one is forgotten', async () => {
  const html = document.documentElement;
  setup('');
  mod.startProfileLayoutEarly();
  expect(html.classList.contains('cc-profile-no-ad')).toBe(true);

  const row = setup('<div data-h="250"></div>');
  expect(html.classList.contains('cc-profile-no-ad')).toBe(false);
  expect(row.classList.contains('cc-no-ad')).toBe(false);
  mod.startProfileLayoutEarly();
  expect(html.classList.contains('cc-profile-no-ad')).toBe(false);
});
