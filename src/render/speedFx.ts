import { CONFIG } from '../config/gameConfig';

/** Csillagfelvételkor ennyi px-t „ugrik” előre az autó (nyugodt, rövid mozdulat). */
export const SURGE_PX = 16;
const SURGE_S = 0.5, SURGE_PEAK_S = 0.12;

/** Előrelendülés (negatív y = előre) a csillag óta eltelt idő függvényében; csillagon kívül pontosan 0. */
export function surgeOffset(sinceStarS: number): number {
  if (!(sinceStarS >= 0 && sinceStarS < SURGE_S)) return 0;
  const t = sinceStarS;
  const k = t < SURGE_PEAK_S ? Math.sin((t / SURGE_PEAK_S) * Math.PI / 2)
    : 0.5 * (1 + Math.cos(((t - SURGE_PEAK_S) / (SURGE_S - SURGE_PEAK_S)) * Math.PI));
  return -SURGE_PX * k;
}

export type Streak = { x: number; y: number; len: number; alpha: number };

const MAX_STREAKS = 10, PERIOD = 960 + 200;
// Determinisztikus, egyenletes oszlop-elosztás (nincs villódzás, nincs véletlen).
const COLS = [0.12, 0.62, 0.32, 0.88, 0.2, 0.74, 0.45, 0.06, 0.55, 0.94];

/** Sebességvonalak az úton: alapsebességnél nincs, maximumnál több és hosszabb, de halvány marad. */
export function speedStreaks(speedFactor: number, scrollPx: number): Streak[] {
  const k = Math.min(1, Math.max(0, (speedFactor - 1) / (CONFIG.maxSpeedFactor - 1)));
  if (k <= 0) return [];
  const n = Math.max(1, Math.round(MAX_STREAKS * k));
  const out: Streak[] = [];
  for (let i = 0; i < n; i++) {
    const y = ((i * 397 + scrollPx * 1.6) % PERIOD) - 100;
    out.push({ x: CONFIG.roadX + 12 + (COLS[i] ?? 0.5) * (CONFIG.roadWidth - 24), y, len: 40 + 70 * k, alpha: 0.15 + 0.25 * k });
  }
  return out;
}
