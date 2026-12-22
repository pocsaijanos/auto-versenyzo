export type SoundName = 'chime' | 'bump' | 'arrive' | 'unlock' | 'tap' | 'boost' | 'horn' | 'gift' | 'step' | CountSound | 'missionDone';
export type CountSound = `count${1 | 2 | 3 | 4 | 5}`;

/** f2: ha megadott, a hang f-ről f2-re csúszik (pl. gyorsulás „suhanása”). */
type Note = { f: number; f2?: number; at: number; dur: number; peak: number; type: OscillatorType };

const PENTA = [392, 440, 523.25, 587.33, 659.25]; // G A C D E – nyugodt, disszonancia nélküli
/** Számolás: a begyűjtött darabbal együtt emelkedő hang. */
const count = (i: number): Note[] => [{ f: PENTA[i]!, at: 0, dur: 0.3, peak: 0.2, type: 'sine' }];
const SOUNDS: Record<SoundName, Note[]> = {
  count1: count(0), count2: count(1), count3: count(2), count4: count(3), count5: count(4),
  // Kész küldetés: az utolsó számoló hang után indul, hogy ne mosódjon rá.
  missionDone: [783.99, 1046.5, 1318.5].map((f, i) => ({ f, at: 0.3 + i * 0.14, dur: 0.5, peak: 0.2, type: 'sine' as const })),
  // Tablethangszórón is jól hallható, de puha (lassú felfutás, csak szinusz/háromszög).
  chime: [{ f: 1046.5, at: 0, dur: 0.35, peak: 0.25, type: 'sine' }, { f: 1318.5, at: 0.08, dur: 0.4, peak: 0.2, type: 'sine' }],
  bump: [{ f: 160, at: 0, dur: 0.25, peak: 0.3, type: 'triangle' }],
  tap: [{ f: 660, at: 0, dur: 0.12, peak: 0.15, type: 'sine' }],
  // Egy elvégzett lépés: a koppanásnál teltebb, felfelé lépő „plim-plim”.
  step: [{ f: 587.33, at: 0, dur: 0.22, peak: 0.18, type: 'sine' }, { f: 880, at: 0.09, dur: 0.3, peak: 0.16, type: 'sine' }],
  // Barátságos „tü-tü” dudálás: két rövid, puha háromszöghang.
  horn: [{ f: 415.3, at: 0, dur: 0.16, peak: 0.22, type: 'triangle' }, { f: 415.3, at: 0.2, dur: 0.2, peak: 0.22, type: 'triangle' }],
  // Ajándék kinyitása: emelkedő csillogás + csengő.
  gift: [{ f: 523.25, f2: 1046.5, at: 0, dur: 0.35, peak: 0.16, type: 'sine' }, { f: 1318.5, at: 0.3, dur: 0.5, peak: 0.2, type: 'sine' }],
  boost: [{ f: 260, f2: 720, at: 0, dur: 0.45, peak: 0.18, type: 'triangle' }],
  arrive: [523.25, 659.25, 783.99, 1046.5].map((f, i) => ({ f, at: i * 0.22, dur: 0.6, peak: 0.25, type: 'triangle' as const })),
  unlock: [392, 523.25, 659.25, 783.99, 1046.5].map((f, i) => ({ f, at: i * 0.16, dur: 0.7, peak: 0.22, type: 'sine' as const })),
};
const ATTACK_S = 0.03;
const MUSIC_STEP_S = 0.75;
const MUSIC_PEAK = 0.08;

/** Szintetizált, halk, puha hangok. Hang csak felhasználói gesztusban hívott unlock() után szól. */
export class AudioService {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sound = true;
  private music = false;
  private musicOn = false;
  private musicClock = 0;
  private musicIdx = 0;

  constructor(private readonly ctxFactory: () => AudioContext | null) {}

  async unlock(): Promise<void> {
    try {
      if (!this.ctx) {
        this.ctx = this.ctxFactory();
        if (this.ctx) { this.master = this.ctx.createGain(); this.master.gain.value = 1; this.master.connect(this.ctx.destination); }
      }
      if (this.ctx && this.ctx.state !== 'running') await this.ctx.resume();
    } catch { this.ctx = null; this.master = null; }
  }

  setEnabled(sound: boolean, music: boolean): void {
    this.sound = sound; this.music = music;
    if (!music) this.musicOn = false;
  }

  play(name: SoundName): void {
    if (!this.sound) return;
    for (const n of SOUNDS[name]) this.note(n);
  }

  startMusic(): void { if (this.music) { this.musicOn = true; this.musicClock = MUSIC_STEP_S; } }
  stopMusic(): void { this.musicOn = false; }

  /** A játékciklusból hívva ütemezi a háttérzene következő hangjait. */
  tickMusic(dt: number): void {
    if (!this.musicOn || !this.music) return;
    this.musicClock += dt;
    while (this.musicClock >= MUSIC_STEP_S) {
      this.musicClock -= MUSIC_STEP_S;
      const seq = [0, 2, 4, 2, 1, 3, 2, 0];
      const f = PENTA[seq[this.musicIdx++ % seq.length]!]!;
      this.note({ f: f / 2, at: 0, dur: 1.2, peak: MUSIC_PEAK, type: 'sine' });
    }
  }

  private note(n: Note): void {
    const ctx = this.ctx, master = this.master;
    if (!ctx || !master || ctx.state !== 'running') return;
    try {
      const t = ctx.currentTime + n.at;
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = n.type; osc.frequency.setValueAtTime(n.f, t);
      if (n.f2) osc.frequency.linearRampToValueAtTime(n.f2, t + n.dur * 0.8);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(n.peak, t + ATTACK_S);
      g.gain.exponentialRampToValueAtTime(0.0001, t + n.dur);
      osc.connect(g); g.connect(master);
      osc.start(t); osc.stop(t + n.dur + 0.05);
    } catch { /* hang nélkül is megy a játék */ }
  }
}
