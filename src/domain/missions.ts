import { CONFIG } from '../config/gameConfig';
import { distractors, ITEMS, sameItem, type Item } from './items';
import type { Rng } from './rng';

export type MissionLevel = 1 | 2 | 3 | 4 | 5;
/** `streak`: hány egymást követő küldetés ment már majdnem hibátlanul. */
export type MissionSkill = { level: MissionLevel; streak: 0 | 1 };

export const START_SKILL: Readonly<MissionSkill> = Object.freeze({ level: 1, streak: 0 });

/** Igazodó nehézség: két jó küldetés után fel, sok tévesztés után le, egyébként marad. */
export function nextSkill(s: MissionSkill, wrong: number): MissionSkill {
  if (wrong >= CONFIG.levelDownMinWrong) return { level: Math.max(1, s.level - 1) as MissionLevel, streak: 0 };
  if (wrong > CONFIG.levelUpMaxWrong) return { level: s.level, streak: 0 };
  if (s.streak === 0) return { level: s.level, streak: 1 };
  return { level: Math.min(5, s.level + 1) as MissionLevel, streak: 0 };
}

export class CollectMission {
  have = 0;
  wrong = 0;

  constructor(readonly target: Item, readonly need: number) {}

  get done(): boolean { return this.have >= this.need; }
}

const pick = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)]!;

export class MissionRunner {
  private mission: CollectMission | null = null;
  private skill_: MissionSkill;
  private gapS = 0;
  private distractorsInRow = 0;
  private lastTarget: Item | null = null;

  constructor(private readonly rng: Rng, skill: MissionSkill) {
    this.skill_ = { ...skill };
    this.start();
  }

  get current(): CollectMission | null { return this.mission; }
  get skill(): MissionSkill { return this.skill_; }

  update(dt: number): void {
    if (this.mission) return;
    this.gapS -= dt;
    if (this.gapS <= 0) this.start();
  }

  /** A következő útra kerülő tárgy; két küldetés között nincs. */
  nextItem(): Item | null {
    if (!this.mission) return null;
    const { target } = this.mission;
    const { level } = this.skill;
    if (level < 3 || this.distractorsInRow >= CONFIG.maxDistractorsInRow || this.rng() >= CONFIG.distractorChance) {
      this.distractorsInRow = 0;
      return target;
    }
    this.distractorsInRow++;
    const sameShape = level === 4 || (level === 5 && this.rng() < 0.5);
    return pick(this.rng, distractors(target, sameShape));
  }

  collect(item: Item): 'match' | 'other' | 'complete' {
    const m = this.mission;
    if (!m) return 'other';
    if (!sameItem(item, m.target)) {
      m.wrong++;
      return 'other';
    }
    m.have++;
    if (!m.done) return 'match';
    this.skill_ = nextSkill(this.skill_, m.wrong);
    this.mission = null;
    this.gapS = CONFIG.missionGapS;
    return 'complete';
  }

  private start(): void {
    const last = this.lastTarget;
    const target = pick(this.rng, last ? ITEMS.filter(i => !sameItem(i, last)) : ITEMS);
    this.lastTarget = target;
    this.distractorsInRow = 0;
    this.mission = new CollectMission(target, CONFIG.missionNeed[this.skill.level - 1]!);
  }
}
