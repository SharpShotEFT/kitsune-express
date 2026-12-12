/**
 * Design tokens for Kitsune Express. Everything drawn on canvas pulls its
 * colours and type from here so the whole game reads as one storybook.
 */

export const COLORS = {
  ink: '#2b1d2e',
  parchment: '#f6ead2',
  parchmentShade: '#e6d3ae',
  crimson: '#c8423a',
  crimsonDark: '#8f2a26',
  foxOrange: '#e9853a',
  gold: '#f2c14e',
  brass: '#b88a3e',
  brassDark: '#6e4f22',
  tealSky: '#7fb7c9',
  roofRed: '#b5523b',
  timber: '#7a4b2e',
  stone: '#c9b89a',
  twilightViolet: '#4a3a6b',
  lanternGlow: 'rgba(255,190,90,0.6)',
  danger: '#d94b4b',
  ok: '#6fae5a',
  deepInk: '#1a1120',
  white: '#fff8ea',
  shadow: 'rgba(43,29,46,0.35)',
} as const;

export const FONTS = {
  display: 'Georgia, "Palatino Linotype", serif',
  ui: '"Trebuchet MS", "Segoe UI", sans-serif',
  mono: '"SFMono-Regular", Consolas, "Liberation Mono", monospace',
} as const;

export function uiFont(size: number, weight: 'normal' | 'bold' = 'normal'): string {
  return `${weight} ${size}px ${FONTS.ui}`;
}

export function displayFont(size: number, weight: 'normal' | 'bold' = 'bold'): string {
  return `${weight} ${size}px ${FONTS.display}`;
}

/** Spacing rhythm used by panels, buttons and HUD groups. */
export const SPACE = { xs: 4, sm: 8, md: 12, lg: 16 } as const;

export const RADIUS = { panel: 6, button: 4, pill: 999 } as const;
