import { api } from './client.ts'
import type { JsonApiResponse, JsonApiListResponse, Deployment, DeviceGroupType } from './types.ts'

export const deploymentsApi = {
  list: (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(params).toString()
    return api.get<JsonApiListResponse<Deployment>>(`/deployments${qs ? '?' + qs : ''}`)
  },
  get: (id: string) => api.get<JsonApiResponse<Deployment>>(`/deployments/${id}`),
  create: (attrs: {
    device_code: string
    agent_code: string
    description?: string
    tags?: string[]
  }, devicegroupId: string, devicegroupType: DeviceGroupType) =>
    api.post<JsonApiResponse<Deployment>>('/deployments?nocode=true', {
      data: {
        type: 'deployment',
        attributes: attrs,
        relationships: {
          // This endpoint wants the devicegroup identifier FLAT — no `data`
          // envelope — and the `type` must be the specific subtype (e.g.
          // development_devicegroup). No `product` relationship (rejected).
          devicegroup: { type: devicegroupType, id: devicegroupId },
        },
      },
    }),
  update: (id: string, attrs: Partial<{ flagged: boolean; description: string; tags: string[] }>) =>
    api.patch<JsonApiResponse<Deployment>>(`/deployments/${id}`, {
      data: { type: 'deployment', id, attributes: attrs },
    }),
  delete: (id: string) => api.delete<null>(`/deployments/${id}`),
}
