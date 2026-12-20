import type { DestinationId } from './destinations';

/** Az érkezéskor kapott meglepetés – minden célnak saját, a helyhez illő ajándéka van. */
export type GiftId = 'chick' | 'shell' | 'balloon' | 'cookie' | 'hedgehog';

const GIFTS: Record<DestinationId, GiftId> = {
  farm: 'chick', beach: 'shell', playground: 'balloon', grandma: 'cookie', forest: 'hedgehog',
};

export function giftFor(dest: DestinationId): GiftId { return GIFTS[dest]; }
