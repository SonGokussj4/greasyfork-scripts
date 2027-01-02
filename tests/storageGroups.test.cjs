const path = require('path');
const { pathToFileURL } = require('url');

let mod;

beforeAll(async () => {
  mod = await import(pathToFileURL(path.resolve(__dirname, '../src/storage-groups.js')).href);
});

const ENTRIES = [
  ['cc_activity_log_v1', '[]'],
  ['cc_brand_new_key', '1'],
  ['cc_link_icons_section_collapsed', 'true'],
  ['cc_hover_cache_v1_film_1', '{}'],
  ['cc_review_draft_v1_film-comment-1', '{"title":"Papírový tygr"}'],
  ['cc_show_ratings_in_reviews', 'true'],
  ['cc_sync_access_key', 'x'],
].map(([key, value]) => ({ key, value }));

const summarize = (groups) => groups.map(({ label, entries }) => [label, entries.map((e) => e.name || e.key)]);

test('groups keys by menu section and purpose, names them, and keeps unknown keys', () => {
  expect(summarize(mod.groupStorageEntries(ENTRIES))).toEqual([
    ['Menu: Moje hodnocení a recenze', ['Moje hvězdičky u filmů: Hvězdičky v textech recenzí']],
    ['Menu: Odkazy a náhledy', ['Ikony u odkazů: sbalená sekce']],
    ['Hodnocení a synchronizace', ['Token synchronizace']],
    ['Rozepsané recenze', ['Papírový tygr']],
    ['Cache náhledů', ['cc_hover_cache_v1_film_1']],
    ['Systém a verze', ['cc_brand_new_key', 'Log aktivity']],
  ]);
});

test('searches names, keys and groups without diacritics, all words', () => {
  const find = (search) => mod.groupStorageEntries(ENTRIES, search).flatMap(({ entries }) => entries.map((e) => e.key));
  expect(find('papirovy')).toEqual(['cc_review_draft_v1_film-comment-1']);
  expect(find('HODNOCENI token')).toEqual(['cc_sync_access_key']);
  expect(find('activity_log')).toEqual(['cc_activity_log_v1']);
  expect(find('film-comment tygr')).toEqual(['cc_review_draft_v1_film-comment-1']);
  expect(find('true textech recenzi')).toEqual(['cc_show_ratings_in_reviews']);
  expect(find('nic takoveho')).toEqual([]);
});

test('declines the item count', () => {
  expect([1, 3, 5, 0].map(mod.formatItemCount)).toEqual(['1 položka', '3 položky', '5 položek', '0 položek']);
});
