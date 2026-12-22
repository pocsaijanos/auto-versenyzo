import type { SteerIntent } from '../domain/PlayerCar';

export interface InputProvider {
  start(): void;
  stop(): void;
  /** Az utolsó lekérdezés óta keletkezett sávváltási szándék (egyszer adja vissza). */
  poll(): SteerIntent;
  /** Függő szándék törlése (menet elején és szünet után). */
  clear(): void;
}

/**
 * ←/→ billentyű (asztali gép). Az érintéses sávváltást és a gombokat a menet-jelenet kezeli,
 * logikai koordinátákban.
 */
export class KeyboardInput implements InputProvider {
  private pending: SteerIntent = 0;
  constructor(private readonly win: Window) {}
  private readonly onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') this.pending = -1;
    else if (e.key === 'ArrowRight') this.pending = 1;
  };
  start(): void { this.win.addEventListener('keydown', this.onKey); }
  stop(): void { this.win.removeEventListener('keydown', this.onKey); }
  poll(): SteerIntent { const p = this.pending; this.pending = 0; return p; }
  clear(): void { this.pending = 0; }
}
