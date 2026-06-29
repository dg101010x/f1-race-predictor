import type { H2HMetric, H2HResult } from '../../../shared/types'
import {
  getCircuitRaceHistory,
  getCircuits,
  getCompletedRaceResults,
  getConstructorStandings,
  getCurrentDrivers,
} from '../services/ergastService'

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
const fieldSize = 20

function parsePosition(value: string | number | undefined) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : undefined
}

function average(values: number[]) {
  if (!values.length) return undefined
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function lowerIsBetterWinner(a?: number, b?: number): 'A' | 'B' | 'tie' {
  if (a === undefined && b === undefined) return 'tie'
  if (a === undefined) return 'B'
  if (b === undefined) return 'A'
  if (a === b) return 'tie'
  return a < b ? 'A' : 'B'
}

function higherIsBetterWinner(a: number, b: number): 'A' | 'B' | 'tie' {
  if (a === b) return 'tie'
  return a > b ? 'A' : 'B'
}

function rankScore(position?: number) {
  if (!position) return 50
  return clamp(((fieldSize - position + 1) / fieldSize) * 100, 0, 100)
}

function inverseRateScore(rate: number) {
  return clamp(100 - rate * 100, 0, 100)
}

async function recentFormScore(driverId: string) {
  const races = await getCompletedRaceResults()
  const positions = races
    .slice(-5)
    .map((race) => race.Results?.find((result: any) => result.Driver.driverId === driverId)?.positionOrder)
    .map(parsePosition)
    .filter((position): position is number => Boolean(position))

  return rankScore(average(positions))
}

function constructorSupport(team: string, standings: Awaited<ReturnType<typeof getConstructorStandings>>) {
  const position = standings.find((standing) => standing.name === team)?.position
  return rankScore(position)
}

function driverCircuitStats(driverId: string, history: Awaited<ReturnType<typeof getCircuitRaceHistory>>) {
  let headToHeadWins = 0
  let dnfCount = 0
  let points = 0
  const finishes: number[] = []
  const qualifyingPositions: number[] = []
  const deltas: number[] = []
  const seasonFinishes: Record<number, number | undefined> = {}

  for (const entry of history) {
    const result = entry.results.find((item: any) => item.Driver.driverId === driverId)
    const qualifying = entry.qualifying.find((item: any) => item.Driver.driverId === driverId)
    const finish = parsePosition(result?.positionOrder)
    const start = parsePosition(result?.grid) ?? parsePosition(qualifying?.position)
    const qualifyingPosition = parsePosition(qualifying?.position)
    const status = String(result?.status ?? '').toLowerCase()

    if (finish) {
      finishes.push(finish)
      seasonFinishes[entry.season] = finish
    }
    if (qualifyingPosition) qualifyingPositions.push(qualifyingPosition)
    if (finish && start) deltas.push(start - finish)
    if (status.includes('accident') || status.includes('engine') || status.includes('retired') || status.includes('collision')) {
      dnfCount += 1
    }
    points += Number(result?.points ?? 0)
  }

  return {
    headToHeadWins,
    avgQualifying: average(qualifyingPositions),
    avgFinish: average(finishes),
    dnfRate: history.length ? dnfCount / history.length : 0,
    points,
    avgDelta: average(deltas) ?? 0,
    seasonFinishes,
    appearances: finishes.length,
  }
}

function numericValue(value: number | undefined, fallback = 0) {
  return value === undefined || Number.isNaN(value) ? fallback : value
}

function valueLabel(value: number | undefined, decimals = 1) {
  return value === undefined || Number.isNaN(value) ? 'Limited data' : Number(value.toFixed(decimals))
}

export async function compareDrivers(driverAId: string, driverBId: string, circuitId: string): Promise<H2HResult> {
  const [drivers, circuits, history, constructorStandings] = await Promise.all([
    getCurrentDrivers(),
    getCircuits(),
    getCircuitRaceHistory(circuitId),
    getConstructorStandings(),
  ])

  const driverA = drivers.find((driver) => driver.driverId === driverAId)
  const driverB = drivers.find((driver) => driver.driverId === driverBId)
  const circuit = circuits.find((item) => item.circuitId === circuitId)

  if (!driverA || !driverB || !circuit) {
    throw new Error('Driver or circuit not found')
  }

  const statsA = driverCircuitStats(driverAId, history)
  const statsB = driverCircuitStats(driverBId, history)
  const formA = await recentFormScore(driverAId)
  const formB = await recentFormScore(driverBId)
  const supportA = constructorSupport(driverA.team, constructorStandings)
  const supportB = constructorSupport(driverB.team, constructorStandings)

  for (const season of Object.keys(statsA.seasonFinishes)) {
    const a = statsA.seasonFinishes[Number(season)]
    const b = statsB.seasonFinishes[Number(season)]
    if (a && b && a < b) statsA.headToHeadWins += 1
  }

  for (const season of Object.keys(statsB.seasonFinishes)) {
    const a = statsA.seasonFinishes[Number(season)]
    const b = statsB.seasonFinishes[Number(season)]
    if (a && b && b < a) statsB.headToHeadWins += 1
  }

  const metrics: H2HMetric[] = [
    {
      label: 'Head-to-head wins here',
      driverAValue: statsA.headToHeadWins,
      driverBValue: statsB.headToHeadWins,
      winner: higherIsBetterWinner(statsA.headToHeadWins, statsB.headToHeadWins),
    },
    {
      label: 'Average qualifying position',
      driverAValue: valueLabel(statsA.avgQualifying),
      driverBValue: valueLabel(statsB.avgQualifying),
      winner: lowerIsBetterWinner(statsA.avgQualifying, statsB.avgQualifying),
    },
    {
      label: 'Average finishing position',
      driverAValue: valueLabel(statsA.avgFinish),
      driverBValue: valueLabel(statsB.avgFinish),
      winner: lowerIsBetterWinner(statsA.avgFinish, statsB.avgFinish),
    },
    {
      label: 'DNF rate',
      driverAValue: `${Math.round(statsA.dnfRate * 100)}%`,
      driverBValue: `${Math.round(statsB.dnfRate * 100)}%`,
      winner: lowerIsBetterWinner(statsA.dnfRate, statsB.dnfRate),
    },
    {
      label: 'Points scored here',
      driverAValue: statsA.points,
      driverBValue: statsB.points,
      winner: higherIsBetterWinner(statsA.points, statsB.points),
    },
    {
      label: 'Starting vs finishing delta',
      driverAValue: valueLabel(statsA.avgDelta),
      driverBValue: valueLabel(statsB.avgDelta),
      winner: higherIsBetterWinner(statsA.avgDelta, statsB.avgDelta),
    },
    {
      label: 'Current season form score',
      driverAValue: Math.round(formA),
      driverBValue: Math.round(formB),
      winner: higherIsBetterWinner(formA, formB),
    },
    {
      label: 'Constructor support score',
      driverAValue: Math.round(supportA),
      driverBValue: Math.round(supportB),
      winner: higherIsBetterWinner(supportA, supportB),
    },
  ]

  const scoreA =
    (statsA.headToHeadWins / Math.max(history.length, 1)) * 100 * 0.14 +
    rankScore(statsA.avgQualifying) * 0.13 +
    rankScore(statsA.avgFinish) * 0.18 +
    inverseRateScore(statsA.dnfRate) * 0.1 +
    clamp(statsA.points * 2, 0, 100) * 0.12 +
    clamp((numericValue(statsA.avgDelta) + 10) * 5, 0, 100) * 0.1 +
    formA * 0.13 +
    supportA * 0.1

  const scoreB =
    (statsB.headToHeadWins / Math.max(history.length, 1)) * 100 * 0.14 +
    rankScore(statsB.avgQualifying) * 0.13 +
    rankScore(statsB.avgFinish) * 0.18 +
    inverseRateScore(statsB.dnfRate) * 0.1 +
    clamp(statsB.points * 2, 0, 100) * 0.12 +
    clamp((numericValue(statsB.avgDelta) + 10) * 5, 0, 100) * 0.1 +
    formB * 0.13 +
    supportB * 0.1

  const favored = scoreA >= scoreB ? driverA : driverB
  const underdog = scoreA >= scoreB ? driverB : driverA
  const favoredAvg = scoreA >= scoreB ? statsA.avgFinish : statsB.avgFinish
  const underdogAvg = scoreA >= scoreB ? statsB.avgFinish : statsA.avgFinish
  const advantage = Math.abs(scoreA - scoreB)
  const strength = advantage > 15 ? 'strong' : advantage > 7 ? 'clear' : 'slight'

  return {
    driverA,
    driverB,
    circuit,
    metrics,
    history: history.map((entry) => ({
      season: entry.season,
      driverA: statsA.seasonFinishes[entry.season],
      driverB: statsB.seasonFinishes[entry.season],
    })),
    overallScoreA: Number(scoreA.toFixed(1)),
    overallScoreB: Number(scoreB.toFixed(1)),
    favoredDriver: favored.fullName,
    advantage: Number(advantage.toFixed(1)),
    verdictText: `${favored.fullName} holds a ${strength} edge at ${circuit.circuitName}, averaging P${valueLabel(favoredAvg)} versus ${underdog.fullName}'s P${valueLabel(underdogAvg)} with a ${Number(advantage.toFixed(1))}% circuit advantage score gap.`,
  }
}
