const path = require('path');
const { pathToFileURL } = require('url');

let mod;

beforeAll(async () => {
  mod = await import(pathToFileURL(path.resolve(__dirname, '../src/profile-layout.js')).href);
});

beforeEach(() => {
  jest.useFakeTimers();
  // jsdom has no layout: an element's height is what its data-h says
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
    configurable: true,
    get() {
      return Number(this.dataset.h || 0);
    },
  });
});

afterEach(() => jest.useRealTimers());

const setup = (adContent) => {
  document.body.innerHTML = `<div class="last-ratings"><div class="column-minus-300"></div>
    <div class="column-300" data-h="300"><section class="box box-banner"><div class="ad-pmg" data-h="300">${adContent}</div></section></div></div>`;
  mod.initializeProfileLayout();
  jest.advanceTimersByTime(2000);
  return document.querySelector('.last-ratings');
};

test('empty ad: the table gets the full width, a later ad gives the room back', async () => {
  const el = setup('');
  expect(el.classList.contains('cc-no-ad')).toBe(true);
  document.querySelector('.ad-pmg').innerHTML = '<div data-h="250"></div>';
  await Promise.resolve();
  expect(el.classList.contains('cc-no-ad')).toBe(false);
});

test('shown ad: the layout stays', () => {
  expect(setup('<div data-h="250"></div>').classList.contains('cc-no-ad')).toBe(false);
});
