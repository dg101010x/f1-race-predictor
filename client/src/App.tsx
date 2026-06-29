import { useEffect, useMemo, useState } from 'react'
import {
  BrowserRouter,
  Navigate,
  NavLink,
  Route,
  Routes,
  useNavigate,
  useParams,
} from 'react-router-dom'
import {
  Area,
  AreaChart,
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
  ConstructorStanding,
  DriverProfile,
  DriverProfileDetail,
  DriverStanding,
  H2HResult,
  PredictionResult,
  RaceInfo,
  TrajectoryResult,
} from '../../shared/types'
import LiveMap from './components/LiveMap'
import {
  fetchCircuits,
  fetchConstructorStandings,
  fetchDriverProfile,
  fetchDriverStandings,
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

const NAV_LINKS = [
  { to: '/', label: 'HOME', end: true },
  { to: '/standings', label: 'STANDINGS', end: false },
  { to: '/head-to-head', label: 'HEAD-TO-HEAD', end: false },
  { to: '/trajectory', label: 'TRAJECTORY', end: false },
]

function nextRaceFrom(schedule: RaceInfo[]) {
  return schedule.find((race) => new Date(`${race.date}T00:00:00`) >= new Date()) ?? schedule.at(-1)
}

function useInitialData() {
  const [schedule, setSchedule] = useState<LoadState<RaceInfo[]>>({ loading: true })
  const [drivers, setDrivers] = useState<LoadState<DriverProfile[]>>({ loading: true })
  const [circuits, setCircuits] = useState<LoadState<CircuitInfo[]>>({ loading: true })
  const [standings, setStandings] = useState<DriverStanding[]>([])
  const { setSelectedCircuit, selectedCircuit } = useF1Store()

  useEffect(() => {
    Promise.all([fetchSchedule(), fetchDrivers(), fetchCircuits()])
      .then(([scheduleData, driverData, circuitData]) => {
        setSchedule({ data: scheduleData, loading: false })
        setDrivers({ data: driverData, loading: false })
        setCircuits({ data: circuitData, loading: false })

        const nextRace = nextRaceFrom(scheduleData)
        if (!selectedCircuit && nextRace) setSelectedCircuit(nextRace.circuit.circuitId)
      })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : 'Data unavailable'
        setSchedule({ loading: false, error: message })
        setDrivers({ loading: false, error: message })
        setCircuits({ loading: false, error: message })
      })

    fetchDriverStandings()
      .then(setStandings)
      .catch(() => setStandings([]))
  }, [selectedCircuit, setSelectedCircuit])

  return { schedule, drivers, circuits, standings }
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

function Navbar({ leaderColor, nextRound }: { leaderColor: string; nextRound?: number }) {
  const { setSidebarOpen } = useF1Store()
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <header className="app-header" style={{ ['--nav-active' as string]: leaderColor }}>
      <button className="roster-toggle" type="button" onClick={() => setSidebarOpen(true)} aria-label="Open driver roster">
        DRIVERS
      </button>
      <NavLink className="brand" to="/" onClick={() => setMenuOpen(false)}>
        F1 RACE PREDICTOR
      </NavLink>

      <nav className={`top-nav ${menuOpen ? 'open' : ''}`}>
        {NAV_LINKS.map((link) => (
          <NavLink key={link.to} to={link.to} end={link.end} onClick={() => setMenuOpen(false)}>
            {link.label}
          </NavLink>
        ))}
        {nextRound ? (
          <NavLink className="nav-next" to={`/races/${nextRound}`} onClick={() => setMenuOpen(false)}>
            NEXT RACE →
          </NavLink>
        ) : null}
      </nav>

      <button
        className="hamburger"
        type="button"
        onClick={() => setMenuOpen((open) => !open)}
        aria-label="Toggle navigation menu"
        aria-expanded={menuOpen}
      >
        <span />
        <span />
        <span />
      </button>
    </header>
  )
}

function Sidebar({ drivers }: { drivers: DriverProfile[] }) {
  const { sidebarOpen, setSidebarOpen, openProfile } = useF1Store()

  function viewProfile(driverId: string) {
    openProfile(driverId)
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
            onClick={() => viewProfile(driver.driverId)}
          >
            <span className="driver-code" style={{ color: driver.teamColor }}>
              {driver.code}
            </span>
            <span className="driver-row-info">
              {driver.fullName}
              <small>{driver.team}</small>
            </span>
            <span className="driver-row-cta">VIEW →</span>
          </button>
        ))}
      </div>
    </aside>
  )
}

function HomePage({ schedule, standings }: { schedule: RaceInfo[]; standings: DriverStanding[] }) {
  const navigate = useNavigate()
  const nextRace = nextRaceFrom(schedule)
  const leader = standings[0]

  return (
    <section className="page-panel">
      <div className="hero-banner">
        <div>
          <p className="eyebrow">Welcome to the paddock</p>
          <h1>Predict. Compare. Project.</h1>
          <p className="hero-sub">
            Circuit-weighted race predictions, deep head-to-head driver comparisons, live positional telemetry, and a
            full-season championship forecast.
          </p>
          <div className="hero-actions">
            {nextRace ? (
              <button type="button" onClick={() => navigate(`/races/${nextRace.round}`)}>
                Predict {nextRace.raceName}
              </button>
            ) : null}
            <button type="button" onClick={() => navigate('/trajectory')}>
              Season Trajectory
            </button>
          </div>
        </div>
        {nextRace ? (
          <div className="next-race-card">
            <span className="eyebrow">Next Up · Round {nextRace.round}</span>
            <h3>{nextRace.raceName}</h3>
            <p>{nextRace.circuit.circuitName}</p>
            <p className="next-race-meta">
              {nextRace.circuit.locality}, {nextRace.circuit.country} · {nextRace.date}
            </p>
          </div>
        ) : null}
      </div>

      <LiveMap />

      <div className="home-grid">
        <div className="chart-card">
          <div className="section-heading">
            <h3>Championship Snapshot</h3>
            <NavLink className="text-link" to="/standings">
              Full standings →
            </NavLink>
          </div>
          {standings.length ? (
            <ol className="snapshot-list">
              {standings.slice(0, 5).map((driver) => (
                <li key={driver.driverId} style={{ borderLeftColor: driver.teamColor }}>
                  <span className="snapshot-pos">P{driver.position}</span>
                  <span className="snapshot-name">{driver.driverName}</span>
                  <span className="snapshot-team">{driver.team}</span>
                  <span className="snapshot-pts">{driver.points} pts</span>
                </li>
              ))}
            </ol>
          ) : (
            <Spinner label="Loading standings..." />
          )}
          {leader ? (
            <p className="leader-line">
              Championship leader: <strong style={{ color: leader.teamColor }}>{leader.driverName}</strong>
            </p>
          ) : null}
        </div>

        <div className="chart-card">
          <h3>Upcoming Races</h3>
          <ul className="upcoming-list">
            {schedule
              .filter((race) => new Date(`${race.date}T00:00:00`) >= new Date())
              .slice(0, 6)
              .map((race) => (
                <li key={race.round}>
                  <button type="button" className="upcoming-row" onClick={() => navigate(`/races/${race.round}`)}>
                    <span className="upcoming-round">R{race.round}</span>
                    <span>{race.raceName}</span>
                    <span className="upcoming-date">{race.date}</span>
                  </button>
                </li>
              ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

function StandingsPage() {
  const [drivers, setDrivers] = useState<LoadState<DriverStanding[]>>({ loading: true })
  const [constructors, setConstructors] = useState<LoadState<ConstructorStanding[]>>({ loading: true })

  useEffect(() => {
    fetchDriverStandings()
      .then((data) => setDrivers({ data, loading: false }))
      .catch((error: unknown) => setDrivers({ loading: false, error: error instanceof Error ? error.message : 'Failed' }))
    fetchConstructorStandings()
      .then((data) => setConstructors({ data, loading: false }))
      .catch((error: unknown) =>
        setConstructors({ loading: false, error: error instanceof Error ? error.message : 'Failed' }),
      )
  }, [])

  return (
    <section className="page-panel">
      <div className="section-heading">
        <div>
          <p className="eyebrow">2026 Championship</p>
          <h1>Standings</h1>
        </div>
      </div>

      <div className="standings-columns">
        <div>
          <h3 className="table-title">Drivers</h3>
          {drivers.loading ? <Spinner label="Loading drivers..." /> : null}
          {drivers.error ? <ErrorCard message={drivers.error} /> : null}
          {drivers.data ? (
            <div className="standings-table-wrap">
              <table className="standings-table">
                <thead>
                  <tr>
                    <th>Pos</th>
                    <th>Driver</th>
                    <th>Team</th>
                    <th>Wins</th>
                    <th>Pts</th>
                  </tr>
                </thead>
                <tbody>
                  {drivers.data.map((driver, index) => (
                    <tr key={driver.driverId} style={{ animationDelay: `${index * 40}ms` }}>
                      <td>P{driver.position}</td>
                      <td>{driver.driverName}</td>
                      <td style={{ borderLeftColor: driver.teamColor }}>{driver.team}</td>
                      <td>{driver.wins}</td>
                      <td className="plus-points">{driver.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>

        <div>
          <h3 className="table-title">Constructors</h3>
          {constructors.loading ? <Spinner label="Loading constructors..." /> : null}
          {constructors.error ? <ErrorCard message={constructors.error} /> : null}
          {constructors.data ? (
            <div className="standings-table-wrap">
              <table className="standings-table">
                <thead>
                  <tr>
                    <th>Pos</th>
                    <th>Constructor</th>
                    <th>Wins</th>
                    <th>Pts</th>
                  </tr>
                </thead>
                <tbody>
                  {constructors.data.map((constructor, index) => (
                    <tr key={constructor.constructorId} style={{ animationDelay: `${index * 40}ms` }}>
                      <td>P{constructor.position}</td>
                      <td style={{ borderLeftColor: constructor.teamColor }}>{constructor.name}</td>
                      <td>{constructor.wins}</td>
                      <td className="plus-points">{constructor.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  )
}

function RaceDetailPage({ schedule }: { schedule: RaceInfo[] }) {
  const params = useParams()
  const navigate = useNavigate()
  const round = Number(params.round)
  const [context, setContext] = useState<LoadState<RacePredictionContext>>({ loading: false })

  const race = schedule.find((item) => item.round === round)

  function runPrediction() {
    if (!round) return
    setContext({ loading: true })
    fetchRacePredictionContext(round)
      .then((data) => setContext({ data, loading: false }))
      .catch((error: unknown) =>
        setContext({ loading: false, error: error instanceof Error ? error.message : 'Prediction failed' }),
      )
  }

  useEffect(() => {
    runPrediction()
  }, [round])

  return (
    <section className="page-panel">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Round {round} {race ? `· ${race.circuit.circuitName}` : ''}</p>
          <h1>{race ? race.raceName : 'Race Predictor'}</h1>
        </div>
        <select
          className="round-select"
          value={round || ''}
          onChange={(event) => navigate(`/races/${event.target.value}`)}
          aria-label="Select round"
        >
          {schedule.map((item) => (
            <option key={item.round} value={item.round}>
              R{item.round} {item.raceName}
            </option>
          ))}
        </select>
      </div>

      {context.loading ? <Spinner /> : null}
      {context.error ? <ErrorCard message={context.error} onRetry={runPrediction} /> : null}
      {context.data && !context.data.hasQualifying ? (
        <div className="notice-card">Qualifying not yet run — predictions based on circuit history, current standings and form.</div>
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
              <div style={{ width: `${prediction.confidence}%`, background: prediction.teamColor }} />
            </div>
          </div>
          <p className="prediction-basis">{prediction.basis}</p>
          <div className="badges">
            {prediction.circuitWins > 0 ? <span>{prediction.circuitWins} wins here</span> : null}
            {prediction.circuitWins === 0 && prediction.circuitPodiums > 0 ? (
              <span>{prediction.circuitPodiums} podiums here</span>
            ) : null}
            <span>
              {prediction.avgFinishHere != null ? `Avg finish: P${prediction.avgFinishHere} here` : 'No circuit history'}
            </span>
            {prediction.crossValidated ? <span className="badge-ml">ML ✓</span> : null}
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
      .catch((error: unknown) =>
        setResult({ loading: false, error: error instanceof Error ? error.message : 'Comparison failed' }),
      )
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
      .catch((error: unknown) =>
        setResult({ loading: false, error: error instanceof Error ? error.message : 'Projection failed' }),
      )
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
                  <ReferenceLine
                    key={`${change.afterRound}-${change.newLeader}`}
                    x={result.data?.races.find((race) => race.round === change.afterRound)?.raceName}
                    stroke="#FF1E1E"
                    strokeDasharray="5 5"
                    label="LEAD CHANGE"
                  />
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

function StatTile({ label, value, accent }: { label: string; value: string | number; accent?: boolean }) {
  return (
    <div className={`stat-tile ${accent ? 'accent' : ''}`}>
      <span className="stat-value">{value}</span>
      <span className="stat-label">{label}</span>
    </div>
  )
}

function DriverFormChart({ profile }: { profile: DriverProfileDetail }) {
  const data = profile.recentForm.map((race) => ({
    name: race.raceName.replace(' Grand Prix', ''),
    position: race.position,
    status: race.status,
  }))

  if (!data.length) {
    return <div className="notice-card">No completed races yet this season.</div>
  }

  return (
    <ResponsiveContainer width="100%" height={200}>
      <AreaChart data={data} margin={{ top: 10, right: 10, left: -18, bottom: 0 }}>
        <defs>
          <linearGradient id="formFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={profile.teamColor} stopOpacity={0.5} />
            <stop offset="100%" stopColor={profile.teamColor} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="rgba(255,255,255,0.07)" />
        <XAxis dataKey="name" stroke="#AAAAAA" fontSize={11} />
        <YAxis reversed domain={[1, 20]} allowDecimals={false} stroke="#AAAAAA" fontSize={11} />
        <Tooltip
          contentStyle={{ background: 'rgba(17,17,17,0.9)', border: '1px solid rgba(255,230,0,0.3)', borderRadius: 8 }}
          labelStyle={{ color: '#FFE600' }}
          formatter={(value: unknown) => [value == null ? 'DNF' : `P${value}`, 'Finish']}
        />
        <Area
          type="monotone"
          dataKey="position"
          stroke={profile.teamColor}
          strokeWidth={3}
          fill="url(#formFill)"
          connectNulls
          dot={{ r: 4, fill: profile.teamColor }}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}

function DriverProfileModal() {
  const { profileDriverId, closeProfile, setH2HDriverA, setH2HDriverB, h2hDriverA } = useF1Store()
  const [profile, setProfile] = useState<LoadState<DriverProfileDetail>>({ loading: false })
  const navigate = useNavigate()

  useEffect(() => {
    if (!profileDriverId) return
    setProfile({ loading: true })
    fetchDriverProfile(profileDriverId)
      .then((data) => setProfile({ data, loading: false }))
      .catch((error: unknown) =>
        setProfile({ loading: false, error: error instanceof Error ? error.message : 'Profile unavailable' }),
      )
  }, [profileDriverId])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') closeProfile()
    }
    if (profileDriverId) {
      window.addEventListener('keydown', onKey)
      return () => window.removeEventListener('keydown', onKey)
    }
  }, [profileDriverId, closeProfile])

  if (!profileDriverId) return null

  function addToH2H() {
    if (!profile.data) return
    if (!h2hDriverA || h2hDriverA === profile.data.driverId) setH2HDriverA(profile.data.driverId)
    else setH2HDriverB(profile.data.driverId)
    closeProfile()
    navigate('/head-to-head')
  }

  const data = profile.data

  return (
    <div className="profile-overlay" onClick={closeProfile} role="presentation">
      <div className="profile-modal" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true">
        <button className="profile-close" type="button" onClick={closeProfile} aria-label="Close profile">
          ✕
        </button>

        {profile.loading ? <Spinner label="Loading driver profile..." /> : null}
        {profile.error ? <ErrorCard message={profile.error} /> : null}

        {data ? (
          <>
            <div
              className="profile-hero"
              style={{
                background: `radial-gradient(circle at 18% 20%, ${data.teamColor}44, transparent 60%)`,
                borderColor: `${data.teamColor}80`,
              }}
            >
              <div className="profile-number" style={{ color: data.teamColor }}>
                {data.permanentNumber ?? data.code}
              </div>
              <div className="profile-headline">
                <div className="profile-flag-row">
                  <span className="profile-flag">{data.flag}</span>
                  <span>{data.nationality}</span>
                  {data.nickname ? <span className="profile-nickname">“{data.nickname}”</span> : null}
                </div>
                <h2>{data.fullName}</h2>
                <div className="profile-team" style={{ color: data.teamColor }}>
                  <span className="profile-team-dot" style={{ background: data.teamColor }} />
                  {data.team}
                </div>
                <div className="profile-meta">
                  {data.age != null ? <span>Age {data.age}</span> : null}
                  {data.dateOfBirth ? <span>Born {data.dateOfBirth}</span> : null}
                  <span>#{data.code}</span>
                </div>
              </div>
              <div className="profile-champ">
                <span className="profile-champ-pos" style={{ borderColor: data.teamColor }}>
                  {data.championshipPosition != null ? `P${data.championshipPosition}` : '—'}
                </span>
                <span className="profile-champ-label">Championship</span>
                <strong>{data.points} pts</strong>
              </div>
            </div>

            <div className="profile-section">
              <h3>2026 Season</h3>
              <div className="stat-grid">
                <StatTile label="Starts" value={data.stats.starts} />
                <StatTile label="Wins" value={data.stats.wins} accent={data.stats.wins > 0} />
                <StatTile label="Podiums" value={data.stats.podiums} accent={data.stats.podiums > 0} />
                <StatTile label="Points Fin." value={data.stats.pointsFinishes} />
                <StatTile label="Best Finish" value={data.stats.bestFinish != null ? `P${data.stats.bestFinish}` : '—'} />
                <StatTile label="Avg Finish" value={data.stats.averageFinish != null ? `P${data.stats.averageFinish}` : '—'} />
                <StatTile label="DNFs" value={data.stats.dnfs} />
                <StatTile label="Season Pts" value={data.points} accent />
              </div>
            </div>

            <div className="profile-section">
              <h3>Recent Form</h3>
              <DriverFormChart profile={data} />
              <div className="form-chips">
                {data.recentForm.map((race) => (
                  <span
                    key={race.round}
                    className="form-chip"
                    style={{ borderColor: `${data.teamColor}66` }}
                    title={`${race.raceName} — ${race.status}`}
                  >
                    {race.position != null ? `P${race.position}` : 'DNF'}
                  </span>
                ))}
              </div>
            </div>

            <div className="profile-section">
              <h3>Fun Fact</h3>
              <div className="funfact-card" style={{ borderColor: `${data.teamColor}55` }}>
                <span className="funfact-quote">“</span>
                <p>{data.funFact}</p>
                {data.funFactSource ? <span className="funfact-source">— {data.funFactSource}</span> : null}
              </div>
              <p className="profile-bio">{data.bio}</p>
            </div>

            <div className="profile-actions">
              <button type="button" onClick={addToH2H}>
                Add to Head-to-Head
              </button>
              {data.wikiUrl ? (
                <a className="profile-link" href={data.wikiUrl} target="_blank" rel="noreferrer">
                  Wikipedia ↗
                </a>
              ) : null}
            </div>
          </>
        ) : null}
      </div>
    </div>
  )
}

function AppShell() {
  const { schedule, drivers, circuits, standings } = useInitialData()

  if (schedule.loading || drivers.loading || circuits.loading) return <Spinner />
  if (schedule.error || drivers.error || circuits.error)
    return <ErrorCard message={schedule.error ?? drivers.error ?? circuits.error} />

  const scheduleData = schedule.data ?? []
  const driverData = drivers.data ?? []
  const circuitData = circuits.data ?? []
  const leaderColor = standings[0]?.teamColor ?? '#FF1E1E'
  const nextRound = nextRaceFrom(scheduleData)?.round

  return (
    <>
      <Navbar leaderColor={leaderColor} nextRound={nextRound} />
      <div className="app-body">
        <Sidebar drivers={driverData} />
        <main>
          <Routes>
            <Route path="/" element={<HomePage schedule={scheduleData} standings={standings} />} />
            <Route path="/standings" element={<StandingsPage />} />
            <Route path="/races/:round" element={<RaceDetailPage schedule={scheduleData} />} />
            <Route path="/head-to-head" element={<H2HPage drivers={driverData} circuits={circuitData} />} />
            <Route path="/trajectory" element={<TrajectoryPage />} />
            <Route path="/predict" element={<Navigate to="/" replace />} />
            <Route path="/h2h" element={<Navigate to="/head-to-head" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
      <DriverProfileModal />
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
