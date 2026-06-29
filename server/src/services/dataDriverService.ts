import axios from 'axios'

// Optional cross-validation against "The Data Driver" ML API.
//
// This is a CREDENTIALED, third-party service. At build time its public paths
// could not be verified without an API key, so this integration is disabled by
// default and only activates when a real key + endpoint are supplied via env:
//
//   TDD_API_KEY   - API key sent as both Authorization: Bearer and X-API-Key
//   TDD_BASE_URL  - base URL (default https://api.thedatadriver.app/v1)
//   TDD_PREDICT_PATH - predict path template, supports {round} and {circuit}
//
// When disabled or on any error it returns null and the native predictor is
// used as the sole source of truth.

const TDD_API_KEY = process.env.TDD_API_KEY
const TDD_BASE_URL = process.env.TDD_BASE_URL ?? 'https://api.thedatadriver.app/v1'
const TDD_PREDICT_PATH = process.env.TDD_PREDICT_PATH ?? '/predictions/race/{round}'
const REQUEST_TIMEOUT_MS = 6000

let warnedDisabled = false

export function isCrossValidationEnabled() {
  return Boolean(TDD_API_KEY)
}

function extractDriverCodes(payload: any): string[] {
  const rows = payload?.predictions ?? payload?.results ?? payload?.data ?? payload
  if (!Array.isArray(rows)) return []
  return rows
    .map((row: any) => row?.driverCode ?? row?.code ?? row?.driver ?? row?.abbreviation)
    .filter((code: unknown): code is string => typeof code === 'string')
    .map((code) => code.toUpperCase())
}

// Returns the set of driver codes whose strong placement is corroborated by the
// external ML model (its predicted top-10), or null when the source is
// unavailable.
export async function crossValidatePredictions(
  round: number,
  circuitId: string,
  _driverCodes: string[],
): Promise<Set<string> | null> {
  if (!TDD_API_KEY) {
    if (!warnedDisabled) {
      console.info('[dataDriver] cross-validation disabled (set TDD_API_KEY to enable)')
      warnedDisabled = true
    }
    return null
  }

  const path = TDD_PREDICT_PATH.replace('{round}', String(round)).replace('{circuit}', circuitId)
  const url = `${TDD_BASE_URL}${path}`

  try {
    const response = await axios.get(url, {
      timeout: REQUEST_TIMEOUT_MS,
      headers: {
        Authorization: `Bearer ${TDD_API_KEY}`,
        'X-API-Key': TDD_API_KEY,
        Accept: 'application/json',
      },
    })
    const codes = extractDriverCodes(response.data).slice(0, 10)
    return codes.length ? new Set(codes) : null
  } catch (error) {
    console.warn('[dataDriver] cross-validation request failed:', error instanceof Error ? error.message : error)
    return null
  }
}
