// Rollup plugins
import css from 'rollup-plugin-css-only';
import postcss from 'rollup-plugin-postcss';
import commonjs from '@rollup/plugin-commonjs';
import { string } from 'rollup-plugin-string';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import { basename } from 'node:path';

// PostCSS plugins
import simplevars from 'postcss-simple-vars';
import nested from 'postcss-nested';
import cssnext from 'postcss-cssnext';
import cssnano from 'cssnano';

function buildUserscriptBanner() {
  return `// ==UserScript==
// @name         ČSFD Compare V2
// @version      ${readScriptVersion()}
// @namespace    csfd.cz
// @description  Show your own ratings on other users ratings list
// @author       Jan Verner <SonGokussj4@centrum.cz>
// @license      GNU GPLv3
// @icon         http://img.csfd.cz/assets/b1733/images/apple_touch_icon.png
// @include      *csfd.cz/*
// @include      *csfd.sk/*
// @require      https://greasyfork.org/scripts/449554-csfd-compare-utils/code/csfd-compare-utils.js?version=1100309
// @grant        GM_addStyle
// @grant        GM_xmlhttpRequest
// @grant        GM.xmlHttpRequest
// @connect      myanimelist.net
// @connect      www.myanimelist.net
// @connect      anidb.net
// @connect      cdn-eu.anidb.net
// @run-at       document-start
// ==/UserScript==`;
}

function readScriptVersion() {
  const packageJson = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
  return packageJson.version || '0.0.0';
}

function injectScriptVersion() {
  const token = '__CC_VERSION__';
  const versionValuePattern = /(id=\\?"cc-version-value\\?"[^>]*>)v[^<"]*(<\\?\/[^>]+>)/g;
  const metadataVersionPattern = /(^\/\/\s*@version\s+).*/m;
  const packageJsonPath = new URL('./package.json', import.meta.url);
  const packageJsonFsPath = fileURLToPath(packageJsonPath);

  function applyVersion(content, version) {
    let nextContent = content;

    if (nextContent.includes(token)) {
      nextContent = nextContent.replaceAll(token, version);
    }

    nextContent = nextContent.replace(versionValuePattern, `$1v${version}$2`);
    nextContent = nextContent.replace(metadataVersionPattern, `$1${version}`);
    return nextContent;
  }

  return {
    name: 'inject-script-version',
    buildStart() {
      this.addWatchFile(packageJsonFsPath);
    },
    transform(code, id) {
      if (!id.endsWith('.html')) {
        return null;
      }

      const version = readScriptVersion();
      const nextCode = applyVersion(code, version);

      if (nextCode === code) {
        return null;
      }

      return {
        code: nextCode,
        map: null,
      };
    },
    renderChunk(code) {
      const version = readScriptVersion();
      const nextCode = applyVersion(code, version);

      if (nextCode === code) {
        return null;
      }

      return {
        code: nextCode,
        map: null,
      };
    },
  };
}

function runSyncVersionOnChange() {
  return {
    name: 'run-sync-version-on-change',
    watchChange(id) {
      try {
        if (basename(id) === 'package.json') {
          // Run the sync script before Rollup rebuilds the project.
          execSync('node scripts/sync-version.mjs', { stdio: 'inherit' });
        }
      } catch (err) {
        console.error('Failed to run sync-version.mjs on package.json change', err);
      }
    },
  };
}

function runBuildMetaGeneratorOnChange() {
  const changelogPath = fileURLToPath(new URL('./CHANGELOG.md', import.meta.url));
  const generatorPath = fileURLToPath(new URL('./scripts/generate-build-meta.mjs', import.meta.url));

  function runGenerator() {
    execSync('node scripts/generate-build-meta.mjs', { stdio: 'inherit' });
  }

  return {
    name: 'run-build-meta-generator-on-change',
    buildStart() {
      this.addWatchFile(changelogPath);
      this.addWatchFile(generatorPath);
    },
    watchChange(id) {
      try {
        if (id === changelogPath || id === generatorPath) {
          runGenerator();
        }
      } catch (err) {
        console.error('Failed to run generate-build-meta.mjs during watch rebuild', err);
      }
    },
  };
}

// Rollup configuration
export default {
  input: 'src/main.js',
  output: {
    file: 'dist/csfd-compare.user.js',
    format: 'iife',
    name: 'CsfdCompare',
    assetFileNames: '[name]-[hash][extname]',
    banner: () => `${buildUserscriptBanner()}\n`,
  },
  watch: {
    include: ['src/**', 'CHANGELOG.md', 'package.json', 'rollup.config.js'],
  },
  plugins: [
    // css({
    //   output: 'bundle.css', // Output CSS file
    // }),
    postcss({
      // At document-start the page may not have its <head> yet; the default injection throws there.
      inject: (cssVariable) => `
        const ccStyle = document.createElement('style');
        ccStyle.textContent = ${cssVariable};
        (document.head || document.documentElement).appendChild(ccStyle);`,
      plugins: [
        simplevars(),
        nested(),
        cssnext({
          warnForDuplicates: false,
          // It warns about variables set outside :root, which are kept and work (our windows on the dark page).
          features: { customProperties: { warnings: false } },
        }),
        cssnano({
          preset: [
            'default',
            {
              svgo: false,
            },
          ],
        }),
      ],
      extensions: ['.css'],
    }),
    injectScriptVersion(),
    string({
      include: '**/*.html',
    }),
    commonjs({
      exclude: ['src/**'], // don't convert our own ES modules
    }),
    // Ensure package.json changes trigger the sync-version script during watch
    runSyncVersionOnChange(),
    // Regenerate bundled changelog metadata when the changelog changes during watch.
    runBuildMetaGeneratorOnChange(),
  ],
};
