const path = require('path');
const { pathToFileURL } = require('url');

let fetchTotalRatingsForCurrentUser;
let invalidateRatingsTotalCache;
let refreshRatingsBadges;

const RATINGS_PAGE_HTML = '<div id="snippet--ratings"><h2>Hodnocení (2 448)</h2></div>';

beforeAll(async () => {
  ({ fetchTotalRatingsForCurrentUser, invalidateRatingsTotalCache, refreshRatingsBadges } = await import(
    pathToFileURL(path.resolve(__dirname, '../src/settings-badges.js')).href
  ));
});

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '<a class="profile initialized" href="/uzivatel/78145-songokussj/prehled/">me</a>';
  global.fetch = jest.fn(async () => ({ ok: true, text: async () => RATINGS_PAGE_HTML }));
});

afterEach(() => {
  delete global.fetch;
});

describe('ratings total cache', () => {
  test('downloads the ratings page once and serves later page views from cache', async () => {
    const [first, second] = await Promise.all([fetchTotalRatingsForCurrentUser(), fetchTotalRatingsForCurrentUser()]);
    const third = await fetchTotalRatingsForCurrentUser();

    expect([first, second, third]).toEqual([2448, 2448, 2448]);
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(global.fetch.mock.calls[0][0]).toMatch(/\/uzivatel\/78145-songokussj\/hodnoceni\/$/);
  });

  test('invalidation forces a fresh download', async () => {
    await fetchTotalRatingsForCurrentUser();
    invalidateRatingsTotalCache();
    await fetchTotalRatingsForCurrentUser();

    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  test('an expired cache entry is ignored', async () => {
    await fetchTotalRatingsForCurrentUser();
    const cached = JSON.parse(localStorage.getItem('cc_ratings_total_cache_v1'));
    cached.timestamp -= 31 * 60 * 1000;
    localStorage.setItem('cc_ratings_total_cache_v1', JSON.stringify(cached));

    await fetchTotalRatingsForCurrentUser();
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });
});

describe('badges when something fails', () => {
  const SLUG = '78145-songokussj';
  const asyncRequest = (result) => {
    const request = { result };
    setTimeout(() => request.onsuccess());
    return request;
  };

  async function renderBadges() {
    const root = document.createElement('div');
    root.innerHTML = '<span id="cc-badge-red">0 / 0</span><span id="cc-badge-black">0</span>';
    await refreshRatingsBadges(root, {
      isUserLoggedIn: () => true,
      getCurrentUserSlug: () => SLUG,
      getMostFrequentUserSlug: () => undefined,
    });
    return [root.querySelector('#cc-badge-red').textContent, root.querySelector('#cc-badge-black').textContent];
  }

  beforeEach(() => {
    const records = [
      { id: `${SLUG}:1`, userSlug: SLUG, movieId: 1, rating: 4 },
      { id: `${SLUG}:2`, userSlug: SLUG, movieId: 2, rating: 3 },
      { id: `${SLUG}:3`, userSlug: SLUG, movieId: 3, rating: 3, computed: true },
    ];
    const db = {
      objectStoreNames: { contains: () => true },
      transaction: () => ({ objectStore: () => ({ getAll: () => asyncRequest(records) }) }),
    };
    global.indexedDB = { open: () => asyncRequest(db) };
  });

  afterEach(() => {
    jest.restoreAllMocks();
    delete global.indexedDB;
  });

  test('a full localStorage does not hide the counts', async () => {
    const setItem = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('exceeded the quota', 'QuotaExceededError');
    });

    expect(await renderBadges()).toEqual(['2 / 2448', '1']);
    expect(setItem).toHaveBeenCalled();
  });

  test('a failed ČSFD request still shows the stored counts', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    global.fetch = jest.fn(async () => {
      throw new TypeError('Failed to fetch');
    });

    expect(await renderBadges()).toEqual(['2 / 2', '1']);
  });
});
