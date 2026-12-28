import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { deploymentsApi } from '../api/deployments.ts'
import type { DeviceGroupType } from '../api/types.ts'

export function useDeployments(devicegroupId?: string) {
  return useQuery({
    queryKey: ['deployments', { devicegroupId }],
    queryFn: () =>
      deploymentsApi.list(
        devicegroupId ? { 'filter[devicegroup.id]': devicegroupId } : {},
      ),
    enabled: devicegroupId !== undefined ? !!devicegroupId : true,
  })
}

export function useDeployment(id: string) {
  return useQuery({
    queryKey: ['deployments', id],
    queryFn: () => deploymentsApi.get(id),
    enabled: !!id,
  })
}

export function useCreateDeployment(devicegroupId: string, devicegroupType?: DeviceGroupType) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (attrs: {
      device_code: string
      agent_code: string
      description?: string
      tags?: string[]
    }) => {
      if (!devicegroupType) throw new Error('Device group not loaded yet')
      return deploymentsApi.create(attrs, devicegroupId, devicegroupType)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['deployments', { devicegroupId }] })
      qc.invalidateQueries({ queryKey: ['devicegroups', devicegroupId] })
    },
  })
}

export function useUpdateDeployment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      attrs,
    }: {
      id: string
      attrs: Partial<{ flagged: boolean; description: string; tags: string[] }>
    }) => deploymentsApi.update(id, attrs),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['deployments'] }),
  })
}

export function useDeleteDeployment(devicegroupId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deploymentsApi.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['deployments', { devicegroupId }] }),
  })
}
