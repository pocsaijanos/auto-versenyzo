/** A látványvázlat (mockups/latvany-vazlat.html) pasztell palettája. */
export const P = {
  bg: '#efe7d8', page: '#f4efe6', panel: '#fffaf2', ink: '#5b5a57', muted: 'rgba(91,90,87,.35)',
  grass: '#cfe3c4', grassDot: '#bcd6b0', road: '#a9b4bf', roadEdge: '#e9e4da', lane: '#eef0f1',
  star: '#f5d37a', starEdge: '#e2b955', glass: '#d8e7ef', wheel: '#6d6f73', shadow: 'rgba(60,60,60,.12)',
  lock: '#cfc8bb', lockWheel: '#bdb5a7', green: '#9cc69b', blue: '#8fb8de', red: '#e59a8c', track: '#ece4d4',
  sand: '#efe0bd', sea: '#a9cfe0', forest: '#b5d1a8', tree: '#93b98a', barn: '#d99a8c', flower: '#f2bfd0', night: '#55607a',
} as const;

/** Küldetéstárgyak: kitöltés és körvonal. A piros és a zöld világosságban is eltér (színtévesztés). */
export const ITEM_PAINT = {
  red: { fill: '#d2604f', edge: '#9c3d31' },
  yellow: { fill: '#f8d558', edge: '#b88f1f' },
  blue: { fill: '#6c9bd6', edge: '#426a9e' },
  green: { fill: '#9fd48c', edge: '#5c9450' },
} as const;
