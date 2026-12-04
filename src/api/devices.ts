import { api } from './client.ts'
import type { JsonApiResponse, JsonApiListResponse, Device } from './types.ts'

export const devicesApi = {
  list: (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(params).toString()
    return api.get<JsonApiListResponse<Device>>(`/devices${qs ? '?' + qs : ''}`)
  },
  get: (id: string) => api.get<JsonApiResponse<Device>>(`/devices/${id}`),
  update: (id: string, attrs: Partial<{ name: string; description: string }>) =>
    api.patch<JsonApiResponse<Device>>(`/devices/${id}`, {
      data: { type: 'device', id, attributes: attrs },
    }),
  delete: (id: string) => api.delete<null>(`/devices/${id}`),
  restart: (id: string) => api.post<null>(`/devices/${id}/restart`),
  conditionalRestart: (id: string) => api.post<null>(`/devices/${id}/conditional_restart`),
  getLogs: (id: string) => api.get<{ data: { type: string; attributes: { message: string; ts: number } }[] }>(`/devices/${id}/logs`),
}
