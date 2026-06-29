export type TeamName =
  | 'Red Bull'
  | 'Ferrari'
  | 'Mercedes'
  | 'McLaren'
  | 'Aston Martin'
  | 'Alpine'
  | 'Williams'
  | 'RB'
  | 'Kick Sauber'
  | 'Haas'
  | string

export interface DriverProfile {
  driverId: string
  code: string
  givenName: string
  familyName: string
  fullName: string
  nationality: string
  team: TeamName
  teamColor: string
  permanentNumber?: string
  currentPoints?: number
}

export interface CircuitInfo {
  circuitId: string
  circuitName: string
  locality: string
  country: string
}

export interface RaceInfo {
  season: string
  round: number
  raceName: string
  date: string
  circuit: CircuitInfo
}

export interface DriverStanding {
  position: number
  driverId: string
  driverCode: string
  driverName: string
  nationality: string
  team: string
  teamColor: string
  points: number
  wins: number
}

export interface ConstructorStanding {
  position: number
  constructorId: string
  name: string
  nationality: string
  points: number
  wins: number
  teamColor: string
}

export interface PredictionResult {
  position: number
  driverCode: string
  driverName: string
  nationality: string
  team: string
  teamColor: string
  score: number
  confidence: number
  circuitWins: number
  circuitPodiums: number
  circuitStarts: number
  avgFinishHere: number | null
  basis: string
  crossValidated: boolean
}

export interface H2HMetric {
  label: string
  driverAValue: number | string
  driverBValue: number | string
  winner: 'A' | 'B' | 'tie'
}

export interface CircuitSeasonPoint {
  season: number
  driverA?: number
  driverB?: number
}

export interface H2HResult {
  driverA: DriverProfile
  driverB: DriverProfile
  circuit: CircuitInfo
  metrics: H2HMetric[]
  history: CircuitSeasonPoint[]
  overallScoreA: number
  overallScoreB: number
  favoredDriver: string
  advantage: number
  verdictText: string
}

export interface TrajectoryRace {
  round: number
  raceName: string
  circuit: string
  date: string
}

export interface TrajectoryDriver {
  driverCode: string
  driverName: string
  team: string
  teamColor: string
  currentPoints: number
  projectedPointsPerRace: number[]
  projectedCumulativePoints: number[]
  projectedFinalPosition: number
}

export interface TrajectoryResult {
  races: TrajectoryRace[]
  drivers: TrajectoryDriver[]
  currentLeader: string
  projectedChampion: string
  leadershipChanges: {
    afterRound: number
    newLeader: string
  }[]
}

export interface DriverSeasonStats {
  starts: number
  wins: number
  podiums: number
  pointsFinishes: number
  bestFinish: number | null
  averageFinish: number | null
  dnfs: number
}

export interface DriverFormRace {
  round: number
  raceName: string
  position: number | null
  status: string
  points: number
}

export interface LiveSessionInfo {
  sessionKey: number
  name: string
  type: string
  circuit: string
  country: string
  year: number
  dateStart: string
  dateEnd: string
  durationSec: number
}

export interface LiveBounds {
  minX: number
  maxX: number
  minY: number
  maxY: number
}

export interface LiveCar {
  driverNumber: number
  acronym: string
  team: string
  teamColor: string
  x: number
  y: number
}

export type LiveMode = 'live' | 'replay' | 'none'

export interface LiveState {
  session: LiveSessionInfo | null
  mode: LiveMode
  cars: LiveCar[]
  bounds: LiveBounds | null
  offset: number
}

export interface TrackPath {
  points: { x: number; y: number }[]
  bounds: LiveBounds | null
}

export interface DriverProfileDetail {
  driverId: string
  code: string
  fullName: string
  givenName: string
  familyName: string
  nationality: string
  flag: string
  permanentNumber: string | null
  dateOfBirth: string | null
  age: number | null
  wikiUrl: string | null
  team: string
  teamColor: string
  championshipPosition: number | null
  points: number
  wins: number
  stats: DriverSeasonStats
  recentForm: DriverFormRace[]
  nickname: string | null
  bio: string
  funFact: string
  funFactSource: string | null
}
