const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const load = (file) => import(pathToFileURL(path.resolve(__dirname, `../src/${file}`)).href);
const rect = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });

let help;
let images;
let config;
beforeAll(async () => {
  help = await load('settings-help.js');
  images = (await load('help-images.js')).HELP_IMAGES;
  config = (await load('settings-config.js')).MENU_CONFIG;
});

const getHelpItems = () =>
  config.flatMap(({ items }) => items.flatMap((item) => [item, ...(item.childrenItems || [])])).filter((item) => item.help);

test('every setting with help has its pictures in the repository', () => {
  const ids = getHelpItems().map(({ id }) => id);
  expect(ids.length).toBeGreaterThan(20);
  expect(Object.keys(images).sort()).toEqual([...ids].sort());
  for (const id of ids) {
    const files = images[id].off ? [id, `${id}-off`] : [id];
    files.forEach((file) => expect(fs.existsSync(path.resolve(__dirname, `../images/help/${file}.webp`))).toBe(true));
  }
});

test('the card stands left of the menu, right of it, or under the icon on a phone', () => {
  const card = rect(0, 0, 440, 400);
  const at = (menu, icon, viewport) => help.getHelpCardPosition({ menu, icon, card, viewport });
  expect(at(rect(900, 0, 390, 700), rect(1250, 300, 14, 14), { width: 1300, height: 800 }).left).toBe(452);
  expect(at(rect(10, 0, 390, 700), rect(350, 300, 14, 14), { width: 1300, height: 800 }).left).toBe(408);
  const phone = at(rect(8, 0, 374, 700), rect(350, 200, 14, 14), { width: 460, height: 760 });
  expect(phone.top).toBe(222);
  const low = at(rect(8, 0, 374, 700), rect(350, 600, 14, 14), { width: 460, height: 760 });
  expect(low.top + 400).toBeLessThanOrEqual(752);
});

test('hovering the icon shows the card with both pictures, leaving it hides the card', () => {
  const item = getHelpItems().find(({ id }) => id === 'cc-show-ratings');
  document.body.innerHTML = `<div id="menu"><div class="cc-setting-row">${help.buildHelpIconHtml(item)}</div></div>`;
  const menu = document.querySelector('#menu');
  // settings.js does this, so that hovering the menu does not open ČSFD's dropdowns
  menu.addEventListener('mouseover', (event) => event.stopPropagation(), true);
  help.initializeMenuHelp(menu, config);

  const icon = menu.querySelector('.cc-info-icon');
  const card = document.querySelector('.cc-help-card');
  icon.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
  expect(card.hidden).toBe(false);
  expect(card.textContent).toContain(item.help);
  expect([...card.querySelectorAll('figcaption')].map((el) => el.textContent)).toEqual(['Vypnuto', 'Zapnuto']);

  // A picture that is on no branch leaves only the text
  const image = card.querySelector('img');
  for (let i = 0; i < 3; i += 1) image.dispatchEvent(new Event('error'));
  expect(image.closest('figure').hidden).toBe(true);

  icon.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
  expect(card.hidden).toBe(true);
  icon.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  expect(card.hidden).toBe(false);
});
