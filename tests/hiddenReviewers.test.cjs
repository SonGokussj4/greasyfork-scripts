const path = require('path');
const { pathToFileURL } = require('url');

let mod;

beforeAll(async () => {
  mod = await import(pathToFileURL(path.resolve(__dirname, '../src/hidden-reviewers.js')).href);
});

const review = (name, extra = '') => `
  <article class="article ${extra}"><div class="article-header-review-name">
    <h3 class="user-title"><a class="user-title-name" href="#">${name}</a></h3>
  </div></article>`;

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = review('Jan Novák') + review('Petr') + review('Me', 'my-review');
});

const hidden = () => [...document.querySelectorAll('article')].map((el) => el.style.display === 'none');

test('off: nothing hidden and no icons', () => {
  localStorage.setItem('cc_hide_selected_user_reviews_list', '["petr"]');
  mod.applyHiddenReviewers();
  expect(hidden()).toEqual([false, false, false]);
  expect(document.querySelectorAll('.cc-hide-reviewer-btn')).toHaveLength(0);
});

test('on: icon hides a name with a space, the own review has no icon', () => {
  localStorage.setItem('cc_hide_selected_user_reviews', 'true');
  const onUpdate = jest.fn(() => mod.applyHiddenReviewers());
  window.addEventListener('cc-hide-selected-reviews-updated', onUpdate, { once: true });
  mod.applyHiddenReviewers();
  mod.applyHiddenReviewers();
  const buttons = document.querySelectorAll('.cc-hide-reviewer-btn');
  expect(buttons).toHaveLength(2);
  buttons[0].click();
  expect(mod.readHiddenReviewers()).toEqual(['Jan Novák']);
  expect(onUpdate).toHaveBeenCalled();
  expect(hidden()).toEqual([true, false, false]);
});
