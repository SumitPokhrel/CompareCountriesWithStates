import Papa from 'papaparse'
import countriesCsv from '../data/countries.csv?raw'
import statesCsv from '../data/states.csv?raw'
import type { MetricKey } from './metrics'
import { METRICS } from './metrics'

export interface Country {
  name: string
  values: Partial<Record<MetricKey, number>>
}

export interface State {
  name: string
  fips: string
  postal: string
  values: Partial<Record<MetricKey, number>>
}

type Row = Record<string, string>

function parse(csv: string): Row[] {
  const result = Papa.parse<Row>(csv.trim(), {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim(),
  })
  if (result.errors.length) {
    console.warn('CSV parse issues:', result.errors.slice(0, 5))
  }
  return result.data
}

/** Blank, "-", or unparseable cells become undefined rather than 0. */
function readNumber(row: Row, column: string): number | undefined {
  const raw = (row[column] ?? '').trim().replace(/[,\s$]/g, '')
  if (raw === '' || raw === '-' || raw === 'N/A') return undefined
  const n = Number(raw)
  return Number.isFinite(n) ? n : undefined
}

function readValues(row: Row): Partial<Record<MetricKey, number>> {
  const values: Partial<Record<MetricKey, number>> = {}
  for (const metric of Object.values(METRICS)) {
    const n = readNumber(row, metric.column)
    if (n !== undefined) values[metric.key] = n
  }
  return values
}

export const COUNTRIES: Country[] = parse(countriesCsv).map((row) => ({
  name: (row.name ?? '').trim(),
  values: readValues(row),
}))

export const STATES_BY_FIPS: Map<string, State> = new Map(
  parse(statesCsv).map((row) => {
    // FIPS codes are two-digit strings; a spreadsheet may have eaten the leading zero.
    const fips = (row.fips ?? '').trim().padStart(2, '0')
    return [
      fips,
      {
        name: (row.name ?? '').trim(),
        fips,
        postal: (row.postal ?? '').trim(),
        values: readValues(row),
      },
    ]
  })
)
