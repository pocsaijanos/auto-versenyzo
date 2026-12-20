/** Minden hangolható szám egy helyen (lásd: tervezési dokumentum, Global Constraints). */
export const CONFIG = {
  logicalWidth: 540,
  logicalHeight: 960,
  laneCount: 3,
  roadX: 120,
  roadWidth: 300,
  laneChangeMs: 250,
  sensitivityDeg: { low: 10, medium: 7, high: 5 },
  /** Sávváltás után ellenkező irányú váltás csak ennyi középen töltött idő után (visszalendülés ellen). */
  reboundRestS: 0.25,
  /** A semleges tartás lassú követése, amíg nincs kormányzás (poll-onkénti súly). */
  neutralFollow: 0.01,
  /** Az út görgetési sebessége, logikai px/s. */
  scrollSpeed: 135,
  /** A forgalom saját sebessége a játékoséhoz képest. */
  trafficSpeedFactor: 0.45,
  /** Csillagonként ennyivel nő a sebesség (összeadódik); ütközéskor visszaáll 1-re. */
  starSpeedStep: 0.08,
  /** A gyorsulás felső határa (túlingerlés ellen). */
  maxSpeedFactor: 1.6,
  /** Sebességváltozás simítási időállandója (s) – nincs hirtelen ugrás. */
  speedEaseS: 0.4,
  invulnerableS: 1,
  rideDurationsS: [120, 180, 300] as const,
  defaultRideS: 180,
  unlockCosts: [5, 15, 25, 35, 45, 55, 65] as const,
  maxDtS: 0.05,
  restAfterRides: 3,
  maxVehiclesOnScreen: 5,
  longPressMs: 2000,
  minTouchTarget: 80,
  /** A játékos autójának függőleges középpontja. */
  playerY: 800,
  carWidth: 56,
  carHeight: 90,
  sceneInputLockMs: 400,
} as const;

export type RideSeconds = (typeof CONFIG.rideDurationsS)[number];
export type Sensitivity = keyof typeof CONFIG.sensitivityDeg;
