import type { ComparisonResult, NewPlant, Observation, Plant, SensorReading } from '../types/api'

export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000'

export class ApiError extends Error {
  status?: number
  constructor(message: string, status?: number) {
    super(message)
    this.status = status
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${API_BASE_URL}${path}`, init)
  } catch {
    throw new ApiError(`Cannot reach the backend at ${API_BASE_URL}. Is it running?`)
  }
  if (!res.ok) throw new ApiError(`Backend returned ${res.status} for ${path}`, res.status)
  return (await res.json()) as T
}

const json = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

export const api = {
  /** Any 2xx counts as "connected". The response body is not read (format unconfirmed). */
  async health(): Promise<void> {
    await request<unknown>('/api/health')
  },
  listPlants: () => request<Plant[]>('/api/plants'), // TEMPORARY: assumes a plain array
  createPlant: (plant: NewPlant) => request<Plant>('/api/plants', json(plant)),
  getPlant: (id: string | number) => request<Plant>(`/api/plants/${id}`),
  getObservations: (id: string | number) => request<Observation[]>(`/api/plants/${id}/observations`),
  compare: (id: string | number) => request<ComparisonResult>(`/api/plants/${id}/compare`),
  getSensors: (id: string | number) => request<SensorReading[]>(`/api/plants/${id}/sensors`),
  /** TEMPORARY: multipart field names ("image", "plant_id") are unconfirmed. */
  analyze(image: Blob, plantId: string | number): Promise<Observation> {
    const form = new FormData()
    form.append('image', image)
    form.append('plant_id', String(plantId))
    return request<Observation>('/api/analyze', { method: 'POST', body: form })
  },
  // POST /api/sensors is called by the IoT device, not by the frontend.
}

/** TEMPORARY: image_url may be absolute or relative to the backend. */
export function assetUrl(path?: string | null): string | null {
  if (!path) return null
  return path.startsWith('/') ? `${API_BASE_URL}${path}` : path
}
