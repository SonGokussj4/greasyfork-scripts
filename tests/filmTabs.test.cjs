const path = require('path');
const { pathToFileURL } = require('url');

let tabs;

beforeAll(async () => {
  tabs = await import(pathToFileURL(path.resolve(__dirname, '../src/film-tabs.js')).href);
});

const tabBar = (segments) => `
  <div id="film-tabs"><nav class="tab-nav"><ul class="tab-nav-list">
    ${segments.map((s) => `<li class="tab-nav-item"><a class="tab-link" href="/film/1-x/${s}/">${s}</a></li>`).join('')}
  </ul></nav></div>`;

beforeEach(() => {
  localStorage.clear();
  document.body.className = '';
  document.getElementById('cc-film-tabs-style')?.remove();
  document.body.innerHTML = tabBar(['prehled', 'recenze', 'hraji', 'filmoteka', 'diskuze']);
});

const hiddenSegments = () =>
  [...document.querySelectorAll('#film-tabs .tab-nav-item')]
    .filter((li) => getComputedStyle(li).display === 'none')
    .map((li) => li.textContent.trim());

test('settings: one switch per tab, all off by default', () => {
  const items = tabs.getFilmTabSettingsItems();
  expect(items.map((i) => i.label)).toContain('Filmotéka');
  expect(items.every((i) => i.defaultValue === false && i.eventName === tabs.FILM_TABS_UPDATED_EVENT)).toBe(true);
});

test('CSS matches the tab by its csfd.cz and csfd.sk path', () => {
  const css = tabs.buildFilmTabsCss();
  expect(css).toContain('body.cc-hide-film-tab-cast #film-tabs > .tab-nav .tab-nav-item:has(> a.tab-link[href$="/hraji/"], > a.tab-link[href$="/hraju/"])');
  expect(css).toContain('a.tab-link[href$="/diskusie/"]');
});

test('hides only the chosen tabs, and only while the group is on', () => {
  localStorage.setItem('cc_film_tab_hide_cast', 'true');
  localStorage.setItem('cc_film_tab_hide_awards', 'true');

  expect(tabs.applyFilmTabsVisibility()).toEqual([]);
  expect(hiddenSegments()).toEqual([]);

  localStorage.setItem('cc_film_tabs_hide', 'true');
  expect(tabs.applyFilmTabsVisibility()).toEqual(['cast', 'awards']);
  expect(document.body.classList.contains('cc-hide-film-tab-cast')).toBe(true);

  localStorage.setItem('cc_film_tabs_hide', 'false');
  tabs.applyFilmTabsVisibility();
  expect(document.body.classList.contains('cc-hide-film-tab-cast')).toBe(false);
});
