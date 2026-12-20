type Sentinel = { release(): Promise<void> };
type WakeLockApi = { request(type: 'screen'): Promise<Sentinel> };

/** Menet közben ébren tartja a képernyőt; támogatás hiányában csendben nem csinál semmit. */
export class WakeLockService {
  private sentinel: Sentinel | null = null;
  private wanted = false;

  constructor(private readonly nav: Navigator, private readonly doc: Document) {
    doc.addEventListener('visibilitychange', () => {
      if (this.wanted && this.doc.visibilityState === 'visible') void this.request();
    });
  }

  async acquire(): Promise<void> { this.wanted = true; await this.request(); }

  async release(): Promise<void> {
    this.wanted = false;
    const s = this.sentinel; this.sentinel = null;
    try { await s?.release(); } catch { /* már elengedve */ }
  }

  private async request(): Promise<void> {
    const api = (this.nav as unknown as { wakeLock?: WakeLockApi }).wakeLock;
    if (!api) return;
    try { this.sentinel = await api.request('screen'); } catch { this.sentinel = null; }
  }
}
