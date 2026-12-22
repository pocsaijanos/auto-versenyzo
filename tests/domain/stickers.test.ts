import { describe, it, expect } from 'vitest';
import { STICKERS, stickerForRide, ownedStickers } from '../../src/domain/stickers';

describe('matricák a menet sorszámából', () => {
  it('15 különböző matrica van', () => { expect(new Set(STICKERS).size).toBe(15); });
  it('az első kör a célhoz illik', () => {
    expect([0, 1, 2, 3, 4].map(stickerForRide)).toEqual(['chick', 'shell', 'balloon', 'cookie', 'hedgehog']);
  });
  it('a második tanyai menet új matricát ad', () => { expect(stickerForRide(5)).toBe('cow'); });
  it('15 menet után újrakezdi', () => { expect(stickerForRide(15)).toBe('chick'); });
  it('az album a menetszámból számolódik és nem csordul túl', () => {
    expect(ownedStickers(0)).toEqual([]);
    expect(ownedStickers(6)).toEqual(STICKERS.slice(0, 6));
    expect(ownedStickers(40)).toEqual(STICKERS);
  });
});
