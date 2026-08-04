import type { Country, State } from './data'
import type { MetricKey } from './metrics'

/**
 * The single comparator the whole app ranks on.
 * Absolute difference: |state - country|. Lower is closer.
 * Swap this one function to change the ranking rule everywhere.
 */
export function distance(stateValue: number, countryValue: number): number {
  return Math.abs(stateValue - countryValue)
}

export interface Match {
  country: Country
  stateValue: number
  countryValue: number
  difference: number
}

/**
 * Closest country to a state on one metric.
 * Countries missing a figure for that metric are skipped, not treated as zero.
 */
export function closestCountry(
  state: State,
  countries: Country[],
  metric: MetricKey
): Match | null {
  const stateValue = state.values[metric]
  if (stateValue === undefined) return null

  let best: Match | null = null
  for (const country of countries) {
    const countryValue = country.values[metric]
    if (countryValue === undefined) continue
    const difference = distance(stateValue, countryValue)
    if (best === null || difference < best.difference) {
      best = { country, stateValue, countryValue, difference }
    }
  }
  return best
}
