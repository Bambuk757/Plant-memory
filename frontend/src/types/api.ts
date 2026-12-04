/**
 * Shared API types.
 *
 * ⚠️ TEMPORARY: the contract only lists endpoints, not response bodies.
 * Every field below is an UNCONFIRMED assumption. Ask the backend developer
 * to confirm names/types, then delete the "TEMPORARY" notes.
 * Fields we are unsure about are optional or nullable so the UI never crashes.
 */

// TEMPORARY – GET /api/plants, GET /api/plants/{id}, POST /api/plants
export interface Plant {
  id: number | string
  name: string
  species?: string | null
  location?: string | null
  created_at?: string | null // registration date (ISO 8601)
}

// TEMPORARY – body for POST /api/plants
export interface NewPlant {
  name: string
  species?: string
  location?: string
}

// TEMPORARY – GET /api/plants/{id}/observations (and POST /api/analyze result)
export interface Observation {
  id: number | string
  plant_id: number | string
  created_at: string // ISO 8601
  image_url?: string | null
  health_status?: string | null // value set NOT confirmed
  summary?: string | null // AI-generated text
}

// TEMPORARY – GET /api/plants/{id}/sensors
export interface SensorReading {
  id?: number | string
  plant_id?: number | string
  created_at: string // ISO 8601
  temperature?: number | null // °C
  air_humidity?: number | null // %
  soil_moisture?: number | null // %
}

// TEMPORARY – shape of GET /api/plants/{id}/compare is unknown
export type ComparisonResult = unknown
