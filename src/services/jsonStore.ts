/** Hibatűrő JSON olvasás/írás a Storage-ba: semmilyen tárhelyhiba nem dönti el a játékot. */
export function readJson(storage: Storage, key: string): unknown {
  try {
    const raw = storage.getItem(key);
    return raw == null ? undefined : JSON.parse(raw);
  } catch {
    return undefined;
  }
}

export function writeJson(storage: Storage, key: string, value: unknown): void {
  try { storage.setItem(key, JSON.stringify(value)); } catch { /* privát mód / megtelt tárhely: játék megy tovább */ }
}

export function removeKey(storage: Storage, key: string): void {
  try { storage.removeItem(key); } catch { /* ld. fent */ }
}

export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
export const isNonNegInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;
