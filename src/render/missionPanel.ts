import { CONFIG } from '../config/gameConfig';
import type { CollectMission } from '../domain/missions';
import { drawItem } from './items';
import { rr } from './shapes';

export const INTRO_S = CONFIG.missionIntroS;
export const DONE_HOLD_S = CONFIG.missionDoneHoldS;
export const FADE_S = CONFIG.missionFadeS;

const SLOT = 64, PAD = 8, TOP = 84, ITEM = 50, INTRO_Y = 340;

/** A panel időzítése: mit mutat, mennyire látszik, hol tart a bemutató és a „pukkanás”. */
export class MissionHud {
  mission: CollectMission | null = null;
  /** A menet első küldetésénél 0-ról indul, a többinél végtelen (nincs bemutató). */
  introT = 0;
  alpha = 0;
  popT = Infinity;
  private fadeInT = 0;
  private doneT = 0;
  private have = 0;

  constructor(first: CollectMission | null) { this.show(first); }

  update(dt: number, current: CollectMission | null): void {
    if (current && current !== this.mission) {
      this.introT = Infinity; // bemutató csak a menet elején (konstruktor)
      this.show(current);
    }
    const m = this.mission;
    if (!m) return;
    this.introT += dt;
    this.fadeInT += dt;
    if (m.have > this.have) { this.have = m.have; this.popT = 0; } else this.popT += dt;
    // A kész küldetést a futtató már eldobta; a teli panel még kicsit itt marad.
    if (m.done && m !== current) this.doneT += dt;
    const out = 1 - Math.max(0, this.doneT - DONE_HOLD_S) / FADE_S;
    this.alpha = Math.max(0, Math.min(1, this.fadeInT / FADE_S, out));
    if (out <= 0) this.mission = null;
  }

  private show(m: CollectMission | null): void {
    this.mission = m;
    this.fadeInT = this.doneT = this.alpha = 0;
    this.have = m?.have ?? 0;
    this.popT = Infinity;
  }
}

/** 0: teli szín, 1: halvány „még hiányzik”. A bemutató alatt teli, az összehúzódással együtt halványul. */
export function ghostAmount(introT: number): number {
  const k = Math.min(1, Math.max(0, (introT - INTRO_S) / CONFIG.missionShrinkS));
  return k * k * (3 - 2 * k);
}

/** `introT` < INTRO_S: nagy kártya az út felett, utána lágyan a felső panelbe húzódik. */
export function drawMissionPanel(c: CanvasRenderingContext2D, m: CollectMission, introT: number, alpha = 1, popT = Infinity): void {
  const w = m.need * SLOT + PAD * 2;
  const ghost = ghostAmount(introT);
  const big = 1 - ghost; // 1: nagy bemutató, 0: panel
  const scale = 1 + (Math.min(2, 400 / w) - 1) * big;
  const panelY = TOP + SLOT / 2;
  c.save();
  c.globalAlpha = alpha;
  c.translate(CONFIG.logicalWidth / 2, panelY + (INTRO_Y - panelY) * big);
  c.scale(scale, scale);
  c.fillStyle = 'rgba(255,250,242,.94)'; rr(c, -w / 2, -SLOT / 2, w, SLOT, SLOT / 2); c.fill();
  for (let i = 0; i < m.need; i++) {
    const pop = i === m.have - 1 && popT < CONFIG.missionPopS ? 0.2 * Math.sin((Math.PI * popT) / CONFIG.missionPopS) : 0;
    drawItem(c, m.target, -w / 2 + PAD + SLOT * (i + 0.5), 0, ITEM * (1 + pop), i < m.have ? 0 : ghost);
  }
  c.restore();
}
