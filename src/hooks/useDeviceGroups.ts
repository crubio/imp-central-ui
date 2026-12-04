import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { deviceGroupsApi } from '../api/deviceGroups.ts'
import type { DeviceGroupType } from '../api/types.ts'

export function useDeviceGroups(productId?: string) {
  return useQuery({
    queryKey: ['devicegroups', { productId }],
    queryFn: () =>
      deviceGroupsApi.list(
        productId ? { 'filter[product.id]': productId } : {},
      ),
    enabled: productId !== undefined ? !!productId : true,
  })
}

export function useDeviceGroup(id: string) {
  return useQuery({
    queryKey: ['devicegroups', id],
    queryFn: () => deviceGroupsApi.get(id),
    enabled: !!id,
  })
}

export function useCreateDeviceGroup(productId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (attrs: { name: string; description?: string; type: DeviceGroupType }) =>
      deviceGroupsApi.create(attrs, productId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['devicegroups', { productId }] }),
  })
}

export function useUpdateDeviceGroup() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      attrs,
    }: {
      id: string
      attrs: Partial<{
        name: string
        description: string
        env_vars: Record<string, string>
        load_code_after_blessing: boolean
      }>
    }) => deviceGroupsApi.update(id, attrs),
    onSuccess: (_data, { id }) => {
      qc.invalidateQueries({ queryKey: ['devicegroups', id] })
      qc.invalidateQueries({ queryKey: ['devicegroups'] })
    },
  })
}

export function useDeleteDeviceGroup() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deviceGroupsApi.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['devicegroups'] }),
  })
}

export function useRestartDevices(groupId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => deviceGroupsApi.restartDevices(groupId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['devices'] })
      qc.invalidateQueries({ queryKey: ['devicegroups', groupId] })
    },
  })
}

export function useConditionalRestartDevices(groupId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => deviceGroupsApi.conditionalRestartDevices(groupId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['devices'] })
      qc.invalidateQueries({ queryKey: ['devicegroups', groupId] })
    },
  })
}
