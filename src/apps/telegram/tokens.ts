// Messenger module design tokens. UI/UX study, not affiliated with Telegram.
export const TMA = {
  color: {
    accent: '#0088CC', accentActive: '#40A7E3',
    canvasLight: '#FFFFFF', canvasDark: '#212121', canvasOled: '#000000',
    bubbleOut: '#2B86FD', bubbleInLight: '#FFFFFF', bubbleInDark: '#2C2C2E',
    textLight: '#000000', textDark: '#FFFFFF',
    secondary: '#8E8E93', secondaryDark: 'rgba(255,255,255,0.6)',
    chatBgLight: '#E6EBEE', chatBgDark: '#0E1621',
    danger: '#FF3B30', success: '#34C759',
  },
  size: {
    fontBubble: 17, fontName: 17, fontTime: 11,
    bubbleRadius: 17, bubbleNotch: 6,
    bigEmoji: 72, sticker: 128,
    touchMin: 44, composerHeight: 44, navHeight: 64, avatar: 54, avatarSmall: 40,
  },
  glass: { blur: 20, saturate: 1.8, indicatorMs: 250 },
  z: { nav: 20, menu: 30, overlay: 40 },
  motion: {
    pushCurve: 'cubic-bezier(0.32, 0.72, 0, 1)', pushMs: 300,
    sharedCurve: 'cubic-bezier(0.2, 0.0, 0.0, 1.0)',
    easeOutBack: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
    longPressMs: 150, longPressScale: 0.98, longPressMoveTolerancePx: 10,
    swipeReplyPx: 56, swipeReplyStrongPx: 96, swipeReplyVelocityPxPerMs: 0.3,
    pullDamping: 0.5, pullThreshold: 64,
  },
} as const;

// Swipe-reply needs displacement AND end velocity, so a slow drag past 56px
// does not misfire; a displacement far past the threshold always triggers.
export function swipeReplyTriggered(dx: number, velocityPxPerMs = 0): boolean {
  if (dx <= -TMA.motion.swipeReplyStrongPx) return true;
  return dx <= -TMA.motion.swipeReplyPx && velocityPxPerMs >= TMA.motion.swipeReplyVelocityPxPerMs;
}
export function longPressWithinTolerance(dx: number, dy: number): boolean {
  return Math.hypot(dx, dy) <= TMA.motion.longPressMoveTolerancePx;
}
export function longPressTriggered(elapsedMs: number): boolean {
  return elapsedMs >= TMA.motion.longPressMs;
}
export function pullOffset(dy: number): number {
  return Math.max(0, dy) * TMA.motion.pullDamping;
}
