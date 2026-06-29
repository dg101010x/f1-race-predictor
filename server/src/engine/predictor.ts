import type { DriverStanding, PredictionResult, RaceInfo } from '../../../shared/types'
import { crossValidatePredictions } from '../services/dataDriverService'
import {
  getCircuitRaceHistory,
  getCompletedRaceResults,
  getConstructorStandings,
  getDriverStandings,
  getQualifyingResults,
  getRaceResults,
  getSchedule,
} from '../services/ergastService'

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

function invertedRankScore(position: number | undefined, fieldSize: number) {
  if (!position || position <= 0) return 50
  return clamp(((fieldSize - position + 1) / fieldSize) * 100, 0, 100)
}

function invertedAverageScore(average: number | undefined, fieldSize: number) {
  if (!average || Number.isNaN(average)) return 50
  return clamp(((fieldSize - average + 1) / fieldSize) * 100, 0, 100)
}

function average(values: number[]) {
  if (!values.length) return undefined
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function parsePosition(value: string | number | undefined) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : undefined
}

function getRecentFinishAverage(driverId: string, completedRaces: Awaited<ReturnType<typeof getCompletedRaceResults>>) {
  const lastFive = completedRaces.slice(-5)
  const positions = lastFive
    .map((race) => race.Results?.find((result: any) => result.Driver.driverId === driverId)?.position)
    .map(parsePosition)
    .filter((position): position is number => Boolean(position))

  return average(positions)
}

function constructorPositionForTeam(team: string, constructors: Awaited<ReturnType<typeof getConstructorStandings>>) {
  return constructors.find((constructor) => constructor.name === team)?.position
}

function qualifyingPositionForDriver(driverId: string, qualifying: any[]) {
  return parsePosition(qualifying.find((result) => result.Driver.driverId === driverId)?.position)
}

interface CircuitStats {
  starts: number
  wins: number
  podiums: number
  avgFinish: number | null
}

// Pulls a driver's last 3-5 years of results at one specific circuit.
function circuitStatsForDriver(
  driverId: string,
  history: Awaited<ReturnType<typeof getCircuitRaceHistory>>,
): CircuitStats {
  const positions: number[] = []
  let wins = 0
  let podiums = 0

  for (const entry of history) {
    const result = entry.results.find((item: any) => item.Driver.driverId === driverId)
    const position = parsePosition(result?.position)
    if (position == null) continue
    positions.push(position)
    if (position === 1) wins += 1
    if (position <= 3) podiums += 1
  }

  return {
    starts: positions.length,
    wins,
    podiums,
    avgFinish: average(positions) ?? null,
  }
}

function buildBasis(circuit: CircuitStats, qualiPos: number | undefined, crossValidated: boolean) {
  const avg = circuit.avgFinish != null ? `P${circuit.avgFinish.toFixed(1)}` : null
  let basis: string

  if (circuit.starts > 0) {
    if (circuit.wins > 0) {
      basis = `Strong circuit history (${circuit.wins}x win${circuit.wins > 1 ? 's' : ''}${avg ? `, avg ${avg}` : ''})`
    } else if (circuit.podiums > 0) {
      basis = `Proven here (${circuit.podiums} podium${circuit.podiums > 1 ? 's' : ''}${avg ? `, avg ${avg}` : ''})`
    } else {
      basis = `${circuit.starts} start${circuit.starts > 1 ? 's' : ''} here${avg ? `, avg ${avg}` : ''}`
    }
  } else {
    basis = 'Limited circuit data — current form & standing'
  }

  if (qualiPos) basis += ` · Qualified P${qualiPos}`
  if (crossValidated) basis += ' · ML cross-checked'
  return basis
}

// Weighted blend of championship standing, constructor strength, recent form,
// circuit-specific record, and qualifying (when available). Circuit history is
// the dominant differentiator between rounds when data exists.
function computeScore(args: {
  standingScore: number
  constructorScore: number
  formScore: number
  circuitScore: number | null
  qualiScore: number | null
}) {
  const { standingScore, constructorScore, formScore, circuitScore, qualiScore } = args
  const hasCircuit = circuitScore != null
  const hasQuali = qualiScore != null

  const weights = {
    standing: hasCircuit ? (hasQuali ? 0.22 : 0.34) : hasQuali ? 0.34 : 0.55,
    constructor: hasCircuit ? (hasQuali ? 0.1 : 0.12) : hasQuali ? 0.14 : 0.2,
    form: hasCircuit ? (hasQuali ? 0.12 : 0.16) : hasQuali ? 0.17 : 0.25,
    circuit: hasCircuit ? (hasQuali ? 0.31 : 0.38) : 0,
    quali: hasQuali ? 0.25 : 0,
  }

  const total = weights.standing + weights.constructor + weights.form + weights.circuit + weights.quali
  const weighted =
    standingScore * weights.standing +
    constructorScore * weights.constructor +
    formScore * weights.form +
    (circuitScore ?? 0) * weights.circuit +
    (qualiScore ?? 0) * weights.quali

  return weighted / total
}

export async function predictRace(round: number): Promise<PredictionResult[]> {
  const [driverStandings, constructorStandings, schedule, qualifying, completedRaces] = await Promise.all([
    getDriverStandings(),
    getConstructorStandings(),
    getSchedule(),
    getQualifyingResults(round).catch(() => []),
    getCompletedRaceResults().catch(() => []),
  ])

  const targetRace = schedule.find((race) => race.round === round) as RaceInfo | undefined
  const history = targetRace ? await getCircuitRaceHistory(targetRace.circuit.circuitId) : []
  const fieldSize = Math.max(driverStandings.length, 20)
  const constructorCount = constructorStandings.length || 10

  const scored = driverStandings.map((driver: DriverStanding) => {
    const recentAverage = getRecentFinishAverage(driver.driverId, completedRaces)
    const circuit = circuitStatsForDriver(driver.driverId, history)
    const constructorPosition = constructorPositionForTeam(driver.team, constructorStandings)
    const qualiPos = qualifyingPositionForDriver(driver.driverId, qualifying)

    const circuitScore =
      circuit.starts > 0
        ? clamp(invertedAverageScore(circuit.avgFinish ?? undefined, fieldSize) + circuit.wins * 6 + circuit.podiums * 3, 0, 100)
        : null

    const score = computeScore({
      standingScore: invertedRankScore(driver.position, fieldSize),
      constructorScore: invertedRankScore(constructorPosition, constructorCount),
      formScore: invertedAverageScore(recentAverage, fieldSize),
      circuitScore,
      qualiScore: qualiPos ? invertedRankScore(qualiPos, fieldSize) : null,
    })

    return { driver, circuit, qualiPos, score }
  })

  const crossValidation = await crossValidatePredictions(
    round,
    targetRace?.circuit.circuitId ?? '',
    scored.map((entry) => entry.driver.driverCode),
  )

  const maxScore = Math.max(...scored.map((entry) => entry.score), 1)

  return scored
    .map((entry) => {
      const crossValidated = crossValidation?.has(entry.driver.driverCode) ?? false
      const dataFactor = entry.circuit.starts >= 3 ? 1 : entry.circuit.starts > 0 ? 0.92 : 0.82
      return {
        ...entry,
        confidence: Number(clamp((entry.score / maxScore) * 100 * dataFactor, 45, 98).toFixed(1)),
        crossValidated,
      }
    })
    .sort((a, b) => b.score - a.score)
    .map((entry, index) => ({
      position: index + 1,
      driverCode: entry.driver.driverCode,
      driverName: entry.driver.driverName,
      nationality: entry.driver.nationality,
      team: entry.driver.team,
      teamColor: entry.driver.teamColor,
      score: Number(entry.score.toFixed(2)),
      confidence: entry.confidence,
      circuitWins: entry.circuit.wins,
      circuitPodiums: entry.circuit.podiums,
      circuitStarts: entry.circuit.starts,
      avgFinishHere: entry.circuit.avgFinish != null ? Number(entry.circuit.avgFinish.toFixed(1)) : null,
      basis: buildBasis(entry.circuit, entry.qualiPos, entry.crossValidated),
      crossValidated: entry.crossValidated,
    }))
}

export async function getRacePredictionContext(round: number) {
  const [prediction, raceResults, qualifying] = await Promise.all([
    predictRace(round),
    getRaceResults(round).catch(() => []),
    getQualifyingResults(round).catch(() => []),
  ])

  return {
    prediction,
    hasRaceResults: raceResults.length > 0,
    hasQualifying: qualifying.length > 0,
  }
}
