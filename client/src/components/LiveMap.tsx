import { useEffect, useMemo, useRef, useState } from 'react'
import type { LiveBounds, LiveCar, LiveMode, LiveSessionInfo, TrackPath } from '../../../shared/types'
import { fetchLiveState, fetchTrackPath } from '../lib/api'

const POLL_MS = 500
const REPLAY_STEP_SEC = 0.7
const PADDING = 600

type CarMap = Record<number, LiveCar>

function project(x: number, y: number, bounds: LiveBounds) {
  return {
    cx: x - bounds.minX + PADDING,
    cy: bounds.maxY - y + PADDING,
  }
}

function viewBox(bounds: LiveBounds) {
  const width = bounds.maxX - bounds.minX + PADDING * 2
  const height = bounds.maxY - bounds.minY + PADDING * 2
  return { width, height, value: `0 0 ${width} ${height}` }
}

export default function LiveMap() {
  const [track, setTrack] = useState<TrackPath | null>(null)
  const [session, setSession] = useState<LiveSessionInfo | null>(null)
  const [bounds, setBounds] = useState<LiveBounds | null>(null)
  const [cars, setCars] = useState<CarMap>({})
  const [mode, setMode] = useState<LiveMode>('none')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const liveSupported = useRef(true)
  const offset = useRef(0)
  const carsRef = useRef<CarMap>({})

  useEffect(() => {
    let cancelled = false
    let timer: ReturnType<typeof setTimeout>

    async function init() {
      try {
        const trackData = await fetchTrackPath()
        if (cancelled) return
        setTrack(trackData)
        if (trackData.bounds) setBounds(trackData.bounds)

        const initial = await fetchLiveState()
        if (cancelled) return
        setSession(initial.session)
        if (initial.session) offset.current = Math.round(initial.session.durationSec * 0.32)

        liveSupported.current = initial.mode === 'live' && initial.cars.length > 0
        if (initial.mode === 'live' && initial.cars.length) applyCars(initial.cars, initial.bounds, 'live')
        setLoading(false)
        if (!initial.session) {
          setError('No session available from the live timing source.')
          return
        }
        loop()
      } catch {
        if (!cancelled) {
          setError('Live timing source unavailable.')
          setLoading(false)
        }
      }
    }

    function applyCars(incoming: LiveCar[], incomingBounds: LiveBounds | null, nextMode: LiveMode) {
      const merged: CarMap = { ...carsRef.current }
      for (const car of incoming) merged[car.driverNumber] = car
      carsRef.current = merged
      setCars(merged)
      setMode(nextMode)
      if (incomingBounds) setBounds((current) => current ?? incomingBounds)
    }

    async function loop() {
      try {
        if (liveSupported.current) {
          const state = await fetchLiveState()
          if (cancelled) return
          if (state.mode === 'live' && state.cars.length) {
            applyCars(state.cars, state.bounds, 'live')
          } else {
            liveSupported.current = false
          }
        } else {
          offset.current += REPLAY_STEP_SEC
          const state = await fetchLiveState(offset.current)
          if (cancelled) return
          if (state.cars.length) applyCars(state.cars, state.bounds, 'replay')
        }
      } catch {
        // keep last-known positions on a stalled poll
      } finally {
        if (!cancelled) timer = setTimeout(loop, POLL_MS)
      }
    }

    init()
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [])

  const trackPathData = useMemo(() => {
    if (!track?.points.length || !bounds) return ''
    return track.points
      .map((point, index) => {
        const { cx, cy } = project(point.x, point.y, bounds)
        return `${index === 0 ? 'M' : 'L'}${cx.toFixed(0)} ${cy.toFixed(0)}`
      })
      .join(' ')
  }, [track, bounds])

  const carList = useMemo(() => Object.values(cars), [cars])
  const box = bounds ? viewBox(bounds) : null
  const dotRadius = box ? Math.max(box.width, box.height) * 0.012 : 0
  const fontSize = box ? Math.max(box.width, box.height) * 0.018 : 0

  return (
    <div className="livemap-card">
      <div className="livemap-head">
        <div>
          <p className="eyebrow">Live Circuit Map</p>
          <h3>{session ? `${session.circuit} — ${session.name}` : 'Live Timing'}</h3>
        </div>
        <span className={`live-badge live-badge-${mode}`}>
          {mode === 'live' ? '● LIVE' : mode === 'replay' ? '● REPLAY' : '○ OFFLINE'}
        </span>
      </div>

      {loading ? <div className="livemap-empty">Connecting to live timing…</div> : null}
      {!loading && error && !carList.length ? <div className="livemap-empty">{error}</div> : null}

      {box ? (
        <svg className="livemap-svg" viewBox={box.value} preserveAspectRatio="xMidYMid meet" role="img">
          {trackPathData ? (
            <path d={trackPathData} className="livemap-track" fill="none" strokeLinejoin="round" strokeLinecap="round" />
          ) : null}
          {carList.map((car) => {
            const { cx, cy } = project(car.x, car.y, bounds!)
            return (
              <g key={car.driverNumber}>
                <circle cx={cx} cy={cy} r={dotRadius} fill={car.teamColor} stroke="#0a0a0a" strokeWidth={dotRadius * 0.25}>
                  <title>{`${car.acronym} (#${car.driverNumber})`}</title>
                </circle>
                <text
                  x={cx + dotRadius * 1.4}
                  y={cy + fontSize * 0.35}
                  fontSize={fontSize}
                  fill="#ffffff"
                  className="livemap-label"
                >
                  {car.acronym}
                </text>
              </g>
            )
          })}
        </svg>
      ) : null}

      {mode === 'replay' ? (
        <p className="livemap-note">
          No race is live right now — replaying positional telemetry from the latest session at ~2 Hz.
        </p>
      ) : null}
    </div>
  )
}
