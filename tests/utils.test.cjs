const path = require('path');
const { pathToFileURL } = require('url');

let utils;
let Csfd;

beforeAll(async () => {
  utils = await import(pathToFileURL(path.resolve(__dirname, '../src/utils.js')).href);
  ({ Csfd } = await import(pathToFileURL(path.resolve(__dirname, '../src/csfd.js')).href));
});

describe('user parsing helpers', () => {
  test('extracts user slug from relative and absolute CSFD profile URLs', () => {
    expect(utils.extractUserSlug('/uzivatel/12345-test-user/hodnoceni/')).toBe('12345-test-user');
    expect(utils.extractUserSlug('/uzivatel/12345-test-user')).toBe('12345-test-user');
    expect(utils.extractUserSlug('https://www.csfd.cz/uzivatel/12345-test-user/prehled/')).toBe('12345-test-user');
  });

  test('extracts readable username from a user slug', () => {
    expect(utils.extractUsernameFromUserSlug('12345-test-user')).toBe('test-user');
    expect(utils.extractUsernameFromUserSlug('67890-jmeno-s-pomlckou')).toBe('jmeno-s-pomlckou');
    expect(utils.extractUsernameFromUserSlug('missing-separator')).toBeUndefined();
  });

  test('extracts readable username directly from a profile href', () => {
    expect(utils.extractUsernameFromHref('/uzivatel/12345-test-user/')).toBe('test-user');
    expect(utils.extractUsernameFromHref('/uzivatel/12345-test-user')).toBe('test-user');
    expect(utils.extractUsernameFromHref('/film/9499-the-matrix/')).toBeUndefined();
  });

  test('csfd class resolves username through shared helpers', () => {
    const csfd = new Csfd(document.body);
    csfd.userUrl = '/uzivatel/12345-test-user/prehled/';

    expect(csfd.getUsername()).toBe('test-user');
    expect(csfd.username).toBe('test-user');
  });
});

describe('film path parsing (films with and without a slug)', () => {
  test('reads ids from slugged, slug-less, episode and absolute film URLs', () => {
    expect(utils.parseFilmPath('/film/9499-matrix/')).toEqual({ ids: [9499], segments: ['9499-matrix'] });
    expect(utils.parseFilmPath('/film/410649/recenze/')).toEqual({ ids: [410649], segments: ['410649'] });
    expect(utils.parseFilmPath('/film/410649')).toEqual({ ids: [410649], segments: ['410649'] });
    expect(utils.parseFilmPath('https://www.csfd.cz/film/508444-velka-sestka/765973-hardlight/prehled/')).toEqual({
      ids: [508444, 765973],
      segments: ['508444-velka-sestka', '765973-hardlight'],
    });
    expect(utils.parseFilmPath('/film/410649/?page=2')).toEqual({ ids: [410649], segments: ['410649'] });
    expect(utils.parseFilmPath('/uzivatel/123-me/hodnoceni/')).toBeNull();
    expect(utils.parseFilmPath('/film/abc/')).toBeNull();
  });

  test('getMovieIdFromUrl handles a film without a slug', () => {
    expect(utils.getMovieIdFromUrl('/film/410649/recenze/')).toBe(410649);
    expect(utils.getMovieIdFromUrl('/film/508444-velka-sestka/765973-hardlight/')).toBe(765973);
    expect(utils.getMovieIdFromUrl('/film/9499-matrix/')).toBe(9499);
  });

  test('the current film page id is read from a slug-less URL', () => {
    window.history.pushState({}, '', '/film/410649/recenze/');
    const info = Csfd.prototype.getCurrentItemUrlAndIds.call({});
    window.history.pushState({}, '', '/');

    expect(info).toMatchObject({ movieId: 410649, urlSlug: '410649', parentId: NaN, parentName: '' });
    expect(info.fullUrl).toBe(`${location.origin}/film/410649/`);
  });
});

describe('half-star ratings', () => {
  const stars = (className, inner = '') => {
    const el = document.createElement('span');
    el.className = className;
    el.innerHTML = inner;
    return el;
  };

  test('parses whole, half, odpad and the unrated placeholder', () => {
    expect(utils.parseRatingFromStars(stars('stars stars-4'))).toBe(4);
    expect(utils.parseRatingFromStars(stars('stars stars-3 stars-half', '<span class="star-half"></span>'))).toBe(3.5);
    expect(utils.parseRatingFromStars(stars('stars stars-0 stars-half'))).toBe(0.5);
    expect(utils.parseRatingFromStars(stars('stars trash'))).toBe(0);
    expect(utils.parseRatingFromStars(stars('stars stars-0-withtrash'))).toBeNaN();
    expect(utils.parseRatingFromStars(stars('stars'))).toBeNaN();
    expect(utils.parseRatingFromStars(null)).toBeNaN();
  });

  test('percent mapping matches ČSFD (0.5* = 10 %, 4.5* = 90 %)', () => {
    expect([0.5, 1.5, 2.5, 3.5, 4.5, 5, 0].map(utils.ratingToPercent)).toEqual([10, 30, 50, 70, 90, 100, 0]);
    expect([10, 70, 80, 100, 0].map(utils.ratingFromPercent)).toEqual([0.5, 3.5, 4, 5, 0]);
  });

  test('star classes and text', () => {
    expect(utils.ratingToStarClasses(3.5)).toEqual(['stars-3', 'stars-half']);
    expect(utils.ratingToStarClasses(4)).toEqual(['stars-4']);
    expect(utils.ratingToStarClasses(0.5)).toEqual(['stars-0', 'stars-half']);
    expect(utils.formatRatingStarsText(3.5)).toBe('★★★½');
    expect(utils.formatRatingStarsText(3.5, { withEmpty: true })).toBe('★★★½☆');
    expect(utils.formatRatingStarsText(2, { withEmpty: true })).toBe('★★☆☆☆');
    expect(utils.formatRatingStarsText(0)).toBe('');
  });

  test('own rating stars keep the half star (episodes, favourites activity)', () => {
    const el = Csfd.prototype.createStarElement.call({}, 3.5);
    expect(el.querySelector('.stars').className).toBe('stars stars-3 stars-half');
    expect(el.querySelector('.stars .star-half')).not.toBeNull();
    expect(Csfd.prototype.createStarElement.call({}, 4).querySelector('.star-half')).toBeNull();
  });

  test('the film page widget reads 3.5 stars from data-rating 70', () => {
    document.body.innerHTML = `<div class="my-rating"><span class="stars-rating half-stars">${[0, 10, 20, 30, 40, 50, 60, 70, 80]
      .map((v) => `<a class="star${v > 0 && v <= 70 ? ' active' : ''}" data-rating="${v}"></a>`)
      .join('')}</span></div>`;
    expect(Csfd.prototype.getCurrentPageOwnRating.call({})).toBe(3.5);
    document.body.innerHTML = '';
  });
});

describe('detailed search results', () => {
  test('no star by the title when the table has its own "Mé hodn." column', () => {
    document.body.innerHTML = `
      <table class="striped">
        <thead><tr><th class="title">Název filmu</th><th class="rating">Mé hodn.</th></tr></thead>
        <tbody><tr>
          <td class="title"><h3 class="film-title-nooverflow"><a href="/film/9499-matrix/" class="film-title-name">The Matrix</a></h3></td>
          <td class="rating"><span class="star-rating"><span class="stars stars-5"></span></span></td>
        </tr></tbody>
      </table>
      <h3 class="film-title-inline"><a href="/film/2292-zelena-mile/" class="film-title-name">The Green Mile</a></h3>`;
    const csfd = new Csfd(document.body);
    const hrefs = csfd.getCandidateFilmLinks();
    expect(hrefs.map((a) => a.getAttribute('href'))).toEqual(['/film/2292-zelena-mile/']);
    document.body.innerHTML = '';
  });
});
