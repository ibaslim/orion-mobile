/** Geo Fencing's live planes and ships. Colours are the web's. */

/** Plane colours by altitude: each up to its `below`, in feet. */
export const ALTITUDE_COLORS = [
  { below: 3000, color: '#f97316' },
  { below: 10000, color: '#facc15' },
  { below: 18000, color: '#22c55e' },
  { below: 25000, color: '#06b6d4' },
  { below: 35000, color: '#2563eb' },
  { below: 45000, color: '#a855f7' },
  { below: Infinity, color: '#ef4444' },
] as const;
export const GROUND_COLOR = '#6b7280';
export const SHIP_COLOR = '#38bdf8';
/** Around every marker, so the light colours show on the light map too. */
export const MARKER_OUTLINE = '#020617';

/** A ship's `nav_status`, as AIS numbers them. 15 is "not defined". */
export const NAV_STATUS: Readonly<Record<number, string>> = {
  0: 'Under way, engine on',
  1: 'At anchor',
  2: 'Not under command',
  3: 'Restricted in movement',
  4: 'Limited by its draught',
  5: 'Moored',
  6: 'Aground',
  7: 'Fishing',
  8: 'Under way, sailing',
  11: 'Towing astern',
  12: 'Pushing ahead or towing alongside',
  14: 'Distress beacon active',
};

/** A ship's `ship_type`, as AIS numbers them: one by one, then by tens. */
const SHIP_TYPES: Readonly<Record<number, string>> = {
  30: 'Fishing',
  31: 'Towing',
  32: 'Towing',
  33: 'Dredger',
  34: 'Diving support',
  35: 'Military',
  36: 'Sailing',
  37: 'Pleasure craft',
  50: 'Pilot vessel',
  51: 'Search and rescue',
  52: 'Tug',
  53: 'Port tender',
  54: 'Anti-pollution',
  55: 'Law enforcement',
  58: 'Medical transport',
};
const SHIP_TYPE_TENS: Readonly<Record<number, string>> = {
  2: 'Wing in ground',
  4: 'High-speed craft',
  6: 'Passenger',
  7: 'Cargo',
  8: 'Tanker',
  9: 'Other',
};
export const shipType = (code: number): string | undefined => SHIP_TYPES[code] ?? SHIP_TYPE_TENS[Math.floor(code / 10)];
