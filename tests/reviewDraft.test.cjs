const path = require('path');
const { pathToFileURL } = require('url');

const KEY = 'cc_review_draft_v1_film-comment-9499';
const OLD = { languages: { 1: '<p>Starý rozepsaný text</p>' }, updatedAt: 1000 };

let draft;

const formHtml = (text = '') => `
  <form id="review-form">
    <textarea id="t1" name="languages[1][text]" data-tinymce-autosave-id="film-comment-9499-lang1">${text}</textarea>
    <div class="box-footer box-footer-post"></div>
  </form>`;

async function start({ stored, published = '', text = '' } = {}) {
  if (stored) localStorage.setItem(KEY, JSON.stringify(stored));
  document.body.innerHTML = `<div class="page-content">
    ${published && `<article class="my-review"><span class="comment">${published}</span></article>`}${formHtml(text)}</div>`;
  jest.resetModules();
  draft = await import(`${pathToFileURL(path.resolve(__dirname, '../src/review-draft.js')).href}?run=${Math.random()}`);
  draft.initializeReviewDraftAutosave();
}

const stored = () => JSON.parse(localStorage.getItem(KEY) || 'null');
const area = () => document.getElementById('t1');
const status = () => document.querySelector('.cc-review-draft-status')?.textContent || '';
const click = (action, index = 0) =>
  document.querySelectorAll(`[data-cc-draft-action="${action}"]`)[index].click();

function type(value) {
  area().value = value;
  area().dispatchEvent(new Event('input'));
  jest.advanceTimersByTime(3000);
}

beforeEach(() => {
  jest.useFakeTimers();
  localStorage.clear();
  window.history.replaceState({}, '', '/film/9499-matrix/recenze/');
});

afterEach(() => jest.useRealTimers());

test('a key that writes nothing keeps the offered draft', async () => {
  await start({ stored: OLD });
  type('');
  expect(stored().languages).toEqual(OLD.languages);
  expect(document.querySelectorAll('.cc-review-draft-banner-row')).toHaveLength(1);
});

test('new text is stored next to the offered draft, not over it', async () => {
  await start({ stored: OLD });
  type('Nový text');
  expect(stored().languages[1]).toBe('Nový text');
  expect(stored().older[0].languages).toEqual(OLD.languages);

  // Another page load offers both.
  await start();
  expect(document.querySelectorAll('.cc-review-draft-banner-row')).toHaveLength(2);
});

test('restoring keeps the text written meanwhile on offer', async () => {
  await start({ stored: OLD });
  type('Nový text');
  click('restore');
  expect(area().value).toBe(OLD.languages[1]);
  expect(stored().languages).toEqual(OLD.languages);
  expect(stored().older[0].languages[1]).toBe('Nový text');
});

test('discarding removes only the discarded draft', async () => {
  await start({ stored: OLD });
  type('Nový text');
  click('discard');
  expect(stored().languages[1]).toBe('Nový text');
  expect(stored().older).toEqual([]);
  expect(document.querySelector('.cc-review-draft-banner')).toBeNull();
});

test('discarding the only draft removes the record', async () => {
  await start({ stored: OLD });
  click('discard');
  expect(stored()).toBeNull();
});

test('typing does not open the banner for the text being typed', async () => {
  await start();
  type('Píšu poprvé');
  document.querySelector('.page-content').append(document.createElement('p'));
  await Promise.resolve();
  jest.advanceTimersByTime(1000);
  expect(document.querySelector('.cc-review-draft-banner')).toBeNull();
});

test('an edit extending the published review survives a reload', async () => {
  const text = 'Tohle je už zveřejněná recenze filmu.';
  await start({ published: text, text });
  type(`${text} A nová věta.`);
  await start({ published: text, text });
  expect(stored().languages[1]).toContain('A nová věta.');
  expect(document.querySelectorAll('.cc-review-draft-banner-row')).toHaveLength(1);
});

test('shortening the published review does not count as sent', async () => {
  const text = 'Tohle je už zveřejněná recenze filmu.';
  await start({ published: text, text });
  type('Tohle je už zveřejněná recenze');
  document.querySelector('.page-content').append(document.createElement('p'));
  await Promise.resolve();
  jest.advanceTimersByTime(1000);
  expect(stored().languages[1]).toBe('Tohle je už zveřejněná recenze');
  await start({ published: 'Tohle je už zveřejněná recenze' });
  expect(stored()).toBeNull();
});

test('more than three drafts: none is dropped', async () => {
  for (const letter of ['A', 'B', 'C', 'D', 'E']) {
    await start();
    type(`Koncept ${letter}`);
  }
  expect(stored().older).toHaveLength(4);
});

test('text stored by another tab meanwhile is kept', async () => {
  await start();
  type('Moje karta');
  localStorage.setItem(KEY, JSON.stringify({ draftKey: 'other', languages: { 1: 'Druhá karta' }, updatedAt: 5 }));
  type('Moje karta dál');
  expect(stored().languages[1]).toBe('Moje karta dál');
  expect(stored().older.map((d) => d.languages[1])).toEqual(['Druhá karta']);
});

test('publishing clears the sent text and leaves the older draft', async () => {
  await start({ stored: OLD });
  type('Nový text dost dlouhý na porovnání');
  await start({ published: 'Nový text dost dlouhý na porovnání' });
  expect(stored().languages).toEqual(OLD.languages);
});

test('off and on again brings the status text back', async () => {
  await start();
  const before = status();
  expect(before).not.toBe('');
  draft.setReviewDraftAutosaveEnabled(false);
  expect(status()).toBe('');
  draft.setReviewDraftAutosaveEnabled(true);
  expect(status()).toBe(before);
});
