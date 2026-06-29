import { useEffect, useMemo, useState } from 'react'
import { BrowserRouter, Navigate, NavLink, Route, Routes } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type {
  CircuitInfo,
  DriverProfile,
  H2HResult,
  PredictionResult,
  RaceInfo,
  TrajectoryResult,
} from '../../shared/types'
import {
  fetchCircuits,
  fetchDrivers,
  fetchH2H,
  fetchRacePredictionContext,
  fetchSchedule,
  fetchTrajectory,
  type RacePredictionContext,
} from './lib/api'
import { useF1Store } from './store/useF1Store'

type LoadState<T> = {
  data?: T
  loading: boolean
  error?: string
}

function useInitialData() {
  const [schedule, setSchedule] = useState<LoadState<RaceInfo[]>>({ loading: true })
  const [drivers, setDrivers] = useState<LoadState<DriverProfile[]>>({ loading: true })
  const [circuits, setCircuits] = useState<LoadState<CircuitInfo[]>>({ loading: true })
  const { setSelectedRound, setSelectedCircuit, selectedRound, selectedCircuit } = useF1Store()

  useEffect(() => {
    Promise.all([fetchSchedule(), fetchDrivers(), fetchCircuits()])
      .then(([scheduleData, driverData, circuitData]) => {
        setSchedule({ data: scheduleData, loading: false })
        setDrivers({ data: driverData, loading: false })
        setCircuits({ data: circuitData, loading: false })

        const nextRace = scheduleData.find((race) => new Date(`${race.date}T00:00:00`) >= new Date()) ?? scheduleData[0]
        if (!selectedRound && nextRace) setSelectedRound(nextRace.round)
        if (!selectedCircuit && nextRace) setSelectedCircuit(nextRace.circuit.circuitId)
      })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : 'Data unavailable'
        setSchedule({ loading: false, error: message })
        setDrivers({ loading: false, error: message })
        setCircuits({ loading: false, error: message })
      })
  }, [selectedCircuit, selectedRound, setSelectedCircuit, setSelectedRound])

  return { schedule, drivers, circuits }
}

function Spinner({ label = 'Analyzing race data...' }: { label?: string }) {
  return (
    <div className="loading-card">
      <div className="spinner" />
      <span>{label}</span>
    </div>
  )
}

function ErrorCard({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div className="error-card">
      <strong>Data unavailable.</strong>
      <span>{message ?? 'Retry?'}</span>
      {onRetry ? (
        <button type="button" onClick={onRetry}>
          Retry
        </button>
      ) : null}
    </div>
  )
}

function Header({ schedule }: { schedule: RaceInfo[] }) {
  const { selectedRound, setSelectedRound, setSidebarOpen } = useF1Store()

  return (
    <header className="app-header">
      <button className="hamburger" type="button" onClick={() => setSidebarOpen(true)} aria-label="Open driver roster">
        <span />
        <span />
        <span />
      </button>
      <NavLink className="brand" to="/predict">
        F1 RACE PREDICTOR
      </NavLink>
      <nav className="top-nav">
        <NavLink to="/predict">RACE PREDICTOR</NavLink>
        <NavLink to="/h2h">HEAD-TO-HEAD</NavLink>
        <NavLink to="/trajectory">SEASON TRAJECTORY</NavLink>
      </nav>
      <select
        className="round-select"
        value={selectedRound ?? ''}
        onChange={(event) => setSelectedRound(Number(event.target.value))}
        aria-label="Select round"
      >
        {schedule.map((race) => (
          <option key={race.round} value={race.round}>
            R{race.round} {race.raceName}
          </option>
        ))}
      </select>
    </header>
  )
}

function Sidebar({ drivers }: { drivers: DriverProfile[] }) {
  const { sidebarOpen, setSidebarOpen, setH2HDriverA, setH2HDriverB, h2hDriverA } = useF1Store()

  function prefill(driverId: string) {
    if (!h2hDriverA) setH2HDriverA(driverId)
    else setH2HDriverB(driverId)
    setSidebarOpen(false)
  }

  return (
    <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
      <div className="sidebar-title">
        <span>Driver Roster</span>
        <button type="button" onClick={() => setSidebarOpen(false)} aria-label="Close driver roster">
          x
        </button>
      </div>
      <div className="driver-list">
        {drivers.map((driver) => (
          <button
            className="driver-row"
            style={{ borderLeftColor: driver.teamColor }}
            type="button"
            key={driver.driverId}
            onClick={() => prefill(driver.driverId)}
          >
            <span className="driver-code">{driver.code}</span>
            <span>
              {driver.fullName}
              <small>{driver.team}</small>
            </span>
          </button>
        ))}
      </div>
    </aside>
  )
}

function PredictorPage() {
  const selectedRound = useF1Store((state) => state.selectedRound)
  const [context, setContext] = useState<LoadState<RacePredictionContext>>({ loading: false })

  function runPrediction(round = selectedRound) {
    if (!round) return
    setContext({ loading: true })
    fetchRacePredictionContext(round)
      .then((data) => setContext({ data, loading: false }))
      .catch((error: unknown) => setContext({ loading: false, error: error instanceof Error ? error.message : 'Prediction failed' }))
  }

  useEffect(() => {
    runPrediction()
  }, [selectedRound])

  return (
    <section className="page-panel">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Single Race Model</p>
          <h1>Race Predictor</h1>
        </div>
        <button type="button" onClick={() => runPrediction()}>
          Predict
        </button>
      </div>

      {context.loading ? <Spinner /> : null}
      {context.error ? <ErrorCard message={context.error} onRetry={() => runPrediction()} /> : null}
      {context.data && !context.data.hasQualifying ? (
        <div className="notice-card">Qualifying not yet run — predictions based on current standings and form.</div>
      ) : null}
      {context.data ? <PredictionLeaderboard predictions={context.data.prediction} /> : null}
    </section>
  )
}

function PredictionLeaderboard({ predictions }: { predictions: PredictionResult[] }) {
  return (
    <div className="prediction-grid">
      {predictions.map((prediction, index) => (
        <article className="prediction-card" style={{ animationDelay: `${index * 50}ms` }} key={prediction.driverCode}>
          <div className="position">P{prediction.position}</div>
          <div className="driver-card-main" style={{ borderLeftColor: prediction.teamColor }}>
            <h3>{prediction.driverName}</h3>
            <span>{prediction.team}</span>
          </div>
          <div className="confidence">
            <span>Confidence</span>
            <strong>{prediction.confidence}%</strong>
            <div className="confidence-track">
              <div style={{ width: `${prediction.confidence}%` }} />
            </div>
          </div>
          <div className="badges">
            {prediction.circuitWins > 0 ? <span>{prediction.circuitWins} wins here</span> : null}
            <span>Avg finish: P{prediction.avgFinishHere} here</span>
          </div>
        </article>
      ))}
    </div>
  )
}

function H2HPage({ drivers, circuits }: { drivers: DriverProfile[]; circuits: CircuitInfo[] }) {
  const { h2hDriverA, h2hDriverB, selectedCircuit, setH2HDriverA, setH2HDriverB, setSelectedCircuit } = useF1Store()
  const [result, setResult] = useState<LoadState<H2HResult>>({ loading: false })
  const defaultB = drivers.find((driver) => driver.driverId !== h2hDriverA)?.driverId

  useEffect(() => {
    if (!h2hDriverA && drivers[0]) setH2HDriverA(drivers[0].driverId)
    if (!h2hDriverB && defaultB) setH2HDriverB(defaultB)
  }, [defaultB, drivers, h2hDriverA, h2hDriverB, setH2HDriverA, setH2HDriverB])

  function compare() {
    if (!h2hDriverA || !h2hDriverB || !selectedCircuit) return
    setResult({ loading: true })
    fetchH2H(h2hDriverA, h2hDriverB, selectedCircuit)
      .then((data) => setResult({ data, loading: false }))
      .catch((error: unknown) => setResult({ loading: false, error: error instanceof Error ? error.message : 'Comparison failed' }))
  }

  return (
    <section className="page-panel">
      <div className="section-heading">
        <div>
          <p className="eyebrow">USP 1</p>
          <h1>Head-to-Head</h1>
        </div>
      </div>
      <div className="control-grid">
        <select value={h2hDriverA ?? ''} onChange={(event) => setH2HDriverA(event.target.value)}>
          {drivers.map((driver) => (
            <option key={driver.driverId} value={driver.driverId}>
              {driver.fullName}
            </option>
          ))}
        </select>
        <select value={h2hDriverB ?? ''} onChange={(event) => setH2HDriverB(event.target.value)}>
          {drivers.map((driver) => (
            <option key={driver.driverId} value={driver.driverId}>
              {driver.fullName}
            </option>
          ))}
        </select>
        <select value={selectedCircuit ?? ''} onChange={(event) => setSelectedCircuit(event.target.value)}>
          {circuits.map((circuit) => (
            <option key={circuit.circuitId} value={circuit.circuitId}>
              {circuit.circuitName}
            </option>
          ))}
        </select>
        <button type="button" onClick={compare}>
          Compare
        </button>
      </div>
      {result.loading ? <Spinner label="Comparing circuit history..." /> : null}
      {result.error ? <ErrorCard message={result.error} onRetry={compare} /> : null}
      {result.data ? <H2HResults result={result.data} /> : null}
    </section>
  )
}

function H2HResults({ result }: { result: H2HResult }) {
  const barData = [
    { name: result.driverA.code, score: result.overallScoreA, fill: result.driverA.teamColor },
    { name: result.driverB.code, score: result.overallScoreB, fill: result.driverB.teamColor },
  ]

  return (
    <div className="h2h-results">
      <div className="versus-grid">
        <DriverHero driver={result.driverA} score={result.overallScoreA} />
        <div className="versus">VS</div>
        <DriverHero driver={result.driverB} score={result.overallScoreB} />
      </div>
      <div className="metrics-table-wrap">
        <table className="metrics-table">
          <tbody>
            {result.metrics.map((metric) => (
              <tr key={metric.label}>
                <td className={metric.winner === 'A' ? 'winner' : ''}>{metric.driverAValue}</td>
                <th>{metric.label}</th>
                <td className={metric.winner === 'B' ? 'winner' : ''}>{metric.driverBValue}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="chart-card">
        <h3>Overall Advantage</h3>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={barData}>
            <CartesianGrid stroke="rgba(255,255,255,0.08)" />
            <XAxis dataKey="name" stroke="#AAAAAA" />
            <YAxis stroke="#AAAAAA" />
            <Tooltip contentStyle={{ background: 'rgba(17,17,17,0.9)', border: '1px solid rgba(255,230,0,0.3)' }} />
            <Bar dataKey="score" radius={[8, 8, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="verdict-card">{result.verdictText}</div>
      <div className="chart-card">
        <h3>Circuit Finishing History</h3>
        {result.history.length ? (
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={result.history}>
              <CartesianGrid stroke="rgba(255,255,255,0.08)" />
              <XAxis dataKey="season" stroke="#AAAAAA" />
              <YAxis reversed domain={[1, 20]} stroke="#AAAAAA" />
              <Tooltip contentStyle={{ background: 'rgba(17,17,17,0.9)', border: '1px solid rgba(255,230,0,0.3)' }} />
              <Legend />
              <Line type="monotone" dataKey="driverA" name={result.driverA.code} stroke="#FFE600" strokeWidth={3} connectNulls />
              <Line type="monotone" dataKey="driverB" name={result.driverB.code} stroke="#FF1E1E" strokeWidth={3} connectNulls />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="notice-card">Limited data — neither driver has recorded history at this circuit.</div>
        )}
      </div>
    </div>
  )
}

function DriverHero({ driver, score }: { driver: DriverProfile; score: number }) {
  return (
    <article className="driver-hero" style={{ borderColor: driver.teamColor }}>
      <span>{driver.code}</span>
      <h2>{driver.fullName}</h2>
      <p>{driver.team}</p>
      <strong>{score}</strong>
    </article>
  )
}

function TrajectoryPage() {
  const [racesAhead, setRacesAhead] = useState(5)
  const [showAll, setShowAll] = useState(false)
  const [result, setResult] = useState<LoadState<TrajectoryResult>>({ loading: true })

  useEffect(() => {
    setResult({ loading: true })
    fetchTrajectory(racesAhead)
      .then((data) => setResult({ data, loading: false }))
      .catch((error: unknown) => setResult({ loading: false, error: error instanceof Error ? error.message : 'Projection failed' }))
  }, [racesAhead])

  const chartData = useMemo(() => {
    if (!result.data) return []
    return result.data.races.map((race, raceIndex) => {
      const point: Record<string, string | number> = { race: race.raceName, round: race.round }
      for (const driver of result.data?.drivers.slice(0, 10) ?? []) {
        point[driver.driverCode] = driver.projectedCumulativePoints[raceIndex] ?? driver.currentPoints
      }
      return point
    })
  }, [result.data])

  const visibleDrivers = result.data?.drivers.slice(0, showAll ? 20 : 10) ?? []

  return (
    <section className="page-panel">
      <div className="section-heading">
        <div>
          <p className="eyebrow">USP 2</p>
          <h1>Projected Standings In {racesAhead} Races</h1>
        </div>
        <label className="slider-label">
          <span>{racesAhead}</span>
          <input type="range" min="1" max="10" value={racesAhead} onChange={(event) => setRacesAhead(Number(event.target.value))} />
        </label>
      </div>
      {result.loading ? <Spinner label="Projecting season trajectory..." /> : null}
      {result.error ? <ErrorCard message={result.error} /> : null}
      {result.data ? (
        <>
          <div className="champion-chip">Projected Champion: {result.data.projectedChampion}</div>
          <div className="chart-card">
            <ResponsiveContainer width="100%" height={380}>
              <LineChart data={chartData}>
                <CartesianGrid stroke="rgba(255,255,255,0.08)" />
                <XAxis dataKey="race" stroke="#AAAAAA" angle={-18} textAnchor="end" height={80} />
                <YAxis stroke="#AAAAAA" />
                <Tooltip contentStyle={{ background: 'rgba(17,17,17,0.9)', border: '1px solid rgba(255,230,0,0.3)' }} />
                <Legend />
                {result.data.drivers.slice(0, 10).map((driver) => (
                  <Line key={driver.driverCode} type="monotone" dataKey={driver.driverCode} stroke={driver.teamColor} strokeWidth={2} dot={false} />
                ))}
                {result.data.leadershipChanges.map((change) => (
                  <ReferenceLine key={`${change.afterRound}-${change.newLeader}`} x={result.data?.races.find((race) => race.round === change.afterRound)?.raceName} stroke="#FF1E1E" strokeDasharray="5 5" label="LEAD CHANGE" />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
          <ProjectedTable drivers={visibleDrivers} />
          <button type="button" className="show-all" onClick={() => setShowAll((value) => !value)}>
            {showAll ? 'SHOW TOP 10 DRIVERS' : 'SHOW ALL 20 DRIVERS'}
          </button>
        </>
      ) : null}
    </section>
  )
}

function ProjectedTable({ drivers }: { drivers: TrajectoryResult['drivers'] }) {
  return (
    <div className="standings-table-wrap">
      <table className="standings-table">
        <thead>
          <tr>
            <th>Projected Pos</th>
            <th>Driver</th>
            <th>Team</th>
            <th>Current Pts</th>
            <th>Projected +Pts</th>
            <th>Projected Total</th>
          </tr>
        </thead>
        <tbody>
          {drivers.map((driver, index) => (
            <tr key={driver.driverCode} style={{ animationDelay: `${index * 50}ms` }}>
              <td>P{driver.projectedFinalPosition}</td>
              <td>{driver.driverName}</td>
              <td style={{ borderLeftColor: driver.teamColor }}>{driver.team}</td>
              <td>{driver.currentPoints}</td>
              <td className="plus-points">{driver.projectedPointsPerRace.reduce((sum, points) => sum + points, 0)}</td>
              <td>{driver.projectedCumulativePoints.at(-1) ?? driver.currentPoints}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function BottomNav() {
  return (
    <nav className="bottom-nav">
      <NavLink to="/predict">PREDICTOR</NavLink>
      <NavLink to="/h2h">H2H</NavLink>
      <NavLink to="/trajectory">TRAJECTORY</NavLink>
    </nav>
  )
}

function AppShell() {
  const { schedule, drivers, circuits } = useInitialData()

  if (schedule.loading || drivers.loading || circuits.loading) return <Spinner />
  if (schedule.error || drivers.error || circuits.error) return <ErrorCard message={schedule.error ?? drivers.error ?? circuits.error} />

  return (
    <>
      <Header schedule={schedule.data ?? []} />
      <div className="app-body">
        <Sidebar drivers={drivers.data ?? []} />
        <main>
          <Routes>
            <Route path="/" element={<Navigate to="/predict" replace />} />
            <Route path="/predict" element={<PredictorPage />} />
            <Route path="/h2h" element={<H2HPage drivers={drivers.data ?? []} circuits={circuits.data ?? []} />} />
            <Route path="/trajectory" element={<TrajectoryPage />} />
          </Routes>
        </main>
      </div>
      <BottomNav />
    </>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  )
}
