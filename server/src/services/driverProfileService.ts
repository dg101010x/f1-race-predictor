import type {
  DriverFormRace,
  DriverProfileDetail,
  DriverSeasonStats,
} from '../../../shared/types'
import { getDriverContent, getFlag } from '../data/driverContent'
import {
  getCompletedRaceResults,
  getDriverInfo,
  getDriverStandings,
  getTeamColor,
} from './ergastService'

function parsePosition(value: string | number | undefined) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function isDnf(status: string) {
  const normalized = status.toLowerCase()
  if (normalized === 'finished') return false
  if (/^\+\d+ lap/.test(normalized)) return false
  return true
}

function computeAge(dateOfBirth: string | null) {
  if (!dateOfBirth) return null
  const birth = new Date(dateOfBirth)
  if (Number.isNaN(birth.getTime())) return null
  const now = new Date()
  let age = now.getFullYear() - birth.getFullYear()
  const monthDelta = now.getMonth() - birth.getMonth()
  if (monthDelta < 0 || (monthDelta === 0 && now.getDate() < birth.getDate())) {
    age -= 1
  }
  return age
}

export async function getDriverProfile(driverId: string): Promise<DriverProfileDetail> {
  const [standings, completedRaces, info] = await Promise.all([
    getDriverStandings(),
    getCompletedRaceResults().catch(() => []),
    getDriverInfo(driverId).catch(() => null),
  ])

  const standing = standings.find((entry) => entry.driverId === driverId)

  const givenName = info?.givenName ?? standing?.driverName.split(' ')[0] ?? driverId
  const familyName = info?.familyName ?? standing?.driverName.split(' ').slice(1).join(' ') ?? ''
  const fullName = `${givenName} ${familyName}`.trim()
  const nationality = info?.nationality ?? standing?.nationality ?? ''
  const team = standing?.team ?? ''
  const teamColor = standing ? standing.teamColor : team ? getTeamColor(team) : '#AAAAAA'

  const finishes: number[] = []
  const recentForm: DriverFormRace[] = []
  let wins = 0
  let podiums = 0
  let pointsFinishes = 0
  let dnfs = 0
  let bestFinish: number | null = null

  for (const race of completedRaces) {
    const result = (race.Results ?? []).find((item: any) => item.Driver?.driverId === driverId)
    if (!result) continue

    const position = parsePosition(result.position)
    const status = String(result.status ?? '')
    const points = Number(result.points ?? 0)

    if (position != null) {
      finishes.push(position)
      if (position === 1) wins += 1
      if (position <= 3) podiums += 1
      if (position <= 10) pointsFinishes += 1
      if (bestFinish == null || position < bestFinish) bestFinish = position
    }
    if (isDnf(status)) dnfs += 1

    recentForm.push({
      round: Number(race.round),
      raceName: race.raceName,
      position,
      status,
      points,
    })
  }

  const stats: DriverSeasonStats = {
    starts: recentForm.length,
    wins,
    podiums,
    pointsFinishes,
    bestFinish,
    averageFinish: finishes.length
      ? Number((finishes.reduce((sum, value) => sum + value, 0) / finishes.length).toFixed(1))
      : null,
    dnfs,
  }

  const content = getDriverContent(driverId, familyName || fullName)

  return {
    driverId,
    code: info?.code ?? standing?.driverCode ?? driverId.slice(0, 3).toUpperCase(),
    fullName,
    givenName,
    familyName,
    nationality,
    flag: getFlag(nationality),
    permanentNumber: info?.permanentNumber ?? null,
    dateOfBirth: info?.dateOfBirth ?? null,
    age: computeAge(info?.dateOfBirth ?? null),
    wikiUrl: info?.url ?? null,
    team,
    teamColor,
    championshipPosition: standing?.position ?? null,
    points: standing?.points ?? 0,
    wins: standing?.wins ?? wins,
    stats,
    recentForm: recentForm.slice(-5),
    nickname: content.nickname ?? null,
    bio: content.bio,
    funFact: content.funFact,
    funFactSource: content.funFactSource ?? null,
  }
}
