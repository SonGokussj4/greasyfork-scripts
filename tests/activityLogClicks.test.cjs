const path = require('path');
const { pathToFileURL } = require('url');

let log;
let clicks;

beforeAll(async () => {
  log = await import(pathToFileURL(path.resolve(__dirname, '../src/activity-log.js')).href);
  clicks = await import(pathToFileURL(path.resolve(__dirname, '../src/activity-log-clicks.js')).href);
  clicks.installClickLogging(document);
});

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = `
    <li class="cc-menu-item">
      <button id="cc-load-ratings-btn" class="cc-button"><span>Načíst hodnocení</span><span class="cc-ratings-check-alert" hidden>!</span></button>
      <label class="cc-switch"><input type="checkbox" id="cc-creator-one-line"><span class="cc-switch-bg"></span></label>
      <div class="cc-info-icon" aria-label="Nápověda k filmografii"></div>
      <span id="cc-badge-red"><a href="#warn">!</a></span>
    </li>
    <div class="my-rating"><span class="stars-rating">
      <a class="star star-60" data-rating="60" href="#x"></a><a class="star star-0" data-rating="0" href="#y"></a>
    </span><a href="#z" class="delete-rating">smazat hodnocení</a></div>
    <a id="csfd-link" href="/film/1-x/">ČSFD link</a>`;
});

const messages = () => log.getActivityLog().map((e) => `${e.area}: ${e.msg}`);

test('logs clicks on CC buttons and info icons', () => {
  document.querySelector('#cc-load-ratings-btn span').click();
  document.querySelector('.cc-info-icon').click();
  document.querySelector('#cc-badge-red a').click();
  expect(messages()).toEqual([
    'click: Clicked "Načíst hodnocení" #cc-load-ratings-btn',
    'click: Clicked "Nápověda k filmografii" .cc-info-icon',
    'click: Clicked "!" in #cc-badge-red',
  ]);
});

test('logs ČSFD rating stars and delete, ignores other page links and CC checkboxes', () => {
  window.history.pushState({}, '', '/film/410649/recenze/');
  document.querySelector('a.star-60').click();
  document.querySelector('a.star-0').click();
  document.querySelector('a.delete-rating').click();
  document.querySelector('#csfd-link').click();
  document.querySelector('.cc-switch-bg').click();
  window.history.pushState({}, '', '/');

  expect(messages()).toEqual([
    'click: Clicked rating stars: 3* on /film/410649/recenze/',
    'click: Clicked rating stars: odpad on /film/410649/recenze/',
    'click: Clicked "delete rating" on /film/410649/recenze/',
  ]);
});
