// Places memory cards around their pins so that no card covers another card, a pin, or an overlay
// such as the map legend, and prefers positions inside the visible part of the map.
// All positions are world pixels at the current zoom, so they line up with the map view.

export const CARD_WIDTH = 224;
export const CARD_HEIGHT = 172;
export const PIN_RADIUS = 19;
const CONNECTOR = 22; // Gap between the pin's edge and its card, drawn as a dashed line.
const MARGIN = 6; // Minimum space kept around cards and pins.

const W = CARD_WIDTH;
const H = CARD_HEIGHT;
const R = PIN_RADIUS;
const DIAGONAL = (R + CONNECTOR) * Math.SQRT1_2;

// Top-left corner of the card relative to the pin centre, in order of preference.
const CANDIDATES = [
  { x: -W / 2, y: -(H + R + CONNECTOR) }, // above
  { x: DIAGONAL, y: -(H + DIAGONAL) }, // above right
  { x: -(W + DIAGONAL), y: -(H + DIAGONAL) }, // above left
  { x: R + CONNECTOR, y: -H / 2 }, // right
  { x: -(W + R + CONNECTOR), y: -H / 2 }, // left
  { x: -W / 2, y: R + CONNECTOR }, // below
  { x: DIAGONAL, y: DIAGONAL }, // below right
  { x: -(W + DIAGONAL), y: DIAGONAL }, // below left
];

const overlapArea = (a, b) =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left))
  * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

const cardRect = (pin, offset) => ({
  left: pin.x + offset.x - MARGIN,
  top: pin.y + offset.y - MARGIN,
  right: pin.x + offset.x + W + MARGIN,
  bottom: pin.y + offset.y + H + MARGIN,
});

/** Area of `rect` that lies outside `view`. */
function areaOutside(rect, view) {
  if (!view) return 0;
  const area = (rect.right - rect.left) * (rect.bottom - rect.top);
  return area - overlapArea(rect, view);
}

/**
 * Chooses a card position for each pin. The selected pin is placed first and always gets a card,
 * in the position with the least overlap (then the least area outside `view`). Any other card is
 * shown only where it overlaps nothing and fits inside `view`; otherwise only its numbered pin shows.
 * @param {{ id: string, x: number, y: number }[]} pins Pin centres in pixels.
 * @param {string} [selectedId]
 * @param {{ view?: Rect, obstacles?: Rect[] }} [options] Visible map area, and other areas cards must avoid.
 *   A Rect is `{ left, top, right, bottom }` in the same pixels as the pins.
 * @returns {Map<string, { x: number, y: number } | null>} Card offset from the pin centre, or null when hidden.
 */
export function layoutCards(pins, selectedId, { view, obstacles = [] } = {}) {
  const pinRects = pins.map((pin) => ({
    left: pin.x - R - MARGIN,
    right: pin.x + R + MARGIN,
    top: pin.y - R - MARGIN,
    bottom: pin.y + R + MARGIN,
  }));
  const order = [...pins].sort((a, b) => Number(b.id === selectedId) - Number(a.id === selectedId));

  const placed = [];
  const offsets = new Map();
  for (const pin of order) {
    let best = null;
    for (const offset of CANDIDATES) {
      const rect = cardRect(pin, offset);
      const overlap = [...placed, ...pinRects, ...obstacles].reduce((total, other) => total + overlapArea(rect, other), 0);
      const outside = areaOutside(rect, view);
      // Overlaps always count more than being partly off screen.
      const score = overlap * 1000 + outside;
      if (!best || score < best.score) best = { offset, rect, overlap, score };
      if (score === 0) break;
    }

    // Other cards are shown only where they fit completely: no overlaps and fully inside the view.
    if (best.score === 0 || pin.id === selectedId) {
      offsets.set(pin.id, best.offset);
      placed.push(best.rect);
    } else {
      offsets.set(pin.id, null);
    }
  }
  return offsets;
}

/**
 * Dashed connector from the pin's edge to the nearest point of its card, relative to the pin centre.
 * @param {{ x: number, y: number }} offset Card offset from layoutCards.
 */
export function connectorLine(offset) {
  const nearestX = Math.min(Math.max(0, offset.x), offset.x + W);
  const nearestY = Math.min(Math.max(0, offset.y), offset.y + H);
  const length = Math.hypot(nearestX, nearestY) || 1;
  return {
    x1: (nearestX / length) * R,
    y1: (nearestY / length) * R,
    x2: nearestX,
    y2: nearestY,
  };
}
