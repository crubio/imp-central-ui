import { useQuery } from '@tanstack/react-query'
import { devicesApi } from '../api/devices.ts'

export function useDevices(deviceGroupId?: string) {
  return useQuery({
    queryKey: ['devices', { deviceGroupId }],
    queryFn: () =>
      devicesApi.list(
        deviceGroupId ? { 'filter[devicegroup.id]': deviceGroupId } : {},
      ),
    enabled: deviceGroupId !== undefined ? !!deviceGroupId : true,
  })
}

export function useDevice(id: string) {
  return useQuery({
    queryKey: ['devices', id],
    queryFn: () => devicesApi.get(id),
    enabled: !!id,
  })
}
