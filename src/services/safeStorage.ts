/** localStorage, ha elérhető; különben memóriában tartott tároló (pl. letiltott sütik, sandbox). */
export function safeStorage(win: Window): Storage {
  try {
    const s = win.localStorage;
    const k = '__probe__'; s.setItem(k, '1'); s.removeItem(k);
    return s;
  } catch {
    const m = new Map<string, string>();
    return {
      get length() { return m.size; },
      clear: () => m.clear(),
      getItem: k => m.get(k) ?? null,
      key: i => [...m.keys()][i] ?? null,
      removeItem: k => { m.delete(k); },
      setItem: (k, v) => { m.set(k, String(v)); },
    };
  }
}
