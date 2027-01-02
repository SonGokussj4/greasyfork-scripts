/**
 * Pictures of the help card in the CC menu: `npm run help-images` (all) or `npm run help-images -- <setting id>…`.
 *
 * Each picture is the built script (dist/) running on a committed ČSFD page (tests/site/cz) without any network:
 * users get made-up names, posters and portraits are drawn here. So after a change of a feature or of ČSFD
 * the pictures can be made again. Writes images/help/<setting id>[-off].webp and their sizes to src/help-images.js.
 *
 * Needs Playwright with Chromium: npm i --no-save playwright && npx playwright install chromium
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');

const SITE = 'tests/site/cz';
const OUTPUT = 'images/help';
const SIZES_FILE = 'src/help-images.js';
const bundle = readFileSync('dist/csfd-compare.user.js', 'utf8');
const css = readFileSync(`${SITE}/styles.min.css`, 'utf8');

const FORUM = 'diskuze_35-hlaseni-nefunkcnosti-na-csfd-a-podnety-pro-vylepseni';
const FILM = 'film_233554-nodame-cantabile_recenze';
const GALLERY = 'film_1558544-harry-potter_1684361-harry-potter-a-kamen-mudrcu_galerie';
const CREATOR = 'tvurce_20669-mark-mylod_prehled';
const USER = 'uzivatel_503990-jeoffrey';

// ---------------------------------------------------------------------------------------------- page content

const NAMES = ['Klára', 'Filmožrout', 'Petr', 'Anička', 'Kinoman', 'Lucka', 'Tomáš', 'Divák', 'Zuzka', 'Marek', 'Eliška', 'Pavel'];
const nameById = new Map([['78145', 'Já'], ['503990', 'Klára']]);
function fakeName(userId) {
  if (!nameById.has(userId)) nameById.set(userId, NAMES[(nameById.size - 1) % NAMES.length]);
  return nameById.get(userId);
}

function readSitePage(file) {
  nameById.clear();
  nameById.set('78145', 'Já').set('503990', 'Klára');
  return readFileSync(`${SITE}/${file}.html`, 'utf8')
    .replace(/(<a\b[^>]*href="[^"]*\/uzivatel\/(\d+)-[^"]*"[^>]*>)\s*([^<\s][^<]*?)\s*(<\/a>)/g, (all, open, id, text, close) =>
      /hodnocení|recenze|přehled|deníč|profil/i.test(text) ? all : `${open}${fakeName(id)}${close}`,
    )
    // Saved pages have no addresses of some pictures
    .replace(/<img src="(data:[^"]*)?"/g, `<img src="https://image.pmgstatic.com/${file === CREATOR ? 'creator' : file.startsWith(USER) ? 'avatar' : 'poster'}.jpg"`)
    .replace(/ class="empty-image"/g, '')
    .replace(/SonGokussj/g, 'Já')
    .replace(/Jeoffrey/g, 'Klára')
    .replace(/Martin Zach/g, 'Klára Nováková');
}

/** A poster, a portrait or a landscape, coloured by the address. */
function drawPicture(url) {
  const hue = [...url].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 360, 7);
  const isPortrait = /avatar|creator|character|285744|\/tvurce\/|\/uzivatel\//.test(url);
  const [width, height] = /\/photos\//.test(url) ? [663, 442] : isPortrait ? [300, 400] : [300, 424];
  const scene = isPortrait
    ? `<circle cx="150" cy="150" r="66" fill="hsl(${hue},25%,88%)"/><path d="M30 400c0-95 50-150 120-150s120 55 120 150z" fill="hsl(${hue},25%,88%)"/>`
    : `<circle cx="${width * 0.7}" cy="${height * 0.3}" r="${width * 0.11}" fill="hsl(${hue + 40},80%,78%)"/>
       <path d="M0 ${height * 0.8}L${width * 0.35} ${height * 0.42}L${width * 0.6} ${height * 0.72}L${width * 0.75} ${height * 0.58}L${width} ${height * 0.84}V${height}H0z" fill="hsl(${hue},45%,22%)"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="hsl(${hue},45%,42%)"/><stop offset="1" stop-color="hsl(${hue + 30},50%,62%)"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/>${scene}</svg>`;
}

const PERMALINK_ICON = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" stroke="#999" stroke-width="1.5" stroke-linecap="round"><path d="M6.500 9.500l3-3M7 4.500l1.500-1.500a3 3 0 0 1 4.500 4.500L11.500 9M9 11.500L7.500 13A3 3 0 0 1 3 8.500L4.500 7"/></svg>`;

const ANIDB_CHARACTER = `<h1>Character: Aono Hajime</h1><div class="g_section info"><meta property="og:image" content="https://cdn-eu.anidb.net/images/main/285744.jpg">
  <picture><img itemprop="image" src="https://cdn-eu.anidb.net/images/main/285744.jpg"></picture>
  <table><tr class="mainname"><td class="value"><span itemprop="name">Aono Hajime</span></td></tr></table></div>
  <div id="tab_main_2_1_pane" class="pane anime_appearance"><table class="animelist"><tbody>
  <tr><td class="name anime"><a href="/anime/18527">Tensui no Sakuna-hime</a></td><td class="rating">4.39 <span class="count">(152)</span></td></tr></tbody></table></div>`;

// Own ratings (film id → stars) of the films in the made-up texts
const RATINGS = { 9499: 5, 2979: 4, 1000: 3, 233554: 4 };
const FILM_NAMES = { 9499: 'Matrix', 2979: 'Duna', 1000: 'Interstellar', 233554: 'Nodame Cantabile' };
const MY_SLUG = '78145-songokussj';
const film = (id, title) => `<a href="https://www.csfd.cz/film/${id}-x/prehled/"><em>${title}</em></a>`;
const TEXT = `Příjemné překvapení. Pro fanoušky věcí jako ${film(9499, 'Matrix')} nebo ${film(2979, 'Duna')} je to jasná volba. Hudbou připomíná ${film(1000, 'Interstellar')}.`;
const SHORT_TEXTS = ['Skvělá hudba a ještě lepší herci. Podívám se znovu.', 'Pěkné, ale druhá půlka se trochu táhne.', 'Za mě jeden z nejlepších seriálů roku.'];
const MY_REVIEW =
  '<strong>Skvělá hudba</strong> a ještě lepší herci. Druhá půlka se sice trochu táhne, ale závěr to celé vynahradí. Podívám se znovu.';

// ---------------------------------------------------------------------------------------------- scenes
//
// page    file in tests/site/cz (`url` if it should open elsewhere)
// before  changes of the page ahead of the script; runs in the page, has to call stage(element, width)
// store   settings, besides the pictured one that is off and on
// after   steps once the script ran, for both pictures (`afterOn` for the "on" one)
// single  only one picture, without "off"
// fitTo   card that the picture has to hold too (its bottom edge)
// css     more styles for the picture

const pointAt =
  (selector, x = 0.5, y = 0.5) =>
  async (page) => {
    const box = await page.locator(selector).first().boundingBox();
    await page.mouse.move(box.x + box.width * x, box.y + box.height * y, { steps: 3 });
    await page.waitForTimeout(400);
  };

const TV_TIPS = (rows) => `
  const box = [...document.querySelectorAll('section.updated-box')].find((el) => /TV tipy/.test(el.textContent));
  box.querySelector('h2').textContent = 'TV tipy dne';
  box.querySelectorAll('.article-img img').forEach((el) => { el.src = 'https://image.pmgstatic.com/poster.jpg'; el.alt = ''; });
  const films = ${JSON.stringify([['Matrix', 9499, 1999], ['Duna', 2979, 2021], ['Blade Runner', 5, 1982], ['Interstellar', 1000, 2014]])};
  box.querySelectorAll('tr').forEach((row, index) => {
    if (!${rows} || index >= films.length) return row.remove();
    const [title, id, year] = films[index];
    const link = row.querySelector('a');
    link.textContent = title;
    link.href = 'https://www.csfd.cz/film/' + id + '-x/';
    row.querySelector('.film-title-info .info').textContent = year;
  });`;

const HEADER_ONLY = `${TV_TIPS(false)}
  box.querySelector('.table-container').remove();
  box.querySelector('p').remove();
  box.querySelector('.article-tvtips-textshort p').textContent = 'Stroje, zelený kód a jedna důležitá volba mezi dvěma pilulkami.';
  box.querySelector('.film-title-name').textContent = 'Matrix';
  box.querySelector('article').querySelectorAll('.tv-label-btn img').forEach((el) => el.remove());`;

const REVIEWS = (count, texts, { own = false } = {}) => `
  const list = [...document.querySelectorAll('article.article-review')].filter((el) => ${own} || !el.matches('.my-review'));
  const texts = ${JSON.stringify(texts)};
  list.forEach((review, index) => {
    if (index >= ${count}) return;
    review.querySelectorAll('.article-header-review-action').forEach((el) => el.remove());
    review.querySelector('[data-film-review-content]').innerHTML = texts[index % texts.length];
  });
  const frame = document.createElement('div');
  list[0].before(frame);
  frame.append(...list.slice(0, ${count}));`;

/** The film page's box with the percents, own rating and the first `rows` of the ratings. */
const RATING_BOX = (rows) => `
  const box = document.querySelector('aside .box-rating');
  box.querySelectorAll('.others-rating li').forEach((row, index) => index >= ${rows} && row.remove());
  if (!${rows}) box.querySelector('.ranking-tabs-csfd').remove();
  box.querySelectorAll('.others-rating .box-more-bar, .others-rating ~ *, .fanclub-list, .pagination, .delete-rating').forEach((el) => el.remove());
  const names = ['Klára', 'Petr', 'Anička', 'Lucka', 'Marek'];
  box.querySelectorAll('.others-rating li a').forEach((el, index) => { el.textContent = names[index]; });`;

/** A text with one link whose preview card is pictured; the card opens beside it. */
const previewScene = (link) => ({
  page: `${USER}_recenze`,
  single: true,
  fitTo: '.cc-hover-preview:not([hidden])',
  css: '.cc-hover-preview-card.is-review{width:290px!important;min-width:0!important}',
  before: `
    const review = document.querySelector('article.article');
    const text = review.querySelector('[data-film-review-content]');
    text.innerHTML = ${JSON.stringify(`${link} `)};
    text.style.cssText = 'display:block;text-align:left;padding:30px 10px 0';
    document.querySelectorAll('.comment ~ *').forEach((el) => el.remove());
    document.querySelectorAll('article.article').forEach((el) => el !== review && el.remove());
    const cover = document.createElement('style');
    cover.textContent = '.article-img,.updated-article-header-date{display:none!important} body *{visibility:hidden} [data-stage],[data-stage] *,.cc-hover-preview,.cc-hover-preview *{visibility:visible}';
    document.head.append(cover);
    stage(text, 410);`,
  after: async (page) => {
    await pointAt('[data-stage] a')(page);
    await page.waitForTimeout(1500);
  },
});

const ALL_TABS_KEPT = ['overview', 'reviews', 'gallery', 'discussion'];
const TAB_IDS = ['overview', 'reviews', 'episodes', 'trivia', 'videos', 'gallery', 'cast', 'awards', 'soundtracks', 'collection', 'discussion'];

const SCENES = {
  'cc-hide-home-panels': {
    page: 'index',
    single: true,
    before: `${HEADER_ONLY} stage(box, 410);`,
    after: pointAt('[data-stage] h2', 0.2),
  },
  'cc-enable-clickable-header-boxes': {
    page: 'index',
    store: { cc_hide_home_panels: 'false' },
    before: `${HEADER_ONLY} stage(box, 410);`,
    after: pointAt('[data-stage] header', 0.55),
    cursor: true,
  },
  'cc-show-ratings': {
    page: 'index',
    before: `${TV_TIPS(true)} box.querySelector('article').remove(); stage(box, 410);`,
  },
  'cc-show-review-icons': {
    page: 'index',
    reviews: [9499, 1000],
    before: `${TV_TIPS(true)} box.querySelector('article').remove(); stage(box, 410);`,
    afterOn: pointAt('[data-stage] .cc-review-icon'),
    fitTo: '.cc-rt-review-card',
    css: '.cc-rt-review-card{width:215px!important;min-width:0!important}',
    single: true,
  },
  'cc-show-review-icons-in-texts': {
    page: FILM,
    reviews: [9499, 1000],
    before: `${REVIEWS(1, [TEXT])} stage(frame, 410);`,
  },
  'cc-show-ratings-in-reviews': { page: FILM, before: `${REVIEWS(1, [TEXT])} stage(frame, 410);` },
  'cc-show-ratings-in-foreign-reviews': {
    page: `${USER}_recenze`,
    before: `
      const review = document.querySelector('article.article');
      review.querySelector('h3 a').textContent = 'Blade Runner';
      review.querySelector('.film-title-info .info').textContent = '1982';
      review.querySelectorAll('.film-title-info .info')[1]?.remove();
      review.querySelector('[data-film-review-content]').innerHTML = ${JSON.stringify(TEXT)};
      stage(review, 430);`,
  },
  'cc-show-ratings-in-diaries': {
    page: `${USER}_denicek`,
    before: `
      const post = document.querySelector('.diary-post');
      post.querySelector('h3').textContent = 'Co jsem letos viděla';
      post.querySelector('.article-content').innerHTML = ${JSON.stringify(`<p>Nejlepší film: ${film(9499, 'Matrix')}<br>Nejlepší hudba: ${film(1000, 'Interstellar')}<br>Největší překvapení: ${film(2979, 'Duna')}</p>`)};
      stage(post, 410);`,
  },
  'cc-add-ratings-date': { page: FILM, store: { cc_ratings_from_favorites: 'false' }, before: `${RATING_BOX(0)} stage(box, 260);` },
  'cc-ratings-from-favorites': { page: FILM, before: `${RATING_BOX(4)} box.querySelector('.my-rating').style.display = 'none'; stage(box, 260);` },
  'cc-ratings-estimate': {
    page: FILM,
    store: { cc_ratings_from_favorites: 'false' },
    before: `${RATING_BOX(4)}
      document.querySelectorAll('.film-rating-average').forEach((el) => { el.textContent = '? %'; el.style.cssText = 'background:#c8c8c8;color:#8a8a8a'; });
      box.querySelector('.counter').textContent = '(4)';
      box.querySelector('.my-rating').style.display = 'none';
      stage(box, 260);`,
  },
  'cc-revert-star-style': {
    page: FILM,
    before: `${RATING_BOX(6)} stage(document.querySelector('.ratings-list'), 200);`,
  },
  'cc-enable-gallery-image-links': {
    page: GALLERY,
    before: `stage(document.querySelector('.gallery-item'), 430);`,
    after: pointAt('[data-stage] picture', 0.4),
    cursor: true,
    single: true,
  },
  'cc-hide-film-actions': {
    page: FILM,
    store: { cc_film_action_hide_review: 'false', cc_film_action_hide_watchlist: 'false' },
    before: `document.querySelector('.button-control-panel').remove();
      stage(document.querySelector('.action-panel'), 480);
      document.querySelector('.action-panel').style.padding = '12px';`,
  },
  'cc-hide-film-tabs': {
    page: FILM,
    store: Object.fromEntries(TAB_IDS.map((id) => [`cc_film_tab_hide_${id}`, String(!ALL_TABS_KEPT.includes(id))])),
    before: `stage(document.querySelector('.updated-tabs .tab-nav, .tabs .tab-nav'), 440);`,
    beforeOff: `document.querySelector('[data-stage] .tab-nav-more').style.display = 'block'; document.querySelector('[data-stage] .tab-nav-more-btn').classList.remove('gray'); document.querySelectorAll('[data-stage] .tab-nav-list > li').forEach((el, index) => { if (index > 2) el.style.display = 'none'; });`,
  },
  'cc-hide-selected-reviews': {
    page: FILM,
    store: { cc_hide_selected_user_reviews_list: '["Petr"]' },
    before: `${REVIEWS(3, SHORT_TEXTS)}
      ['Anička', 'Petr', 'Lucka'].forEach((name, index) => { frame.children[index].querySelector('.user-title-name').textContent = name; });
      stage(frame, 430);`,
  },
  'cc-enable-self-reply': {
    page: FORUM,
    store: { cc_discussion_post_permalink: 'false' },
    before: `
      const post = document.querySelector('article.article-forum');
      const name = post.querySelector('.user-title-name');
      name.textContent = 'Já';
      name.href = 'https://www.csfd.cz/uzivatel/${MY_SLUG}/prehled/';
      post.querySelector('.reply-add').remove();
      post.querySelectorAll('.article-content > p, .article-content > div:not([class])').forEach((el, index) => index ? el.remove() : (el.textContent = 'Ještě jsem zapomněl dodat jednu věc…'));
      stage(post, 430);`,
  },
  'cc-enable-post-permalink': {
    page: FORUM,
    before: `
      const post = document.querySelector('article.article-forum');
      post.querySelectorAll('.article-content > p').forEach((el, index) => index ? el.remove() : (el.textContent = 'Tady je odpověď na tvou otázku.'));
      stage(post, 430);`,
  },
  'cc-enable-hide-my-discussions': {
    page: FORUM,
    url: 'https://www.csfd.cz/diskuze/sledovane/',
    store: { cc_hidden_my_discussions: '["3"]' },
    before: `
      const box = document.createElement('section');
      box.className = 'box updated-box';
      box.innerHTML = '<header class="updated-box-header"><h2>Moje diskuze</h2></header><div class="updated-box-content"><table class="updated-box-table"><tbody>' +
        [[1, 'Filmová hudba', 15], [2, 'Nejlepší závěry filmů', 65], [3, 'Anime - zima 2016', 4]].map(([id, name, count]) =>
          '<tr><td class="name"><a href="/diskuze/' + id + '-x/">' + name + '</a></td><td class="date-only">' + count + ' příspěvků</td></tr>').join('') + '</tbody></table></div>';
      document.querySelector('article.article-forum').closest('.article-forum-item').before(box);
      stage(box, 410);`,
    afterOn: pointAt('[data-stage] tr', 0.3),
  },
  'cc-enable-hover-previews': previewScene(film(233554, 'Nodame Cantabile')),
  'cc-hover-preview-films': previewScene(film(233554, 'Nodame Cantabile')),
  'cc-hover-preview-creators': previewScene('<a href="https://www.csfd.cz/tvurce/20669-mark-mylod/">Mark Mylod</a>'),
  'cc-hover-preview-users': previewScene('<a href="https://www.csfd.cz/uzivatel/97401-wildevilcz/prehled/">Klára</a>'),
  'cc-hover-preview-reviews': previewScene('<a href="https://www.csfd.cz/film/233554-nodame-cantabile/recenze/?review=969933">recenze</a>'),
  'cc-hover-preview-external': previewScene('<a href="https://anidb.net/character/1">Hajime</a>'),
  'cc-enable-link-icons': {
    page: FILM,
    before: `${REVIEWS(1, [
      `Film ${film(6, 'Blade Runner')}, tvůrce <a href="https://www.csfd.cz/tvurce/1-x/">Ridley Scott</a>, uživatel <a href="https://www.csfd.cz/uzivatel/2-x/">Petr</a>, <a href="https://www.youtube.com/watch?v=x">trailer</a> a <a href="https://cs.wikipedia.org/wiki/Blade_Runner">článek</a>.`,
    ])} stage(frame, 410);`,
  },
  'cc-show-all-creator-tabs': { page: CREATOR, before: `stage(document.querySelector('.updated-tabs .tab-nav'), 440);` },
  'cc-creator-one-line': {
    page: CREATOR,
    before: `
      const box = document.querySelector('.updated-box-table .film-title-inline').closest('table');
      const titles = ['Jak jsem poznal jednu velmi dlouhou pohádku', 'Duna', 'Film s názvem, který se sem prostě nevejde celý'];
      let used = 0;
      [...box.querySelectorAll('tr')].forEach((row) => {
        const link = row.querySelector('a.film-title-name');
        if (!link || used > 2) return row.remove();
        link.textContent = titles[used++];
      });
      stage(box, 330);`,
  },
  'cc-review-draft-autosave': {
    page: FILM,
    single: true,
    store: {
      'cc_review_draft_v1_film-comment-233554': JSON.stringify({
        draftKey: 'x',
        languages: { 1: '<p>Rozepsaná recenze, která se neztratí. Skvělá hudba a ještě lepší herci.</p>' },
        updatedAt: Date.now() - 600000,
        base: '',
      }),
    },
    before: `
      const form = document.querySelector('#review-form');
      form.classList.remove('hidden');
      form.querySelectorAll('.tab-nav, .tab-content, .tox-tinymce').forEach((el) => el.remove());
      const field = document.createElement('div');
      field.style.cssText = 'height:70px;margin:10px 0;border:1px solid #ddd;border-radius:6px';
      const text = document.createElement('textarea');
      text.name = 'languages[1][text]';
      text.id = 'draft-text';
      text.hidden = true;
      text.dataset.tinymceAutosaveId = 'film-comment-233554-lang1';
      form.prepend(field, text);
      form.style.padding = '12px';
      stage(form, 460);`,
  },
};

// ---------------------------------------------------------------------------------------------- pictures

/** Runs in the page: everything around the pictured element gets out of its way. */
function definePageHelpers() {
  window.stage = (element, width) => {
    element.dataset.stage = '';
    element.style.setProperty('width', `${width}px`, 'important');
    element.style.setProperty('max-width', 'none', 'important');
    element.style.setProperty('height', 'auto', 'important');
    element.style.setProperty('min-height', '0', 'important');
    element.parentElement.style.alignItems = 'flex-start';
    element.style.setProperty('box-sizing', 'border-box', 'important');
    const style = document.createElement('style');
    style.textContent = '*{transition:none!important;animation:none!important;caret-color:transparent!important} [data-stage]{background:#fff} [data-stage] p,[data-stage] .comment,[data-stage] .article-content{text-align:left!important}';
    document.head.append(style);
    element.scrollIntoView({ block: 'center' });
  };
}

function storeRecords({ ratings, reviews, slug, html, names }) {
  const put = (dbName, storeName, records) =>
    new Promise((resolve, reject) => {
      const request = indexedDB.open(dbName, 1);
      request.onerror = reject;
      request.onupgradeneeded = () => request.result.createObjectStore(storeName, { keyPath: 'id' });
      request.onsuccess = () => {
        const transaction = request.result.transaction(storeName, 'readwrite');
        records.forEach((record) => transaction.objectStore(storeName).put(record));
        transaction.oncomplete = () => {
          request.result.close();
          resolve();
        };
      };
    });
  const base = (movieId) => ({ id: `${slug}:${movieId}`, userSlug: slug, movieId, type: 'movie', fullUrl: `https://www.csfd.cz/film/${movieId}-x/` });
  return Promise.all([
    put('CC-Ratings', 'ratings', Object.entries(ratings).map(([id, rating]) => ({ ...base(Number(id)), name: names[id], url: `${id}-x`, year: 2000, rating, date: '12.03.2026' }))),
    put('CC-Reviews', 'reviews', reviews.map((id) => ({ ...base(id), name: 'Matrix', rating: 5, date: '12.03.2026', text: 'x', html }))),
  ]);
}

const CURSOR = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="24" viewBox="0 0 20 24" style="position:fixed;z-index:99999;pointer-events:none"><path d="M6 1.5c1.2 0 2 .9 2 2V10l1-.1c1 0 1.7.6 1.9 1.2.3-.3.7-.5 1.2-.5.9 0 1.6.5 1.8 1.2.3-.2.7-.3 1-.3 1.2 0 2.1.9 2.1 2.100v3.900c0 3.500-2.300 5.500-5.500 5.500h-1.500c-2 0-3.300-.8-4.500-2.500l-4-6c-.6-1-.4-2 .4-2.600.8-.5 1.700-.3 2.300.4L4 13.500v-10c0-1.100.8-2 2-2z" fill="#fff" stroke="#000" stroke-width="1.300"/></svg>`;

async function takePicture(browser, id, scene, isOn) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  page.on('pageerror', (error) => console.error(`${id}: ${error.message}`));
  const url = scene.url || (scene.page === 'index' ? 'https://www.csfd.cz/' : `https://www.csfd.cz/${scene.page.replace(/_/g, '/')}/`);

  await page.route('**/*', (route) => {
    const address = route.request().url();
    const html = (body) => route.fulfill({ contentType: 'text/html; charset=utf-8', headers: { 'Access-Control-Allow-Origin': '*' }, body });
    if (/permalink\.svg/.test(address)) return route.fulfill({ contentType: 'image/svg+xml', body: PERMALINK_ICON });
    if (/\.svg/.test(address)) return route.abort();
    if (route.request().resourceType() === 'image') return route.fulfill({ contentType: 'image/svg+xml', body: drawPicture(address) });
    if (address === url) return html(readSitePage(scene.page));
    if (/styles\.min\.css/.test(address)) return route.fulfill({ contentType: 'text/css', body: css });
    if (/\/film\/233554/.test(address)) {
      return html(readSitePage(FILM).replace(/(data-film-review-content="">)[\s\S]*?(<\/span>)/g, `$1${MY_REVIEW}$2`));
    }
    if (/\/tvurce\/20669/.test(address)) return html(readSitePage(CREATOR));
    if (/\/uzivatel\/97401/.test(address)) return html(readSitePage(`${USER}_recenze`));
    if (/anidb\.net\/character/.test(address)) return html(ANIDB_CHARACTER);
    return route.abort();
  });

  await page.goto(url);
  await page.evaluate(
    (store) => Object.entries(store).forEach(([key, value]) => localStorage.setItem(key, value)),
    { cc_sync_enabled: 'false', ...scene.store, [getStorageKey(id)]: String(isOn) },
  );
  await page.evaluate(storeRecords, { ratings: RATINGS, reviews: scene.reviews || [], slug: MY_SLUG, html: MY_REVIEW, names: FILM_NAMES });
  await page.evaluate(definePageHelpers);
  await page.evaluate(`{${scene.before}}`);
  if (!isOn && scene.beforeOff) await page.evaluate(`{${scene.beforeOff}}`);
  await page.addScriptTag({ content: bundle });
  await page.waitForTimeout(900);
  await page.addStyleTag({ content: `${scene.css || ''} .cc-version-info-overlay{display:none!important}` });
  await page.evaluate(() => document.querySelector('[data-stage]').scrollIntoView({ block: 'start' }));
  await page.evaluate(() => window.scrollBy(0, -100));
  if (scene.after) await scene.after(page);
  if (isOn && scene.afterOn) await scene.afterOn(page);
  if (scene.cursor) {
    await page.evaluate((svg) => {
      document.addEventListener('mousemove', (event) => {
        if (!document.querySelector('#cursor')) document.body.insertAdjacentHTML('beforeend', svg.replace('<svg', '<svg id="cursor"'));
        document.querySelector('#cursor').style.left = `${event.clientX - 5}px`;
        document.querySelector('#cursor').style.top = `${event.clientY - 1}px`;
      });
    }, CURSOR);
    await page.mouse.move(...(await page.evaluate(() => {
      const box = document.querySelector('[data-stage]').getBoundingClientRect();
      return [box.x + box.width * 0.55, 0];
    })));
    if (scene.after) await scene.after(page);
  }

  // Pictures loaded by the cards
  await page.waitForFunction(() => [...document.querySelectorAll('.cc-hover-preview img')].every((image) => image.complete));
  const box = await page.locator('[data-stage]').boundingBox();
  if (scene.fitTo) {
    const card = await page.locator(scene.fitTo).first().boundingBox();
    const top = Math.min(box.y, card.y - 18);
    box.height = Math.max(scene.page === 'index' ? box.height : 0, card.y + card.height + 12 - top);
    box.y = top;
  }
  const png = await page.screenshot({ clip: box });
  // The browser also turns it into WebP
  const webp = await page.evaluate(async (source) => {
    const image = new Image();
    image.src = `data:image/png;base64,${source}`;
    await image.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
    canvas.getContext('2d').drawImage(image, 0, 0);
    return canvas.toDataURL('image/webp', 0.9).split(',')[1];
  }, png.toString('base64'));
  await context.close();
  return { data: Buffer.from(webp, 'base64'), size: [Math.round(box.width), Math.round(box.height)] };
}

const configSources = ['src/settings-config.js', 'src/hover-preview-providers.js', 'src/config.js'].map((file) => readFileSync(file, 'utf8'));
/** The switch's localStorage key, read from the sources: importing them needs a browser. */
function getStorageKey(id) {
  const constant = configSources
    .map((source) => source.match(new RegExp(String.raw`\bid: '${id}',\s+storageKey: (\w+)|storageKey: (\w+),\s+settingsId: '${id}'`)))
    .find(Boolean);
  if (!constant) return `unknown-${id}`;
  return configSources[2].match(new RegExp(String.raw`export const ${constant[1] || constant[2]} =\s+'([^']+)'`))[1];
}

const wanted = process.argv.slice(2);
const ids = Object.keys(SCENES).filter((id) => wanted.length === 0 || wanted.includes(id));
const { HELP_IMAGES } = await import('../src/help-images.js');
const sizes = { ...HELP_IMAGES };
mkdirSync(OUTPUT, { recursive: true });

const browser = await chromium.launch();
const queue = ids.flatMap((id) => (SCENES[id].single ? [[id, true]] : [[id, false], [id, true]]));
for (const id of ids) {
  sizes[id] = {};
  if (SCENES[id].single) rmSync(`${OUTPUT}/${id}-off.webp`, { force: true });
}
const work = async () => {
  for (let job = queue.shift(); job; job = queue.shift()) {
    const [id, isOn] = job;
    try {
      const { data, size } = await takePicture(browser, id, SCENES[id], isOn);
      writeFileSync(`${OUTPUT}/${id}${isOn ? '' : '-off'}.webp`, data);
      sizes[id][isOn ? 'on' : 'off'] = size;
    } catch (error) {
      console.error(`${id} (${isOn ? 'on' : 'off'}): ${error.message}`);
      process.exitCode = 1;
    }
  }
};
await Promise.all(Array.from({ length: 6 }, work));
await browser.close();

const lines = Object.keys(SCENES)
  .filter((id) => sizes[id])
  .map((id) => `  '${id}': { ${sizes[id].off ? `off: [${sizes[id].off.join(', ')}], ` : ''}on: [${sizes[id].on?.join(', ')}] },`);
writeFileSync(
  SIZES_FILE,
  `// Generated by scripts/help-images.mjs: width and height of the pictures in images/help.\nexport const HELP_IMAGES = {\n${lines.join('\n')}\n};\n`,
);
console.log(`${ids.length} settings pictured`);
