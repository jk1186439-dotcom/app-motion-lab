export type Theme = 'dark' | 'light' | 'glass';
export interface AppMeta {
  id: string; name: string; description: string; accent: string; icon: string;
  defaultScreen: string; screens: { id: string; name: string }[];
  tags: string[]; gestures: string[]; effects: string[]; testHints: string;
  load: () => Promise<{ default: AppModule }>;
}
export interface Ctx {
  screen: string;
  storage: { get<T>(k: string, d: T): T; set(k: string, v: unknown): void; remove(k: string): void };
  motion: { reduced: boolean; speed: number };
  feedback: { toast(msg: string, action?: { label: string; fn: () => void }): void; sound(): void; vibrate(): void };
  onState(state: Record<string, unknown>): void;
  setScreen(id: string): void;
  setTheme(t: Theme): void;
}
export interface AppModule {
  mount(container: HTMLElement, ctx: Ctx): (() => void) | void;
}
declare global { interface Window { __APP_STATE__?: Record<string, unknown> } }
