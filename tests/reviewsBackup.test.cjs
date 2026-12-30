// jsdom lacks structuredClone, which fake-indexeddb needs.
const v8 = require('v8');
global.structuredClone ??= (value) => v8.deserialize(v8.serialize(value));
require('fake-indexeddb/auto');
const { TextEncoder, TextDecoder } = require('util');
global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

const path = require('path');
const { pathToFileURL } = require('url');

const USER = '1-me';
const DB = ['CC-Reviews', 'reviews'];
const PER_PAGE = 2;
const PROFILE_LINK = `<a class="profile initialized" href="/uzivatel/${USER}/prehled/">me</a>`;
const load = (file) => import(pathToFileURL(path.resolve(__dirname, '../src', file)).href);

let data;
let loader;
let page;
let storage;

beforeAll(async () => {
  data = await load('reviews-data.js');
  loader = await load('reviews-loader.js');
  page = await load('reviews-page.js');
  storage = await load('storage.js');
});

beforeEach(async () => {
  document.body.innerHTML = PROFILE_LINK;
  history.replaceState(null, '', '/');
  await storage.deleteAllDataFromIndexedDB(...DB);
});

afterEach(() => {
  delete global.fetch;
});

const reviewArticle = ({ id, text = `Text ${id}`, href = `/film/${id}-film-${id}/`, info = '' }) => `
  <article class="article article-poster-88">
    <div class="article-content" data-film-review="">
      <h3><a href="${href}" class="film-title-name">Film ${id}</a>
        <span class="film-title-info"><span class="info">2020</span>${info}</span></h3>
      <span class="info"><time>01.02.2020</time></span>
      <p><span class="comment" data-film-review-content="">
        ${text}
      </span></p>
    </div>
  </article>`;

/** Serves a fake reviews list and records which pages were fetched. */
function mockReviews(reviews, total = reviews.length) {
  const fetched = [];
  const pageCount = Math.ceil(total / PER_PAGE);
  global.fetch = jest.fn(async (url) => {
    expect(new URL(url).pathname).toBe(`/uzivatel/${USER}/recenze/`);
    const number = Number(new URL(url).searchParams.get('page') || '1');
    fetched.push(number);
    const pager = Array.from({ length: pageCount }, (_, i) => `<a href="?page=${i + 1}">${i + 1}</a>`).join('');
    const articles = reviews.slice((number - 1) * PER_PAGE, number * PER_PAGE).map(reviewArticle).join('');
    return { ok: true, text: async () => `<h2>Fanklub (62)</h2><h2>Recenze <span>(${total})</span></h2>${articles}${pager}` };
  });
  return fetched;
}

const stored = async () =>
  Object.fromEntries((await storage.getAllFromIndexedDB(...DB)).map((review) => [review.movieId, review]));

const five = () => [5, 4, 3, 2, 1].map((id) => ({ id }));

describe('reading reviews', () => {
  test('text keeps line breaks and drops what the script added to links', () => {
    const span = document.createElement('span');
    span.innerHTML = `
      Lepší než <span class="cc-link-icon-inline"><span class="cc-link-icon"><svg></svg></span><a href="/film/9-x/">Arcane</a></span><span class="cc-own-rating-inline">&nbsp;<span><sup> (2)</sup></span></span>, <strong>85 %</strong><br>
      Druhý&nbsp;řádek `;
    expect(data.readReviewText(span)).toBe('Lepší než Arcane, 85 %\nDruhý řádek');
  });

  test('html keeps bold, italics, links and line breaks, and nothing that could run', () => {
    const span = document.createElement('span');
    span.innerHTML = ` <b class="x" onclick="alert(1)">What's</b> <em>to</em> &lt;img&gt; & "to"<br>
      <span class="cc-link-icon-inline"><span class="cc-link-icon"><svg></svg></span><a href="/film/9-x/" data-cc="1">Arcane</a></span><span class="cc-own-rating-inline">&nbsp;(2)</span>
      <a href="javascript:alert(1)">odkaz</a><img src=x onerror=alert(1)> `;
    expect(data.readReviewHtml(span)).toBe(
      `<strong>What's</strong> <em>to</em> &lt;img&gt; &amp; "to"<br><a href="${location.origin}/film/9-x/">Arcane</a> odkaz`,
    );
    expect(data.getReviewHtml({ text: 'a < b\nc' })).toBe('a &lt; b<br>c');
  });

  test('hyphens swapped by the star injection and links without an address', () => {
    const span = document.createElement('span');
    span.innerHTML = '<a href="/film/9-x/">Spider\u2011Man</a> <a>odkaz</a>';
    expect(data.readReviewText(span)).toBe('Spider-Man odkaz');
    expect(data.readReviewHtml(span)).toBe(`<a href="${location.origin}/film/9-x/">Spider-Man</a> odkaz`);
  });

  test('a link to the other ČSFD domain is not a change', () => {
    const review = (domain) => ({ date: '1', html: `<a href="https://www.csfd.${domain}/film/9-x/">x</a>` });
    expect(data.hasReviewChanged(review('cz'), review('sk'))).toBe(false);
  });

  test('a season is stored under its own id with its type and series', () => {
    const doc = new DOMParser().parseFromString(
      reviewArticle({ id: 2, href: 'https://www.csfd.cz/film/1-serial/2-season-1/', info: '<span class="info">série</span>' }),
      'text/html',
    );
    const { reviews, unreadable } = data.parseReviewsPage(doc, USER);
    expect(unreadable).toBe(0);
    expect(reviews).toEqual([
      expect.objectContaining({ id: `${USER}:2`, movieId: 2, parentId: 1, parentName: '1-serial', type: 'season', year: 2020, date: '01.02.2020', text: 'Text 2' }),
    ]);
  });

  test('total is read from the reviews heading, also in Slovak', () => {
    const parse = (html) => data.parseTotalReviews(new DOMParser().parseFromString(html, 'text/html'));
    expect(parse('<h2>Fanklub (62)</h2><h2>Recenze <span class="count">(1 844)</span></h2>')).toBe(1844);
    expect(parse('<h2>Recenzie (12)</h2>')).toBe(12);
    expect(parse('<h2>Fanklub (62)</h2>')).toBe(0);
  });
});

describe('loading from the profile', () => {
  test('first load reads everything, the next one stops at the first unchanged page', async () => {
    let fetched = mockReviews(five());
    expect(await loader.loadReviewsForCurrentUser()).toMatchObject({ endReason: 'completed', changed: 5, active: 5, total: 5 });
    expect(fetched).toEqual([1, 2, 3]);

    fetched = mockReviews([{ id: 6 }, ...five()]);
    expect(await loader.loadReviewsForCurrentUser()).toMatchObject({ endReason: 'in-sync', changed: 1, active: 6 });
    expect(fetched).toEqual([1, 2]);
  });

  test('reviews stored without formatting are all read again by a normal load', async () => {
    mockReviews(five());
    await loader.loadReviewsForCurrentUser();
    const withoutHtml = Object.values(await stored()).map(({ html, ...review }) => review);
    await storage.saveToIndexedDB(...DB, withoutHtml);
    mockReviews(five());
    let pages = 0;
    await loader.loadReviewsForCurrentUser(() => (pages += 1), { shouldStop: () => pages >= 1 });
    mockReviews(five());
    await loader.loadReviewsForCurrentUser();
    expect(Object.values(await stored()).every((review) => review.html === review.text)).toBe(true);
  });

  test('a stopped load is finished by the next one', async () => {
    mockReviews(five());
    let pages = 0;
    const result = await loader.loadReviewsForCurrentUser(() => (pages += 1), { shouldStop: () => pages >= 1 });
    expect(result).toMatchObject({ endReason: 'stopped', active: 2, markedDeleted: 0 });
    mockReviews(five());
    expect(await loader.loadReviewsForCurrentUser()).toMatchObject({ endReason: 'completed', changed: 3, active: 5 });
  });

  test('an empty page in the middle is an error, not a finished load', async () => {
    mockReviews(five().slice(0, 2), 5);
    await expect(loader.loadReviewsForCurrentUser()).rejects.toThrow('2/3');
    expect(Object.keys(await stored())).toHaveLength(2);
  });

  test('an old rewritten review is found by the full sweep', async () => {
    mockReviews(five());
    await loader.loadReviewsForCurrentUser();
    const rewritten = five().map((review) => (review.id === 1 ? { id: 1, text: 'Nový text' } : review));
    mockReviews(rewritten);
    expect((await loader.loadReviewsForCurrentUser()).changed).toBe(0);
    mockReviews(rewritten);
    expect((await loader.loadReviewsForCurrentUser(() => {}, { sweepToEnd: true })).changed).toBe(1);
    expect((await stored())[1].text).toBe('Nový text');
  });

  test('a review missing on ČSFD keeps its text and comes back when it is there again', async () => {
    mockReviews(five());
    await loader.loadReviewsForCurrentUser();
    mockReviews(five().filter(({ id }) => id !== 3));
    expect(await loader.loadReviewsForCurrentUser()).toMatchObject({ markedDeleted: 1, active: 4 });
    expect((await stored())[3]).toMatchObject({ deleted: true, text: 'Text 3' });
    mockReviews(five());
    await loader.loadReviewsForCurrentUser();
    expect((await stored())[3].deleted).toBeUndefined();
  });

  test('nothing is marked as deleted when the list shows fewer reviews than ČSFD counts', async () => {
    mockReviews(five());
    await loader.loadReviewsForCurrentUser();
    mockReviews(five().slice(0, 4), 5);
    expect((await loader.loadReviewsForCurrentUser(() => {}, { sweepToEnd: true })).markedDeleted).toBe(0);
  });
});

describe('film review page', () => {
  const showPage = (own, search = '') => {
    history.replaceState(null, '', `/film/1-serial/2-season-1/recenze/${search}`);
    document.body.innerHTML = `${PROFILE_LINK}<div class="film-header"><h1>Seriál - Série 1</h1><span class="type">(série)</span></div>${own}`;
  };
  const myReview = (text) =>
    `<a id="review-add-button">Upravit recenzi</a><article class="my-review"><p><span data-film-review-content>${text}</span> (<time>01.02.2020</time>)</p></article>`;

  test('adds, updates, then marks as deleted', async () => {
    showPage(myReview('První'));
    expect(await page.syncReviewFromPage()).toBe('added');
    expect(await page.syncReviewFromPage()).toBe('unchanged');
    showPage(myReview('Druhá'));
    expect(await page.syncReviewFromPage()).toBe('updated');
    showPage('<a id="review-add-button">Přidat recenzi</a>');
    expect(await page.syncReviewFromPage()).toBe('deleted');
    expect((await stored())[2]).toMatchObject({ name: 'Seriál - Série 1', type: 'season', text: 'Druhá', deleted: true });
  });

  test('a page that does not surely miss the review changes nothing', async () => {
    showPage(myReview('První'));
    await page.syncReviewFromPage();
    showPage('');
    expect(await page.syncReviewFromPage()).toBe('unchanged');
    showPage('<a id="review-add-button">Upravit recenzi</a>');
    expect(await page.syncReviewFromPage()).toBe('unchanged');
    showPage('<a id="review-add-button">Přidat recenzi</a>', '?page=2');
    expect(await page.syncReviewFromPage()).toBe('unchanged');
    expect((await stored())[2].deleted).toBeUndefined();
  });
});

test('each database has one connection, and it lets another tab upgrade', async () => {
  const open = jest.spyOn(indexedDB, 'open');
  await Promise.all([1, 2, 3].map((id) => storage.saveToIndexedDB('other-db', 'items', { id })));
  expect(open).toHaveBeenCalledTimes(1);
  open.mockRestore();
  expect((await storage.getAllFromIndexedDB(...DB)).length).toBe(0);

  const upgraded = await new Promise((resolve, reject) => {
    const request = indexedDB.open('other-db', 9);
    request.onblocked = () => reject(new Error('blocked'));
    request.onsuccess = () => resolve(request.result);
  });
  upgraded.close();
  expect((await storage.getAllFromIndexedDB('other-db', 'items')).length).toBe(3);
});
