import { useMemo } from 'react'
import { geoAlbersUsa, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import type { FeatureCollection, Geometry } from 'geojson'
import topology from 'us-atlas/states-10m.json'

// DC and the five territories. Alaska and Hawaii are in, drawn as geoAlbersUsa
// insets. Change this set to bring any of the others back.
const EXCLUDED_FIPS = new Set(['11', '60', '66', '69', '72', '78'])

const WIDTH = 975
const HEIGHT = 610

interface StateFeatureProps {
  name: string
}

const { features, pathFor } = (() => {
  const collection = feature(
    topology,
    topology.objects.states
  ) as unknown as FeatureCollection<Geometry, StateFeatureProps>

  const kept = collection.features.filter(
    (f) => !EXCLUDED_FIPS.has(String(f.id))
  )
  const filtered: FeatureCollection<Geometry, StateFeatureProps> = {
    type: 'FeatureCollection',
    features: kept,
  }

  const projection = geoAlbersUsa().fitSize([WIDTH, HEIGHT], filtered)
  const path = geoPath(projection)
  return { features: kept, pathFor: path }
})()

interface UsMapProps {
  hoveredFips: string | null
  pinnedFips: string | null
  onHover: (fips: string | null) => void
  onSelect: (fips: string) => void
  onClearSelection: () => void
}

export default function UsMap({
  hoveredFips,
  pinnedFips,
  onHover,
  onSelect,
  onClearSelection,
}: UsMapProps) {
  const shapes = useMemo(
    () =>
      features.map((f) => ({
        fips: String(f.id),
        name: f.properties.name,
        d: pathFor(f) ?? '',
      })),
    []
  )

  return (
    <svg
      className="map"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="group"
      aria-label="Map of the United States"
      onMouseLeave={() => onHover(null)}
    >
      <rect
        x={0}
        y={0}
        width={WIDTH}
        height={HEIGHT}
        fill="transparent"
        onClick={onClearSelection}
      />
      <g>
        {shapes.map((s) => {
          const isPinned = s.fips === pinnedFips
          const isHovered = s.fips === hoveredFips
          const cls = [
            'state',
            isPinned ? 'state--pinned' : '',
            isHovered ? 'state--hovered' : '',
          ]
            .filter(Boolean)
            .join(' ')
          return (
            <path
              key={s.fips}
              d={s.d}
              className={cls}
              tabIndex={0}
              role="button"
              aria-pressed={isPinned}
              aria-label={s.name}
              onMouseEnter={() => onHover(s.fips)}
              onFocus={() => onHover(s.fips)}
              onBlur={() => onHover(null)}
              onClick={(e) => {
                e.stopPropagation()
                onSelect(s.fips)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onSelect(s.fips)
                }
              }}
            />
          )
        })}
      </g>
    </svg>
  )
}
