const path = require('path');
const { pathToFileURL } = require('url');

let Csfd;

beforeAll(async () => {
  ({ Csfd } = await import(pathToFileURL(path.resolve(__dirname, '../src/csfd.js')).href));
});

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
  window.history.replaceState({}, '', '/');
});

function renderTvTipsPanel(dayName) {
  document.body.innerHTML = `
    <div class="page-content">
      <div class="row">
        <div class="column column-half" data-tv-tips-column>
          <section class="updated-box">
            <header class="updated-box-header updated-box-header-nowrap">
              <h2>TV tipy dne - ${dayName}</h2>
              <div class="updated-box-header-action">
                <a href="/televize/" class="button">vice</a>
              </div>
            </header>
            <div class="updated-box-content">Obsah</div>
          </section>
        </div>
      </div>
    </div>
  `;
}

describe('homepage panel hiding', () => {
  test('stores a stable key when hiding TV tipy dne panels', () => {
    renderTvTipsPanel('nedele');

    const csfd = new Csfd(document.body);
    csfd.initHomePanels();

    const hideButton = document.querySelector('.cc-hide-panel-btn');
    hideButton.click();
    csfd._syncVisibility();

    expect(JSON.parse(localStorage.getItem('cc_hidden_panels_list') || '[]')).toEqual(['TV tipy dne -']);
    expect(document.querySelector('[data-tv-tips-column]').style.display).toBe('none');
  });

  test('keeps legacy day-specific TV tipy dne entries hidden on following days', () => {
    localStorage.setItem('cc_hidden_panels_list', JSON.stringify(['TV tipy dne - nedele']));
    renderTvTipsPanel('pondeli');

    const csfd = new Csfd(document.body);
    csfd.initHomePanels();

    expect(document.querySelector('[data-tv-tips-column]').style.display).toBe('none');
  });
});

describe('homepage panel order', () => {
  let layout;
  let panels;
  let grid;

  beforeAll(async () => {
    const load = (file) => import(pathToFileURL(path.resolve(__dirname, `../src/${file}`)).href);
    layout = await load('home-layout.js');
    panels = await load('home-panels.js');
    grid = await load('home-grid.js');
  });

  beforeEach(() => {
    Element.prototype.scrollIntoView = () => {};
  });
  afterEach(() => layout.closeHomeEdit());

  const column = (title) =>
    `<div class="column column-half"><section class="updated-box"><header class="updated-box-header"><h2>${title}</h2></header></section></div>`;

  function renderHomepage() {
    document.body.innerHTML = `<div class="page-content"><div class="main-homepage">
      <div class="row">${column('A')}${column('B')}</div>
      <div class="updated-box ad"></div>
      <div class="row">${column('C')}${column('D')}</div>
      <div class="updated-box-group">
        <section class="updated-box"><div class="updated-box-header"><h2>Nové recenze <a>mých oblíbenců</a></h2></div></section>
        <section class="updated-box"><div class="updated-box-header"><h2>Nové recenze <a>spřízněných duší</a></h2></div></section>
      </div>
    </div></div>`;
  }

  const order = () =>
    [...document.querySelectorAll('.column, .ad, .updated-box-group > section')]
      .sort((a, b) => Number(a.style.order) - Number(b.style.order))
      .map((el) => el.querySelector('h2')?.firstChild.textContent.trim() || 'ad')
      .slice(0, 5)
      .join(' ');

  test('keys missing in the order are put behind the one they follow', () => {
    expect(grid.mergeOrder(['C', 'A'], ['A', 'B', 'C', 'D'])).toEqual(['C', 'D', 'A', 'B']);
    expect(grid.mergeOrder(['B'], ['A', 'B'])).toEqual(['A', 'B']);
  });

  test('an untouched page keeps the layout of ČSFD', () => {
    renderHomepage();
    layout.applyHomeLayout();
    expect(document.querySelector('.main-homepage').classList.contains('cc-home-grid')).toBe(false);
  });

  test('a moved panel stays moved, an ad follows its neighbour, moving it back clears the order', () => {
    renderHomepage();
    layout.setHomeOrder(['D', 'A', 'B', 'C', 'Nové recenze mých oblíbenců', 'Nové recenze spřízněných duší']);
    expect(order()).toBe('D A B ad C');

    renderHomepage();
    layout.applyHomeLayout();
    expect(order()).toBe('D A B ad C');
    expect(document.querySelector('.main-homepage').classList.contains('cc-home-grid')).toBe(true);

    layout.setHomeOrder(['A', 'B', 'C', 'D', 'Nové recenze mých oblíbenců', 'Nové recenze spřízněných duší']);
    expect(layout.readHomeOrder()).toEqual([]);
  });

  test('the order remembers a panel that is not on the page today', () => {
    localStorage.setItem('cc_home_panels_order', JSON.stringify(['B', 'Vánoce', 'A', 'C', 'D']));
    renderHomepage();
    layout.setHomeOrder(['B', 'A', 'D', 'C', 'Nové recenze mých oblíbenců', 'Nové recenze spřízněných duší']);
    expect(layout.readHomeOrder().slice(0, 5)).toEqual(['B', 'Vánoce', 'A', 'D', 'C']);
  });

  test('panels sharing a title are hidden one by one, an old entry stands for all of them', () => {
    localStorage.setItem('cc_hidden_panels_list', JSON.stringify(['A', 'Nové recenze']));
    renderHomepage();
    const csfd = new Csfd(document.body);
    csfd.initHomePanels();

    const sections = [...document.querySelectorAll('.updated-box-group > section')];
    expect(sections.map((el) => el.style.display)).toEqual(['none', 'none']);
    expect(panels.readHiddenHomePanels()).toEqual([
      'A',
      'Nové recenze mých oblíbenců',
      'Nové recenze spřízněných duší',
    ]);

    panels.setHomePanelHidden('Nové recenze spřízněných duší', false);
    csfd._syncVisibility();
    expect(sections.map((el) => el.style.display)).toEqual(['none', '']);
  });

  const items = (text) =>
    text.split(' ').map((key) => ({ key, kind: { T: 'trailers', s: 'side', F: 'full' }[key[0]] || 'half' }));
  const keys = (list) => list.map(({ key }) => key).join(' ');
  const cells = (text, options) =>
    grid.packItems(grid.sizeItems(items(text), options)).map((c) => `${c.key}:${c.row},${c.column},${c.span}`).join(' ');

  test('trailers leave room for the boxes that follow them, otherwise take the full width', () => {
    expect(cells('T s1 s2 a b')).toBe('T:0,0,7 s1:0,7,3 s2:1,7,3 a:2,0,5 b:2,5,5');
    // The boxes stay beside the trailers even with a free place above.
    expect(cells('a T s1 s2 b')).toBe('a:0,0,5 T:1,0,7 s1:1,7,3 s2:2,7,3 b:0,5,5');
    expect(cells('T s1 a')).toBe('T:0,0,7 s1:0,7,3 a:1,0,5');
    expect(cells('T a s1')).toBe('T:0,0,10 a:1,0,5 s1:1,5,5');
    expect(cells('T s1 s2', { isWide: true })).toBe('T:0,0,10 s1:1,0,5 s2:1,5,5');
    expect(cells('T a b', { isKeptNarrow: true })).toBe('T:0,0,7 a:1,0,5 b:1,5,5');
    expect(cells('T a', { isKeptNarrow: true, isNarrow: true })).toBe('T:0,0,10 a:1,0,10');
    expect(cells('T s1 a', { isNarrow: true })).toBe('T:0,0,10 s1:1,0,10 a:2,0,10');
  });

  test('in the edit mode the trailers always take two rows', () => {
    const rows = (text) => grid.sizeItems(items(text), { isEditing: true }).map((item) => item.rows).join(' ');
    expect(rows('T a')).toBe('2 1');
    expect(rows('T s1 a')).toBe('2 2 1');
    expect(rows('T s1 s2 a')).toBe('2 1 1 1');
  });

  test.each([
    ['h2 with a link', '<header class="updated-box-header"><h2><a href="/registrace/">Registruj se na ČSFD</a></h2></header>'],
    ['h2 in a link', '<header class="updated-box-header"><a href="/registrace/"><h2>Registruj se na ČSFD</h2></a></header>'],
    ['another header', '<div class="motivation-header"><strong>Registruj se na ČSFD</strong></div>'],
  ])('the registration box can be hidden and edited: %s, first look is already right', (_, header) => {
    document.body.innerHTML = `<div class="page-content"><div class="main-homepage">
      <div class="row"><div class="column column-100"><div class="hp-image-box"><a><img alt="PF"></a></div></div></div>
      <div class="row row-fixheight-first">
        <div class="column column-70"><section class="updated-box-homepage-video"></section></div>
        <div class="column column-30"><section class="updated-box">${header}<div>Obsah</div></section></div>
      </div>
      <div class="row">${column('A')}${column('B')}</div>
    </div></div>`;
    const csfd = new Csfd(document.body);
    csfd.initHomePanels();
    const box = document.querySelector('.column-30 > section');
    expect(box.querySelector('.cc-hide-panel-btn')).not.toBeNull();

    // The picture at the top is a panel as well.
    document.querySelector('.hp-image-box .cc-hide-video-btn').click();
    csfd._syncVisibility();
    expect(panels.readHiddenHomePanels()).toEqual(['Banner nahoře']);
    expect(document.querySelector('.column-100').style.display).toBe('none');

    layout.openHomeEdit();
    csfd._syncVisibility();
    const trailers = document.querySelector('.column-70');
    expect(box.querySelector('.cc-home-cover-header span').textContent).toBe('Registruj se na ČSFD');
    expect([trailers.style.gridRow, trailers.style.gridColumn]).toEqual(['1 / span 2', '1 / span 7']);
    expect([box.style.gridRow, box.style.gridColumn]).toEqual(['1 / span 2', '8 / span 3']);
    expect(document.querySelector('.cc-home-width')).not.toBeNull();
  });

  test('a dragged panel lands in the place nearest to the mouse, trailers with their boxes', () => {
    const size = { width: 1000, rowHeight: 100 };
    const dropAt = (text, key, x, y) => keys(grid.findDropOrder(items(text), key, { x, y }, size));
    expect(dropAt('a b F c d', 'd', 250, 50)).toBe('d a b F c');
    expect(dropAt('a b F c d', 'a', 740, 260)).toBe('b F c d a');
    // Almost no movement keeps the order.
    expect(dropAt('a b F c d', 'a', 260, 60)).toBe('a b F c d');
    // Under the trailers does not mean between them and their boxes.
    expect(dropAt('T s1 s2 a b c', 'c', 250, 210)).toBe('T s1 s2 c a b');
    expect(dropAt('T s1 s2 a b F', 'T', 350, 390)).toBe('a b F T s1 s2');
    expect(dropAt('T s1 s2 a b', 's1', 750, 250)).toMatch(/^T s2 a s1/);
    expect(keys(grid.toVisualOrder(items('a F b')))).toBe('a b F');
  });

  test('damaged lists are ignored', () => {
    localStorage.setItem('cc_hidden_panels_list', '{"a":1}');
    expect(panels.readHiddenHomePanels()).toEqual([]);
    localStorage.setItem('cc_hidden_panels_list', '[null, 3, "", "Novinky"]');
    expect(panels.readHiddenHomePanels()).toEqual(['Novinky']);
  });

  test('switching the feature off closes the edit mode', () => {
    renderHomepage();
    const csfd = new Csfd(document.body);
    csfd.initHomePanels();
    layout.openHomeEdit();
    expect(layout.isEditingHome()).toBe(true);
    localStorage.setItem('cc_hide_home_panels', 'false');
    csfd._syncVisibility();
    expect(layout.isEditingHome()).toBe(false);
    expect(document.querySelector('.cc-home-cover, .cc-home-edit-bar, [inert]')).toBeNull();
  });

  test('the edit mode lists hidden panels in the bar, undo brings them back', () => {
    renderHomepage();
    const csfd = new Csfd(document.body);
    csfd.initHomePanels();
    const sync = () => {
      csfd._syncVisibility();
    };
    const first = document.querySelector('.column');

    layout.openHomeEdit();
    sync();
    first.querySelector('.cc-home-toggle').click();
    sync();
    expect(first.style.display).toBe('none');
    expect(document.querySelector('.cc-home-cards .cc-home-card-header').textContent.trim()).toBe('A');

    document.querySelector('[data-cc-home-undo]').click();
    sync();
    expect(first.style.display).toBe('');
    expect(document.querySelector('.cc-home-drawer').hidden).toBe(true);

    layout.closeHomeEdit();
    expect(document.querySelector('.cc-home-cover, .cc-home-edit-bar')).toBeNull();
  });
});
