const path = require('path');
const { pathToFileURL } = require('url');

let hoverPreviewTestApi;
let createModifierTapDetector;
let getCardPosition;

beforeAll(async () => {
  ({ __hoverPreviewTestApi: hoverPreviewTestApi, createModifierTapDetector, getCardPosition } = await import(
    pathToFileURL(path.resolve(__dirname, '../src/hover-preview.js')).href
  ));
});

beforeEach(() => {
  document.body.innerHTML = '';
  localStorage.clear();
  hoverPreviewTestApi.resetHoverPreviewStateForTests();
});

afterEach(() => {
  hoverPreviewTestApi.resetHoverPreviewStateForTests();
});

describe('hover preview controller', () => {
  test('the card opens beside the link: right, else left, else under it, else over it', () => {
    const card = { width: 230, height: 400 };
    const viewport = { width: 1200, height: 800 };
    const link = (left, top, width = 100) => ({ left, top, right: left + width, bottom: top + 18 });

    expect(getCardPosition(link(300, 200), card, 320, viewport)).toEqual({ left: 408, top: 188 });
    expect(getCardPosition(link(1050, 200), card, 1060, viewport)).toEqual({ left: 812, top: 188 });
    expect(getCardPosition(link(10, 200, 380), card, 200, { width: 400, height: 800 })).toEqual({ left: 85, top: 226 });
    expect(getCardPosition(link(10, 700, 380), card, 200, { width: 400, height: 800 })).toEqual({ left: 85, top: 292 });
  });

  test('on a long link the card opens near the mouse', () => {
    const link = { left: 0, top: 200, right: 900, bottom: 218 };
    expect(getCardPosition(link, { width: 230, height: 400 }, 50, { width: 1600, height: 800 }).left).toBe(298);
  });

  test('keeps the loading indicator visible until all pending loads finish', () => {
    hoverPreviewTestApi.showLoadingIndicator();
    hoverPreviewTestApi.showLoadingIndicator();

    const indicator = document.querySelector('.cc-hover-preview-loading');

    expect(indicator).not.toBeNull();
    expect(indicator.classList.contains('is-visible')).toBe(true);
    expect(hoverPreviewTestApi.getPendingLoadingIndicators()).toBe(2);

    hoverPreviewTestApi.hideLoadingIndicator();

    expect(indicator.classList.contains('is-visible')).toBe(true);
    expect(indicator.getAttribute('aria-hidden')).toBe('false');
    expect(hoverPreviewTestApi.getPendingLoadingIndicators()).toBe(1);

    hoverPreviewTestApi.hideLoadingIndicator();

    expect(indicator.classList.contains('is-visible')).toBe(false);
    expect(indicator.getAttribute('aria-hidden')).toBe('true');
    expect(hoverPreviewTestApi.getPendingLoadingIndicators()).toBe(0);
  });

  test('clearActivePreview force-resets the loading indicator state', () => {
    hoverPreviewTestApi.showLoadingIndicator();
    hoverPreviewTestApi.showLoadingIndicator();

    const indicator = document.querySelector('.cc-hover-preview-loading');
    expect(indicator.classList.contains('is-visible')).toBe(true);

    hoverPreviewTestApi.clearActivePreview();

    expect(indicator.classList.contains('is-visible')).toBe(false);
    expect(indicator.getAttribute('aria-hidden')).toBe('true');
    expect(hoverPreviewTestApi.getPendingLoadingIndicators()).toBe(0);
  });

  test('ignores review self-navigation links but keeps useful review links hoverable', () => {
    document.body.innerHTML = `
      <div class="tabs tabs-review-content">
        <nav class="tab-nav tab-nav-count-2">
          <ul class="tab-nav-list">
            <li class="tab-nav-item active">
              <a class="tab-link" href="/film/1476388-jedna-bitva-za-druhou/recenze/">Uživatelské recenze</a>
            </li>
          </ul>
        </nav>

        <article id="review-13727081" data-film-review>
          <header class="article-header article-header-review">
            <div class="article-header-review-name">
              <h3 class="user-title">
                <a class="user-title-name" href="/uzivatel/78145-songokussj/prehled/">SonGokussj</a>
              </h3>
            </div>
            <div class="article-header-review-action">
              <a href="/uzivatel/78145-songokussj/recenze/">všechny recenze uživatele</a>
              <a href="/film/1476388-jedna-bitva-za-druhou/recenze/?review=13727081" class="permanent-link">perm</a>
            </div>
          </header>

          <p>
            <span class="comment" data-film-review-content>
              <a href="https://www.csfd.cz/film/1476388-jedna-bitva-za-druhou/recenze/?review=13725984">TheEvilTwin</a>
            </span>
            <a href="/film/1476388-jedna-bitva-za-druhou/recenze/#open-review-form" class="a-edit-review" data-open-review-form>edit</a>
          </p>
        </article>

        <div class="box-more-bar">
          <div class="pagination">
            <a href="/film/1476388-jedna-bitva-za-druhou/recenze/?page=2" class="page-next">další</a>
          </div>
        </div>
      </div>
    `;

    const tabsLink = document.querySelector('.tab-link');
    const authorLink = document.querySelector('.user-title-name');
    const allReviewsLink = document.querySelector('.article-header-review-action a');
    const permalink = document.querySelector('.permanent-link');
    const reviewMentionLink = document.querySelector('[data-film-review-content] a');
    const editLink = document.querySelector('.a-edit-review');
    const paginationLink = document.querySelector('.page-next');

    expect(hoverPreviewTestApi.shouldIgnoreAnchor(tabsLink)).toBe(true);
    expect(hoverPreviewTestApi.shouldIgnoreAnchor(authorLink)).toBe(false);
    expect(hoverPreviewTestApi.shouldIgnoreAnchor(allReviewsLink)).toBe(true);
    expect(hoverPreviewTestApi.shouldIgnoreAnchor(permalink)).toBe(true);
    expect(hoverPreviewTestApi.shouldIgnoreAnchor(reviewMentionLink)).toBe(false);
    expect(hoverPreviewTestApi.shouldIgnoreAnchor(editLink)).toBe(true);
    expect(hoverPreviewTestApi.shouldIgnoreAnchor(paginationLink)).toBe(true);
  });

  test('pin key fires only on a lone Ctrl tap, not on Ctrl shortcuts', () => {
    const tap = createModifierTapDetector('Control');
    const key = (k, extra = {}) => ({ key: k, repeat: false, altKey: false, shiftKey: false, metaKey: false, ...extra });

    tap.keydown(key('Control'));
    expect(tap.keyup(key('Control'))).toBe(true);

    tap.keydown(key('Control'));
    tap.keydown(key('c', { ctrlKey: true }));
    expect(tap.keyup(key('Control'))).toBe(false);

    tap.keydown(key('Control', { altKey: true }));
    expect(tap.keyup(key('Control'))).toBe(false);

    tap.keydown(key('Control'));
    tap.cancel();
    expect(tap.keyup(key('Control'))).toBe(false);
  });

  test('pinning adds a close button and closing removes the pinned preview from the DOM', () => {
    const root = hoverPreviewTestApi.ensurePreviewRoot();
    root.innerHTML = '<div class="cc-hover-preview-card"></div><div class="cc-hover-preview-hint"></div>';
    root.classList.add('is-visible');

    expect(hoverPreviewTestApi.pinVisiblePreview()).toBe(true);
    expect(hoverPreviewTestApi.getFrozenPreviewRoots()).toEqual([root]);
    expect(root.classList.contains('is-frozen')).toBe(true);
    expect(root.querySelector('[data-cc-hover-close]')).not.toBeNull();
    expect(root.querySelector('.cc-hover-preview-hint')).toBeNull();
    expect(localStorage.getItem('cc_hover_preview_pin_hint_seen')).toBe('1');

    hoverPreviewTestApi.closeFrozenPreview(root);
    expect(hoverPreviewTestApi.getFrozenPreviewRoots()).toEqual([]);
    expect(root.isConnected).toBe(false);
    expect(hoverPreviewTestApi.pinVisiblePreview()).toBe(false);
  });

  test('a full localStorage evicts the oldest preview cache entries instead of failing', () => {
    localStorage.setItem('cc_hover_cache_v1_film_old', JSON.stringify({ timestamp: 1, data: {} }));
    localStorage.setItem('cc_hover_cache_v1_film_newer', JSON.stringify({ timestamp: 2, data: {} }));
    localStorage.setItem('cc_setting', 'keep');

    const realSetItem = Storage.prototype.setItem;
    let quotaErrors = 1;
    const setItemSpy = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(function (key, value) {
      if (key === 'cc_hover_cache_v1_film_new' && quotaErrors-- > 0) {
        throw new DOMException('full', 'QuotaExceededError');
      }
      return realSetItem.call(this, key, value);
    });

    expect(() => hoverPreviewTestApi.writePreviewCache('cc_hover_cache_v1_film_new', { timestamp: 3, data: {} })).not.toThrow();
    setItemSpy.mockRestore();

    expect(localStorage.getItem('cc_hover_cache_v1_film_old')).toBeNull();
    expect(localStorage.getItem('cc_hover_cache_v1_film_newer')).not.toBeNull();
    expect(localStorage.getItem('cc_hover_cache_v1_film_new')).not.toBeNull();
    expect(localStorage.getItem('cc_setting')).toBe('keep');
  });
});
