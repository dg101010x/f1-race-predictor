import type { TrajectoryResult } from '../../../shared/types'
import { getDriverStandings, getSchedule } from '../services/ergastService'
import { predictRace } from './predictor'

const POINTS_BY_POSITION = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1]

function pointsForPosition(position: number) {
  return POINTS_BY_POSITION[position - 1] ?? 0
}

function isUpcoming(date: string) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return new Date(`${date}T00:00:00`) >= today
}

export async function projectSeasonTrajectory(racesAhead = 5): Promise<TrajectoryResult> {
  const boundedRacesAhead = Math.max(1, Math.min(10, racesAhead))
  const [standings, schedule] = await Promise.all([getDriverStandings(), getSchedule()])
  const upcomingRaces = schedule.filter((race) => isUpcoming(race.date)).slice(0, boundedRacesAhead)
  const selectedRaces = upcomingRaces.length ? upcomingRaces : schedule.slice(-boundedRacesAhead)

  const driverMap = new Map(
    standings.map((driver) => [
      driver.driverCode,
      {
        driverCode: driver.driverCode,
        driverName: driver.driverName,
        team: driver.team,
        teamColor: driver.teamColor,
        currentPoints: driver.points,
        projectedPointsPerRace: [] as number[],
        projectedCumulativePoints: [] as number[],
        projectedFinalPosition: driver.position,
      },
    ]),
  )

  let leader = standings[0]?.driverName ?? ''
  const currentLeader = leader
  const leadershipChanges: TrajectoryResult['leadershipChanges'] = []

  for (const race of selectedRaces) {
    const predictions = await predictRace(race.round)

    for (const driver of driverMap.values()) {
      const projectedPosition = predictions.find((prediction) => prediction.driverCode === driver.driverCode)?.position ?? 99
      const racePoints = pointsForPosition(projectedPosition)
      const previousTotal =
        driver.projectedCumulativePoints.at(-1) ?? driver.currentPoints

      driver.projectedPointsPerRace.push(racePoints)
      driver.projectedCumulativePoints.push(previousTotal + racePoints)
    }

    const ordered = [...driverMap.values()].sort(
      (a, b) => (b.projectedCumulativePoints.at(-1) ?? b.currentPoints) - (a.projectedCumulativePoints.at(-1) ?? a.currentPoints),
    )

    if (ordered[0] && ordered[0].driverName !== leader) {
      leader = ordered[0].driverName
      leadershipChanges.push({ afterRound: race.round, newLeader: leader })
    }
  }

  const drivers = [...driverMap.values()]
    .sort(
      (a, b) => (b.projectedCumulativePoints.at(-1) ?? b.currentPoints) - (a.projectedCumulativePoints.at(-1) ?? a.currentPoints),
    )
    .map((driver, index) => ({
      ...driver,
      projectedFinalPosition: index + 1,
    }))

  return {
    races: selectedRaces.map((race) => ({
      round: race.round,
      raceName: race.raceName,
      circuit: race.circuit.circuitName,
      date: race.date,
    })),
    drivers,
    currentLeader,
    projectedChampion: drivers[0]?.driverName ?? currentLeader,
    leadershipChanges,
  }
}
