import { Router } from 'express'
import { compareDrivers } from '../engine/h2hEngine'
import { getRacePredictionContext, predictRace } from '../engine/predictor'
import { projectSeasonTrajectory } from '../engine/trajectoryEngine'
import { getDriverProfile } from '../services/driverProfileService'
import { getLiveSession, getLiveState, getTrackPath } from '../services/openf1Service'
import {
  getCircuits,
  getConstructorStandings,
  getCurrentConstructors,
  getCurrentDrivers,
  getDriverStandings,
  getPitStops,
  getQualifyingResults,
  getRaceResults,
  getSchedule,
} from '../services/ergastService'

export const apiRouter = Router()

function roundParam(value: string | undefined) {
  const round = Number(value)
  if (!Number.isInteger(round) || round <= 0) {
    throw new Error('Round must be a positive integer')
  }
  return round
}

apiRouter.get('/schedule', async (_request, response, next) => {
  try {
    response.json(await getSchedule())
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/standings/drivers', async (_request, response, next) => {
  try {
    response.json(await getDriverStandings())
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/standings/constructors', async (_request, response, next) => {
  try {
    response.json(await getConstructorStandings())
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/race/:round/predict', async (request, response, next) => {
  try {
    response.json(await predictRace(roundParam(request.params.round)))
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/race/:round/context', async (request, response, next) => {
  try {
    response.json(await getRacePredictionContext(roundParam(request.params.round)))
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/race/:round/qualifying', async (request, response, next) => {
  try {
    response.json(await getQualifyingResults(roundParam(request.params.round)))
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/race/:round/results', async (request, response, next) => {
  try {
    response.json(await getRaceResults(roundParam(request.params.round)))
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/race/:round/pitstops', async (request, response, next) => {
  try {
    response.json(await getPitStops(roundParam(request.params.round)))
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/h2h', async (request, response, next) => {
  try {
    const driverA = String(request.query.driverA ?? '')
    const driverB = String(request.query.driverB ?? '')
    const circuit = String(request.query.circuit ?? '')

    if (!driverA || !driverB || !circuit) {
      response.status(400).json({ error: 'driverA, driverB, and circuit query parameters are required' })
      return
    }

    response.json(await compareDrivers(driverA, driverB, circuit))
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/trajectory', async (request, response, next) => {
  try {
    response.json(await projectSeasonTrajectory(Number(request.query.racesAhead ?? 5)))
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/drivers', async (_request, response, next) => {
  try {
    response.json(await getCurrentDrivers())
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/drivers/:driverId/profile', async (request, response, next) => {
  try {
    const driverId = String(request.params.driverId ?? '').trim()
    if (!driverId) {
      response.status(400).json({ error: 'driverId is required' })
      return
    }
    response.json(await getDriverProfile(driverId))
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/constructors', async (_request, response, next) => {
  try {
    response.json(await getCurrentConstructors())
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/circuits', async (_request, response, next) => {
  try {
    response.json(await getCircuits())
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/live/session', async (_request, response, next) => {
  try {
    response.json(await getLiveSession())
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/live/track', async (_request, response, next) => {
  try {
    response.json(await getTrackPath())
  } catch (error) {
    next(error)
  }
})

apiRouter.get('/live/state', async (request, response, next) => {
  try {
    const rawOffset = request.query.offset
    const offset = rawOffset != null && rawOffset !== '' ? Number(rawOffset) : undefined
    response.json(await getLiveState(Number.isFinite(offset) ? offset : undefined))
  } catch (error) {
    next(error)
  }
})
