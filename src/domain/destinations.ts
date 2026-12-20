export const DESTINATIONS = ['farm', 'beach', 'playground', 'grandma', 'forest'] as const;
export type DestinationId = (typeof DESTINATIONS)[number];

export function destinationFor(rideIndex: number): DestinationId {
  const n = DESTINATIONS.length;
  return DESTINATIONS[((Math.floor(rideIndex) % n) + n) % n]!;
}
