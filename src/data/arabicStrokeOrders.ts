// Stroke order data for Arabic letters
// Each stroke is defined as a series of points with relative coordinates (0-100)
// Direction arrows and timing for animation

export interface StrokePoint {
  x: number;
  y: number;
}

export interface Stroke {
  points: StrokePoint[];
  type: 'curve' | 'line' | 'dot';
}

export interface StrokeOrder {
  letterId: string;
  strokes: Stroke[];
  direction: 'rtl' | 'ltr'; // Right-to-left or left-to-right for this letter
}

// Stroke data for Arabic letters (simplified representations)
// Coordinates are percentages (0-100) of the canvas
export const strokeOrders: StrokeOrder[] = [
  {
    letterId: 'alif',
    direction: 'rtl',
    strokes: [
      { type: 'line', points: [{ x: 50, y: 25 }, { x: 50, y: 75 }] },
    ],
  },
  {
    letterId: 'ba',
    direction: 'rtl',
    strokes: [
      { type: 'curve', points: [{ x: 75, y: 45 }, { x: 68, y: 48 }, { x: 60, y: 52 }, { x: 50, y: 55 }, { x: 40, y: 52 }, { x: 32, y: 48 }, { x: 25, y: 45 }] },
      { type: 'dot', points: [{ x: 50, y: 70 }] },
    ],
  },
  {
    letterId: 'ta',
    direction: 'rtl',
    strokes: [
      { type: 'curve', points: [{ x: 75, y: 48 }, { x: 68, y: 51 }, { x: 60, y: 55 }, { x: 50, y: 58 }, { x: 40, y: 55 }, { x: 32, y: 51 }, { x: 25, y: 48 }] },
      { type: 'dot', points: [{ x: 45, y: 35 }] },
      { type: 'dot', points: [{ x: 55, y: 35 }] },
    ],
  },
  {
    letterId: 'tha',
    direction: 'rtl',
    strokes: [
      { type: 'curve', points: [{ x: 75, y: 53 }, { x: 68, y: 56 }, { x: 60, y: 60 }, { x: 50, y: 62 }, { x: 40, y: 60 }, { x: 32, y: 56 }, { x: 25, y: 53 }] },
      { type: 'dot', points: [{ x: 40, y: 35 }] },
      { type: 'dot', points: [{ x: 50, y: 30 }] },
      { type: 'dot', points: [{ x: 60, y: 35 }] },
    ],
  },
  {
    letterId: 'jim',
    direction: 'rtl',
    strokes: [
      { type: 'curve', points: [{ x: 70, y: 30 }, { x: 55, y: 35 }, { x: 45, y: 50 }, { x: 50, y: 70 }, { x: 60, y: 75 }] },
      { type: 'dot', points: [{ x: 50, y: 50 }] },
    ],
  },
  {
    letterId: 'ha',
    direction: 'rtl',
    strokes: [
      { type: 'curve', points: [{ x: 70, y: 30 }, { x: 55, y: 35 }, { x: 45, y: 50 }, { x: 50, y: 70 }, { x: 60, y: 75 }] },
    ],
  },
  {
    letterId: 'kha',
    direction: 'rtl',
    strokes: [
      { type: 'curve', points: [{ x: 70, y: 35 }, { x: 55, y: 40 }, { x: 45, y: 55 }, { x: 50, y: 72 }, { x: 60, y: 77 }] },
      { type: 'dot', points: [{ x: 50, y: 22 }] },
    ],
  },
  {
    letterId: 'dal',
    direction: 'rtl',
    strokes: [
      { type: 'curve', points: [{ x: 65, y: 35 }, { x: 55, y: 30 }, { x: 45, y: 35 }, { x: 40, y: 50 }, { x: 35, y: 60 }] },
    ],
  },
  {
    letterId: 'dhal',
    direction: 'rtl',
    strokes: [
      { type: 'curve', points: [{ x: 65, y: 40 }, { x: 55, y: 35 }, { x: 45, y: 40 }, { x: 40, y: 55 }, { x: 35, y: 65 }] },
      { type: 'dot', points: [{ x: 55, y: 25 }] },
    ],
  },
  {
    letterId: 'ra',
    direction: 'rtl',
    strokes: [
      { type: 'curve', points: [{ x: 60, y: 40 }, { x: 50, y: 50 }, { x: 45, y: 60 }, { x: 40, y: 70 }] },
    ],
  },
  {
    letterId: 'zay',
    direction: 'rtl',
    strokes: [
      { type: 'curve', points: [{ x: 60, y: 45 }, { x: 50, y: 55 }, { x: 45, y: 65 }, { x: 40, y: 75 }] },
      { type: 'dot', points: [{ x: 55, y: 30 }] },
    ],
  },
  {
    letterId: 'sin',
    direction: 'rtl',
    strokes: [
      { type: 'curve', points: [{ x: 80, y: 50 }, { x: 70, y: 45 }, { x: 65, y: 50 }, { x: 60, y: 45 }, { x: 55, y: 50 }, { x: 50, y: 45 }, { x: 40, y: 50 }, { x: 30, y: 60 }, { x: 25, y: 75 }] },
    ],
  },
  {
    letterId: 'shin',
    direction: 'rtl',
    strokes: [
      { type: 'curve', points: [{ x: 80, y: 55 }, { x: 70, y: 50 }, { x: 65, y: 55 }, { x: 60, y: 50 }, { x: 55, y: 55 }, { x: 50, y: 50 }, { x: 40, y: 55 }, { x: 30, y: 65 }, { x: 25, y: 78 }] },
      { type: 'dot', points: [{ x: 55, y: 30 }] },
      { type: 'dot', points: [{ x: 65, y: 25 }] },
      { type: 'dot', points: [{ x: 75, y: 30 }] },
    ],
  },
  {
    letterId: 'sad',
    direction: 'rtl',
    strokes: [
      { type: 'curve', points: [{ x: 75, y: 45 }, { x: 60, y: 40 }, { x: 50, y: 50 }, { x: 55, y: 60 }, { x: 65, y: 55 }] },
      { type: 'curve', points: [{ x: 40, y: 50 }, { x: 30, y: 60 }, { x: 25, y: 75 }] },
    ],
  },
  {
    letterId: 'dad',
    direction: 'rtl',
    strokes: [
      { type: 'curve', points: [{ x: 75, y: 50 }, { x: 60, y: 45 }, { x: 50, y: 55 }, { x: 55, y: 65 }, { x: 65, y: 60 }] },
      { type: 'curve', points: [{ x: 40, y: 55 }, { x: 30, y: 65 }, { x: 25, y: 78 }] },
      { type: 'dot', points: [{ x: 60, y: 30 }] },
    ],
  },
  {
    letterId: 'taa',
    direction: 'rtl',
    strokes: [
      { type: 'curve', points: [{ x: 70, y: 45 }, { x: 55, y: 40 }, { x: 45, y: 50 }, { x: 50, y: 65 }, { x: 60, y: 60 }] },
      { type: 'line', points: [{ x: 50, y: 35 }, { x: 50, y: 25 }] },
    ],
  },
  {
    letterId: 'dhaa',
    direction: 'rtl',
    strokes: [
      { type: 'curve', points: [{ x: 70, y: 50 }, { x: 55, y: 45 }, { x: 45, y: 55 }, { x: 50, y: 68 }, { x: 60, y: 63 }] },
      { type: 'line', points: [{ x: 50, y: 38 }, { x: 50, y: 28 }] },
      { type: 'dot', points: [{ x: 60, y: 22 }] },
    ],
  },
  {
    letterId: 'ayn',
    direction: 'rtl',
    strokes: [
      { type: 'curve', points: [{ x: 65, y: 30 }, { x: 50, y: 35 }, { x: 45, y: 50 }, { x: 50, y: 65 }, { x: 55, y: 75 }] },
    ],
  },
  {
    letterId: 'ghayn',
    direction: 'rtl',
    strokes: [
      { type: 'curve', points: [{ x: 65, y: 35 }, { x: 50, y: 40 }, { x: 45, y: 55 }, { x: 50, y: 68 }, { x: 55, y: 78 }] },
      { type: 'dot', points: [{ x: 55, y: 22 }] },
    ],
  },
  {
    letterId: 'fa',
    direction: 'rtl',
    strokes: [
      { type: 'curve', points: [{ x: 70, y: 40 }, { x: 55, y: 35 }, { x: 45, y: 45 }, { x: 50, y: 55 }, { x: 60, y: 50 }] },
      { type: 'curve', points: [{ x: 35, y: 55 }, { x: 30, y: 65 }] },
      { type: 'dot', points: [{ x: 55, y: 25 }] },
    ],
  },
  {
    letterId: 'qaf',
    direction: 'rtl',
    strokes: [
      { type: 'curve', points: [{ x: 70, y: 45 }, { x: 55, y: 40 }, { x: 45, y: 50 }, { x: 50, y: 60 }, { x: 60, y: 55 }] },
      { type: 'curve', points: [{ x: 35, y: 60 }, { x: 30, y: 72 }] },
      { type: 'dot', points: [{ x: 50, y: 28 }] },
      { type: 'dot', points: [{ x: 60, y: 28 }] },
    ],
  },
  {
    letterId: 'kaf',
    direction: 'rtl',
    strokes: [
      { type: 'line', points: [{ x: 65, y: 30 }, { x: 65, y: 65 }] },
      { type: 'curve', points: [{ x: 65, y: 65 }, { x: 50, y: 70 }, { x: 35, y: 65 }] },
      { type: 'curve', points: [{ x: 55, y: 45 }, { x: 50, y: 50 }] },
    ],
  },
  {
    letterId: 'lam',
    direction: 'rtl',
    strokes: [
      { type: 'line', points: [{ x: 50, y: 20 }, { x: 50, y: 55 }] },
      { type: 'curve', points: [{ x: 50, y: 55 }, { x: 45, y: 65 }, { x: 40, y: 75 }] },
    ],
  },
  {
    letterId: 'mim',
    direction: 'rtl',
    strokes: [
      { type: 'curve', points: [{ x: 65, y: 40 }, { x: 50, y: 35 }, { x: 40, y: 45 }, { x: 45, y: 55 }, { x: 55, y: 50 }, { x: 60, y: 45 }] },
      { type: 'curve', points: [{ x: 45, y: 55 }, { x: 40, y: 65 }, { x: 35, y: 75 }] },
    ],
  },
  {
    letterId: 'nun',
    direction: 'rtl',
    strokes: [
      { type: 'curve', points: [{ x: 75, y: 55 }, { x: 60, y: 50 }, { x: 50, y: 55 }, { x: 40, y: 60 }, { x: 30, y: 70 }] },
      { type: 'dot', points: [{ x: 50, y: 40 }] },
    ],
  },
  {
    letterId: 'ha2',
    direction: 'rtl',
    strokes: [
      { type: 'curve', points: [{ x: 60, y: 40 }, { x: 45, y: 45 }, { x: 40, y: 55 }, { x: 50, y: 60 }, { x: 60, y: 55 }, { x: 55, y: 45 }] },
    ],
  },
  {
    letterId: 'waw',
    direction: 'rtl',
    strokes: [
      { type: 'curve', points: [{ x: 60, y: 35 }, { x: 45, y: 40 }, { x: 40, y: 55 }, { x: 50, y: 60 }, { x: 55, y: 50 }] },
      { type: 'curve', points: [{ x: 45, y: 60 }, { x: 40, y: 70 }, { x: 35, y: 78 }] },
    ],
  },
  {
    letterId: 'ya',
    direction: 'rtl',
    strokes: [
      { type: 'curve', points: [{ x: 75, y: 45 }, { x: 60, y: 40 }, { x: 50, y: 50 }, { x: 45, y: 60 }, { x: 35, y: 55 }] },
      { type: 'dot', points: [{ x: 45, y: 72 }] },
      { type: 'dot', points: [{ x: 55, y: 72 }] },
    ],
  },
];

export const getStrokeOrder = (letterId: string): StrokeOrder | undefined => {
  return strokeOrders.find(s => s.letterId === letterId);
};
