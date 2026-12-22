import type { Scene } from '../core/SceneManager';
import { VEHICLES, progressToNext, unlockedCount, vehicleBarFraction, type VehicleId } from '../domain/vehicles';
import { P } from '../render/palette';
import { rr, star } from '../render/shapes';
import { drawButton, drawStarBar, hit, makeButton } from '../render/ui';
import { drawVehicle } from '../render/vehicleSprites';
import { fillBg, H, W } from './common';
import { landmark, SCENERY } from '../render/RideRenderer';
import { CONFIG } from '../config/gameConfig';
import type { DestinationId } from '../domain/destinations';
import type { AppContext } from './AppContext';
import { stickerForRide, type StickerId } from '../domain/stickers';
import { drawGiftBox, drawSticker } from '../render/stickers';

export type RideResult = { stars: number; destination?: DestinationId };

const STAR_STEP_S = 0.3, SHOWCASE_S = 2.2, REST_DELAY_S = 1.5;
/** Ajándék: ha senki nem nyúl hozzá, ennyi idő után magától kinyílik; utána ennyivel jönnek a gombok. */
const GIFT_AUTO_OPEN_S = 3, AFTER_GIFT_S = 1;
const GIFT_X = W / 2 + 150, GIFT_Y = H * 0.62;

export type GiftState = 'hidden' | 'closed' | 'open';

export class ArrivalScene implements Scene {
  readonly newVehicle: VehicleId | null;
  /** A most befejezett menet matricája (a menetszám növelése előtti értékből). */
  readonly sticker: StickerId;
  readonly againButton = makeButton('again', W / 2 - 120, H - 120, 120);
  readonly garageButton = makeButton('garage', W / 2 + 120, H - 120, 120);
  private readonly before: number;
  private readonly vehicle: VehicleId;
  private readonly restDue: boolean;
  private t = 0;
  private shown = 0;
  private left = false;
  private openedAt = Infinity;
  /** Nagy, gyerekujjnak kényelmes érintési terület a doboz körül. */
  readonly giftBox = { x: GIFT_X - 95, y: GIFT_Y - 90, w: 190, h: 170 };

  constructor(private readonly app: AppContext, readonly result: RideResult) {
    const p = app.progress.load();
    this.before = p.totalStars;
    this.sticker = stickerForRide(p.ridesCompleted);
    this.vehicle = p.selected;
    const after = p.totalStars + result.stars;
    app.progress.save({ ...p, totalStars: after, ridesCompleted: p.ridesCompleted + 1 });
    const u0 = unlockedCount(p.totalStars), u1 = unlockedCount(after);
    this.newVehicle = u1 > u0 ? VEHICLES[u1 - 1]! : null;
    app.session.ridesThisSession++;
    this.restDue = app.session.ridesThisSession % CONFIG.restAfterRides === 0;
  }

  enter(): void { this.app.audio.play('arrive'); }

  private get starsDoneAt(): number { return 0.8 + this.result.stars * STAR_STEP_S; }
  private get animDoneAt(): number { return this.starsDoneAt + (this.newVehicle ? SHOWCASE_S : 0); }
  private get giftAt(): number { return this.animDoneAt; }
  get giftState(): GiftState { return this.t < this.giftAt ? 'hidden' : this.t >= this.openedAt ? 'open' : 'closed'; }
  private get settledAt(): number { return this.openedAt + AFTER_GIFT_S; }
  get buttonsVisible(): boolean { return !this.restDue && this.t >= this.settledAt; }

  private openGift(): void {
    if (this.giftState !== 'closed') return;
    this.openedAt = this.t;
    this.app.audio.play('gift');
  }

  update(dt: number): void {
    const prev = this.t;
    this.t += dt;
    const n = Math.max(0, Math.min(this.result.stars, Math.floor((this.t - 0.8) / STAR_STEP_S) + 1));
    if (this.t >= 0.8 && n > this.shown) { this.shown = n; this.app.audio.play('tap'); }
    if (this.newVehicle && prev < this.starsDoneAt && this.t >= this.starsDoneAt) this.app.audio.play('unlock');
    if (this.giftState === 'closed' && this.t >= this.giftAt + GIFT_AUTO_OPEN_S) this.openGift();
    if (this.restDue && !this.left && this.t >= this.settledAt + REST_DELAY_S) { this.left = true; this.app.nav.rest(); }
  }

  render(c: CanvasRenderingContext2D): void {
    const dest = this.result.destination ?? 'farm';
    fillBg(c, SCENERY[dest].ground);
    c.fillStyle = SCENERY[dest].edge; c.fillRect(CONFIG.roadX - 8, 0, CONFIG.roadWidth + 16, H);
    c.fillStyle = P.road; c.fillRect(CONFIG.roadX, 0, CONFIG.roadWidth, H);
    landmark(c, dest, 220);
    const prog = progressToNext(this.before + this.shown);
    drawStarBar(c, prog.complete ? 'trophy' : vehicleBarFraction(prog));
    drawVehicle(c, this.vehicle, W / 2, H * 0.6, 2.2);
    // a következő csillag repül a sávba
    if (this.shown < this.result.stars && this.t >= 0.8) {
      const k = ((this.t - 0.8) % STAR_STEP_S) / STAR_STEP_S;
      star(c, W / 2 + (56 - W / 2) * k, H * 0.45 + (50 - H * 0.45) * k, 24 - k * 8);
    }
    if (this.newVehicle && this.t >= this.starsDoneAt) {
      const k = Math.min(1, (this.t - this.starsDoneAt) / 0.8), e = 1 - (1 - k) ** 3;
      c.fillStyle = `rgba(255,250,242,${0.9 * e})`; rr(c, 70, 150, W - 140, 300, 40); c.fill();
      drawVehicle(c, this.newVehicle, W / 2, 300 - (1 - e) * 60, 2.6 * e + 0.01);
    }
    if (this.giftState !== 'hidden') {
      const k = Math.min(1, (this.t - this.giftAt) / 0.5), drop = (1 - (1 - k) ** 3);
      const lid = this.giftState === 'open' ? Math.min(1, (this.t - this.openedAt) / 0.5) : 0;
      drawGiftBox(c, GIFT_X, GIFT_Y - (1 - drop) * 80, lid);
      if (lid > 0) drawSticker(c, this.sticker, GIFT_X, GIFT_Y - 60 - lid * 70, 0.4 + 0.6 * lid);
    }
    if (this.buttonsVisible) {
      drawButton(c, this.againButton, P.green);
      drawButton(c, this.garageButton, P.blue);
    }
  }

  onPointer(x: number, y: number, type: 'down' | 'up'): void {
    if (type !== 'down') return;
    if (this.giftState === 'closed' && hit(this.giftBox, x, y)) { this.openGift(); return; }
    if (!this.buttonsVisible) return;
    if (hit(this.againButton, x, y)) { this.app.audio.play('tap'); this.app.nav.ride(); }
    else if (hit(this.garageButton, x, y)) { this.app.audio.play('tap'); this.app.nav.garage(); }
  }
}
