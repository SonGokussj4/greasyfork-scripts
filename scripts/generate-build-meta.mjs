import { execFileSync, execSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, relative, resolve } from 'node:path';

const repoRoot = process.cwd();
const changelogPath = resolve(repoRoot, 'CHANGELOG.md');
const outputPath = resolve(repoRoot, 'src', 'generated-build-meta.js');
const GITHUB_RAW_BASE = 'https://raw.githubusercontent.com/SonGokussj4/greasyfork-scripts/refs/heads';
const PRIMARY_BRANCH_NAME = 'master';
const DEVELOPMENT_BRANCH_NAME = 'dev';
const DEFAULT_CHANGELOG_BRANCH = DEVELOPMENT_BRANCH_NAME;
// Collect relative markdown resources referenced from the bundled changelog so
// dev builds can render unpublished local assets without depending on GitHub.
const CHANGELOG_ASSET_URL_REGEX = /!??\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
const MIME_TYPES = {
  '.avif': 'image/avif',
  '.css': 'text/css;charset=utf-8',
  '.gif': 'image/gif',
  '.htm': 'text/html;charset=utf-8',
  '.html': 'text/html;charset=utf-8',
  '.jpeg': 'image/jpeg',
  '.js': 'text/javascript;charset=utf-8',
  '.json': 'application/json;charset=utf-8',
  '.jpg': 'image/jpeg',
  '.md': 'text/markdown;charset=utf-8',
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain;charset=utf-8',
  '.webp': 'image/webp',
};

function getCurrentBranchName() {
  try {
    return execSync('git rev-parse --abbrev-ref HEAD', {
      cwd: repoRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
}

function shouldPreferBundledChangelog(branchName) {
  return Boolean(branchName) && branchName !== PRIMARY_BRANCH_NAME;
}

function getStableChangelogBranchName(branchName) {
  const normalizedBranchName = String(branchName || '').trim();
  if (normalizedBranchName === PRIMARY_BRANCH_NAME || normalizedBranchName === DEVELOPMENT_BRANCH_NAME) {
    return normalizedBranchName;
  }

  return DEFAULT_CHANGELOG_BRANCH;
}

function encodeBranchName(branchName) {
  return String(branchName || '')
    .split('/')
    .map((part) => encodeURIComponent(part))
    .join('/');
}

function getBundledChangelogBaseUrl(branchName) {
  const normalizedBranchName = String(branchName || '').trim() || 'master';
  return `${GITHUB_RAW_BASE}/${encodeBranchName(normalizedBranchName)}/`;
}

function normalizeMarkdownAssetPath(assetPath) {
  return String(assetPath || '')
    .trim()
    .replace(/\\/g, '/');
}

function isRelativeMarkdownAssetPath(assetPath) {
  const normalized = normalizeMarkdownAssetPath(assetPath);
  if (!normalized || normalized.startsWith('#') || normalized.startsWith('/')) {
    return false;
  }

  return !/^(?:[a-z][a-z\d+.-]*:)?\/\//i.test(normalized) && !/^[a-z][a-z\d+.-]*:/i.test(normalized);
}

function isInsideRepoRoot(filePath) {
  const relPath = relative(repoRoot, filePath);
  return relPath && !relPath.startsWith('..') && !relPath.includes(':');
}

function getMimeType(filePath) {
  return MIME_TYPES[extname(filePath).toLowerCase()] || 'application/octet-stream';
}

function encodeFileAsDataUrl(filePath) {
  const mimeType = getMimeType(filePath);
  const fileContent = readFileSync(filePath);
  return `data:${mimeType};base64,${fileContent.toString('base64')}`;
}

/** Images already on GitHub load from there; embedding them would double the script's size. */
function isOnGithub(assetPath) {
  const ref = `origin/${changelogBranchName}`;
  try {
    execFileSync('git', ['rev-parse', '--verify', '--quiet', ref], { cwd: repoRoot, stdio: 'ignore' });
  } catch {
    return true; // No remote branch to compare with (e.g. a shallow clone).
  }
  try {
    execFileSync('git', ['cat-file', '-e', `${ref}:${assetPath}`], { cwd: repoRoot, stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function collectBundledChangelogAssets(markdown) {
  const assetMap = {};

  for (const match of String(markdown || '').matchAll(CHANGELOG_ASSET_URL_REGEX)) {
    const assetPath = normalizeMarkdownAssetPath(match[1]);
    if (!isRelativeMarkdownAssetPath(assetPath) || assetMap[assetPath]) {
      continue;
    }

    const resolvedAssetPath = resolve(repoRoot, assetPath);
    if (!isInsideRepoRoot(resolvedAssetPath) || !existsSync(resolvedAssetPath) || isOnGithub(assetPath)) {
      continue;
    }

    assetMap[assetPath] = encodeFileAsDataUrl(resolvedAssetPath);
  }

  return assetMap;
}

const changelogMarkdown = readFileSync(changelogPath, 'utf8');
const currentBranchName = getCurrentBranchName();
const changelogBranchName = getStableChangelogBranchName(currentBranchName);
const bundledChangelogBaseUrl = getBundledChangelogBaseUrl(changelogBranchName);
const bundledChangelogAssetMap = shouldPreferBundledChangelog(currentBranchName)
  ? collectBundledChangelogAssets(changelogMarkdown)
  : {};

const fileContent = `export const BUILD_BRANCH_NAME = ${JSON.stringify(changelogBranchName)};
export const BUILD_CHANGELOG_BASE_URL = ${JSON.stringify(bundledChangelogBaseUrl)};
export const BUILD_CHANGELOG_MARKDOWN = ${JSON.stringify(changelogMarkdown)};
export const BUILD_CHANGELOG_ASSET_MAP = ${JSON.stringify(bundledChangelogAssetMap)};
export const BUILD_PREFERS_BUNDLED_CHANGELOG = ${shouldPreferBundledChangelog(currentBranchName)};
`;

let existingFileContent = '';

try {
  existingFileContent = readFileSync(outputPath, 'utf8');
} catch {
  existingFileContent = '';
}

if (existingFileContent !== fileContent) {
  writeFileSync(outputPath, fileContent, 'utf8');
}
