import { DEFAULT_LOAN } from './finance'
import { DEFAULT_ROI, type RoiAssumptions } from './roi'

/**
 * The rental-return drill-down's state, carried in the query string.
 *
 * It follows the same rule as the map filters in `filters.ts`: the URL is the one source of truth,
 * and a value equal to its default is left out so a link stays short. That is what makes a
 * drill-down shareable -- paste the URL and the other person sees the same numbers, not a reset form.
 *
 * None of these keys overlap with FILTER_KEYS, so the map state and the ROI state survive each
 * other's writes.
 */

export interface RoiState extends RoiAssumptions {
  /** Expected gross monthly rent. `undefined` means "use the seeded estimate for this price". */
  rent: number | undefined
  downPct: number
  ratePct: number
  years: number
}

export const ROI_KEYS = ['rent', 'down', 'rate', 'term', 'vac', 'maint', 'capex', 'mgmt', 'close'] as const

/**
 * A starting rent when none is given. Seattle gross yields sit near 0.5% of price per month, so
 * this is a plausible opening figure and nothing more -- it is not a rent estimate, and the panel
 * says so. It disappears the moment someone types a real number, and a live rent source would
 * replace it outright.
 */
export function seedRent(price: number): number {
  return Math.round((price * 0.005) / 50) * 50
}

export function roiDefaults(ratePct = DEFAULT_LOAN.ratePct): RoiState {
  return { rent: undefined, downPct: DEFAULT_LOAN.downPct, ratePct, years: DEFAULT_LOAN.years, ...DEFAULT_ROI }
}

/** A finite, non-negative number, or `fallback` when the param is missing or malformed. */
function num(p: URLSearchParams, key: string, fallback: number): number {
  const raw = p.get(key)
  if (raw === null || raw.trim() === '') return fallback
  const n = Number(raw)
  return Number.isFinite(n) && n >= 0 ? n : fallback
}

export function parseRoi(p: URLSearchParams, ratePct?: number): RoiState {
  const d = roiDefaults(ratePct)
  const rent = p.get('rent')
  const parsedRent = rent === null ? NaN : Number(rent)
  return {
    rent: Number.isFinite(parsedRent) && parsedRent >= 0 ? parsedRent : undefined,
    downPct: num(p, 'down', d.downPct),
    ratePct: num(p, 'rate', d.ratePct),
    years: num(p, 'term', d.years) || d.years,
    vacancyPct: num(p, 'vac', d.vacancyPct),
    maintenancePct: num(p, 'maint', d.maintenancePct),
    capexPct: num(p, 'capex', d.capexPct),
    managementPct: num(p, 'mgmt', d.managementPct),
    closingPct: num(p, 'close', d.closingPct),
  }
}

/** Write `s` into a copy of `base`, dropping anything that equals the default. */
export function applyRoi(base: URLSearchParams, s: RoiState, ratePct?: number): URLSearchParams {
  const d = roiDefaults(ratePct)
  const p = new URLSearchParams(base)
  ROI_KEYS.forEach((k) => p.delete(k))
  const set = (key: string, value: number, fallback: number) => {
    if (Number.isFinite(value) && value !== fallback) p.set(key, String(value))
  }
  if (s.rent !== undefined && Number.isFinite(s.rent)) p.set('rent', String(s.rent))
  set('down', s.downPct, d.downPct)
  set('rate', s.ratePct, d.ratePct)
  set('term', s.years, d.years)
  set('vac', s.vacancyPct, d.vacancyPct)
  set('maint', s.maintenancePct, d.maintenancePct)
  set('capex', s.capexPct, d.capexPct)
  set('mgmt', s.managementPct, d.managementPct)
  set('close', s.closingPct, d.closingPct)
  return p
}
