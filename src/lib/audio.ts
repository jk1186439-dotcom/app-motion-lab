let ac: AudioContext | null = null;
export function blip(enabled: boolean): void {
  if (!enabled) return;
  try {
    ac ??= new AudioContext();
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.value = 660; o.type = 'sine';
    g.gain.setValueAtTime(0.08, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.14);
    o.connect(g).connect(ac.destination);
    o.start(); o.stop(ac.currentTime + 0.15);
  } catch { /* audio unavailable */ }
}
