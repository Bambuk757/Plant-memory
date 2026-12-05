/**
 * Shared API types. They match the backend (backend/app/schemas.py).
 * The backend wraps every response in { success, data } / { success: false, error }; services/api.ts unwraps it.
 */

export interface Plant {
  id: number
  name: string
  species?: string | null
  location?: string | null
  created_at: string // ISO 8601, UTC
}

// body for POST /api/plants
export interface NewPlant {
  name: string
  species?: string
  location?: string
}

/** GET /api/plants/{id}/observations (newest first) and the result of POST /api/analyze */
export interface Observation {
  id: number
  plant_id: number
  created_at: string // ISO 8601, UTC
  image_url?: string | null // relative to the backend, e.g. /uploads/abc.jpg
  health_status?: HealthStatus | null
  summary?: string | null // AI-generated text
  recommendation?: string | null
  plant_type?: string | null
  image_quality?: 'good' | 'fair' | 'poor' | null
  visible_features: string[]
  possible_concerns: string[] // possible explanations, NOT diagnoses
  confidence?: number | null // 0..1
  plantnet_status?: 'ok' | 'partial' | 'error' | 'off' | null
  species_guesses?: SpeciesGuess[]
  disease_guesses?: DiseaseGuess[] // possible, NOT diagnoses
}

export interface SpeciesGuess {
  scientific_name: string
  common_name?: string | null
  score: number // 0..1
}

export interface DiseaseGuess {
  code?: string | null // EPPO code
  name: string
  score: number // 0..1
}

export type HealthStatus = 'healthy' | 'attention' | 'critical' | 'unclear'

/** GET /api/plants/{id}/sensors (oldest first). A missing value is null, never a fake number. */
export interface SensorReading {
  id: number
  plant_id: number
  created_at: string // ISO 8601, UTC
  temperature?: number | null // °C
  air_humidity?: number | null // %
  soil_moisture?: number | null // %
}

export interface SensorSummary {
  count: number
  avg_temperature?: number | null
  avg_air_humidity?: number | null
  avg_soil_moisture?: number | null
}

/** GET /api/plants/{id}/compare: the two most recent observations */
export interface ComparisonResult {
  plant_id: number
  against?: 'previous' | 'first' // which photo `previous` is
  latest?: Observation | null
  previous?: Observation | null
  days_between?: number | null
  status_changed?: boolean | null
  sensors_between?: SensorSummary | null // averages between the two observations
  ai?: ChangeAnalysis | null // filled after POST /api/plants/{id}/compare
  message?: string | null // e.g. "At least two observations are needed to compare."
}

/** AI comparison of two photos of one plant. A monitoring indicator, NOT a diagnosis. */
export type ChangeLevel = 'none' | 'minor' | 'notable' | 'unclear'

export interface ChangeAnalysis {
  comparable: boolean // false if the photos could not be matched
  change_level: ChangeLevel
  status: 'normal' | 'monitor' | 'needs_inspection' | 'unclear'
  changes: string[]
  possible_concerns: string[]
  confidence?: number | null // 0..1
  summary?: string | null
  recommendation?: string | null
  retake_advice?: string | null
  is_diagnosis: boolean // always false
}
