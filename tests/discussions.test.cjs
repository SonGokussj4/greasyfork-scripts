const path = require('path');
const { pathToFileURL } = require('url');

let discussions;

beforeAll(async () => {
  discussions = await import(pathToFileURL(path.resolve(__dirname, '../src/discussions.js')).href);
});

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState({}, '', '/diskuze/1330412-csfd-compare/?page=17');
  document.body.innerHTML = `
    <article class="article-forum" id="highlight-post-111"><div class="icon-control"></div></article>
    <article class="article-forum" id="highlight-post-222"><div class="icon-control"></div></article>`;
});

describe('post permalinks', () => {
  test('adds one link per post pointing at the post the way ČSFD does', () => {
    discussions.addPostPermalinks();
    const links = [...document.querySelectorAll('.cc-post-permalink')];
    expect(links.map((a) => new URL(a.href).hash)).toEqual(['#highlight-post-111', '#highlight-post-222']);
    expect(new URL(links[0].href).search).toBe('?post=111');
  });

  test('is idempotent', () => {
    discussions.addPostPermalinks();
    discussions.addPostPermalinks();
    expect(document.querySelectorAll('.cc-post-permalink')).toHaveLength(2);
  });

  test('does nothing when the setting is off', () => {
    localStorage.setItem('cc_discussion_post_permalink', 'false');
    discussions.addPostPermalinks();
    expect(document.querySelectorAll('.cc-post-permalink')).toHaveLength(0);
  });

  test('does nothing outside discussions', () => {
    window.history.replaceState({}, '', '/film/9499-matrix/');
    discussions.addPostPermalinks();
    expect(document.querySelectorAll('.cc-post-permalink')).toHaveLength(0);
  });

  test('clear removes them', () => {
    discussions.addPostPermalinks();
    discussions.clearPostPermalinks();
    expect(document.querySelectorAll('.cc-post-permalink')).toHaveLength(0);
  });
});

describe('self reply', () => {
  const post = (id, slug) => `
    <article class="article-forum" id="highlight-post-${id}">
      <h3 class="article-header-message"><a class="user-title-name" href="/uzivatel/${slug}/">x</a></h3>
      <div class="icon-control"></div>
    </article>`;

  test('only the own post gets the button, someone else\'s without a native button does not', () => {
    document.body.innerHTML = `<a class="profile" href="/uzivatel/1-me/prehled/"></a>${post(1, '1-me')}${post(2, '2-you')}`;
    discussions.enableSelfReplyInDiscussions();
    expect([...document.querySelectorAll('.cc-self-reply')].map((b) => b.closest('article').id)).toEqual(['highlight-post-1']);
  });

  test('nothing when logged out', () => {
    document.body.innerHTML = post(1, '1-me');
    discussions.enableSelfReplyInDiscussions();
    expect(document.querySelector('.cc-self-reply')).toBeNull();
  });
});
