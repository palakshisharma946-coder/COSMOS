import { PLANETS } from '../data/solarSystemData.js';

/**
 * COSMIC TIME MACHINE — Deterministic simplified circular orbital model.
 * Note: Positions are computed from sidereal orbital periods and initial
 * reference angles around a consistent epoch (2026-01-01 UTC). They are
 * illustrative astronomical approximations, not precision long-term ephemerides.
 */

export const EPOCH_MS = Date.UTC(2026, 0, 1, 0, 0, 0);
export const MS_PER_DAY = 86_400_000;

export const MIN_DATE_MS = Date.UTC(1900, 0, 1, 0, 0, 0);
export const MAX_DATE_MS = Date.UTC(2200, 0, 1, 0, 0, 0);

export const MIN_SIM_DAYS = (MIN_DATE_MS - EPOCH_MS) / MS_PER_DAY;
export const MAX_SIM_DAYS = (MAX_DATE_MS - EPOCH_MS) / MS_PER_DAY;
export const INITIAL_SIM_DAYS = 0;

export const TIME_SPEEDS = [
  { id: 'realtime', label: 'Real Time', shortLabel: 'Real', daysPerSec: 1 / 86_400 },
  { id: 'day', label: '1 Day / Second', shortLabel: '1D/s', daysPerSec: 1 },
  { id: 'month', label: '1 Month / Second', shortLabel: '1M/s', daysPerSec: 30.4375 },
  { id: 'year', label: '1 Year / Second', shortLabel: '1Y/s', daysPerSec: 365.25 },
  { id: 'decade', label: '10 Years / Second', shortLabel: '10Y/s', daysPerSec: 3_652.5 },
  { id: 'century', label: '100 Years / Second', shortLabel: '100Y/s', daysPerSec: 36_525 },
];

export const DEFAULT_SPEED_ID = 'month';

export function getSpeedById(id) {
  return TIME_SPEEDS.find((s) => s.id === id) || TIME_SPEEDS[2];
}

export function clampSimDays(days) {
  return Math.max(MIN_SIM_DAYS, Math.min(MAX_SIM_DAYS, days));
}

export function simDaysToDateString(days) {
  const date = new Date(EPOCH_MS + days * MS_PER_DAY);
  const year = date.getUTCFullYear();
  const month = date.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }).toUpperCase();
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${month} ${day}, ${year}`;
}

export function simDaysToProgress(days) {
  return ((days - MIN_SIM_DAYS) / (MAX_SIM_DAYS - MIN_SIM_DAYS)) * 100;
}

const TWO_PI = Math.PI * 2;

export function normalizeAngle(rad) {
  const m = rad % TWO_PI;
  return m < 0 ? m + TWO_PI : m;
}

/**
 * Exact closed-form circular orbital longitude for a given simulation day offset.
 */
export function getPlanetAngleForDay(planet, simDays) {
  const period = planet.orbitalPeriodDays || 365.256;
  return normalizeAngle(planet.initialAngle + (TWO_PI * simDays) / period);
}

/**
 * Compute the smallest circular arc (radians) enclosing a list of angles.
 */
function smallestCircularSpan(angles) {
  if (angles.length <= 1) return 0;
  const sorted = [...angles].sort((a, b) => a - b);
  let maxGap = sorted[0] + TWO_PI - sorted[sorted.length - 1];
  for (let i = 1; i < sorted.length; i++) {
    const gap = sorted[i] - sorted[i - 1];
    if (gap > maxGap) maxGap = gap;
  }
  return TWO_PI - maxGap;
}

/**
 * Honest heliocentric planetary alignment detector.
 * Only flags genuinely notable groupings (never ordinary 2- or 3-planet pairs):
 * - Grand / Major cluster: 5+ planets within 42°
 * - Notable 4-planet conjunction: 4 planets within 26°
 */
export function detectPlanetaryAlignment(anglesMap) {
  const entries = PLANETS.map((p) => ({
    id: p.id,
    name: p.shortName,
    accent: p.accent,
    angle: normalizeAngle(anglesMap[p.id] ?? p.initialAngle),
  })).sort((a, b) => a.angle - b.angle);

  let best = null;
  const n = entries.length;

  // Test every contiguous circular window of size 4..8
  for (let start = 0; start < n; start++) {
    for (let len = n; len >= 4; len--) {
      const group = [];
      for (let k = 0; k < len; k++) {
        group.push(entries[(start + k) % n]);
      }
      const spanRad = smallestCircularSpan(group.map((g) => g.angle));
      const spanDeg = (spanRad * 180) / Math.PI;

      const qualifies =
        (len >= 5 && spanDeg <= 42) ||
        (len === 4 && spanDeg <= 26);

      if (qualifies) {
        // Prefer larger count first, then tighter angular arc
        if (
          !best ||
          len > best.planets.length ||
          (len === best.planets.length && spanDeg < best.spanDeg)
        ) {
          best = {
            key: group
              .map((g) => g.id)
              .sort()
              .join('-'),
            label:
              len >= 6
                ? `Rare ${len}-Planet Alignment`
                : len === 5
                  ? `Major 5-Planet Alignment`
                  : `4-Planet Conjunction`,
            spanDeg: Math.round(spanDeg),
            planets: group.map(({ id, name, accent }) => ({ id, name, accent })),
          };
        }
      }
    }
  }

  return best;
}

