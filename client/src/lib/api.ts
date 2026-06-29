import axios from 'axios'
import type {
  CircuitInfo,
  ConstructorStanding,
  DriverProfile,
  DriverProfileDetail,
  DriverStanding,
  H2HResult,
  LiveSessionInfo,
  LiveState,
  PredictionResult,
  RaceInfo,
  TrackPath,
  TrajectoryResult,
} from '../../../shared/types'

export const api = axios.create({
  baseURL: '/api',
  timeout: 30000,
})

export type RacePredictionContext = {
  prediction: PredictionResult[]
  hasRaceResults: boolean
  hasQualifying: boolean
}

export async function fetchSchedule() {
  return (await api.get<RaceInfo[]>('/schedule')).data
}

export async function fetchDrivers() {
  return (await api.get<DriverProfile[]>('/drivers')).data
}

export async function fetchDriverStandings() {
  return (await api.get<DriverStanding[]>('/standings/drivers')).data
}

export async function fetchConstructorStandings() {
  return (await api.get<ConstructorStanding[]>('/standings/constructors')).data
}

export async function fetchCircuits() {
  return (await api.get<CircuitInfo[]>('/circuits')).data
}

export async function fetchRacePrediction(round: number) {
  return (await api.get<PredictionResult[]>(`/race/${round}/predict`)).data
}

export async function fetchRacePredictionContext(round: number) {
  return (await api.get<RacePredictionContext>(`/race/${round}/context`)).data
}

export async function fetchH2H(driverA: string, driverB: string, circuit: string) {
  return (await api.get<H2HResult>('/h2h', { params: { driverA, driverB, circuit } })).data
}

export async function fetchTrajectory(racesAhead: number) {
  return (await api.get<TrajectoryResult>('/trajectory', { params: { racesAhead } })).data
}

export async function fetchDriverProfile(driverId: string) {
  return (await api.get<DriverProfileDetail>(`/drivers/${driverId}/profile`)).data
}

export async function fetchLiveSession() {
  return (await api.get<LiveSessionInfo | null>('/live/session')).data
}

export async function fetchTrackPath() {
  return (await api.get<TrackPath>('/live/track')).data
}

export async function fetchLiveState(offset?: number) {
  return (await api.get<LiveState>('/live/state', { params: offset != null ? { offset } : undefined })).data
}
