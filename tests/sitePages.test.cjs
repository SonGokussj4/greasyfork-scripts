/**
 * @jest-environment node
 *
 * tests/site/<cz|sk>/: committed ČSFD pages as they look without the script (make site-pages).
 * Checks that nothing private got into them and that the parts of the page the script needs are there.
 */
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { JSDOM } = require('jsdom');

const SITE_DIR = path.resolve(__dirname, 'site');
const pages = fs.readdirSync(SITE_DIR).flatMap((site) =>
  fs.readdirSync(path.join(SITE_DIR, site)).filter((file) => file.endsWith('.html')).map((file) => `${site}/${file}`),
);

// Kind of page (by its file name) → selectors the script builds on.
const NEEDED = [
  [/\/index\.html$/, ['section.updated-box', 'a.film-title-name', '.user-logged']],
  [/\/film_.*(prehled|prehlad)\.html$/, ['.my-rating .stars-rating a.star', '.film-rating-average', '.film-header-name h1']],
  [/\/film_.*(recenze|recenzie)\.html$/, ['[data-film-review-content]', '#review-form, #review-add-button, .my-review']],
  [/\/film_.*galerie\.html$/, ['.gallery-item picture']],
  [/\/tvurce_/, ['.creator-filmography a[href*="/film/"]']],
  [/\/uzivatel_.*(prehled|prehlad)\.html$/, ['.last-ratings table td.star-rating-only .star-rating']],
  [/\/uzivatel_.*(hodnoceni|hodnotenia)\.html$/, ['td.name a.film-title-name', 'td.star-rating-only .star-rating']],
  [/\/uzivatel_.*(recenze|recenzie)\.html$/, ['article a.film-title-name', '[data-film-review-content]']],
  [/\/uzivatel_.*denicek\.html$/, ['.diary-post .article-content']],
  [/\/diskuze_/, ['article.article-forum .article-content']],
  [/\/zebricky_/, ['.article-toplist-rating', 'a.film-title-name']],
];

describe.each(pages)('%s', (page) => {
  const html = fs.readFileSync(path.join(SITE_DIR, page), 'utf8');
  const { document } = new JSDOM(html).window;

  test('has nothing private or executable', () => {
    expect(document.querySelectorAll('script, iframe').length).toBe(0);
    expect(document.querySelectorAll('.dropdown-content.messages > *, .dropdown-content.notifications > *').length).toBe(0);
    expect(html.match(/highlight-message|secureHandle-|[?&;-]do=|_token_=[^"'&\\]/g)).toBeNull();
    expect([...document.querySelectorAll('input[type="hidden"]')].filter((input) => input.value)).toEqual([]);
    expect([...document.querySelectorAll('textarea')].filter((textarea) => textarea.value)).toEqual([]);
  });

  test('was saved without the script', () => {
    expect(document.querySelectorAll('[class^="cc-"], [class*=" cc-"], [id^="cc-"]').length).toBe(0);
  });

  const needed = NEEDED.filter(([kind]) => kind.test(`/${page}`)).flatMap(([, selectors]) => selectors);
  if (needed.length) {
    test('has what the script needs', () => {
      expect(needed.filter((selector) => !document.querySelector(selector))).toEqual([]);
    });
  }
});

test('cleaning removes tokens, messages, drafts and e-mails, keeps the content', async () => {
  const { cleanPage } = await import(pathToFileURL(path.resolve(__dirname, '../scripts/clean-pages.mjs')).href);
  const { html, stylesheet } = cleanPage(`<html><head><link rel="stylesheet" href="//static.x/styles.min.css"><script>secret1</script></head>
    <body onload="secret2"><div class="dropdown-content messages"><ul><li>secret3</li></ul></div>
    <a id="page" href="/film/1-a/?page=2&amp;do=secret4&amp;x-_token_=secret5#tab">Film</a>
    <a href="#secureHandle-frm-x=secret6">*</a><form action="/x/?do=secret7"><input type="hidden" name="_token_" value="secret8">
    <textarea>secret9</textarea></form><p data-x='{"u":"/a?_token_=secret12"}'>secret10@mail.cz</p>
    <button formaction="/a/?x-do=secret13"></button><section class="box--personal-note"><div class="box-content">secret14</div></section>
    <section><header class="updated-box-header"><a href="/soukrome/x/">x</a></header><div class="updated-box-content">secret15</div></section><!-- secret11 --></body></html>`);
  expect(html).not.toMatch(/secret\d/);
  expect(html).toContain('href="/film/1-a/?page=2#tab"');
  expect(stylesheet).toBe('https://static.x/styles.min.css');
});
