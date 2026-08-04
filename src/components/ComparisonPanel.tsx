import type { State } from '../lib/data'
import type { Match } from '../lib/match'
import type { Metric } from '../lib/metrics'
import { formatValue } from '../lib/metrics'

interface ComparisonPanelProps {
  state: State | null
  match: Match | null
  metric: Metric
  pinned: boolean
}

export default function ComparisonPanel({
  state,
  match,
  metric,
  pinned,
}: ComparisonPanelProps) {
  if (!state) {
    return (
      <aside className="panel panel--empty">
        <p className="prompt">Hover a state to compare it.</p>
        <p className="prompt prompt--quiet">Click to keep it on screen.</p>
      </aside>
    )
  }

  return (
    <aside className="panel" key={`${state.fips}-${metric.key}`}>
      <div className="panel__status">
        {pinned ? 'Pinned. Press Escape to release.' : 'Previewing'}
      </div>

      <section className="side side--state">
        <p className="eyebrow">State</p>
        <h2 className="name">{state.name}</h2>
        {match ? (
          <p className="figure">
            {formatValue(match.stateValue, metric)}
            <span className="unit">{metric.unit}</span>
          </p>
        ) : (
          <p className="figure figure--missing">no figure</p>
        )}
      </section>

      {match ? (
        <>
          <div className="bridge">
            <span className="bridge__rule" aria-hidden="true" />
            <span className="bridge__chip">
              <span className="bridge__label">difference</span>
              <span className="bridge__value">
                {formatValue(match.difference, metric)}
                <span className="unit">{metric.unit}</span>
              </span>
            </span>
            <span className="bridge__rule" aria-hidden="true" />
          </div>

          <section className="side side--country">
            <p className="eyebrow">Closest country</p>
            <h2 className="name">{match.country.name}</h2>
            <p className="figure">
              {formatValue(match.countryValue, metric)}
              <span className="unit">{metric.unit}</span>
            </p>
          </section>
        </>
      ) : (
        <p className="prompt prompt--quiet">
          No {metric.label.toLowerCase()} figure for {state.name} in the data
          file.
        </p>
      )}
    </aside>
  )
}
