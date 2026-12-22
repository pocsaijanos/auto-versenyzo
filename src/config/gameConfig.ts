/** Minden hangolható szám egy helyen (lásd: tervezési dokumentum, Global Constraints). */
export const CONFIG = {
  logicalWidth: 540,
  logicalHeight: 960,
  laneCount: 3,
  roadX: 120,
  roadWidth: 300,
  laneChangeMs: 250,
  /** Az út görgetési sebessége, logikai px/s. */
  scrollSpeed: 135,
  /** A forgalom saját sebessége a játékoséhoz képest. */
  trafficSpeedFactor: 0.45,
  /** Csillagonként ennyivel nő a sebesség (összeadódik); ütközéskor visszaáll 1-re. */
  starSpeedStep: 0.16,
  /** A gyorsulás felső határa (túlingerlés ellen). */
  maxSpeedFactor: 2,
  /** Sebességváltozás simítási időállandója (s) – nincs hirtelen ugrás. */
  speedEaseS: 0.25,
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
  /** Dudálásra a játékos előtt ennyi px-en belül (középponttól) álló autó félrehúzódik. */
  honkYieldRangePx: 360,
  /** A félrehúzódó autó sávváltása – lassú, nyugodt mozgás. */
  yieldLaneChangeMs: 700,
  /** Átsorolás előtt ennyi ideig villog az index (csak ha az autó elég messze van). */
  yieldSignalS: 0.6,
  /** Ennél közelebbi autó nem vár a villogással, rögtön elindul (különben vizuálisan rácsúszna). */
  yieldSignalMinDistPx: 220,
  /** Az index villogási periódusa (s). */
  blinkPeriodS: 0.5,
  /** Gyűjtendő darabszám küldetésszintenként (1–5). */
  missionNeed: [1, 3, 3, 4, 5] as const,
  /** Két küldetés közötti szünet (s). */
  missionGapS: 8,
  missionRewardStars: 2,
  /** Két küldetéstárgy között legalább ennyi út telik el (px). */
  itemGapPx: 780,
  maxDistractorsInRow: 2,
  /** Ekkora eséllyel jön csali a 3. szinttől. */
  distractorChance: 0.4,
  /** Legfeljebb ennyi tévesztés számít jó küldetésnek… */
  levelUpMaxWrong: 1,
  /** …ennyitől viszont egy szinttel lejjebb lépünk. */
  levelDownMinWrong: 3,
  /** Küldetéspanel: az első küldetés ennyi ideig látszik nagyban… */
  missionIntroS: 2.5,
  /** …majd ennyi idő alatt húzódik a panelbe. */
  missionShrinkS: 0.4,
  /** Kész küldetés teli panelje ennyi ideig marad. */
  missionDoneHoldS: 1.2,
  /** A panel be- és elhalványulása. */
  missionFadeS: 0.4,
  /** A frissen begyűjtött tárgy lágy „pukkanása”. */
  missionPopS: 0.3,
  /** Útközbeni események időpontja a menethossz arányában… */
  eventSlots: [0.3, 0.62] as const,
  /** …a leghosszabb (5 perces) menetben. */
  eventSlotsLong: [0.2, 0.42, 0.64] as const,
  /** Zebra: a helyszín ezen az y-on állítja meg az autót. */
  crossingStopY: 650,
  /** Ennyi idő alatt ér át a kacsacsalád (s). */
  crossingWaitS: 4.5,
  /** Ennyi tétlenség után az autó magától indul (s). */
  eventAutoGoS: 4,
  /** A megállás előtti lassulás hossza fék nélkül, ill. fékezve (px). */
  rampPx: 200,
  brakeRampPx: 400,
  brakeRewardStars: 1,
  /** Elágazás: ennyi ideig látszik a megjegyzendő kép (s)… */
  forkShowS: 2.5,
  /** …majd ennyi ideig semmi. */
  forkHideS: 2,
  /** A kép lágy be- és elhalványulása a bemutatón belül (s). */
  forkFadeS: 0.3,
  /** A sziget hossza: `y − forkIslandPx … y`. */
  forkIslandPx: 420,
  forkRewardStars: 2,
  /** Ettől az y-tól a középső sáv zárt, a benne haladót az autó balra viszi… */
  forkForceY: 650,
  /** …és addig zárt, amíg a sziget vége (y − hossz) ennél feljebb van. */
  forkClearY: 845,
  /** Itt dől el az oldal a pillanatnyi sávból. */
  forkDecideY: 800,
  /** Járműfeladat: a helyszín ezen az y-on állítja meg az autót. */
  jobStopY: 760,
  jobSteps: 3,
  /** Két lépés között legalább ennyi idő telik el (s); a lépés animációja is eddig tart. */
  jobPressGapS: 0.5,
  /** Ennyi lépés nélküli idő után egy lépés magától megtörténik (s). */
  jobAutoStepS: 4,
  jobRewardStars: 2,
  /** Az utolsó lépés animációja után ennyi ideig még látszik a kész helyszín (s). */
  jobEnjoyS: 0.8,
  /** Az akciógomb ennyi idő alatt jelenik meg, ill. tűnik el (s). */
  actionFadeS: 0.25,
  /** Ennyin belül a második koppintás nem lép még egyet (ügyetlen dupla koppintás). */
  actionRepressS: 0.25,
} as const;

export type RideSeconds = (typeof CONFIG.rideDurationsS)[number];
