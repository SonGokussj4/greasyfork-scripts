/**
 * @jest-environment-options {"url": "https://www.csfd.sk/"}
 */
// The ratings table window on csfd.sk: menus, chips and inputs have to agree with the shown rows.
const path = require('path');
const { pathToFileURL } = require('url');

const load = (file) => import(pathToFileURL(path.resolve(__dirname, '../src', file)).href);
const $ = (selector) => document.querySelector(selector);
const shownNames = () => [...document.querySelectorAll('tbody .cc-ratings-table-name-link')].map((el) => el.textContent);
const chipLabels = () => [...document.querySelectorAll('.cc-rt-chip')].map((el) => el.textContent);

let openRatingsTableView;
let updateRatingsTableRows;
let toModalRows;

const RECORDS = [
  { movieId: 1, name: 'Dune: Part Two', url: '1-duna-cast-druha', type: 'film', year: 2024, rating: 4.5, date: '02.03.2024' },
  { movieId: 2, name: 'Pilot', url: '2-pilot', parentName: '7-arcane', type: 'epizóda', seriesToken: 'S01E01', year: 2021, rating: 0, date: '31.12.2023' },
  { movieId: 3, name: '<b>Arcane</b>', url: '3-arcane', type: 'seriál', year: 2021, rating: 3, computed: true, date: '' },
];

beforeAll(async () => {
  window.matchMedia = () => ({ matches: true });
  ({ openRatingsTableView, updateRatingsTableRows } = await load('settings-ratings-modal-view.js'));
  ({ toModalRows } = await load('settings-ratings-modal-data.js'));
});

beforeEach(() => {
  localStorage.clear();
  openRatingsTableView({ rows: toModalRows(RECORDS), modalTitle: 'Tabulka hodnocení' });
});

test('shows Slovak records with links to csfd.sk and escapes names', () => {
  expect(shownNames()).toEqual(['<b>Arcane</b>', 'Dune: Part Two', 'Pilot']);
  expect($('tbody a').href).toBe('https://www.csfd.sk/film/3-arcane/');
  expect([...document.querySelectorAll('.cc-ratings-table-type')].map((el) => el.textContent)).toEqual([
    'Seriál',
    'Film',
    'Epizoda · S01E01',
  ]);
  expect($('.cc-rt-summary').textContent).toBe('3 položky · průměr 2,5');
});

test('filters add chips, a chip removes its filter and the clear button removes all', () => {
  $('[data-drop="ratings"] input[value="4.5"]').click();
  $('[data-drop="ratings"] input[value="0"]').click();
  expect(shownNames()).toEqual(['Dune: Part Two', 'Pilot']);
  expect(chipLabels()).toEqual(['★★★★½×', 'Odpad!×']);

  $('[data-drop="date"] button[data-key="2024"]').click();
  expect(shownNames()).toEqual(['Dune: Part Two']);
  expect($('[data-drop="date"] input[data-end="to"]').value).toBe('31/12/2024');
  expect(chipLabels()).toContain('Ohodnoceno 2024×');

  $('.cc-rt-chip').click();
  expect(shownNames()).toEqual([]);
  $('.cc-rt-clear').click();
  expect(shownNames()).toHaveLength(3);
  expect($('[data-drop="date"] input[data-end="to"]').value).toBe('');
});

test('the choice of where to search is remembered and its button says so', () => {
  const parent = $('[data-drop="fields"] input[value="parent"]');
  parent.click();
  expect($('[data-drop="fields"] button').textContent).toContain('Kde hledat: 2');
  openRatingsTableView({ rows: toModalRows(RECORDS), modalTitle: 'Tabulka hodnocení' });
  expect(parent.checked).toBe(false);
  parent.click();
});

test('a bar of the chart switches its rating on and off and the counts stay', () => {
  const bar = $('.cc-rt-histogram [data-rating="4.5"]');
  bar.click();
  expect(shownNames()).toEqual(['Dune: Part Two']);
  expect([...document.querySelectorAll('.cc-rt-histogram b')].map((el) => el.textContent).join('|')).toBe('1||||||1|||1|');
  bar.click();
  expect(shownNames()).toHaveLength(3);
});

test('a date is typed as dd/mm/yyyy or picked in the calendar', () => {
  jest.useFakeTimers();
  const [text, picker] = document.querySelectorAll('[data-drop="date"] input[data-end="from"]');
  const type = (input, value) => {
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    jest.runAllTimers();
  };
  type(text, '1.1.2024');
  expect(text.value).toBe('01/01/2024');
  expect(shownNames()).toEqual(['Dune: Part Two']);
  type(text, '40/1/2024');
  expect(text.validity.valid).toBe(false);
  type(picker, '2023-12-31');
  expect(text.value).toBe('31/12/2023');
  expect(text.validity.valid).toBe(true);
  expect(shownNames()).toEqual(['Dune: Part Two', 'Pilot']);
  jest.useRealTimers();
});

test('changed ratings show up in the open table and the filters stay', () => {
  $('.cc-rt-histogram [data-rating="3"]').click();
  updateRatingsTableRows(toModalRows([...RECORDS, { movieId: 4, name: 'New', url: '4-new', type: 'film', rating: 3, date: '01.01.2025' }]));
  expect(shownNames()).toEqual(['<b>Arcane</b>', 'New']);
  expect(chipLabels()).toEqual(['★★★×']);
});

test('one click chooses a year, a second one a range of years, the next one starts again', () => {
  const click = (key) => $(`[data-drop="date"] button[data-key="${key}"]`).click();
  const active = () => [...document.querySelectorAll('[data-drop="date"] .cc-rt-quick .is-active')].map((el) => el.dataset.key);
  const records = [2015, 2016, 2017, 2018].map((year) => ({
    movieId: year, name: `Film ${year}`, url: `${year}-film`, type: 'film', year, rating: 3, date: `05.06.${year}`,
  }));
  openRatingsTableView({ rows: toModalRows(records), modalTitle: 'Tabulka hodnocení' });
  click(2018);
  expect(shownNames()).toEqual(['Film 2018']);
  click(2016);
  expect(shownNames()).toEqual(['Film 2016', 'Film 2017', 'Film 2018']);
  expect(active()).toEqual(['2018', '2017', '2016']);
  expect(chipLabels()).toEqual(['Ohodnoceno 2016 – 2018×']);
  expect($('[data-drop="date"] input[data-end="from"]').value).toBe('01/01/2016');
  click(2017);
  expect(active()).toEqual(['2017']);
  click(2017);
  expect(shownNames()).toHaveLength(4);

  // Two decades of film years work the same way.
  $('[data-drop="year"] button[data-key="2010"]').click();
  expect(chipLabels()).toEqual(['Rok filmu 2010 – 2019×']);
});

test('the review card opens although the mouse crosses the picture inside the icon, and closes after leaving', () => {
  jest.useFakeTimers();
  const review = { movieId: 1, text: 'Text', html: '<strong>Text</strong>', date: '01.02.2024' };
  openRatingsTableView({ rows: toModalRows(RECORDS, undefined, [review, { ...review, movieId: 2, date: '05.02.2024' }]), modalTitle: 'Tabulka hodnocení' });
  const button = $('.cc-ratings-table-review-btn');
  const picture = button.querySelector('svg');
  const fire = (type, target, relatedTarget = null) =>
    target.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, relatedTarget }), { pointerType: 'mouse' }));
  const isOpen = () => !$('.cc-rt-review-card').hidden;

  fire('pointermove', button);
  fire('pointerout', button, picture);
  fire('pointermove', picture);
  jest.advanceTimersByTime(500);
  expect(isOpen()).toBe(true);
  expect($('.cc-rt-review-card .cc-review-text').innerHTML).toBe('<strong>Text</strong>');

  fire('pointerout', picture, document.body);
  jest.advanceTimersByTime(500);
  expect(isOpen()).toBe(false);

  // Over another icon too quickly to open it, back to the open card and then to that icon again.
  const other = document.querySelectorAll('.cc-ratings-table-review-btn')[1];
  const card = $('.cc-rt-review-card');
  const fireCard = (type) => card.dispatchEvent(Object.assign(new MouseEvent(type), { pointerType: 'mouse' }));
  fire('pointermove', button);
  jest.advanceTimersByTime(500);
  fire('pointerout', button, other);
  fire('pointermove', other);
  fire('pointerout', other, card);
  fireCard('pointerenter');
  jest.advanceTimersByTime(500);
  expect(card.textContent).toContain('01.02.2024');
  fireCard('pointerleave');
  fire('pointermove', other);
  jest.advanceTimersByTime(500);
  expect(card.textContent).toContain('05.02.2024');
  fire('pointerout', other, document.body);
  jest.advanceTimersByTime(500);

  // Resting over an icon which the open card covers.
  const overCard = () => card.dispatchEvent(Object.assign(new MouseEvent('pointermove'), { pointerType: 'mouse' }));
  document.elementsFromPoint = () => [card, other];
  fire('pointermove', button);
  jest.advanceTimersByTime(500);
  fire('pointerout', button, card);
  fireCard('pointerenter');
  overCard();
  jest.advanceTimersByTime(500);
  expect(card.textContent).toContain('05.02.2024');
  fire('pointerout', other, document.body);
  jest.advanceTimersByTime(500);
  // Not while reading: then the mouse may rest anywhere.
  fire('pointermove', button);
  jest.advanceTimersByTime(500);
  fire('pointerout', button, card);
  fireCard('pointerenter');
  jest.advanceTimersByTime(3000);
  overCard();
  jest.advanceTimersByTime(500);
  expect(card.textContent).toContain('01.02.2024');
  delete document.elementsFromPoint;
  fireCard('pointerleave');
  jest.advanceTimersByTime(500);

  // Out and back before the card opened.
  fire('pointermove', button);
  fire('pointerout', button, document.body);
  fire('pointermove', button);
  jest.advanceTimersByTime(500);
  expect(isOpen()).toBe(true);
  jest.useRealTimers();
});
