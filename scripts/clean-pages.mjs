/**
 * Turns downloaded ČSFD pages into pages that can be committed to the public repository:
 * no scripts, ads, session tokens, private messages, notifications or unsent texts.
 *
 *   node scripts/clean-pages.mjs <folder or file> <target folder>
 *
 * File names are kept, so the git diff of the next run shows what ČSFD changed. The stylesheet is
 * saved next to the pages as styles.min.css, so they can be opened in a browser.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const STYLESHEET = 'link[rel~="stylesheet"][href*="styles.min.css"]';
// The header drop-downs: messages with their text, notifications of favourite users, the watch list.
const PRIVATE_LISTS = '.dropdown-content.messages, .dropdown-content.notifications, .dropdown-content.wantsee';
// Reviews of favourite users and soul mates on the homepage: whose they are is the user's business.
const PRIVATE_BOX_LINK = '[class*="box-header"] a[href*="/soukrome/"], [class*="box-header"] a[href*="/sukromne/"]';
const URL_ATTRIBUTE = /^(?:href|src|action|formaction)$|^data-.*(?:src|url|href|link)$/;

/** ČSFD signs links and forms: "#secureHandle-…", "?do=…", "?_token_=…", "?…-token=…". */
function cleanUrl(value) {
  if (/^(?:#|[^#]*#)secureHandle/.test(value)) return '#secureHandle';
  if (/^\.\/.*_files\//.test(value)) return ''; // Pages saved from the browser with "Save as".
  const [address, hash] = value.replace(/^\/\//, 'https://').split('#');
  const [base, query] = address.split('?');
  const params = (query || '').split('&').filter((param) => param && !/^(?:(?:[^=]*-)?do|[^=]*(?:token|_sec|_fid|hash)[^=]*)=/i.test(param));
  return base + (params.length ? `?${params.join('&')}` : '') + (hash === undefined ? '' : `#${hash}`);
}

/** @returns {{ html: string, stylesheet: string }} */
export function cleanPage(source) {
  const dom = new JSDOM(source);
  const { document, NodeFilter } = dom.window;

  document
    .querySelectorAll('script, noscript, iframe, object, embed, template, link[rel*="pre"], meta[name*="csrf" i], ins.adsbygoogle')
    .forEach((element) => element.remove());
  const comments = document.createTreeWalker(document, NodeFilter.SHOW_COMMENT);
  const found = [];
  while (comments.nextNode()) found.push(comments.currentNode);
  found.forEach((comment) => comment.remove());

  document.querySelectorAll(PRIVATE_LISTS).forEach((list) => list.replaceChildren());
  document.querySelectorAll('a[href*="highlight-message"]').forEach((link) => (link.closest('li, article') || link).remove());
  document.querySelectorAll(PRIVATE_BOX_LINK).forEach((link) => {
    link.closest('section')?.querySelector('[class*="box-content"]')?.replaceChildren();
  });
  document.querySelectorAll('.box--personal-note .box-content').forEach((note) => note.replaceChildren());
  document.querySelectorAll('textarea').forEach((textarea) => (textarea.textContent = ''));
  document.querySelectorAll('input[type="hidden"], input[type="password"], input[type="email"]').forEach((input) => {
    if (input.hasAttribute('value')) input.setAttribute('value', '');
  });

  const stylesheet = document.querySelector(STYLESHEET);
  const stylesheetUrl = stylesheet?.getAttribute('href').replace(/^\/\//, 'https://') || '';
  stylesheet?.setAttribute('href', 'styles.min.css');

  for (const element of document.querySelectorAll('*')) {
    for (const { name, value } of [...element.attributes]) {
      if (/^on/i.test(name) || name === 'nonce' || name === 'srcdoc' || /token/i.test(name)) element.removeAttribute(name);
      else if (element !== stylesheet && URL_ATTRIBUTE.test(name)) element.setAttribute(name, cleanUrl(value));
    }
  }

  const html = dom
    .serialize()
    .replace(/[\w.+-]+@[\w-]+\.[a-z]{2,}(?!\w)/gi, 'user@example.com')
    .replace(/(_token_=)[^"'&\s\\]+/g, '$1')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{2,}/g, '\n');
  return { html: `${html.trim()}\n`, stylesheet: stylesheetUrl };
}

async function main([source, target]) {
  if (!source || !target) throw new Error('Usage: node scripts/clean-pages.mjs <folder or file> <target folder>');
  const files = fs.statSync(source).isDirectory()
    ? fs.readdirSync(source).filter((file) => file.endsWith('.html')).map((file) => path.join(source, file))
    : [source];
  if (files.length === 0) throw new Error(`No pages in ${source}`);

  fs.mkdirSync(target, { recursive: true });
  let stylesheetUrl = '';
  for (const file of files) {
    const { html, stylesheet } = cleanPage(fs.readFileSync(file, 'utf8'));
    // An error or a bot check page has no ČSFD stylesheet and must not replace a good page.
    if (!stylesheet) {
      console.warn(`  skipped ${path.basename(file)}: not a ČSFD page`);
      continue;
    }
    stylesheetUrl = stylesheet;
    fs.writeFileSync(path.join(target, path.basename(file)), html);
    console.log(`  ${path.basename(file)} (${Math.round(html.length / 1024)} kB)`);
  }

  if (!/^https:/.test(stylesheetUrl)) return;
  try {
    const response = await fetch(stylesheetUrl);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    fs.writeFileSync(path.join(target, 'styles.min.css'), await response.text());
  } catch (error) {
    console.warn(`  stylesheet not saved (${error.message}): ${stylesheetUrl}`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
