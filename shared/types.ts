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
  avgFinishHere: number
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
