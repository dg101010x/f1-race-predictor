# F1 Race Predictor

F1 Race Predictor is a React + Express application that turns multi-season Formula 1 data into race predictions, circuit-specific driver comparisons, and rolling championship projections.

## Core USPs

### Head-to-Head Driver Comparisons

Pick any two current drivers and a circuit to get a probabilistic comparison based on historical Ergast data. The server compares head-to-head wins at that circuit, average qualifying, average finish, DNF rate, points scored, starting-versus-finishing delta, current form, and constructor support, then returns a dynamic verdict explaining who is favored and why.

### Season Trajectory Forecaster

Project the championship standings across the next 1-10 races. The engine runs the race predictor for each upcoming round, maps projected finishing positions to F1 points, and renders race-by-race cumulative totals, leadership changes, and projected final standings.

## Tech Stack

- React + Vite + TypeScript
- Tailwind CSS v4 and custom glow/animation CSS
- Node.js + Express + TypeScript
- Zustand for UI state
- Axios for HTTP requests
- Recharts for comparison and trajectory charts
- Ergast F1 API as the primary data source
- In-memory API cache with a 10-minute TTL

## Project Structure

```text
client/  React frontend
server/  Express API and prediction engines
shared/  TypeScript types shared by client and server
```

## Setup

Install dependencies for each workspace:

```bash
npm install
npm install --prefix shared
npm install --prefix server
npm install --prefix client
```

Run the full app from the repository root:

```bash
npm run dev
```

The client runs on `http://localhost:5173` and proxies API calls to the server on `http://localhost:4000`.

Run each app separately:

```bash
npm run dev --prefix server
npm run dev --prefix client
```

Build/type-check everything:

```bash
npm run build
```

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/schedule` | Full current season schedule |
| GET | `/api/standings/drivers` | Current driver standings |
| GET | `/api/standings/constructors` | Current constructor standings |
| GET | `/api/race/:round/predict` | Base race prediction for a selected round |
| GET | `/api/race/:round/context` | Prediction plus qualifying/race-data availability flags |
| GET | `/api/race/:round/qualifying` | Qualifying results for a selected round |
| GET | `/api/race/:round/results` | Race results for a selected round |
| GET | `/api/race/:round/pitstops` | Pit stops for a selected round |
| GET | `/api/h2h?driverA={id}&driverB={id}&circuit={id}` | Head-to-head circuit comparison |
| GET | `/api/trajectory?racesAhead={n}` | Season trajectory projection |
| GET | `/api/drivers` | Current driver roster |
| GET | `/api/constructors` | Current constructor roster |
| GET | `/api/circuits` | Circuits in the current season |

## Screenshots

Add screenshots here after running the app locally:

- Race Predictor leaderboard
- Head-to-Head comparison
- Season Trajectory chart and standings table
