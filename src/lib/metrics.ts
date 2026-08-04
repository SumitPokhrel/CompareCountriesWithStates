export type MetricKey = 'area' | 'population' | 'gdp'

export interface Metric {
  key: MetricKey
  label: string
  /** CSV column name, identical in countries.csv and states.csv */
  column: string
  /** Turns a raw CSV value into the number shown on screen. */
  scale: number
  unit: string
  /** Decimal places for the displayed figure. */
  decimals: number
}

export const METRICS: Record<MetricKey, Metric> = {
  area: {
    key: 'area',
    label: 'Total area',
    column: 'area_km2',
    scale: 1,
    unit: 'km\u00B2',
    decimals: 0,
  },
  population: {
    key: 'population',
    label: 'Population',
    column: 'population',
    scale: 1e-6,
    unit: 'million people',
    decimals: 2,
  },
  gdp: {
    key: 'gdp',
    label: 'GDP (nominal)',
    column: 'gdp_musd',
    scale: 1e-3,
    unit: 'billion USD',
    decimals: 1,
  },
}

export const METRIC_ORDER: MetricKey[] = ['area', 'population', 'gdp']

export function formatValue(raw: number, metric: Metric): string {
  const n = raw * metric.scale
  return n.toLocaleString('en-US', {
    minimumFractionDigits: metric.decimals,
    maximumFractionDigits: metric.decimals,
  })
}
