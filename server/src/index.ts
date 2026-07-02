import fs from 'fs'
import path from 'path'
import cors from 'cors'
import dotenv from 'dotenv'
import express, { type ErrorRequestHandler } from 'express'
import { apiRouter } from './routes/api'

dotenv.config()

const app = express()
const port = Number(process.env.PORT ?? 4000)
const clientDist = path.resolve(__dirname, '../../client/dist')

app.use(cors())
app.use(express.json())
app.use('/api', apiRouter)

app.get('/health', (_request, response) => {
  response.json({ ok: true, service: 'f1-race-predictor-api' })
})

if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist))
  app.get(/^(?!\/api).*/, (_request, response) => {
    response.sendFile(path.join(clientDist, 'index.html'))
  })
  console.log(`Serving frontend from ${clientDist}`)
} else {
  console.warn(`Frontend build not found at ${clientDist} — API only mode`)
}

const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  console.error(error)
  response.status(500).json({
    error: error instanceof Error ? error.message : 'Unexpected server error',
  })
}

app.use(errorHandler)

app.listen(port, () => {
  console.log(`F1 Race Predictor running on http://localhost:${port}`)
})
