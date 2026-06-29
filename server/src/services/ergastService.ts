import axios from 'axios'
import type {
  CircuitInfo,
  ConstructorStanding,
  DriverProfile,
  DriverStanding,
  RaceInfo,
} from '../../../shared/types'

const ERGAST_BASE_URL = process.env.ERGAST_BASE_URL ?? 'https://ergast.com/api/f1'
const ERGAST_FALLBACK_URL = process.env.ERGAST_FALLBACK_URL ?? 'https://api.jolpi.ca/ergast/f1'
const CACHE_TTL_MS = 10 * 60 * 1000
const REQUEST_TIMEOUT_MS = 8000
const PRIMARY_RETRY_AFTER_MS = 5 * 60 * 1000

type CacheEntry<T> = {
  expiresAt: number
  value: T
}

const cache = new Map<string, CacheEntry<unknown>>()
let primaryDisabledUntil = 0

export const TEAM_COLORS: Record<string, string> = {
  'red bull': '#3671C6',
  'red bull racing': '#3671C6',
  ferrari: '#E8002D',
  mercedes: '#27F4D2',
  mclaren: '#FF8000',
  'aston martin': '#229971',
  alpine: '#FF87BC',
  williams: '#64C4FF',
  rb: '#6692FF',
  'racing bulls': '#6692FF',
  'visa cash app rb': '#6692FF',
  sauber: '#52E252',
  'kick sauber': '#52E252',
  haas: '#B6BABD',
  audi: '#00B295',
  cadillac: '#C9A24B',
}

const FALLBACK_TEAM_COLOR = '#AAAAAA'

function normalizeConstructorName(name: string) {
  const lower = name.toLowerCase()
  if (lower.includes('red bull')) return 'Red Bull'
  if (lower.includes('ferrari')) return 'Ferrari'
  if (lower.includes('mercedes')) return 'Mercedes'
  if (lower.includes('mclaren')) return 'McLaren'
  if (lower.includes('aston martin')) return 'Aston Martin'
  if (lower.includes('alpine')) return 'Alpine'
  if (lower.includes('williams')) return 'Williams'
  if (lower.includes('racing bulls') || lower === 'rb' || lower.startsWith('rb ')) return 'RB'
  if (lower.includes('sauber')) return 'Kick Sauber'
  if (lower.includes('haas')) return 'Haas'
  if (lower.includes('audi')) return 'Audi'
  if (lower.includes('cadillac')) return 'Cadillac'
  return name
}

export function getTeamColor(teamName: string) {
  return TEAM_COLORS[teamName.toLowerCase()] ?? TEAM_COLORS[normalizeConstructorName(teamName).toLowerCase()] ?? FALLBACK_TEAM_COLOR
}

async function fetchJson<T>(path: string): Promise<T> {
  const key = path
  const now = Date.now()
  const cached = cache.get(key) as CacheEntry<T> | undefined

  if (cached && cached.expiresAt > now) {
    return cached.value
  }

  const separator = path.includes('?') ? '&' : '?'
  const requestPath = `${path}${separator}limit=2000`
  const baseUrls = Date.now() < primaryDisabledUntil ? [ERGAST_FALLBACK_URL] : [ERGAST_BASE_URL, ERGAST_FALLBACK_URL]
  let lastError: unknown

  for (const baseUrl of baseUrls) {
    const url = `${baseUrl}${requestPath}`
    try {
      const response = await axios.get<T>(url, { timeout: REQUEST_TIMEOUT_MS })
      cache.set(key, { expiresAt: now + CACHE_TTL_MS, value: response.data })
      return response.data
    } catch (error) {
      if (baseUrl === ERGAST_BASE_URL) {
        primaryDisabledUntil = Date.now() + PRIMARY_RETRY_AFTER_MS
      }
      lastError = error
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Unable to fetch Formula 1 data')
}

function racesFrom(data: any): any[] {
  return data?.MRData?.RaceTable?.Races ?? []
}

function standingsListsFrom(data: any): any[] {
  return data?.MRData?.StandingsTable?.StandingsLists ?? []
}

function toCircuit(circuit: any): CircuitInfo {
  return {
    circuitId: circuit.circuitId,
    circuitName: circuit.circuitName,
    locality: circuit.Location?.locality ?? '',
    country: circuit.Location?.country ?? '',
  }
}

function toRace(race: any): RaceInfo {
  return {
    season: race.season,
    round: Number(race.round),
    raceName: race.raceName,
    date: race.date,
    circuit: toCircuit(race.Circuit),
  }
}

function driverCode(driver: any) {
  return driver.code ?? driver.familyName?.slice(0, 3).toUpperCase() ?? driver.driverId.toUpperCase()
}

export async function getDriverStandings(): Promise<DriverStanding[]> {
  const data = await fetchJson<any>('/current/driverStandings.json')
  const standings = standingsListsFrom(data)[0]?.DriverStandings ?? []

  return standings.map((standing: any) => {
    const team = normalizeConstructorName(standing.Constructors?.[0]?.name ?? 'Unknown')
    return {
      position: Number(standing.position),
      driverId: standing.Driver.driverId,
      driverCode: driverCode(standing.Driver),
      driverName: `${standing.Driver.givenName} ${standing.Driver.familyName}`,
      nationality: standing.Driver.nationality,
      team,
      teamColor: getTeamColor(team),
      points: Number(standing.points),
      wins: Number(standing.wins),
    }
  })
}

export async function getConstructorStandings(): Promise<ConstructorStanding[]> {
  const data = await fetchJson<any>('/current/constructorStandings.json')
  const standings = standingsListsFrom(data)[0]?.ConstructorStandings ?? []

  return standings.map((standing: any) => {
    const name = normalizeConstructorName(standing.Constructor.name)
    return {
      position: Number(standing.position),
      constructorId: standing.Constructor.constructorId,
      name,
      nationality: standing.Constructor.nationality,
      points: Number(standing.points),
      wins: Number(standing.wins),
      teamColor: getTeamColor(name),
    }
  })
}

export async function getCurrentDrivers(): Promise<DriverProfile[]> {
  const standings = await getDriverStandings()
  return standings.map((standing) => ({
    driverId: standing.driverId,
    code: standing.driverCode,
    givenName: standing.driverName.split(' ')[0] ?? standing.driverName,
    familyName: standing.driverName.split(' ').slice(1).join(' '),
    fullName: standing.driverName,
    nationality: standing.nationality,
    team: standing.team,
    teamColor: standing.teamColor,
    currentPoints: standing.points,
  }))
}

export async function getCurrentConstructors() {
  const data = await fetchJson<any>('/current/constructors.json')
  const constructors = data?.MRData?.ConstructorTable?.Constructors ?? []
  return constructors.map((constructor: any) => {
    const name = normalizeConstructorName(constructor.name)
    return {
      constructorId: constructor.constructorId,
      name,
      nationality: constructor.nationality,
      teamColor: getTeamColor(name),
    }
  })
}

export async function getSchedule(season = 'current'): Promise<RaceInfo[]> {
  const data = await fetchJson<any>(`/${season}.json`)
  return racesFrom(data).map(toRace)
}

export async function getCircuits(): Promise<CircuitInfo[]> {
  const schedule = await getSchedule()
  return schedule.map((race) => race.circuit)
}

export async function getQualifyingResults(round: number, season = 'current') {
  const data = await fetchJson<any>(`/${season}/${round}/qualifying.json`)
  return racesFrom(data)[0]?.QualifyingResults ?? []
}

export async function getRaceResults(round: number, season = 'current') {
  const data = await fetchJson<any>(`/${season}/${round}/results.json`)
  return racesFrom(data)[0]?.Results ?? []
}

export async function getPitStops(round: number, season = 'current') {
  const data = await fetchJson<any>(`/${season}/${round}/pitstops.json?limit=100`)
  return racesFrom(data)[0]?.PitStops ?? []
}

export async function getCompletedRaceResults(season = 'current') {
  const data = await fetchJson<any>(`/${season}/results.json`)
  return racesFrom(data)
}

export async function getDriverInfo(driverId: string) {
  const data = await fetchJson<any>(`/drivers/${driverId}.json`)
  return data?.MRData?.DriverTable?.Drivers?.[0] ?? null
}

export async function getCircuitRoundForSeason(season: number, circuitId: string) {
  const schedule = await getSchedule(String(season))
  return schedule.find((race) => race.circuit.circuitId === circuitId)?.round
}

export async function getCircuitRaceHistory(circuitId: string, seasons = [2021, 2022, 2023, 2024, 2025]) {
  const entries = await Promise.all(seasons.map(async (season) => {
    const round = await getCircuitRoundForSeason(season, circuitId)
    if (!round) return undefined

    const [results, qualifying] = await Promise.all([
      getRaceResults(round, String(season)).catch(() => []),
      getQualifyingResults(round, String(season)).catch(() => []),
    ])

    return { season, round, results, qualifying }
  }))

  return entries.filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))
}
