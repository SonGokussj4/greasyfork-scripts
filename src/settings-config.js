import {
  ADD_RATINGS_DATE_KEY,
  CLICKABLE_HEADER_BOXES_KEY,
  GALLERY_IMAGE_LINKS_ENABLED_KEY,
  HIDE_REVIEWS_SECTION_COLLAPSED_KEY,
  HIDE_SELECTED_REVIEWS_KEY,
  HOVER_PREVIEW_ENABLED_KEY,
  HOVER_PREVIEW_SECTION_COLLAPSED_KEY,
  LINK_ICONS_ENABLED_KEY,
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
  SHOW_REVIEW_ICONS_IN_TEXTS_KEY,
  SHOW_REVIEW_ICONS_KEY,
} from './config.js';
import { getLinkIconSettingsItems } from './link-icons.js';
import { getFilmActionSettingsItems } from './film-actions.js';
import { FILM_TABS_UPDATED_EVENT, getFilmTabSettingsItems } from './film-tabs.js';
import { getHoverPreviewSettingsItems } from './hover-preview-providers.js';

// Export a pure data-driven MENU_CONFIG. Callback handlers are exported as
// string names so the main module can resolve them to actual function refs.
// Help screenshots live in the repo; the raw GitHub URL serves them once they are on master.
const HELP_IMAGE_BASE = 'https://raw.githubusercontent.com/SonGokussj4/greasyfork-scripts/refs/heads/master/images/';

// `keywords`: other words the search in the menu finds the item by (its former name, options without a switch).
export const MENU_CONFIG = [
  {
    id: 'home',
    category: 'Hlavní stránka',
    iconPath: 'M3 11l9-8 9 8M5 9v12h14V9M10 21v-6h4v6',
    items: [
      {
        type: 'toggle',
        id: 'cc-hide-home-panels',
        storageKey: 'cc_hide_home_panels',
        defaultValue: true,
        requiresLogin: false,
        label: 'Přesouvat a skrývat panely',
        keywords: 'domácí stránka boxy',
        tooltip: '',
        infoIcon: {
          url: 'https://i.imgur.com/HkXrw6N.png',
          text: 'Panely na hlavní stránce lze skrýt a přesunout.\n\n👉 Klikni pro ukázku',
        },
        eventName: 'cc-hidden-panels-updated',
        action: { id: 'cc-edit-home-btn', label: 'Upravit hlavní stránku', iconPath: 'M4 20h4L19 9l-4-4L4 16z' },
      },
      {
        type: 'toggle',
        id: 'cc-enable-clickable-header-boxes',
        storageKey: CLICKABLE_HEADER_BOXES_KEY,
        defaultValue: true,
        requiresLogin: false,
        label: 'Klikací celé záhlaví panelů',
        keywords: 'boxy',
        infoIcon: {
          url: 'https://i.imgur.com/sV23XS2.png',
          text: 'U boxů s tlačítkem „VÍCE“ jde kliknout na celé záhlaví, ne jen na tlačítko.\n\n👉 Klikni pro ukázku',
        },
        tooltip: '',
        eventName: 'cc-clickable-header-boxes-toggled',
      },
    ],
  },
  {
    id: 'mine',
    category: 'Moje hodnocení a recenze',
    iconPath: 'M12 2l3.1 6.3 6.9 1-5 4.8 1.2 6.9L12 17.8 5.8 21 7 14.1 2 9.3l6.9-1z',
    items: [
      {
        type: 'group',
        id: 'cc-show-ratings',
        storageKey: SHOW_RATINGS_KEY,
        defaultValue: true,
        requiresLogin: true,
        label: 'Moje hvězdičky u filmů',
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
            id: 'cc-show-review-icons',
            storageKey: SHOW_REVIEW_ICONS_KEY,
            defaultValue: true,
            label: 'Ikona u filmů s mou recenzí',
            tooltip: '',
            infoIcon: {
              url: `${HELP_IMAGE_BASE}help/ikona-recenze.png`,
              text: 'Ukáže ikonu u filmů s vlastní recenzí. Nejdřív je nutné recenze načíst (Načíst z ČSFD → Recenze).\n\n👉 Klikni pro ukázku',
            },
            eventName: 'cc-ratings-updated',
            callback: 'updateShowRatingsUI',
          },
          {
            type: 'toggle',
            id: 'cc-show-review-icons-in-texts',
            storageKey: SHOW_REVIEW_ICONS_IN_TEXTS_KEY,
            defaultValue: true,
            label: 'Ikona recenze i v textech',
            tooltip: '',
            infoIcon: {
              url: `${HELP_IMAGE_BASE}help/ikona-recenze-v-textech.png`,
              text: 'Ukáže ikonu vlastní recenze i u odkazů uvnitř textů recenzí, deníčků, diskuzí a novinek.\n\n👉 Klikni pro ukázku',
            },
            eventName: 'cc-ratings-updated',
            callback: null,
          },
          {
            type: 'toggle',
            id: 'cc-show-ratings-in-reviews',
            storageKey: SHOW_RATINGS_IN_REVIEWS_KEY,
            defaultValue: true,
            label: 'Hvězdičky v textech recenzí',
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
            label: 'Hvězdičky na cizích profilech',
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
            label: 'Hvězdičky v deníčcích',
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
        id: 'cc-add-ratings-date',
        storageKey: ADD_RATINGS_DATE_KEY,
        defaultValue: true,
        requiresLogin: true,
        label: 'Datum mého hodnocení',
        tooltip: '',
        eventName: 'cc-add-ratings-date-toggled',
        infoIcon: {
          url: 'https://i.imgur.com/B5evwT4.png',
          text: 'Zobrazí datum, kdy jste film hodnotili.\n\n👉 Klikni pro ukázku',
        },
      },
      {
        type: 'toggle',
        id: 'cc-review-draft-autosave',
        storageKey: REVIEW_DRAFT_AUTOSAVE_ENABLED_KEY,
        defaultValue: true,
        requiresLogin: true,
        label: 'Ukládat rozepsané recenze',
        keywords: 'automaticky koncept',
        tooltip: '',
        eventName: REVIEW_DRAFT_AUTOSAVE_TOGGLED_EVENT,
        infoIcon: {
          url: `${HELP_IMAGE_BASE}help/ukladani-konceptu-recenze.png`,
          text: 'Průběžně ukládá rozepsanou recenzi do prohlížeče, takže se neztratí při zavření stránky, obnovení, výpadku nebo chybě odeslání. Po návratu na stránku ji můžeš jedním kliknutím obnovit. Koncept se sám smaže, jakmile se recenze úspěšně přidá do seznamu.\n\n👉 Klikni pro ukázku',
        },
      },
    ],
  },
  {
    id: 'film',
    category: 'Stránka filmu',
    iconPath: 'M3 4h18v16H3zM8 4v16M16 4v16M3 9h5M3 15h5M16 9h5M16 15h5',
    items: [
      {
        type: 'toggle',
        id: 'cc-ratings-from-favorites',
        storageKey: RATINGS_FROM_FAVORITES_KEY,
        defaultValue: true,
        requiresLogin: true,
        label: 'Průměr od oblíbených',
        tooltip: '',
        eventName: 'cc-ratings-from-favorites-toggled',
        infoIcon: {
          url: 'https://i.imgur.com/99jlBJd.png',
          text: 'Přidá doplňující průměrné hodnocení vypočítané z oblíbených uživatelů.\n\n👉 Klikni pro ukázku',
        },
      },
      {
        type: 'toggle',
        id: 'cc-ratings-estimate',
        storageKey: RATINGS_ESTIMATE_KEY,
        defaultValue: true,
        requiresLogin: true,
        label: 'Procenta i pod 10 hodnocení',
        keywords: 'vypočtení %',
        tooltip: '',
        eventName: 'cc-ratings-estimate-toggled',
        infoIcon: {
          url: 'https://i.imgur.com/ySdMhXt.png',
          text: 'Dopočítá a zobrazí hodnocení i u filmů s méně než 10 hodnoceními.\n\n👉 Klikni pro ukázku',
        },
      },
      {
        type: 'toggle',
        id: 'cc-revert-star-style',
        storageKey: REVERT_STAR_STYLE_KEY,
        defaultValue: true,
        requiresLogin: false,
        label: 'Hvězdičky bez šedého pozadí',
        keywords: 'vrátit styl hvězd',
        tooltip: '',
        eventName: 'cc-revert-star-style-toggled',
        infoIcon: {
          url: `${HELP_IMAGE_BASE}help/vratit-styl-hvezd.png`,
          text: 'Zobrazení hvězdiček v hodnocení bez šedého pozadí.\n\n👉 Klikni pro ukázku',
        },
      },
      {
        type: 'toggle',
        id: 'cc-enable-gallery-image-links',
        storageKey: GALLERY_IMAGE_LINKS_ENABLED_KEY,
        defaultValue: true,
        requiresLogin: false,
        label: 'Velikosti obrázků v galerii',
        keywords: 'formáty',
        tooltip: '',
        eventName: 'cc-gallery-image-links-toggled',
        infoIcon: {
          url: 'https://i.imgur.com/2KEixfW.png',
          text: 'U obrázků v galerii filmu zobrazí tlačítka pro otevření v různých velikostech.\n\n👉 Klikni pro ukázku',
        },
      },
      {
        type: 'group',
        id: 'cc-hide-film-actions',
        storageKey: FILM_ACTIONS_HIDE_KEY,
        defaultValue: false,
        requiresLogin: false,
        label: 'Skrýt tlačítka',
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
        label: 'Skrýt záložky',
        tooltip: '',
        infoIcon: {
          url: `${HELP_IMAGE_BASE}help/skryt-zalozky-u-filmu.png`,
          text: 'Skryje vybrané záložky pod filmem. Ostatní se pak vejdou na řádek a neschovávají se pod „další“.\n\n👉 Klikni pro ukázku',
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
        id: 'cc-hide-selected-reviews',
        storageKey: HIDE_SELECTED_REVIEWS_KEY,
        defaultValue: false,
        requiresLogin: false,
        label: 'Skrýt recenze vybraných lidí',
        keywords: 'uživatelé',
        tooltip: '',
        infoIcon: {
          url: 'https://i.imgur.com/bk53rbW.png',
          text: 'Skryje recenze lidí, které nechcete číst. Jméno přidáte tady, nebo ikonou oka u recenze.\n\n👉 Klikni pro ukázku',
        },
        eventName: 'cc-hide-selected-reviews-updated',
        groupToggleId: 'cc-hide-reviews-group-toggle',
        groupBodyId: 'cc-hide-reviews-group-body',
        collapsedKey: HIDE_REVIEWS_SECTION_COLLAPSED_KEY,
        callback: 'updateHideReviewsUI',
        childrenHtml: `
            <label class="cc-form-field">
                <span>Jména uživatelů (potvrďte Enterem)</span>
                <div class="cc-pill-input-container" id="cc-hide-reviews-pill-container">
                    <div class="cc-pills" id="cc-hide-reviews-pills"></div>
                    <input type="text" data-bwignore="true" id="cc-hide-reviews-pill-input" placeholder="Přidat jméno..." />
                </div>
            </label>`,
      },
    ],
  },
  {
    id: 'discussions',
    category: 'Diskuze',
    iconPath: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
    items: [
      {
        type: 'toggle',
        id: 'cc-enable-self-reply',
        storageKey: SELF_REPLY_IN_DISCUSSIONS_KEY,
        defaultValue: true,
        requiresLogin: true,
        label: 'Reagovat i na vlastní příspěvky',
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
        label: 'Odkaz na příspěvek',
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
        label: 'Skrývat vybrané moje diskuze',
        infoIcon: {
          url: `${HELP_IMAGE_BASE}changelog/0.10.0-moje-diskuze.png`,
          text: 'Na stránce Diskuze - Moje a sledované přidá k vlastním diskuzím tlačítko pro skrytí. Skryté diskuze lze kdykoli obnovit přes "Skryté (N)" v záhlaví seznamu.\n\n👉 Klikni pro ukázku',
        },
        tooltip: '',
        eventName: MY_DISCUSSIONS_UPDATED_EVENT,
      },
    ],
  },
  {
    id: 'links',
    category: 'Odkazy a náhledy',
    iconPath: 'M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1.5 1.5M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1.5-1.5',
    items: [
      {
        type: 'group',
        id: 'cc-enable-hover-previews',
        storageKey: HOVER_PREVIEW_ENABLED_KEY,
        defaultValue: true,
        requiresLogin: false,
        label: 'Náhledy po najetí myší',
        keywords: 'délka mezipaměti cache',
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
      {
        type: 'group',
        id: 'cc-enable-link-icons',
        storageKey: LINK_ICONS_ENABLED_KEY,
        defaultValue: true,
        requiresLogin: false,
        label: 'Ikony u odkazů',
        keywords: 'pozice před za',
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
    id: 'creators',
    category: 'Herci a tvůrci',
    iconPath: 'M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM3.5 21a8.5 8.5 0 0 1 17 0',
    items: [
      {
        type: 'toggle',
        id: 'cc-show-all-creator-tabs',
        storageKey: SHOW_ALL_CREATOR_TABS_KEY,
        defaultValue: true,
        requiresLogin: false,
        label: 'Všechny záložky vedle sebe',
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
        label: 'Jeden film na řádek',
        keywords: 'filmografie',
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
