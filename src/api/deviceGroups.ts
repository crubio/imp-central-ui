import { api } from './client.ts'
import type { JsonApiResponse, JsonApiListResponse, DeviceGroup, DeviceGroupType } from './types.ts'

export const deviceGroupsApi = {
  list: (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(params).toString()
    return api.get<JsonApiListResponse<DeviceGroup>>(`/devicegroups${qs ? '?' + qs : ''}`)
  },
  get: (id: string) => api.get<JsonApiResponse<DeviceGroup>>(`/devicegroups/${id}`),
  create: (
    attrs: { name: string; description?: string; type: DeviceGroupType },
    productId: string,
  ) =>
    api.post<JsonApiResponse<DeviceGroup>>('/devicegroups', {
      data: {
        type: 'devicegroup',
        attributes: attrs,
        relationships: {
          product: { data: { type: 'product', id: productId } },
        },
      },
    }),
  update: (
    id: string,
    attrs: Partial<{
      name: string
      description: string
      env_vars: Record<string, string>
      load_code_after_blessing: boolean
    }>,
  ) =>
    api.patch<JsonApiResponse<DeviceGroup>>(`/devicegroups/${id}`, {
      data: { type: 'devicegroup', id, attributes: attrs },
    }),
  delete: (id: string) => api.delete<null>(`/devicegroups/${id}`),
  restartDevices: (id: string) => api.post<null>(`/devicegroups/${id}/restart`),
  conditionalRestartDevices: (id: string) =>
    api.post<null>(`/devicegroups/${id}/conditional_restart`),
  addDevices: (id: string, deviceIds: string[]) =>
    api.post<null>(`/devicegroups/${id}/relationships/devices`, {
      data: deviceIds.map((did) => ({ type: 'device', id: did })),
    }),
  removeDevices: (id: string, deviceIds: string[]) =>
    api.delete<null>(`/devicegroups/${id}/relationships/devices`, {
      data: deviceIds.map((did) => ({ type: 'device', id: did })),
    }),
  setMinSupportedDeployment: (id: string, deploymentId: string | null) =>
    api.put<null>(`/devicegroups/${id}/relationships/min_supported_deployment`, {
      data: deploymentId ? { type: 'deployment', id: deploymentId } : null,
    }),
}
