import { api } from './client.ts'
import type { JsonApiResponse, LogStream } from './types.ts'
import { getToken } from './client.ts'

const BASE = import.meta.env.VITE_API_BASE ?? '/api/v5'

export const logStreamsApi = {
  create: () => api.post<JsonApiResponse<LogStream>>('/logstream'),
  addDevice: (streamId: string, deviceId: string) =>
    api.put<null>(`/logstream/${streamId}/${deviceId}`),
  removeDevice: (streamId: string, deviceId: string) =>
    api.delete<null>(`/logstream/${streamId}/${deviceId}`),
  close: (streamId: string) => api.delete<null>(`/logstream/${streamId}`),
  openSSE: (streamId: string): EventSource => {
    const token = getToken()
    // EventSource doesn't support custom headers — append token as query param
    // The API accepts token via Authorization query param for SSE
    const url = `${BASE}/logstream/${streamId}?Authorization=${token ?? ''}`
    return new EventSource(url)
  },
}
