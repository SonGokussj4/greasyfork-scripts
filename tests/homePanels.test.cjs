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

  beforeAll(async () => {
    const load = (file) => import(pathToFileURL(path.resolve(__dirname, `../src/${file}`)).href);
    layout = await load('home-layout.js');
    panels = await load('home-panels.js');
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
    expect(layout.mergeOrder(['C', 'A'], ['A', 'B', 'C', 'D'])).toEqual(['C', 'D', 'A', 'B']);
    expect(layout.mergeOrder(['B'], ['A', 'B'])).toEqual(['A', 'B']);
  });

  test('an untouched page keeps the layout of ČSFD', () => {
    renderHomepage();
    layout.applyHomeLayout();
    expect(document.querySelector('.main-homepage').classList.contains('cc-home-grid')).toBe(false);
  });

  test('a moved panel stays moved, an ad follows its neighbour, moving it back clears the order', () => {
    renderHomepage();
    layout.moveHomePanel('D', 'A', false);
    expect(order()).toBe('D A B ad C');

    renderHomepage();
    layout.applyHomeLayout();
    expect(order()).toBe('D A B ad C');
    expect(document.querySelector('.main-homepage').classList.contains('cc-home-grid')).toBe(true);

    layout.moveHomePanel('D', 'C', true);
    expect(layout.readHomeOrder()).toEqual([]);
  });

  test('the order remembers a panel that is not on the page today', () => {
    localStorage.setItem('cc_home_panels_order', JSON.stringify(['B', 'Vánoce', 'A', 'C', 'D']));
    renderHomepage();
    layout.moveHomePanel('D', 'C', false);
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
    csfd.updateCachedLists();
    csfd._syncVisibility();
    expect(sections.map((el) => el.style.display)).toEqual(['none', '']);
  });

  test('the edit mode shows hidden panels greyed out and hides them again at the end', () => {
    localStorage.setItem('cc_hidden_panels_list', JSON.stringify(['A']));
    renderHomepage();
    const csfd = new Csfd(document.body);
    csfd.initHomePanels();
    const first = document.querySelector('.column');
    expect(first.style.display).toBe('none');

    layout.openHomeEdit();
    csfd._syncVisibility();
    expect(first.style.display).toBe('');
    expect(first.classList.contains('cc-home-off')).toBe(true);
    expect(first.querySelector('.cc-home-toggle').textContent).toContain('vrátit');

    layout.closeHomeEdit();
    csfd._syncVisibility();
    expect(first.style.display).toBe('none');
    expect(document.querySelector('.cc-home-cover')).toBeNull();
  });
});
