import type { DriverStanding, PredictionResult, RaceInfo } from '../../../shared/types'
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
  return ((fieldSize - position + 1) / fieldSize) * 100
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
    .map((race) => race.Results?.find((result: any) => result.Driver.driverId === driverId)?.positionOrder)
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

function historicalStatsForDriver(driverId: string, history: Awaited<ReturnType<typeof getCircuitRaceHistory>>) {
  const positions: number[] = []
  let wins = 0

  for (const entry of history) {
    const result = entry.results.find((item: any) => item.Driver.driverId === driverId)
    const position = parsePosition(result?.positionOrder)
    if (position) positions.push(position)
    if (position === 1) wins += 1
  }

  return {
    avgFinishHere: average(positions),
    circuitWins: wins,
  }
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

  const scored = await Promise.all(
    driverStandings.map(async (driver: DriverStanding) => {
      const recentAverage = getRecentFinishAverage(driver.driverId, completedRaces)
      const historical = historicalStatsForDriver(driver.driverId, history)
      const constructorPosition = constructorPositionForTeam(driver.team, constructorStandings)
      const qualifyingPosition = qualifyingPositionForDriver(driver.driverId, qualifying)

      const score =
        invertedRankScore(driver.position, fieldSize) * 0.3 +
        invertedRankScore(constructorPosition, constructorStandings.length || 10) * 0.2 +
        invertedRankScore(qualifyingPosition, fieldSize) * 0.25 +
        invertedAverageScore(recentAverage, fieldSize) * 0.15 +
        invertedAverageScore(historical.avgFinishHere, fieldSize) * 0.1

      return {
        ...driver,
        score,
        circuitWins: historical.circuitWins,
        avgFinishHere: historical.avgFinishHere ?? fieldSize,
      }
    }),
  )

  const maxScore = Math.max(...scored.map((driver) => driver.score), 1)
  return scored
    .sort((a, b) => b.score - a.score)
    .map((driver, index) => ({
      position: index + 1,
      driverCode: driver.driverCode,
      driverName: driver.driverName,
      nationality: driver.nationality,
      team: driver.team,
      teamColor: driver.teamColor,
      score: Number(driver.score.toFixed(2)),
      confidence: Number(clamp((driver.score / maxScore) * 100, 55, 98).toFixed(1)),
      circuitWins: driver.circuitWins,
      avgFinishHere: Number(driver.avgFinishHere.toFixed(1)),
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
