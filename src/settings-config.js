import {
  ADD_RATINGS_DATE_KEY,
  CLICKABLE_HEADER_BOXES_KEY,
  GALLERY_IMAGE_LINKS_ENABLED_KEY,
  HIDE_REVIEWS_SECTION_COLLAPSED_KEY,
  HIDE_SELECTED_REVIEWS_KEY,
  HOVER_PREVIEW_CACHE_HOURS_KEY,
  HOVER_PREVIEW_ENABLED_KEY,
  HOVER_PREVIEW_SECTION_COLLAPSED_KEY,
  LINK_ICONS_ENABLED_KEY,
  LINK_ICONS_POSITION_KEY,
  LINK_ICONS_SECTION_COLLAPSED_KEY,
  LINK_ICONS_UPDATED_EVENT,
  RATINGS_ESTIMATE_KEY,
  RATINGS_FROM_FAVORITES_KEY,
  REVERT_STAR_STYLE_KEY,
  REVIEW_DRAFT_AUTOSAVE_ENABLED_KEY,
  REVIEW_DRAFT_AUTOSAVE_TOGGLED_EVENT,
  SELF_REPLY_IN_DISCUSSIONS_KEY,
  POST_PERMALINK_KEY,
  CREATOR_ONE_LINE_KEY,
  CREATOR_ONE_LINE_UPDATED_EVENT,
  MY_DISCUSSIONS_HIDE_KEY,
  MY_DISCUSSIONS_UPDATED_EVENT,
  FILM_ACTIONS_HIDE_KEY,
  FILM_ACTIONS_UPDATED_EVENT,
  FILM_ACTIONS_SECTION_COLLAPSED_KEY,
  FILM_TABS_HIDE_KEY,
  FILM_TABS_SECTION_COLLAPSED_KEY,
  SHOW_ALL_CREATOR_TABS_KEY,
  SHOW_RATINGS_IN_DIARIES_KEY,
  SHOW_RATINGS_IN_FOREIGN_REVIEWS_KEY,
  SHOW_RATINGS_IN_REVIEWS_KEY,
  SHOW_RATINGS_KEY,
  SHOW_RATINGS_SECTION_COLLAPSED_KEY,
} from './config.js';
import { getLinkIconSettingsItems } from './link-icons.js';
import { getFilmActionSettingsItems } from './film-actions.js';
import { FILM_TABS_UPDATED_EVENT, getFilmTabSettingsItems } from './film-tabs.js';
import { getHoverPreviewSettingsItems } from './hover-preview-providers.js';

// Export a pure data-driven MENU_CONFIG. Callback handlers are exported as
// string names so the main module can resolve them to actual function refs.
// Help screenshots live in the repo; the raw GitHub URL serves them once they are on master.
const HELP_IMAGE_BASE = 'https://raw.githubusercontent.com/SonGokussj4/greasyfork-scripts/refs/heads/master/images/';

export const MENU_CONFIG = [
  {
    category: 'Globální',
    items: [
      {
        type: 'group',
        id: 'cc-hide-home-panels',
        storageKey: 'cc_hide_home_panels',
        defaultValue: true,
        requiresLogin: false,
        label: 'Domácí stránka - skryté panely',
        tooltip: '',
        infoIcon: {
          url: 'https://i.imgur.com/HkXrw6N.png',
          text: 'Skryje nechtěné sekce na domovské stránce.\n\n👉 Klikni pro ukázku',
        },
        eventName: 'cc-hidden-panels-updated',
        groupToggleId: 'cc-hide-panels-group-toggle',
        groupBodyId: 'cc-hide-panels-group-body',
        collapsedKey: 'cc_hide_panels_collapsed',
        callback: 'updateHidePanelsUI',
        childrenHtml: `
            <div class="cc-form-field">
                <div style="display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 4px;">
                    <span title="Zde se zobrazují skryté panely. Pro jejich obnovení klikněte na křížek.">Skryté sekce:</span>
                    <button type="button" id="cc-restore-all-panels-btn" class="cc-button cc-button-black cc-button-small" style="padding: 4px 8px; font-size: 10px;" title="Obnoví zobrazení všech skrytých panelů na domovské stránce.">Obnovit vše</button>
                </div>
                <div class="cc-pill-input-container cc-hide-panels-scroll" id="cc-hide-panels-pill-container" style="min-height: 36px; max-height: 120px; overflow-y: auto; align-items: flex-start; align-content: flex-start; cursor: default; background: #fdfdfd; scrollbar-width: thin;">
                    <div class="cc-pills" id="cc-hide-panels-pills"></div>
                    <span id="cc-hide-panels-empty" style="color: #999; font-size: 11px; padding: 2px 4px;">Žádné skryté panely...</span>
                </div>
            </div>`,
      },
      {
        type: 'toggle',
        id: 'cc-enable-clickable-header-boxes',
        storageKey: CLICKABLE_HEADER_BOXES_KEY,
        defaultValue: true,
        requiresLogin: false,
        label: 'Boxy s tlačítkem "VÍCE" jsou klikatelné celé',
        infoIcon: {
          url: 'https://i.imgur.com/sV23XS2.png',
          text: 'Boxy obsahující tlačítko "více" jsou klikatelné celé, ne jen "VÍCE".\n\n👉 Klikni pro ukázku',
        },
        tooltip: '',
        eventName: 'cc-clickable-header-boxes-toggled',
      },
      {
        type: 'toggle',
        id: 'cc-enable-self-reply',
        storageKey: SELF_REPLY_IN_DISCUSSIONS_KEY,
        defaultValue: true,
        requiresLogin: true,
        label: 'Tlačítko "Reagovat" u vlastních příspěvků v diskuzi',
        infoIcon: {
          url: 'https://i.imgur.com/1U1Zz5z.jpeg',
          text: 'Možnost reagovat na vlastní příspěvky v diskuzích.',
        },
        tooltip: '',
        eventName: 'cc-self-reply-toggled',
      },
      {
        type: 'toggle',
        id: 'cc-enable-post-permalink',
        storageKey: POST_PERMALINK_KEY,
        defaultValue: true,
        requiresLogin: false,
        label: 'Odkaz na příspěvek v diskuzi',
        infoIcon: {
          url: `${HELP_IMAGE_BASE}changelog/0.10.0-odkaz-na-prispevek.png`,
          text: 'Přidá k příspěvkům v diskuzi ikonu s odkazem přímo na daný příspěvek.\n\n👉 Klikni pro ukázku',
        },
        tooltip: '',
        eventName: 'cc-post-permalink-toggled',
      },
      {
        type: 'toggle',
        id: 'cc-enable-hide-my-discussions',
        storageKey: MY_DISCUSSIONS_HIDE_KEY,
        defaultValue: true,
        requiresLogin: false,
        label: 'Skrývání vybraných "Moje diskuze"',
        infoIcon: {
          url: `${HELP_IMAGE_BASE}changelog/0.10.0-moje-diskuze.png`,
          text: 'Na stránce Diskuze - Moje a sledované přidá k vlastním diskuzím tlačítko pro skrytí. Skryté diskuze lze kdykoli obnovit přes "Skryté (N)" v záhlaví seznamu.\n\n👉 Klikni pro ukázku',
        },
        tooltip: '',
        eventName: MY_DISCUSSIONS_UPDATED_EVENT,
      },
      {
        type: 'group',
        id: 'cc-enable-link-icons',
        storageKey: LINK_ICONS_ENABLED_KEY,
        defaultValue: true,
        requiresLogin: false,
        label: 'Ikony u odkazů',
        tooltip: '',
        infoIcon: {
          url: 'https://i.imgur.com/rmx1u8n.jpeg',
          text: 'Přidá ikonky před vybrané odkazy v textu recenzí, komentářů a diskuzí. Podporuje odkazy na filmy, tvůrce, uživatele, YouTube, Steam, Wikipedii, AniDB a MyAnimeList.\n\n👉 Klikni pro ukázku',
        },
        eventName: LINK_ICONS_UPDATED_EVENT,
        groupToggleId: 'cc-link-icons-group-toggle',
        groupBodyId: 'cc-link-icons-group-body',
        collapsedKey: LINK_ICONS_SECTION_COLLAPSED_KEY,
        callback: 'updateLinkIconsUI',
        childrenItems: getLinkIconSettingsItems(),
        childrenHtml: `
            <div class="cc-form-field cc-sub-inline-field">
              <div class="cc-sub-inline-control">
                <label for="cc-link-icons-position" class="cc-sub-inline-label">Pozice ikon</label>
                <select id="cc-link-icons-position" class="cc-select-compact">
                  <option value="before">Před odkazem</option>
                  <option value="after">Za odkazem</option>
                </select>
              </div>
            </div>`,
      },
    ],
  },
  {
    category: 'Filmy a seriály',
    items: [
      {
        type: 'group',
        id: 'cc-hide-film-actions',
        storageKey: FILM_ACTIONS_HIDE_KEY,
        defaultValue: false,
        requiresLogin: false,
        label: 'Skrýt tlačítka u filmu',
        tooltip: '',
        infoIcon: {
          url: `${HELP_IMAGE_BASE}help/skryt-tlacitka-u-filmu.png`,
          text: 'Skryje vybraná tlačítka pod názvem filmu (Recenze, Chci vidět, Oblíbené, Seznamy, Filmotéka).\n\n👉 Klikni pro ukázku',
        },
        eventName: FILM_ACTIONS_UPDATED_EVENT,
        groupToggleId: 'cc-film-actions-group-toggle',
        groupBodyId: 'cc-film-actions-group-body',
        collapsedKey: FILM_ACTIONS_SECTION_COLLAPSED_KEY,
        callback: 'updateFilmActionsUI',
        childrenItems: getFilmActionSettingsItems(),
      },
      {
        type: 'group',
        id: 'cc-hide-film-tabs',
        storageKey: FILM_TABS_HIDE_KEY,
        defaultValue: false,
        requiresLogin: false,
        label: 'Skrýt záložky u filmu',
        tooltip: '',
        infoIcon: {
          url: '',
          text: 'Skryje vybrané záložky pod filmem (Přehled, Recenze, Zajímavosti, Videa, Galerie, Hrají, Ocenění, OST, Filmotéka, Diskuze…). Ostatní se pak vejdou na řádek a nemusí se schovávat pod "další".',
        },
        eventName: FILM_TABS_UPDATED_EVENT,
        groupToggleId: 'cc-film-tabs-group-toggle',
        groupBodyId: 'cc-film-tabs-group-body',
        collapsedKey: FILM_TABS_SECTION_COLLAPSED_KEY,
        callback: 'updateFilmTabsUI',
        childrenItems: getFilmTabSettingsItems(),
      },
      {
        type: 'group',
        id: 'cc-show-ratings',
        storageKey: SHOW_RATINGS_KEY,
        defaultValue: true,
        requiresLogin: true,
        label: 'Ukázat hodnocení',
        tooltip: '',
        infoIcon: {
          url: 'https://i.imgur.com/X23QwLN.png',
          text: 'Zobrazí hodnocení (hvězdičky) filmů vedle jejich názvů.\n\n👉 Klikni pro ukázku',
        },
        eventName: 'cc-ratings-updated',
        groupToggleId: 'cc-show-ratings-group-toggle',
        groupBodyId: 'cc-show-ratings-group-body',
        collapsedKey: SHOW_RATINGS_SECTION_COLLAPSED_KEY,
        callback: 'updateShowRatingsUI',
        childrenItems: [
          {
            type: 'toggle',
            id: 'cc-show-ratings-in-reviews',
            storageKey: SHOW_RATINGS_IN_REVIEWS_KEY,
            defaultValue: true,
            label: 'Ukazovat v recenzích',
            tooltip: '',
            infoIcon: {
              url: 'https://i.imgur.com/Bmisvc5.jpeg',
              text: 'Zobrazí hodnocení (hvězdičky) i u odkazů uvnitř textů recenzí a komentářů.\n\n👉 Klikni pro ukázku',
            },
            eventName: 'cc-ratings-updated',
            callback: null,
          },
          {
            type: 'toggle',
            id: 'cc-show-ratings-in-foreign-reviews',
            storageKey: SHOW_RATINGS_IN_FOREIGN_REVIEWS_KEY,
            defaultValue: true,
            label: 'Ukazovat v recenzích cizího profilu',
            tooltip: '',
            infoIcon: {
              url: 'https://i.imgur.com/GB3H0JU.png',
              text: 'Zobrazí hodnocení (hvězdičky) i u odkazů uvnitř textů a recenzí cizího profilu.\n\n👉 Klikni pro ukázku',
            },
            eventName: 'cc-ratings-updated',
            callback: null,
          },
          {
            type: 'toggle',
            id: 'cc-show-ratings-in-diaries',
            storageKey: SHOW_RATINGS_IN_DIARIES_KEY,
            defaultValue: true,
            label: 'Ukazovat v deníčcích',
            tooltip: '',
            infoIcon: {
              url: 'https://i.imgur.com/QanJiLQ.png',
              text: 'Zobrazí hodnocení (hvězdičky) i u odkazů na filmy uvnitř textů deníčků.\n\n👉 Klikni pro ukázku',
            },
            eventName: 'cc-ratings-updated',
            callback: null,
          },
        ],
      },
      {
        type: 'toggle',
        id: 'cc-review-draft-autosave',
        storageKey: REVIEW_DRAFT_AUTOSAVE_ENABLED_KEY,
        defaultValue: true,
        requiresLogin: true,
        label: 'Automaticky ukládat rozepsané recenze',
        tooltip: '',
        eventName: REVIEW_DRAFT_AUTOSAVE_TOGGLED_EVENT,
        infoIcon: {
          url: `${HELP_IMAGE_BASE}help/ukladani-konceptu-recenze.png`,
          text: 'Průběžně ukládá rozepsanou recenzi do prohlížeče, takže se neztratí při zavření stránky, obnovení, výpadku nebo chybě odeslání. Po návratu na stránku ji můžeš jedním kliknutím obnovit. Koncept se sám smaže, jakmile se recenze úspěšně přidá do seznamu.\n\n👉 Klikni pro ukázku',
        },
      },
      {
        type: 'toggle',
        id: 'cc-enable-gallery-image-links',
        storageKey: GALLERY_IMAGE_LINKS_ENABLED_KEY,
        defaultValue: true,
        requiresLogin: false,
        label: 'Zobrazovat formáty obrázků v galerii',
        tooltip: '',
        eventName: 'cc-gallery-image-links-toggled',
        infoIcon: {
          url: 'https://i.imgur.com/2KEixfW.png',
          text: 'U obrázků v galerii filmu zobrazí tlačítka pro otevření v různých velikostech.\n\n👉 Klikni pro ukázku',
        },
      },
      {
        type: 'toggle',
        id: 'cc-ratings-estimate',
        storageKey: RATINGS_ESTIMATE_KEY,
        defaultValue: true,
        requiresLogin: true,
        label: 'Vypočtení % při počtu hodnocení pod 10',
        tooltip: '',
        eventName: 'cc-ratings-estimate-toggled',
        infoIcon: {
          url: 'https://i.imgur.com/ySdMhXt.png',
          text: 'Dopočítá a zobrazí hodnocení i u filmů s méně než 10 hodnoceními.\n\n👉 Klikni pro ukázku',
        },
      },
      {
        type: 'toggle',
        id: 'cc-ratings-from-favorites',
        storageKey: RATINGS_FROM_FAVORITES_KEY,
        defaultValue: true,
        requiresLogin: true,
        label: 'Zobrazit hodnocení z průměru oblíbených',
        tooltip: '',
        eventName: 'cc-ratings-from-favorites-toggled',
        infoIcon: {
          url: 'https://i.imgur.com/99jlBJd.png',
          text: 'Přidá doplňující průměrné hodnocení vypočítané z oblíbených uživatelů.\n\n👉 Klikni pro ukázku',
        },
      },
      {
        type: 'toggle',
        id: 'cc-add-ratings-date',
        storageKey: ADD_RATINGS_DATE_KEY,
        defaultValue: true,
        requiresLogin: true,
        label: 'Zobrazit datum hodnocení',
        tooltip: '',
        eventName: 'cc-add-ratings-date-toggled',
        infoIcon: {
          url: 'https://i.imgur.com/B5evwT4.png',
          text: 'Zobrazí datum, kdy jste film hodnotili.\n\n👉 Klikni pro ukázku',
        },
      },
      {
        type: 'toggle',
        id: 'cc-revert-star-style',
        storageKey: REVERT_STAR_STYLE_KEY,
        defaultValue: true,
        requiresLogin: false,
        label: 'Vrátit styl hvězd v hodnocení',
        tooltip: '',
        eventName: 'cc-revert-star-style-toggled',
        infoIcon: {
          url: `${HELP_IMAGE_BASE}help/vratit-styl-hvezd.png`,
          text: 'Zobrazení hvězdiček v hodnocení bez šedého pozadí.\n\n👉 Klikni pro ukázku',
        },
      },
      {
        type: 'group',
        id: 'cc-hide-selected-reviews',
        storageKey: HIDE_SELECTED_REVIEWS_KEY,
        defaultValue: false,
        requiresLogin: false,
        label: 'Skrýt recenze lidí',
        tooltip: '',
        infoIcon: {
          url: 'https://i.imgur.com/bk53rbW.png',
          text: 'Skrýt komentáře a recenze uživatelů, které nechcete číst.\n\n👉 Klikni pro ukázku',
        },
        eventName: 'cc-hide-selected-reviews-updated',
        groupToggleId: 'cc-hide-reviews-group-toggle',
        groupBodyId: 'cc-hide-reviews-group-body',
        collapsedKey: HIDE_REVIEWS_SECTION_COLLAPSED_KEY,
        callback: 'updateHideReviewsUI',
        childrenHtml: `
            <label class="cc-form-field">
                <span title="Zadejte uživatelské jméno a potvrďte klávesou Enter.">Jmena uživatelů (oddělte mezerou)</span>
                <div class="cc-pill-input-container" id="cc-hide-reviews-pill-container" title="Zadejte jméno uživatele a stiskněte Enter nebo Mezeru">
                    <div class="cc-pills" id="cc-hide-reviews-pills"></div>
                    <input type="text" data-bwignore="true" id="cc-hide-reviews-pill-input" placeholder="Přidat jméno..." />
                </div>
            </label>
            <div class="cc-sub-actions" style="margin-top: 6px;">
                <button type="button" id="cc-hide-reviews-apply" class="cc-button cc-button-red cc-button-small" title="Okamžitě uloží seznam a skryje vybrané recenze.">Uložit jména</button>
            </div>`,
      },
    ],
  },
  {
    category: 'Náhledy po najetí',
    items: [
      {
        type: 'group',
        id: 'cc-enable-hover-previews',
        storageKey: HOVER_PREVIEW_ENABLED_KEY,
        defaultValue: true,
        requiresLogin: false,
        label: 'Náhledy odkazů po najetí myší',
        tooltip: '',
        infoIcon: {
          url: 'https://i.imgur.com/HNJ2TiA.png',
          text: 'Po najetí myší zobrazí náhled u vybraných ČSFD i externích odkazů.\n\n👉 Klikni pro ukázku',
        },
        eventName: null,
        groupToggleId: 'cc-hover-preview-group-toggle',
        groupBodyId: 'cc-hover-preview-group-body',
        collapsedKey: HOVER_PREVIEW_SECTION_COLLAPSED_KEY,
        callback: 'updateHoverPreviewUI',
        childrenItems: getHoverPreviewSettingsItems(),
        childrenHtml: `
            <div class="cc-setting-row" style="margin-top: 2px;" title="Určuje, jak dlouho si prohlížeč bude pamatovat stažené náhledy. Delší čas šetří data a zrychluje web.">
                <span class="cc-setting-label cc-grow">Délka mezipaměti (Cache)</span>
                <select id="cc-hover-preview-cache-hours" class="cc-select-compact">
                    <option value="1">1 hodina</option>
                    <option value="24">24 hodin</option>
                    <option value="168">7 dní</option>
                    <option value="720">1 měsíc</option>
                </select>
            </div>`,
      },
    ],
  },
  {
    category: 'Herci a tvůrci',
    items: [
      {
        type: 'toggle',
        id: 'cc-show-all-creator-tabs',
        storageKey: SHOW_ALL_CREATOR_TABS_KEY,
        defaultValue: true,
        requiresLogin: false,
        label: 'Zobrazit všechny záložky tvůrce',
        tooltip: '',
        eventName: 'cc-show-all-creator-tabs-toggled',
        infoIcon: {
          url: 'https://i.imgur.com/4VxTL3j.png',
          text: 'Na profilu herce automaticky zobrazí všechny záložky (Videa, Galerie, Diskuze) vedle sebe bez klikání na "další 🔻".\n\n👉 Klikni pro ukázku',
        },
      },
      {
        type: 'toggle',
        id: 'cc-creator-one-line',
        storageKey: CREATOR_ONE_LINE_KEY,
        defaultValue: false,
        requiresLogin: false,
        label: 'Filmografie: jeden film na řádek',
        tooltip: '',
        eventName: CREATOR_ONE_LINE_UPDATED_EVENT,
        infoIcon: {
          url: `${HELP_IMAGE_BASE}changelog/0.10.0-filmografie-jeden-radek.png`,
          text: 'V profilu tvůrce zkrátí dlouhé názvy filmů na jeden řádek (celý název se zobrazí po najetí myší).\n\n👉 Klikni pro ukázku',
        },
      },
    ],
  },
];

export default MENU_CONFIG;
