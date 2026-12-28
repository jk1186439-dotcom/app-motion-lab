const mem = new Map<string, string>();
let ok: boolean | null = null;
export function storageAvailable(): boolean {
  if (ok !== null) return ok;
  try { localStorage.setItem('__aml_probe__', '1'); localStorage.removeItem('__aml_probe__'); ok = true; }
  catch { ok = false; }
  return ok;
}
export const store = {
  get<T>(key: string, def: T): T {
    try {
      const raw = storageAvailable() ? localStorage.getItem(key) : mem.get(key) ?? null;
      return raw === null ? def : (JSON.parse(raw) as T);
    } catch { return def; }
  },
  set(key: string, v: unknown): void {
    try { if (storageAvailable()) localStorage.setItem(key, JSON.stringify(v)); else mem.set(key, JSON.stringify(v)); } catch { mem.set(key, JSON.stringify(v)); }
  },
  remove(key: string): void { try { localStorage.removeItem(key); } catch { /* noop */ } mem.delete(key); },
};
export const NS = 'app-motion-lab';
export function appStorage(appId: string) {
  const prefix = `${NS}:app:${appId}:`;
  return {
    get: <T>(k: string, d: T): T => store.get(prefix + k, d),
    set: (k: string, v: unknown): void => store.set(prefix + k, v),
    remove: (k: string): void => store.remove(prefix + k),
  };
}
