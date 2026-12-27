const path = require('path');
const { pathToFileURL } = require('url');

let mod;

beforeAll(async () => {
  mod = await import(pathToFileURL(path.resolve(__dirname, '../src/storage-usage.js')).href);
});

beforeEach(() => localStorage.clear());
afterEach(() => jest.restoreAllMocks());

test('formats sizes', () => {
  expect([512, 12288, 3565158].map(mod.formatStorageSize)).toEqual(['512 B', '12 kB', '3,4 MB']);
});

test('splits usage into total, other ČSFD data and hover cache, and leaves no probe behind', () => {
  localStorage.setItem('cc_a', '1234');
  localStorage.setItem('cc_hover_cache_v1_x', '1');
  localStorage.setItem('csfd', '123456');
  const managed = ['cc_a', 'cc_hover_cache_v1_x'].map((key) => ({ key, value: localStorage.getItem(key) }));

  expect(mod.getStorageUsage(managed)).toEqual({ total: 38, other: 10, hoverCache: 20, full: false });
  expect(localStorage.length).toBe(3);
  expect(mod.buildStorageUsageHtml(mod.getStorageUsage(managed))).not.toContain('plné');
});

test('reports a full storage and blames the hover cache only when it is big', () => {
  jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError');
  });
  const usage = mod.getStorageUsage([]);

  expect(usage.full).toBe(true);
  expect(mod.buildStorageUsageHtml({ ...usage, total: 100, hoverCache: 90 })).toContain('Smažte cache náhledů');
  expect(mod.buildStorageUsageHtml({ ...usage, total: 100, hoverCache: 5 })).not.toContain('Smažte cache náhledů');
});
