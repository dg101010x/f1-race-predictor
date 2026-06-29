import axios from 'axios'
import type { LiveBounds, LiveCar, LiveSessionInfo, LiveState, TrackPath } from '../../../shared/types'
import { getTeamColor } from './ergastService'

const OPENF1_BASE_URL = process.env.OPENF1_BASE_URL ?? 'https://api.openf1.org/v1'
const REQUEST_TIMEOUT_MS = 9000
const SESSION_TTL_MS = 60 * 1000

type DriverMeta = { acronym: string; team: string; teamColor: string }

let sessionCache: { value: LiveSessionInfo | null; expiresAt: number } | null = null
let driverCache: { sessionKey: number; value: Map<number, DriverMeta> } | null = null
let trackCache: { sessionKey: number; value: TrackPath } | null = null

function iso(value: number) {
  return new Date(value).toISOString().replace(/\.\d{3}Z$/, 'Z')
}

async function openf1Get<T>(pathWithQuery: string): Promise<T> {
  const response = await axios.get<T>(`${OPENF1_BASE_URL}${pathWithQuery}`, { timeout: REQUEST_TIMEOUT_MS })
  return response.data
}

export async function getLiveSession(): Promise<LiveSessionInfo | null> {
  if (sessionCache && sessionCache.expiresAt > Date.now()) return sessionCache.value

  try {
    const rows = await openf1Get<any[]>('/sessions?session_key=latest')
    const row = rows?.[0]
    if (!row) {
      sessionCache = { value: null, expiresAt: Date.now() + SESSION_TTL_MS }
      return null
    }

    const start = new Date(row.date_start).getTime()
    const end = new Date(row.date_end).getTime()
    const value: LiveSessionInfo = {
      sessionKey: row.session_key,
      name: row.session_name,
      type: row.session_type,
      circuit: row.circuit_short_name ?? row.location ?? '',
      country: row.country_name ?? '',
      year: row.year,
      dateStart: row.date_start,
      dateEnd: row.date_end,
      durationSec: Number.isFinite(start) && Number.isFinite(end) ? Math.max(0, Math.round((end - start) / 1000)) : 0,
    }
    sessionCache = { value, expiresAt: Date.now() + SESSION_TTL_MS }
    return value
  } catch {
    return null
  }
}

async function getDriverMeta(sessionKey: number): Promise<Map<number, DriverMeta>> {
  if (driverCache && driverCache.sessionKey === sessionKey) return driverCache.value

  const map = new Map<number, DriverMeta>()
  try {
    const rows = await openf1Get<any[]>('/drivers?session_key=latest')
    for (const row of rows ?? []) {
      const team = row.team_name ?? ''
      const fallback = row.team_colour ? `#${row.team_colour}` : '#AAAAAA'
      const mapped = team ? getTeamColor(team) : fallback
      map.set(row.driver_number, {
        acronym: row.name_acronym ?? String(row.driver_number),
        team,
        teamColor: mapped === '#AAAAAA' ? fallback : mapped,
      })
    }
  } catch {
    // tolerate driver metadata failure; dots still render with defaults
  }

  driverCache = { sessionKey, value: map }
  return map
}

function latestPerDriver(points: any[]): Map<number, { x: number; y: number }> {
  const latest = new Map<number, { x: number; y: number; date: number }>()
  for (const point of points) {
    if (point?.x == null || point?.y == null) continue
    const time = new Date(point.date).getTime()
    const existing = latest.get(point.driver_number)
    if (!existing || time > existing.date) {
      latest.set(point.driver_number, { x: point.x, y: point.y, date: time })
    }
  }
  const result = new Map<number, { x: number; y: number }>()
  for (const [number, value] of latest) result.set(number, { x: value.x, y: value.y })
  return result
}

function boundsFrom(points: { x: number; y: number }[]): LiveBounds | null {
  if (!points.length) return null
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const { x, y } of points) {
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y
  }
  return { minX, maxX, minY, maxY }
}

export async function getTrackPath(): Promise<TrackPath> {
  const session = await getLiveSession()
  if (!session) return { points: [], bounds: null }
  if (trackCache && trackCache.sessionKey === session.sessionKey) return trackCache.value

  const start = new Date(session.dateStart).getTime()
  // Sample a window deep enough into the session to capture clean racing laps.
  const sampleStart = start + Math.min(1500_000, Math.max(0, session.durationSec * 1000 * 0.3))
  const sampleEnd = sampleStart + 95_000

  try {
    const rows = await openf1Get<any[]>(
      `/location?session_key=latest&driver_number=1&date%3E=${encodeURIComponent(iso(sampleStart))}&date%3C=${encodeURIComponent(iso(sampleEnd))}`,
    )
    const ordered = (rows ?? [])
      .filter((row) => row?.x != null && row?.y != null)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())

    const step = Math.max(1, Math.floor(ordered.length / 280))
    const points = ordered.filter((_, index) => index % step === 0).map((row) => ({ x: row.x, y: row.y }))
    const value: TrackPath = { points, bounds: boundsFrom(points) }
    trackCache = { sessionKey: session.sessionKey, value }
    return value
  } catch {
    return { points: [], bounds: null }
  }
}

export async function getLiveState(offset?: number): Promise<LiveState> {
  const session = await getLiveSession()
  if (!session) return { session: null, mode: 'none', cars: [], bounds: null, offset: 0 }

  const drivers = await getDriverMeta(session.sessionKey)
  const start = new Date(session.dateStart).getTime()

  const isReplay = typeof offset === 'number' && Number.isFinite(offset)
  const windowStart = isReplay ? start + clampOffset(offset!, session.durationSec) * 1000 : Date.now() - 5000
  const windowEnd = windowStart + (isReplay ? 1200 : 5000)

  let cars: LiveCar[] = []
  try {
    const rows = await openf1Get<any[]>(
      `/location?session_key=latest&date%3E=${encodeURIComponent(iso(windowStart))}&date%3C=${encodeURIComponent(iso(windowEnd))}`,
    )
    const latest = latestPerDriver(rows ?? [])
    cars = [...latest.entries()].map(([driverNumber, position]) => {
      const meta = drivers.get(driverNumber)
      return {
        driverNumber,
        acronym: meta?.acronym ?? String(driverNumber),
        team: meta?.team ?? '',
        teamColor: meta?.teamColor ?? '#AAAAAA',
        x: position.x,
        y: position.y,
      }
    })
  } catch {
    cars = []
  }

  const track = await getTrackPath()
  const bounds = track.bounds ?? boundsFrom(cars)
  const mode = cars.length ? (isReplay ? 'replay' : 'live') : 'none'

  return {
    session,
    mode,
    cars,
    bounds,
    offset: isReplay ? clampOffset(offset!, session.durationSec) : 0,
  }
}

function clampOffset(offset: number, durationSec: number) {
  if (durationSec <= 0) return Math.max(0, offset)
  return ((offset % durationSec) + durationSec) % durationSec
}
