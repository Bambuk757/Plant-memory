import type { ComparisonResult, NewPlant, Observation, Plant, SensorReading } from '../types/api'

export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000'

export class ApiError extends Error {
  status?: number
  constructor(message: string, status?: number) {
    super(message)
    this.status = status
  }
}

/** Backend envelope: { success: true, data } or { success: false, error: { code, message, details } } */
interface Envelope<T> {
  success: boolean
  data?: T
  error?: { code?: string; message?: string; details?: { field?: string; message?: string }[] | null }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${API_BASE_URL}${path}`, init)
  } catch {
    throw new ApiError(`Не удаётся связаться с сервером ${API_BASE_URL}. Он запущен?`)
  }

  let body: Envelope<T> | null = null
  try {
    body = (await res.json()) as Envelope<T>
  } catch {
    /* not JSON */
  }

  if (!res.ok || !body || body.success === false) {
    const err = body?.error
    const details = err?.details?.map((d) => (d.field ? `${d.field}: ${d.message}` : d.message)).join('; ')
    const message = err?.message
      ? details
        ? `${err.message} (${details})`
        : err.message
      : `Сервер вернул ошибку ${res.status} для ${path}`
    throw new ApiError(message, res.status)
  }
  return body.data as T
}

const json = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

export const api = {
  /** Any successful response counts as "connected". */
  async health(): Promise<void> {
    await request<unknown>('/api/health')
  },
  listPlants: () => request<Plant[]>('/api/plants'),
  createPlant: (plant: NewPlant) => request<Plant>('/api/plants', json(plant)),
  getPlant: (id: string | number) => request<Plant>(`/api/plants/${id}`),
  getObservations: (id: string | number) => request<Observation[]>(`/api/plants/${id}/observations`),
  compare: (id: string | number) => request<ComparisonResult>(`/api/plants/${id}/compare`),
  getSensors: (id: string | number) => request<SensorReading[]>(`/api/plants/${id}/sensors`),
  /** Uploads a photo; the backend analyses it with AI and stores the observation. */
  analyze(image: Blob, plantId: string | number): Promise<Observation> {
    const form = new FormData()
    form.append('image', image)
    form.append('plant_id', String(plantId))
    return request<Observation>('/api/analyze', { method: 'POST', body: form })
  },
  // POST /api/sensors is called by the IoT device, not by the frontend.
}

/** image_url from the backend is relative (/uploads/...); make it absolute. */
export function assetUrl(path?: string | null): string | null {
  if (!path) return null
  return path.startsWith('/') ? `${API_BASE_URL}${path}` : path
}
