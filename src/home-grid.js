/*
 * Pure layout of the homepage panels: how wide each one is in a given order and where the CSS grid
 * (`grid-auto-flow: row dense`) puts it. The edit mode uses it to know, while dragging, where a panel
 * would land, without measuring elements that are just moving.
 *
 * An item is { key, kind }, kind being:
 *   'full' | 'half'   as ČSFD has them
 *   'trailers'        leaves room for the boxes that directly follow it, otherwise takes the full width;
 *                     the user can choose either (isWide, isKeptNarrow)
 *   'side'            one of the small boxes beside the trailers; anywhere else a half
 */
export const GRID_COLUMNS = 10;
const HALF = 5;
export const TRAILERS_COLUMNS = 7;
const SIDE = 3;
const MAX_SIDE_BOXES = 2;

/** `order` completed with the keys only `others` has, each behind the key it follows there. */
export function mergeOrder(order, others) {
  const merged = [...order];
  let previous = null;
  others.forEach((key) => {
    if (!merged.includes(key)) merged.splice(previous === null ? 0 : merged.indexOf(previous) + 1, 0, key);
    previous = key;
  });
  return merged;
}

/** How many of the small boxes directly follow the trailers. */
export function countSideBoxes(items) {
  const start = items.findIndex(({ kind }) => kind === 'trailers') + 1;
  if (start === 0) return 0;
  let count = 0;
  while (count < MAX_SIDE_BOXES && items[start + count]?.kind === 'side') count++;
  return count;
}

/**
 * Adds `span` (columns), `rows` and `isDocked` (box beside the trailers) to the items. In the edit
 * mode all rows are equally high and the trailers always take two, so that they can be recognised.
 */
export function sizeItems(
  items,
  { isWide = false, isKeptNarrow = false, isNarrow = false, isEditing = false } = {},
) {
  const trailersIndex = items.findIndex(({ kind }) => kind === 'trailers');
  const docked = isWide || isNarrow ? 0 : countSideBoxes(items);
  return items.map((item, index) => {
    const isDocked = docked > 0 && index > trailersIndex && index <= trailersIndex + docked;
    let span = GRID_COLUMNS;
    if (isDocked) span = SIDE;
    else if (item.kind === 'trailers' && (docked > 0 || (isKeptNarrow && !isNarrow))) span = TRAILERS_COLUMNS;
    else if (!isNarrow && (item.kind === 'half' || item.kind === 'side')) span = HALF;
    let rows = 1;
    if (item.kind === 'trailers') rows = isEditing ? 2 : Math.max(docked, 1);
    else if (isDocked && isEditing && docked === 1) rows = 2;
    return { ...item, span, isDocked, rows };
  });
}

/**
 * Cells as the dense grid assigns them: every item takes the first free place from the top. The boxes
 * beside the trailers never go into an earlier gap, the whole row is reserved for them.
 */
export function packItems(items) {
  const taken = [];
  const isFree = (row, column, { span, rows }) => {
    for (let y = row; y < row + rows; y++) {
      for (let x = column; x < column + span; x++) if (taken[y]?.[x]) return false;
    }
    return true;
  };
  let nextDocked = null;
  return items.map((item) => {
    if (item.isDocked) return { ...item, ...nextDocked, row: nextDocked.row++ };
    const isWithBoxes = item.kind === 'trailers' && item.span < GRID_COLUMNS;
    const place = findPlace(isWithBoxes ? { ...item, span: GRID_COLUMNS } : item);
    if (isWithBoxes) nextDocked = { row: place.row, column: item.span };
    return { ...item, ...place };
  });

  function findPlace(item) {
    for (let row = 0; ; row++) {
      for (let column = 0; column + item.span <= GRID_COLUMNS; column++) {
        if (!isFree(row, column, item)) continue;
        for (let y = row; y < row + item.rows; y++) {
          taken[y] = taken[y] || [];
          for (let x = column; x < column + item.span; x++) taken[y][x] = true;
        }
        return { row, column };
      }
    }
  }
}

/** The order as the eye reads it: dense packing may show a later panel in an earlier gap. */
export function toVisualOrder(items, options) {
  return packItems(sizeItems(items, options))
    .sort((a, b) => a.row - b.row || a.column - b.column)
    .map(({ key, kind }) => ({ key, kind }));
}

/**
 * Every order the panel can be moved to. The trailers take the boxes beside them along and nothing
 * can be put in between.
 */
export function listMoves(items, key, options = {}) {
  const sized = sizeItems(items, options);
  const start = items.findIndex((item) => item.key === key);
  const docked = sized.filter(({ isDocked }) => isDocked).length;
  const length = items[start].kind === 'trailers' ? 1 + docked : 1;
  const moved = items.slice(start, start + length);
  const rest = [...items.slice(0, start), ...items.slice(start + length)];
  const isBetween = (index) =>
    moved[0].kind !== 'side' && sized.some((item) => item.isDocked && item.key === rest[index]?.key);

  const moves = [];
  for (let index = 0; index <= rest.length; index++) {
    if (isBetween(index)) continue;
    moves.push({ order: [...rest.slice(0, index), ...moved, ...rest.slice(index)], shift: index - start });
  }
  return moves;
}

/**
 * The order in which the dragged panel lands closest to `point` (centre of the card under the mouse).
 *
 * @param {{key: string, kind: string}[]} items - current order including the dragged panel
 * @param {{x: number, y: number}} point - relative to the grid
 * @param {{width: number, rowHeight: number, isWide?: boolean, isNarrow?: boolean, stickiness?: number}} options
 *   stickiness: how much closer (px) another place has to be, so that the panels do not flicker
 */
export function findDropOrder(items, key, point, { width, rowHeight, stickiness = 24, ...options }) {
  const getDistance = (order) => {
    const cell = packItems(sizeItems(order, options)).find((item) => item.key === key);
    const x = (cell.column + cell.span / 2) * (width / GRID_COLUMNS);
    const y = (cell.row + cell.rows / 2) * rowHeight;
    return Math.round(Math.hypot(x - point.x, y - point.y));
  };

  const [best] = listMoves(items, key, options)
    .map((move) => ({ ...move, distance: getDistance(move.order) }))
    .sort((a, b) => a.distance - b.distance || Math.abs(a.shift) - Math.abs(b.shift));
  return best.distance < getDistance(items) - stickiness ? best.order : items;
}
