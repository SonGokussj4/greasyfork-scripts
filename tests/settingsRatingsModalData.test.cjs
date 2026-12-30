const path = require('path');
const { pathToFileURL } = require('url');

let createRatingsCsv;
let filterRatingsRows;
let sortRows;
let toModalRows;

beforeAll(async () => {
  const moduleUrl = pathToFileURL(path.resolve(__dirname, '../src/settings-ratings-modal-data.js')).href;
  const ratingsModalData = await import(moduleUrl);
  createRatingsCsv = ratingsModalData.createRatingsCsv;
  filterRatingsRows = ratingsModalData.filterRatingsRows;
  sortRows = ratingsModalData.sortRows;
  toModalRows = ratingsModalData.toModalRows;
});

describe('settings ratings modal data helpers', () => {
  test('toModalRows normalizes rows for filtering, sorting and display', () => {
    const rows = toModalRows(
      [
        {
          userSlug: '78145-songokussj',
          movieId: 9499,
          name: 'Život je krásný',
          url: '9499-zivot-je-krasny',
          type: 'film',
          year: '1997',
          rating: 5,
          date: '03.03.2026',
        },
      ],
      'https://www.csfd.cz',
    );

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      name: 'Život je krásný',
      typeKey: 'movie',
      ratingBucket: '5',
      ratingText: '★★★★★',
      dateSortValue: 20260303,
    });
    expect(rows[0].url).toBe('https://www.csfd.cz/film/9499-zivot-je-krasny/');
    expect(rows[0].searchText.local).toBe('zivot je krasny');
  });

  const names = (rows, filters) => filterRatingsRows(rows, filters).rows.map((row) => row.name);

  test('search finds every word without diacritics, in the chosen fields only', () => {
    const rows = toModalRows([
      { name: 'The Incredibly Sad Princess', url: '10096-silene-smutna-princezna', type: 'film', rating: 4 },
      { name: 'Život je krásný', url: '9499-zivot-je-krasny', type: 'film', rating: 5 },
      { name: 'Pilot', url: '2-pilot', parentName: '77-spider-man', type: 'epizoda', rating: 3 },
    ]);

    expect(names(rows, { search: 'KRÁSNÝ zivot' })).toEqual(['Život je krásný']);
    expect(names(rows, { search: 'šíleně smutná' })).toEqual(['The Incredibly Sad Princess']);
    expect(names(rows, { search: 'smutna', fields: ['name'] })).toEqual([]);
    expect(names(rows, { search: 'spider-man' })).toEqual(['Pilot']);
    expect(names(rows, { search: 'spider-man', fields: ['name', 'local'] })).toEqual([]);
    expect(names(rows, { search: '9499' })).toEqual([]);
    expect(names(rows, { search: 'e.k.' })).toEqual([]);
    expect(names(rows, { search: 'Šíleně: smutná – princezna?' })).toEqual(['The Incredibly Sad Princess']);
  });

  test('/pattern/ is a regular expression and an invalid one hides nothing', () => {
    const rows = toModalRows([
      { name: 'Život je krásný', url: '9499-zivot-je-krasny', type: 'film', rating: 5 },
      { name: '.hack//SIGN', type: 'seriál', rating: 5 },
    ]);

    expect(names(rows, { search: '/^zivot/' })).toEqual(['Život je krásný']);
    expect(names(rows, { search: '/krásný$/' })).toEqual(['Život je krásný']);
    expect(names(rows, { search: '/JE\\s+krásný/' })).toEqual(['Život je krásný']);
    expect(names(rows, { search: '.hack//s' })).toEqual(['.hack//SIGN']);
    const invalid = filterRatingsRows(rows, { search: '/(/' });
    expect(invalid.isSearchInvalid).toBe(true);
    expect(invalid.rows).toHaveLength(2);
  });

  test('scopes hide deleted rows outside the deleted scope', () => {
    const rows = toModalRows([
      { name: 'Direct', type: 'film', rating: 4 },
      { name: 'Computed', type: 'seriál', rating: 3, computed: true },
      { name: 'Deleted', type: 'film', rating: null, deleted: true },
    ]);

    expect(names(rows, { scope: 'all' })).toEqual(['Direct', 'Computed']);
    expect(names(rows, { scope: 'direct' })).toEqual(['Direct']);
    expect(names(rows, { scope: 'computed' })).toEqual(['Computed']);
    expect(names(rows, { scope: 'deleted' })).toEqual(['Deleted']);
    expect(filterRatingsRows(rows, { scope: 'deleted' }).average).toBeNaN();
  });

  test('types, half stars, years and dates combine, with open-ended and swapped ranges', () => {
    const rows = toModalRows([
      { name: 'A', type: 'film', year: 1999, rating: 3.5, date: '31.12.2023' },
      { name: 'B', type: 'film', year: 2010, rating: 4, date: '01.01.2024' },
      { name: 'C', type: 'epizóda', year: 2025, rating: 0, date: '31.12.2024' },
      { name: 'D', type: 'séria', year: NaN, rating: 0.5, date: '' },
    ]);

    expect(names(rows, { types: new Set(['episode', 'season']) })).toEqual(['C', 'D']);
    expect(names(rows, { ratings: new Set(['3.5', '0']) })).toEqual(['A', 'C']);
    expect(names(rows, { yearFrom: 2010 })).toEqual(['B', 'C']);
    expect(names(rows, { yearTo: 2010 })).toEqual(['A', 'B']);
    expect(names(rows, { yearFrom: 2025, yearTo: 2010 })).toEqual(['B', 'C']);
    expect(names(rows, { dateFrom: 20240101, dateTo: 20241231 })).toEqual(['B', 'C']);
    expect(names(rows, { dateTo: 20231231 })).toEqual(['A']);
    expect(filterRatingsRows(rows, { yearFrom: 2010 }).average).toBe(2);
  });

  test('counts say what each option would show with the other filters applied', () => {
    const rows = toModalRows([
      { name: 'A', type: 'film', year: 1999, rating: 5, date: '01.05.2023' },
      { name: 'B', type: 'film', year: 1995, rating: 4, date: '01.05.2024' },
      { name: 'C', type: 'seriál', year: 2025, rating: 5, date: '01.05.2024' },
    ]);

    const result = filterRatingsRows(rows, { types: new Set(['movie']), ratings: new Set(['5']) });
    expect(result.rows.map((row) => row.name)).toEqual(['A']);
    expect(result.typeCounts).toEqual({ movie: 1, series: 1 });
    expect(result.ratingCounts).toEqual({ 5: 1, 4: 1 });
    expect(result.decadeCounts).toEqual({ 1990: 1 });
    expect(result.ratedYearCounts).toEqual({ 2023: 1 });
  });

  test('the token is shown for seasons and episodes only', () => {
    const rows = toModalRows([
      { name: 'Star Wars: Episode 4', type: 'film', seriesToken: 'E04' },
      { name: 'Arcane - Season 2', type: 'série', seriesToken: 'S02' },
    ]);
    expect(rows.map((row) => row.typeDisplay)).toEqual(['Film', 'Série · S02']);
  });

  test('sortRows does not mutate the input array', () => {
    const rows = toModalRows(
      [
        { name: 'B', type: 'film', rating: 2 },
        { name: 'A', type: 'film', rating: 5 },
      ],
      'https://www.csfd.cz',
    );

    const sorted = sortRows(rows, 'name', 'asc');
    expect(sorted.map((row) => row.name)).toEqual(['A', 'B']);
    expect(rows.map((row) => row.name)).toEqual(['B', 'A']);
  });

  test('sortRows keeps unknown numeric values last when sorting descending', () => {
    const rows = toModalRows(
      [
        { name: 'Unknown', type: 'film', year: '', rating: 0, deleted: true },
        { name: 'Five', type: 'film', year: '2026', rating: 5 },
        { name: 'Two', type: 'film', year: '2024', rating: 2 },
      ],
      'https://www.csfd.cz',
    );

    expect(sortRows(rows, 'year', 'desc').map((row) => row.name)).toEqual(['Five', 'Two', 'Unknown']);
  });

  test('createRatingsCsv includes status and escapes fields', () => {
    const rows = toModalRows(
      [{ name: 'Movie "quoted"', type: 'film', year: '2026', rating: 0, computed: true, movieId: 123 }],
      'https://www.csfd.cz',
    );

    const csv = createRatingsCsv(rows);
    expect(csv).toContain('"Movie ""quoted"""');
    expect(csv).toContain('"computed"');
    expect(csv).toContain('"123"');
  });

  test('reviews: joined to ratings, own rows for unrated titles, last columns of the CSV', () => {
    const review = (movieId, text, extra = {}) => ({ movieId, name: `R${movieId}`, type: 'movie', text, date: '01.02.2020', ...extra });
    const rows = toModalRows(
      [
        { movieId: 1, name: 'Rated', type: 'movie', rating: 4, date: '03.03.2023' },
        { movieId: 2, name: 'Plain', type: 'movie', rating: 2 },
        { movieId: 3, name: 'Unrated later', type: 'movie', rating: null, deleted: true },
      ],
      'https://www.csfd.cz',
      [review(1, 'Žlutý "kůň"\ndruhý řádek'), review(3, 'Zůstala'), review(4, 'Smazaná', { deleted: true })],
    );

    expect(names(rows, {})).toEqual(['Rated', 'Plain', 'R3', 'R4']);
    expect(names(rows, { scope: 'direct' })).toEqual(['Rated', 'Plain']);
    expect(names(rows, { scope: 'deleted' })).toEqual(['Unrated later']);
    expect(names(rows, { reviews: new Set(['with']) })).toEqual(['Rated', 'R3', 'R4']);
    expect(names(rows, { reviews: new Set(['without']) })).toEqual(['Plain']);
    expect(names(rows, { search: 'zluty', fields: ['review'] })).toEqual(['Rated']);
    expect(names(rows, { search: 'zluty' })).toEqual([]);
    const result = filterRatingsRows(rows, {});
    expect(result.average).toBe(3);
    expect(result.reviewCounts).toEqual({ with: 3, without: 1 });

    const lines = createRatingsCsv(rows).split('\r\n');
    expect(lines[0].endsWith('"Stav","Datum recenze","Recenze"')).toBe(true);
    expect(lines[1].endsWith('"direct","01.02.2020","Žlutý ""kůň""<br>druhý řádek"')).toBe(true);
    expect(lines[2].endsWith('"direct","",""')).toBe(true);
    expect(lines[4]).toContain('"R3","Film","","","",');
  });
});
