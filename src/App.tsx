import { useCallback, useEffect, useMemo, useState } from 'react'
import UsMap from './components/UsMap'
import ComparisonPanel from './components/ComparisonPanel'
import { COUNTRIES, STATES_BY_FIPS } from './lib/data'
import { closestCountry } from './lib/match'
import { METRICS, METRIC_ORDER, type MetricKey } from './lib/metrics'

export default function App() {
  const [metricKey, setMetricKey] = useState<MetricKey>('area')
  const [hoveredFips, setHoveredFips] = useState<string | null>(null)
  const [pinnedFips, setPinnedFips] = useState<string | null>(null)

  const metric = METRICS[metricKey]

  // Hovering previews over the pin; leaving the map falls back to the pin.
  const activeFips = hoveredFips ?? pinnedFips
  const activeState = activeFips ? STATES_BY_FIPS.get(activeFips) ?? null : null

  const match = useMemo(
    () => (activeState ? closestCountry(activeState, COUNTRIES, metricKey) : null),
    [activeState, metricKey]
  )

  const handleSelect = useCallback((fips: string) => {
    setPinnedFips((current) => (current === fips ? null : fips))
  }, [])

  const handleClearSelection = useCallback(() => setPinnedFips(null), [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPinnedFips(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <div className="app">
      <header className="header">
        <h1 className="title">
          Every state <span className="title__break">has a twin</span>
        </h1>
        <label className="control">
          <span className="control__label">Compare by</span>
          <select
            className="control__select"
            value={metricKey}
            onChange={(e) => setMetricKey(e.target.value as MetricKey)}
          >
            {METRIC_ORDER.map((key) => (
              <option key={key} value={key}>
                {METRICS[key].label}
              </option>
            ))}
          </select>
        </label>
      </header>

      <main className="stage">
        <div className="stage__map">
          <UsMap
            hoveredFips={hoveredFips}
            pinnedFips={pinnedFips}
            onHover={setHoveredFips}
            onSelect={handleSelect}
            onClearSelection={handleClearSelection}
          />
        </div>
        <ComparisonPanel
          state={activeState}
          match={match}
          metric={metric}
          pinned={activeState !== null && activeState.fips === pinnedFips}
        />
      </main>

      <footer className="footer">
        All 50 states, Alaska and Hawaii shown as insets. The United States is
        excluded from the country pool. Ranked by absolute difference. GDP is
        2025 on both sides; country population is 2026 against 2025 for states.
      </footer>
    </div>
  )
}
