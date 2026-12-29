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
let toModalRows;

const RECORDS = [
  { movieId: 1, name: 'Dune: Part Two', url: '1-duna-cast-druha', type: 'film', year: 2024, rating: 4.5, date: '02.03.2024' },
  { movieId: 2, name: 'Pilot', url: '2-pilot', parentName: '7-arcane', type: 'epizóda', seriesToken: 'S01E01', year: 2021, rating: 0, date: '31.12.2023' },
  { movieId: 3, name: '<b>Arcane</b>', url: '3-arcane', type: 'seriál', year: 2021, rating: 3, computed: true, date: '' },
];

beforeAll(async () => {
  window.matchMedia = () => ({ matches: true });
  ({ openRatingsTableView } = await load('settings-ratings-modal-view.js'));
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
  expect($('[data-drop="date"] input[data-end="to"]').value).toBe('2024-12-31');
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
