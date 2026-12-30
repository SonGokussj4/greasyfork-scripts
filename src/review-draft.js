/*
 * Review draft autosave.
 *
 * Continuously persists a half-written film review to localStorage so it
 * survives refreshes, crashes, power loss and failed submits. When the user
 * reopens the review form a small banner offers to restore (or copy) the saved
 * draft. A draft on offer is never overwritten: new text is stored next to it
 * until the user restores or discards it. The draft is cleared automatically
 * once the review is detected at the top of the review list (i.e. the submit
 * actually succeeded).
 *
 * The Csfd page logic stays untouched — this module self-gates on the reviews
 * page and wires itself to ČSFD's native (TinyMCE) review form.
 */
import {
  REVIEW_DRAFT_AUTOSAVE_ENABLED_KEY,
  REVIEW_DRAFT_STORAGE_PREFIX,
  getCsfdPathSegmentPattern,
} from './config.js';
import { logActivity } from './activity-log.js';
import { trySetItem } from './storage.js';
import { getFeatureState } from './utils.js';
import {
  buildDraftStorageKey,
  deriveDraftId,
  draftHasContent,
  formatClockTime,
  formatDraftAge,
  getPrimaryLanguageIndex,
  htmlToPlainText,
  isDraftPublished,
  normalizeReviewText,
  parseLanguageIndex,
} from './review-draft-data.js';

const REVIEWS_PAGE_REGEX = new RegExp(String.raw`/(?:${getCsfdPathSegmentPattern('reviews')})/`, 'i');
const SAVE_DEBOUNCE_MS = 800;
const MAX_SHOWN_DRAFTS = 3;
const ATTACH_POLL_INTERVAL_MS = 300;
const ATTACH_POLL_MAX_TICKS = 40; // ~12s — TinyMCE can be slow to initialise
const PUBLISH_CHECK_DELAYS_MS = [700, 1500, 3000, 5000, 8000];

let controller = null;

function isReviewsPage() {
  return REVIEWS_PAGE_REGEX.test(globalThis.location?.pathname || '');
}

/** TinyMCE editor instance, if the page global is reachable in this userscript sandbox. */
function getEditor(textareaId) {
  const tm = globalThis.tinymce;
  if (!tm || typeof tm.get !== 'function') return null;
  const editor = tm.get(textareaId);
  if (!editor || editor.removed) return null;
  return editor;
}

function getIframeBody(textareaId) {
  const iframe = document.getElementById(`${textareaId}_ifr`);
  try {
    return iframe?.contentDocument?.body || null;
  } catch {
    return null;
  }
}

function getFilmTitle() {
  const el = document.querySelector('.film-header-name h1, h1.film-title-name, .film-header h1, h1');
  return el?.textContent?.trim() || '';
}

function createController() {
  let enabled = getFeatureState(REVIEW_DRAFT_AUTOSAVE_ENABLED_KEY, true);
  let draftId = computeDraftId();
  let attachedForm = null;
  let entries = []; // [{ lang, textareaId, textarea }]
  const attachedEditors = new Set();
  const attachedBodies = new Set();
  let attachPollTimer = null;
  let attachPollTicks = 0;
  let saveTimer = null;
  let current = null; // { draftKey, languages, updatedAt, base } written in this form
  let offered = []; // drafts from earlier, newest first, waiting for Obnovit or Zahodit
  const removedIds = new Set(); // published, discarded or emptied; must not come back from the storage
  let indicatorEl = null;
  let bannerEl = null;
  let publishTimers = [];
  let observer = null;
  let observerDebounce = null;

  // ---- storage -----------------------------------------------------------
  function computeDraftId() {
    const autosaveId = document
      .querySelector('#review-form textarea[data-tinymce-autosave-id], textarea[data-tinymce-autosave-id]')
      ?.getAttribute('data-tinymce-autosave-id');
    return deriveDraftId(autosaveId, globalThis.location?.pathname || '');
  }

  function storageKey() {
    return draftId ? buildDraftStorageKey(REVIEW_DRAFT_STORAGE_PREFIX, draftId) : null;
  }

  function readDraft() {
    const key = storageKey();
    if (!key) return null;
    try {
      return JSON.parse(localStorage.getItem(key) || 'null');
    } catch {
      return null;
    }
  }

  /** Everything stored for this film, newest first. */
  function readStoredDrafts() {
    const record = readDraft();
    if (!record) return [];
    return [record, ...(record.older || [])]
      .map(({ draftKey, languages, updatedAt, base }) => ({
        draftKey: draftKey || String(updatedAt),
        languages,
        updatedAt,
        base,
      }))
      .filter((draft) => draftHasContent(draft.languages));
  }

  function forgetDraft(draft) {
    removedIds.add(draft.draftKey);
    offered = offered.filter((item) => item !== draft);
    if (current === draft) current = null;
  }

  /** The newest text is the record itself, the ones still on offer wait in "older". */
  function persist() {
    const key = storageKey();
    if (!key) return;

    // Another tab with the same film may have stored its own text since: keep it.
    const waiting = new Map([...offered, ...readStoredDrafts()].map((draft) => [draft.draftKey, draft]));
    offered = [...waiting.values()]
      .filter((draft) => draft.draftKey !== current?.draftKey && !removedIds.has(draft.draftKey))
      .sort((a, b) => b.updatedAt - a.updatedAt);

    const drafts = current ? [current, ...offered] : offered;
    if (drafts.length === 0) {
      removeDraft();
      return;
    }
    const record = {
      id: draftId,
      url: globalThis.location?.pathname || '',
      title: getFilmTitle(),
      ...drafts[0],
      older: drafts.slice(1),
    };
    if (!trySetItem(key, JSON.stringify(record))) console.error('[CC] Failed to persist review draft: storage is full');
  }

  /** "base" is the review published while this was written: as long as it is there, the draft was not sent. */
  function storeCurrent(languages) {
    current = {
      draftKey: current?.draftKey || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      languages,
      updatedAt: Date.now(),
      base: normalizeReviewText(getPublishedReviewText()),
    };
    persist();
  }

  function removeDraft() {
    const key = storageKey();
    if (!key) return;
    try {
      localStorage.removeItem(key);
    } catch {}
  }

  // ---- editor content I/O ------------------------------------------------
  function readLangHtml(entry) {
    const editor = getEditor(entry.textareaId);
    if (editor && typeof editor.getContent === 'function') {
      try {
        return editor.getContent() || '';
      } catch {}
    }
    const body = getIframeBody(entry.textareaId);
    if (body) return body.innerHTML || '';
    return entry.textarea?.value || '';
  }

  function writeLangHtml(entry, html) {
    const value = typeof html === 'string' ? html : '';
    const editor = getEditor(entry.textareaId);
    if (editor && typeof editor.setContent === 'function') {
      try {
        editor.setContent(value);
        editor.fire?.('change');
      } catch {}
    } else {
      const body = getIframeBody(entry.textareaId);
      if (body) body.innerHTML = value;
    }
    if (entry.textarea) entry.textarea.value = value;
  }

  function collectLanguages() {
    const languages = {};
    for (const entry of entries) {
      languages[entry.lang] = readLangHtml(entry);
    }
    return languages;
  }

  // ---- save flow ---------------------------------------------------------
  function onUserEdit() {
    if (!enabled || !attachedForm) return;
    setStatus('saving');
    clearTimeout(saveTimer);
    saveTimer = window.setTimeout(doSave, SAVE_DEBOUNCE_MS);
  }

  /** An arrow key or an opened form is not writing: the text is still what ČSFD put there. */
  function isFormUntouched(languages) {
    return entries.every((entry) => normalizeReviewText(languages[entry.lang]) === entry.originalText);
  }

  function doSave() {
    clearTimeout(saveTimer);
    saveTimer = null;
    if (!enabled || !attachedForm) return;
    const languages = collectLanguages();
    if (!draftHasContent(languages) || isFormUntouched(languages)) {
      if (current) {
        forgetDraft(current);
        persist();
      }
      setStatus('idle');
      return;
    }
    storeCurrent(languages);
    logActivity('draft', `Review draft saved (${draftId})`, 'debug');
    setStatus('saved', current.updatedAt);
  }

  // ---- status indicator --------------------------------------------------
  function ensureIndicator() {
    if (!attachedForm) return null;
    if (indicatorEl && attachedForm.contains(indicatorEl)) return indicatorEl;

    indicatorEl = document.createElement('span');
    indicatorEl.className = 'cc-review-draft-status';
    indicatorEl.setAttribute('aria-live', 'polite');

    const footer = attachedForm.querySelector('.box-footer-post') || attachedForm.querySelector('.box-footer');
    if (footer) {
      footer.classList.add('cc-review-draft-footer');
      // Append last so ČSFD's native "Zavřít / Přidat recenzi" buttons keep their
      // original left position and the save status sits on the right.
      footer.appendChild(indicatorEl);
    } else {
      attachedForm.appendChild(indicatorEl);
    }
    return indicatorEl;
  }

  function setStatus(state, time) {
    const el = ensureIndicator();
    if (!el) return;

    const map = {
      idle: { cls: 'is-idle', text: '💾 Koncept se ukládá automaticky' },
      saving: { cls: 'is-saving', text: '💾 Ukládám…' },
      saved: { cls: 'is-saved', text: `✓ Koncept uložen${time ? ` v ${formatClockTime(time)}` : ''}` },
      submitting: { cls: 'is-saving', text: '↑ Odesílám recenzi…' },
      published: { cls: 'is-saved', text: '✓ Recenze odeslána – koncept smazán' },
      restored: { cls: 'is-saved', text: '✓ Koncept obnoven' },
      copied: { cls: 'is-saved', text: '✓ Zkopírováno do schránky' },
    };
    const conf = map[state] || map.idle;
    el.className = `cc-review-draft-status ${conf.cls}`;
    el.textContent = conf.text;
  }

  // ---- restore banner ----------------------------------------------------
  function renderBanner() {
    hideBanner();
    if (!enabled || !attachedForm || offered.length === 0) return;

    bannerEl = document.createElement('div');
    bannerEl.className = 'cc-review-draft-banner';
    bannerEl.innerHTML = offered
      .slice(0, MAX_SHOWN_DRAFTS)
      .map(
        (draft, index) => `
      <div class="cc-review-draft-banner-row">
        <span class="cc-review-draft-banner-icon" aria-hidden="true">📝</span>
        <span class="cc-review-draft-banner-text">
          ${index === 0 ? 'Máte uložený rozepsaný koncept' : 'Starší koncept'}
          (<span class="cc-review-draft-banner-age">${formatDraftAge(draft.updatedAt)}</span>).
        </span>
        <span class="cc-review-draft-banner-actions">
          <button type="button" class="cc-review-draft-btn cc-review-draft-btn-primary" data-cc-draft-action="restore" data-index="${index}">Obnovit</button>
          <button type="button" class="cc-review-draft-btn" data-cc-draft-action="copy" data-index="${index}">Kopírovat</button>
          <button type="button" class="cc-review-draft-btn cc-review-draft-btn-ghost" data-cc-draft-action="discard" data-index="${index}">Zahodit</button>
        </span>
      </div>`,
      )
      .join('');

    bannerEl.addEventListener('click', (e) => {
      const button = e.target.closest('[data-cc-draft-action]');
      if (!button) return;
      e.preventDefault();
      const index = Number(button.dataset.index);
      const action = button.dataset.ccDraftAction;
      if (action === 'restore') restoreDraft(index);
      else if (action === 'copy') copyDraft(index);
      else if (action === 'discard') discardDraft(index);
    });

    attachedForm.insertBefore(bannerEl, attachedForm.firstChild);
  }

  function hideBanner() {
    bannerEl?.remove();
    bannerEl = null;
  }

  function restoreDraft(index) {
    doSave(); // text written since the last save
    const [draft] = offered.splice(index, 1);
    if (!draft) return;
    // What is in the form now stays on offer, so neither text is lost.
    if (current) offered.unshift(current);
    current = draft;
    for (const entry of entries) {
      const html = draft.languages?.[entry.lang];
      if (typeof html === 'string') writeLangHtml(entry, html);
    }
    persist();
    activatePrimaryLanguageTab(draft);
    logActivity('draft', `Review draft restored into the form (${draftId})`);
    renderBanner();
    setStatus('restored');
  }

  function activatePrimaryLanguageTab(draft) {
    const lang = getPrimaryLanguageIndex(draft.languages);
    if (!lang || !attachedForm) return;
    const tabLink = attachedForm.querySelector(`.tab-nav a[data-href=".language_${lang}"]`);
    if (tabLink) tabLink.click();
  }

  function copyDraft(index) {
    const draft = offered[index];
    if (!draft) return;
    const lang = getPrimaryLanguageIndex(draft.languages);
    const text = htmlToPlainText(draft.languages?.[lang] || '');
    if (!text) return;

    const done = () => setStatus('copied');
    try {
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
      } else {
        fallbackCopy(text, done);
      }
    } catch {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, done) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      done?.();
    } catch {}
    ta.remove();
  }

  function discardDraft(index) {
    logActivity('draft', `Review draft discarded by the user (${draftId})`);
    forgetDraft(offered[index]);
    persist();
    renderBanner();
    if (!current) setStatus('idle');
  }

  // ---- submit & publish detection ---------------------------------------
  function onSubmit() {
    if (!enabled || !attachedForm) return;
    const languages = collectLanguages();
    // Persist immediately — the network may drop during submit.
    clearTimeout(saveTimer);
    saveTimer = null;
    if (draftHasContent(languages) && !isFormUntouched(languages)) storeCurrent(languages);
    logActivity('draft', `Review submitted, waiting for it to appear (${draftId})`);
    setStatus('submitting');
    schedulePublishChecks();
  }

  function schedulePublishChecks() {
    clearPublishTimers();
    for (const delay of PUBLISH_CHECK_DELAYS_MS) {
      publishTimers.push(window.setTimeout(checkPublished, delay));
    }
  }

  function clearPublishTimers() {
    publishTimers.forEach((t) => clearTimeout(t));
    publishTimers = [];
  }

  function getPublishedReviewText() {
    const myReview = document.querySelector('article.my-review[data-film-review], article.my-review');
    if (!myReview) return '';
    const contentEl = myReview.querySelector('[data-film-review-content], .comment');
    return (contentEl || myReview).innerHTML;
  }

  /** Clears the stored drafts whose text is in the published review; the others stay. */
  function dropPublishedDrafts() {
    const publishedText = getPublishedReviewText();
    if (!publishedText) return false;
    const base = normalizeReviewText(publishedText);
    const published = readStoredDrafts().filter(
      (draft) => draft.base !== base && isDraftPublished(publishedText, draft.languages),
    );
    if (published.length === 0) return false;

    for (const { draftKey } of published) {
      removedIds.add(draftKey);
      if (current?.draftKey === draftKey) current = null;
    }
    persist();
    return true;
  }

  function checkPublished() {
    if (!dropPublishedDrafts()) return;
    logActivity('draft', `Review published, draft cleared (${draftId})`);
    renderBanner();
    setStatus('published');
    clearPublishTimers();
  }

  // ---- form wiring -------------------------------------------------------
  function attachToForm(form) {
    if (!enabled || !form) return;
    if (attachedForm === form) {
      // The same form after the feature was switched off and on again.
      if (!indicatorEl) {
        setStatus('idle');
        startAttachPolling();
        renderBanner();
      }
      return;
    }
    detachForm();

    attachedForm = form;
    draftId = computeDraftId();

    const textareas = form.querySelectorAll('textarea[name^="languages["]');
    entries = [];
    textareas.forEach((textarea) => {
      const lang = parseLanguageIndex(textarea.getAttribute('name'));
      if (!lang || !textarea.id) return;
      entries.push({ lang, textareaId: textarea.id, textarea, originalText: normalizeReviewText(textarea.defaultValue) });
      // Native textarea fallback (covers the pre-TinyMCE window and sandboxes
      // where the page's tinymce global is unreachable).
      textarea.addEventListener('input', onUserEdit);
    });

    form.addEventListener('submit', onSubmit);

    startAttachPolling();
    setStatus('idle');
    offered = readStoredDrafts();
    if (offered.length > 0) logActivity('draft', `Saved review draft offered for restore (${draftId})`);
    renderBanner();
  }

  function detachForm() {
    clearTimeout(saveTimer);
    saveTimer = null;
    stopAttachPolling();
    clearPublishTimers();
    if (attachedForm) {
      attachedForm.removeEventListener('submit', onSubmit);
      for (const entry of entries) entry.textarea?.removeEventListener('input', onUserEdit);
    }
    indicatorEl?.remove();
    indicatorEl = null;
    hideBanner();
    attachedEditors.clear();
    attachedBodies.clear();
    entries = [];
    attachedForm = null;
    current = null;
    offered = [];
  }

  function startAttachPolling() {
    stopAttachPolling();
    attachPollTicks = 0;
    const tick = () => {
      attachPollTicks += 1;
      const allReady = tryAttachLiveEditors();
      if (allReady || attachPollTicks >= ATTACH_POLL_MAX_TICKS) stopAttachPolling();
    };
    tick();
    attachPollTimer = window.setInterval(tick, ATTACH_POLL_INTERVAL_MS);
  }

  function stopAttachPolling() {
    if (attachPollTimer) clearInterval(attachPollTimer);
    attachPollTimer = null;
  }

  /** Attach live capture to each editor; returns true when every entry is wired. */
  function tryAttachLiveEditors() {
    let allReady = true;
    for (const entry of entries) {
      let ready = false;

      const editor = getEditor(entry.textareaId);
      if (editor && !attachedEditors.has(entry.textareaId)) {
        editor.on('input keyup paste cut Undo Redo', onUserEdit);
        attachedEditors.add(entry.textareaId);
      }
      if (attachedEditors.has(entry.textareaId)) ready = true;

      const body = getIframeBody(entry.textareaId);
      if (body && !attachedBodies.has(entry.textareaId)) {
        body.addEventListener('input', onUserEdit);
        body.addEventListener('keyup', onUserEdit);
        attachedBodies.add(entry.textareaId);
      }
      if (attachedBodies.has(entry.textareaId)) ready = true;

      if (!ready) allReady = false;
    }
    return allReady;
  }

  // ---- DOM observation ---------------------------------------------------
  function handleMutations() {
    if (observerDebounce) return;
    observerDebounce = window.setTimeout(() => {
      observerDebounce = null;

      const form = document.getElementById('review-form');
      if (form) {
        if (enabled) attachToForm(form);
      } else if (attachedForm) {
        detachForm();
      }

      if (readDraft()) checkPublished();
    }, 150);
  }

  // ---- public lifecycle --------------------------------------------------
  function start() {
    // Clear a draft that was already published before this page loaded
    // (e.g. submitted, then the page reloaded).
    reconcileOnLoad();

    const form = document.getElementById('review-form');
    if (form && enabled) attachToForm(form);

    // Reopening the form (native "Přidat/Upravit recenzi" / edit pencil) should
    // re-surface the restore banner for a draft saved earlier this session.
    document.addEventListener('click', onPossibleOpenClick, true);

    // Text typed just before leaving the page.
    window.addEventListener('pagehide', () => {
      if (saveTimer) doSave();
    });

    const root = document.querySelector('div.page-content') || document.body;
    observer = new MutationObserver(handleMutations);
    observer.observe(root, { childList: true, subtree: true });
  }

  function onPossibleOpenClick(e) {
    if (!enabled) return;
    if (!e.target.closest('#review-add-button, [data-open-review-form]')) return;
    window.setTimeout(() => {
      const form = document.getElementById('review-form');
      if (form) attachToForm(form);
    }, 350);
  }

  function reconcileOnLoad() {
    if (dropPublishedDrafts()) {
      logActivity('draft', `Review found published after reload, draft cleared (${draftId})`);
    }
  }

  function setEnabled(next) {
    enabled = !!next;
    if (enabled) {
      const form = document.getElementById('review-form');
      if (form) attachToForm(form);
    } else {
      clearTimeout(saveTimer);
      saveTimer = null;
      stopAttachPolling();
      clearPublishTimers();
      indicatorEl?.remove();
      indicatorEl = null;
      hideBanner();
    }
  }

  return { start, setEnabled };
}

/** Wire up review draft autosave (no-op outside the reviews page). */
export function initializeReviewDraftAutosave() {
  if (controller) return controller;
  if (!isReviewsPage()) return null;
  controller = createController();
  controller.start();
  return controller;
}

/** Toggle handler — called from main.js when the settings switch changes. */
export function setReviewDraftAutosaveEnabled(enabled) {
  controller?.setEnabled(enabled);
}
