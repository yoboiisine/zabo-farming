/**
 * Moisture band tokens — the single source of truth for the dry / moderate / wet
 * vocabulary shared by the dial, the status chip, the chart and the tiles.
 *
 * Inks are the 600 steps: they clear 3:1 on white, so they are safe for the 2px
 * chart stroke and the large dial numeral. The 700 steps carry small text, where
 * 4.5:1 is required. Each band clears 3:1 against the light card surface.
 *
 * Note: 'moderate' green and 'dry' amber sit at Delta E 7.9 under protanopia, so
 * these colours are never the only signal — every use pairs them with a text
 * label (chip, tooltip, legend).
 */

export const OPTIMAL_MIN = 30;
export const OPTIMAL_MAX = 70;

/** The target band reads as "good" whatever the current reading is. */
export const OPTIMAL_ZONE = '#10b981';

export type MoistureBand = 'dry' | 'moderate' | 'wet';

export interface MoistureBandStyle {
  id: MoistureBand;
  label: string;
  /** 600 step — 2px marks and large numerals (>= 3:1 on white). */
  ink: string;
  /** 700 step — small text on tinted surfaces (>= 4.5:1 on white). */
  chipInk: string;
  /** Dial arc gradient, light to ink. */
  arcFrom: string;
  arcTo: string;
  /** Translucent hue for the arc glow. */
  glow: string;
  chipBg: string;
  chipRing: string;
}

export const MOISTURE_BANDS: Record<MoistureBand, MoistureBandStyle> = {
  dry: {
    id: 'dry',
    label: 'Dry',
    ink: '#d97706',
    chipInk: '#b45309',
    arcFrom: '#fbbf24',
    arcTo: '#d97706',
    glow: 'rgba(217, 119, 6, 0.40)',
    chipBg: '#fffbeb',
    chipRing: '#fde68a'
  },
  moderate: {
    id: 'moderate',
    label: 'Moderate',
    ink: '#059669',
    chipInk: '#047857',
    arcFrom: '#34d399',
    arcTo: '#059669',
    glow: 'rgba(5, 150, 105, 0.40)',
    chipBg: '#ecfdf5',
    chipRing: '#a7f3d0'
  },
  wet: {
    id: 'wet',
    label: 'Wet',
    ink: '#0284c7',
    chipInk: '#0369a1',
    arcFrom: '#38bdf8',
    arcTo: '#0284c7',
    glow: 'rgba(2, 132, 199, 0.38)',
    chipBg: '#f0f9ff',
    chipRing: '#bae6fd'
  }
};

export function moistureBand(moisture: number): MoistureBandStyle {
  if (moisture < OPTIMAL_MIN) return MOISTURE_BANDS.dry;
  if (moisture < OPTIMAL_MAX) return MOISTURE_BANDS.moderate;
  return MOISTURE_BANDS.wet;
}
