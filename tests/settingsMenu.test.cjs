const path = require('path');
const { pathToFileURL } = require('url');

const load = (file) => import(pathToFileURL(path.resolve(__dirname, file)).href);
const KEY = 'cc_menu_open_categories';

let menu, loader;
beforeAll(async () => {
  menu = await load('../src/settings-menu.js');
  loader = await load('../src/ratings-loader.js');
});

const CONFIG = [
  {
    id: 'mine',
    category: 'Moje hodnocení',
    iconPath: 'M0 0',
    items: [
      { id: 'stars', label: 'Hvězdičky', childrenItems: [{ id: 'in-reviews', label: 'V recenzích' }, { id: 'in-diaries', label: 'V deníčcích' }] },
      { id: 'date', label: 'Datum', help: 'Kdy film dostal hvězdy.' },
    ],
  },
  { id: 'talk', category: 'Diskuze', iconPath: 'M0 0', items: [{ id: 'reply', label: 'Reagovat', keywords: 'odpověď' }] },
];

const search = (query) => {
  const found = menu.searchMenuConfig(CONFIG, query);
  return found && Object.fromEntries(found);
};

test('search finds items by name, keyword, child and category', () => {
  expect(search('  ')).toBeUndefined();
  expect(search('hvezdicky')).toEqual({ stars: true });
  expect(search('dostal')).toEqual({ date: true });
  expect(search('ODPOVED')).toEqual({ reply: true });
  expect(search('recenze')).toEqual({ stars: ['in-reviews'] });
  expect(search('hodnoceni')).toEqual({ stars: true, date: true });
  expect(search('nesmysl')).toEqual({});
});

describe('categories', () => {
  const row = (id) => `<div class="cc-setting-row"><input type="checkbox" id="${id}"></div>`;
  const mount = () => {
    document.body.innerHTML = `<div id="m"><input id="cc-menu-search"><button id="cc-menu-search-clear"></button>
      <button id="cc-menu-toggle-all"><svg><path/></svg></button><div class="cc-menu-categories">${CONFIG.map(
        (cat) =>
          menu.buildCategoryHeadHtml(cat) +
          cat.items
            .map(({ id, childrenItems }) =>
              childrenItems ? `<div id="${id}-group">${row(id)}<div class="cc-setting-sub">${childrenItems.map((c) => row(c.id)).join('')}<div class="cc-setting-row" id="select"></div></div></div>` : row(id),
            )
            .join('') +
          '</div></section>',
      ).join('')}</div></div>`;
    const collapser = { expand: jest.fn(), restore: jest.fn() };
    const api = menu.initializeMenuCategories(document.querySelector('#m'), {
      config: CONFIG,
      groupCollapsers: new Map([['stars-group', collapser]]),
    });
    return { api, collapser };
  };
  const open = () => [...document.querySelectorAll('.cc-category.is-open')].map((el) => el.dataset.ccCategory);
  const all = () => document.querySelector('#cc-menu-toggle-all');
  const type = (value) => {
    const input = document.querySelector('#cc-menu-search');
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };

  beforeEach(() => localStorage.clear());

  test('remembers open categories and offers the matching "all" action', () => {
    mount();
    expect(open()).toEqual([]);
    expect(all().title).toBe('Rozbalit vše');
    document.querySelectorAll('.cc-category-head')[1].click();
    expect(all().title).toBe('Sbalit vše');

    mount();
    expect(open()).toEqual(['talk']);
    all().click();
    expect(open()).toEqual([]);
    all().click();
    expect(open()).toEqual(['mine', 'talk']);
  });

  test('ignores a damaged or unknown stored state', () => {
    localStorage.setItem(KEY, '{broken');
    mount();
    expect(open()).toEqual([]);
    localStorage.setItem(KEY, '["gone"]');
    mount();
    expect(all().title).toBe('Rozbalit vše');
    all().click();
    expect(open()).toEqual(['mine', 'talk']);
  });

  test('search shows only what it found and leaves the stored state alone', () => {
    localStorage.setItem(KEY, '["talk"]');
    const { collapser } = mount();
    type('recenze');
    expect(open()).toEqual(['mine']);
    expect(collapser.expand).toHaveBeenCalled();
    const isHidden = (id) => document.querySelector(`#${id}`).closest('.cc-search-miss') !== null;
    expect(['in-reviews', 'in-diaries', 'select', 'date', 'reply'].map(isHidden)).toEqual([false, true, true, true, true]);

    type('xyz');
    expect(document.querySelector('.cc-menu-no-match').hidden).toBe(false);
    document.querySelector('#cc-menu-search-clear').click();
    expect(open()).toEqual(['talk']);
    expect(document.querySelectorAll('.cc-search-miss')).toHaveLength(0);
  });

  test('counts enabled items', () => {
    mount();
    const date = document.querySelector('#date');
    date.checked = true;
    date.dispatchEvent(new Event('change', { bubbles: true }));
    expect(document.querySelector('.cc-category-count').textContent).toBe('1 z 2');
  });
});

test('a finished load is one sentence', () => {
  const forms = ['nové', 'nová', 'nových'];
  const sum = (changed, rest = {}) => loader.summarizeLoad({ changed, forms, nothing: 'nic nového', ...rest });
  expect([0, 1, 3, 12].map((n) => sum(n))).toEqual([
    'Hotovo, nic nového.',
    'Hotovo, uloženo 1 nové.',
    'Hotovo, uloženo 3 nová.',
    'Hotovo, uloženo 12 nových.',
  ]);
  expect(sum(2, { stopped: true, notes: [false, 'Pozor.'] })).toBe('Zastaveno, uloženo 2 nová. Pozor.');
});
