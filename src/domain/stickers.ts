/** Az érkezéskor kapott matrica: célállomásonként 3, soronként (kör) olvasva. */
export const STICKERS = [
  'chick', 'shell', 'balloon', 'cookie', 'hedgehog',
  'cow', 'crab', 'ball', 'cat', 'owl',
  'pig', 'sailboat', 'kite', 'teapot', 'squirrel',
] as const;
export type StickerId = (typeof STICKERS)[number];

/** A rideIndex-edik menet (0-tól) matricája; 15 menet után újrakezdi. */
export function stickerForRide(rideIndex: number): StickerId {
  const n = STICKERS.length;
  return STICKERS[((Math.floor(rideIndex) % n) + n) % n]!;
}

/** Az album a menetszámból számolódik: külön mentés nincs, és nem csordul túl. */
export function ownedStickers(ridesCompleted: number): readonly StickerId[] {
  return STICKERS.slice(0, Math.max(0, Math.min(STICKERS.length, Math.floor(ridesCompleted))));
}
