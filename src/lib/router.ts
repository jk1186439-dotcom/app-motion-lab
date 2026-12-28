export interface Route { app: string; screen: string; theme: string; motion: string; id?: string }
export function parseRoute(hash: string): Partial<Route> {
  const q = hash.replace(/^#\/?/, '');
  const params = new URLSearchParams(q.startsWith('?') ? q.slice(1) : q);
  const out: Partial<Route> = {};
  for (const k of ['app', 'screen', 'theme', 'motion', 'id'] as const) {
    const v = params.get(k);
    if (v) out[k] = v;
  }
  return out;
}
export function buildHash(r: Route): string {
  return `#/?app=${encodeURIComponent(r.app)}&screen=${encodeURIComponent(r.screen)}&theme=${encodeURIComponent(r.theme)}&motion=${encodeURIComponent(r.motion)}${r.id ? `&id=${encodeURIComponent(r.id)}` : ''}`;
}
