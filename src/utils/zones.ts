import type { DeviceGroupType } from '../api/types.ts'

export type ZoneClass = 'dev' | 'test' | 'prod' | 'dut'

export function zoneClass(type: DeviceGroupType): ZoneClass {
  if (type === 'development_devicegroup') return 'dev'
  if (
    type === 'pre_production_devicegroup' ||
    type === 'pre_factoryfixture_devicegroup' ||
    type === 'factoryfixture_devicegroup'
  )
    return 'test'
  if (type === 'production_devicegroup') return 'prod'
  return 'dut'
}

/**
 * Maps a log-stream `env` field (e.g. 'development', 'production') to a zone class.
 * These mirror the DeviceGroupType values without the '_devicegroup' suffix. Returns
 * null for unrecognized values so the caller can fall back to a neutral tag.
 */
export function envZoneClass(env: string): ZoneClass | null {
  switch (env) {
    case 'development':
      return 'dev'
    case 'pre_production':
    case 'pre_factoryfixture':
    case 'factoryfixture':
      return 'test'
    case 'production':
      return 'prod'
    case 'pre_dut':
    case 'dut':
      return 'dut'
    default:
      return null
  }
}

export function zoneLabel(type: DeviceGroupType): string {
  const labels: Record<DeviceGroupType, string> = {
    development_devicegroup: 'Development',
    pre_production_devicegroup: 'Pre-production',
    production_devicegroup: 'Production',
    pre_factoryfixture_devicegroup: 'Factory prep',
    factoryfixture_devicegroup: 'Factory',
    pre_dut_devicegroup: 'DUT staging',
    dut_devicegroup: 'Device under test',
  }
  return labels[type] ?? type
}
