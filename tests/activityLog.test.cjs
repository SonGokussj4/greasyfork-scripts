const path = require('path');
const { pathToFileURL } = require('url');

let log;
let modal;

beforeAll(async () => {
  log = await import(pathToFileURL(path.resolve(__dirname, '../src/activity-log.js')).href);
  modal = await import(pathToFileURL(path.resolve(__dirname, '../src/activity-log-modal.js')).href);
});

beforeEach(() => {
  localStorage.clear();
});

describe('activity log', () => {
  test('records entries in order and keeps only the newest ones', () => {
    for (let i = 0; i < log.ACTIVITY_LOG_MAX_ENTRIES + 5; i += 1) log.logActivity('test', `entry ${i}`);
    const entries = log.getActivityLog();
    expect(entries).toHaveLength(log.ACTIVITY_LOG_MAX_ENTRIES);
    expect(entries[0].msg).toBe('entry 5');
    expect(entries.at(-1).msg).toBe(`entry ${log.ACTIVITY_LOG_MAX_ENTRIES + 4}`);
  });

  test('truncates long messages and survives corrupt storage', () => {
    log.logActivity('test', 'word '.repeat(200));
    expect(log.getActivityLog()[0].msg).toHaveLength(300);

    localStorage.setItem('cc_activity_log_v1', '{broken');
    expect(log.getActivityLog()).toEqual([]);
    expect(() => log.logActivity('test', 'still works')).not.toThrow();
  });

  test('clear empties the log and text export has one line per entry', () => {
    log.logActivity('ratings', 'started');
    log.logActivity('sync', 'failed', 'error');
    const text = log.formatActivityLogText();
    expect(text.split('\n')).toHaveLength(2);
    expect(text).toContain('ERROR [sync] failed');

    log.clearActivityLog();
    expect(log.getActivityLog()).toEqual([]);
  });

  test('console capture mirrors only [CC-tagged warnings and errors', () => {
    const origWarn = console.warn;
    const origError = console.error;
    console.warn = jest.fn();
    console.error = jest.fn();
    try {
      log.resetConsoleCaptureForTests();
      log.installConsoleCapture();
      console.error('[CC] Ratings loader failed:', new Error('boom'));
      console.log('unrelated');
      console.error('☁️ [CC Sync] Failed:', new Error('sync boom'));
      console.warn('some unrelated warning');
      const entries = log.getActivityLog();
      expect(entries).toHaveLength(2);
      expect(entries[0]).toMatchObject({ level: 'error', area: 'console' });
      expect(entries[0].msg).toContain('boom');
      expect(entries[1].msg).toContain('sync boom');
    } finally {
      console.warn = origWarn;
      console.error = origError;
    }
  });
});

describe('activity log privacy and noise', () => {
  test('strips urls and token-like strings', () => {
    log.logActivity('sync', 'failed at https://x.supabase.co/rest/v1/t?key=abc with sbp_1234567890abcdefghijklmnop');
    const msg = log.getActivityLog()[0].msg;
    expect(msg).not.toContain('supabase');
    expect(msg).not.toContain('sbp_1234567890');
    expect(msg).toContain('[url]');
  });

  test('keeps long setting names readable', () => {
    log.logActivity('settings', 'cc_show_ratings_in_foreign_reviews on');
    expect(log.getActivityLog()[0].msg).toBe('cc_show_ratings_in_foreign_reviews on');
  });

  test('collapses immediate repeats of the same message', () => {
    log.logActivity('hover', 'blocked', 'warn');
    log.logActivity('hover', 'blocked', 'warn');
    log.logActivity('hover', 'other', 'warn');
    expect(log.getActivityLog()).toHaveLength(2);
  });
});

describe('activity log modal', () => {
  test('uses Czech plural forms for the entry count', () => {
    expect(modal.describeEntryCount(1)).toBe('1 záznam');
    expect(modal.describeEntryCount(3)).toBe('3 záznamy');
    expect(modal.describeEntryCount(7)).toBe('7 záznamů');
  });

  test('renders newest first and escapes HTML', () => {
    const html = modal.renderActivityLogHtml([
      { t: 1, level: 'info', area: 'a', msg: 'first' },
      { t: 2, level: 'error', area: 'b', msg: '<img src=x onerror=alert(1)>' },
    ]);
    expect(html.indexOf('&lt;img')).toBeLessThan(html.indexOf('first'));
    expect(html).not.toContain('<img');
  });

  test('empty log shows a hint; clear button reopens an empty modal', () => {
    log.logActivity('x', 'one');
    const opened = [];
    const openInfoModal = ({ html }) => {
      document.body.innerHTML = html;
      opened.push(html);
      return document.body;
    };
    modal.openActivityLogModal(openInfoModal);
    document.querySelector('[data-cc-log-clear]').click();
    expect(opened).toHaveLength(2);
    expect(opened[1]).toContain('Zatím nic nezaznamenáno');
  });
});

describe('levels, DEV mode and privacy', () => {
  test('debug entries are kept only while DEV mode is on', () => {
    log.logActivity('feature', 'stars: OK', 'debug');
    expect(log.getActivityLog()).toHaveLength(0);

    localStorage.setItem('cc_dev_mode', 'true');
    log.logActivity('feature', 'stars: OK', 'debug');
    expect(log.getActivityLog()).toEqual([expect.objectContaining({ level: 'debug', msg: 'stars: OK' })]);
  });

  test('keeps 2000 entries', () => {
    expect(log.ACTIVITY_LOG_MAX_ENTRIES).toBe(2000);
  });

  test('ČSFD links keep their path, other links and user names are hidden', () => {
    expect(log.sanitizeMessage('Preview loaded: film https://www.csfd.cz/film/410649/prehled/?x=1')).toBe(
      'Preview loaded: film /film/410649/prehled/',
    );
    expect(log.sanitizeMessage('foreign profile /uzivatel/78145-songokussj/hodnoceni/')).toBe(
      'foreign profile /uzivatel/[uživatel]/hodnoceni/',
    );
    expect(log.sanitizeMessage('https://www.csfd.sk/uzivatel/1-me/prehlad/')).toBe('/uzivatel/[uživatel]/prehlad/');
    expect(log.sanitizeMessage('see https://youtube.com/watch?v=1')).toBe('see [url]');
    expect(log.sanitizeMessage('https://www.csfd.cz/tvurce/167335-fernando-saunders/prehled/')).toBe(
      '/tvurce/167335-fernando-saunders/prehled/',
    );
  });
});

describe('runLogged', () => {
  test('logs OK at debug level (DEV) with a note, and returns the result', async () => {
    localStorage.setItem('cc_dev_mode', 'true');
    const result = await log.runLogged('feature', 'stars', async () => 42, (value) => `${value} links`);
    expect(result).toBe(42);
    expect(log.getActivityLog()[0]).toMatchObject({ level: 'debug', area: 'feature' });
    expect(log.getActivityLog()[0].msg).toMatch(/^stars: OK \(42 links\) \d+ ms$/);
  });

  test('logs a failure as error even without DEV and does not rethrow', async () => {
    const origError = console.error;
    console.error = jest.fn();
    try {
      const result = await log.runLogged('feature', 'link icons', () => {
        throw new Error('boom');
      });
      expect(result).toBeUndefined();
      expect(log.getActivityLog()).toEqual([
        expect.objectContaining({ level: 'error', area: 'feature', msg: 'link icons failed: boom' }),
      ]);
    } finally {
      console.error = origError;
    }
  });
});

describe('uncaught errors', () => {
  test('only errors from CC are logged', () => {
    const own = new Error('own');
    own.stack = 'Error: own\n    at addStars (userscript.html?name=CSFD-Compare.user.js:10:5)';
    const page = new Error('page');
    page.stack = 'Error: page\n    at main (https://static.pmgstatic.com/app.js:1:1)';

    expect(log.isOwnError(own)).toBe(true);
    expect(log.isOwnError(page)).toBe(false);
    expect(log.isOwnError('x', 'chrome-extension://abc/userscript.html')).toBe(true);
  });

  test('error capture logs own uncaught errors and rejections', () => {
    log.resetConsoleCaptureForTests();
    const target = new EventTarget();
    log.installErrorCapture(target);

    const own = new Error('kaboom');
    own.stack = 'Error: kaboom\n    at x (csfd-compare.user.js:1:1)';
    const errorEvent = new Event('error');
    Object.assign(errorEvent, { error: own, filename: '' });
    target.dispatchEvent(errorEvent);

    const foreign = new Event('error');
    Object.assign(foreign, { error: new Error('not ours'), filename: 'https://static.pmgstatic.com/app.js' });
    target.dispatchEvent(foreign);

    const rejection = new Event('unhandledrejection');
    Object.assign(rejection, { reason: own });
    target.dispatchEvent(rejection);

    expect(log.getActivityLog().map((e) => e.msg)).toEqual([
      'Uncaught error: kaboom',
      'Unhandled promise rejection: kaboom',
    ]);
  });
});

describe('setting changes', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test('logs before → after and stays quiet when the value sticks', () => {
    localStorage.setItem('cc_creator_one_line', 'true');
    log.logSettingChange({ name: 'Filmografie', storageKey: 'cc_creator_one_line', before: 'false', after: true });
    jest.advanceTimersByTime(2500);
    expect(log.getActivityLog().map((e) => [e.level, e.msg])).toEqual([['info', 'Filmografie: false → true']]);
  });

  test('warns when the value is changed back, or the switch disagrees with storage', () => {
    localStorage.setItem('cc_creator_one_line', 'true');
    log.logSettingChange({ name: 'Filmografie', storageKey: 'cc_creator_one_line', before: 'false', after: true });
    localStorage.setItem('cc_creator_one_line', 'false');
    jest.advanceTimersByTime(2500);

    localStorage.setItem('cc_x', 'true');
    const element = { checked: false };
    log.logSettingChange({ name: 'X', storageKey: 'cc_x', before: 'false', after: true, element });
    jest.advanceTimersByTime(2500);

    const warnings = log.getActivityLog().filter((e) => e.level === 'warn').map((e) => e.msg);
    expect(warnings).toEqual([
      'Filmografie: changed back to false within 2 s',
      'X: saved true but the switch shows false',
    ]);
  });

  test('a quick second change of the same setting is not reported as "changed back"', () => {
    localStorage.setItem('cc_dev_mode', 'true');
    log.logSettingChange({ name: 'DEV mode', storageKey: 'cc_dev_mode', before: false, after: true });
    jest.advanceTimersByTime(500);
    localStorage.setItem('cc_dev_mode', 'false');
    log.logSettingChange({ name: 'DEV mode', storageKey: 'cc_dev_mode', before: true, after: false });
    jest.advanceTimersByTime(2500);
    expect(log.getActivityLog().filter((e) => e.level !== 'info')).toEqual([]);
  });

  test('logs an error when the value was not saved at all', () => {
    log.logSettingChange({ name: 'Y', storageKey: 'cc_y', before: 'false', after: true });
    expect(log.getActivityLog().at(-1)).toMatchObject({ level: 'error', msg: 'Y: not saved (storage has null)' });
  });
});

describe('copy header and modal filters', () => {
  test('header names the version, site, browser and script manager', () => {
    const header = log.getActivityLogHeader({ loggedIn: true });
    expect(header).toMatch(/^CSFD-Compare \d+\.\d+\.\d+ · .+, přihlášen\n.+ · .+ · DEV vypnutý$/);
    expect(log.describeBrowser('Mozilla/5.0 ... Chrome/131.0.0.0 Safari/537.36')).toBe('Chrome 131');
    expect(log.describeBrowser('Mozilla/5.0 ... Gecko/20100101 Firefox/133.0')).toBe('Firefox 133');
    expect(log.formatActivityLogText([{ t: 0, level: 'info', area: 'a', msg: 'm' }], { header: 'H' })).toMatch(
      /^H\n\n.* INFO  \[a\] m$/,
    );
  });

  test('filters by minimum level and area', () => {
    const entries = [
      { t: 1, level: 'debug', area: 'feature', msg: 'd' },
      { t: 2, level: 'info', area: 'click', msg: 'i' },
      { t: 3, level: 'warn', area: 'hover', msg: 'w' },
      { t: 4, level: 'error', area: 'feature', msg: 'e' },
    ];
    const msgs = (filter) => modal.filterActivityLog(entries, filter).map((e) => e.msg);
    expect(msgs({ minLevel: 'debug' })).toEqual(['d', 'i', 'w', 'e']);
    expect(msgs({ minLevel: 'warn' })).toEqual(['w', 'e']);
    expect(msgs({ minLevel: 'debug', area: 'feature' })).toEqual(['d', 'e']);
  });
});
