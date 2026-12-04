export interface JsonApiResponse<T> {
  data: T
  meta?: { total?: number }
}

export interface JsonApiListResponse<T> {
  data: T[]
  meta?: { total?: number }
}

export type DeviceGroupType =
  | 'development_devicegroup'
  | 'pre_production_devicegroup'
  | 'production_devicegroup'
  | 'pre_factoryfixture_devicegroup'
  | 'factoryfixture_devicegroup'
  | 'pre_dut_devicegroup'
  | 'dut_devicegroup'

export interface Product {
  type: 'product'
  id: string
  attributes: {
    name: string
    description?: string
    created_at: string
    updated_at: string
  }
}

export interface DeviceGroup {
  type: 'devicegroup'
  id: string
  attributes: {
    name: string
    description?: string
    type: DeviceGroupType
    created_at: string
    updated_at: string
    current_deployment?: string | null
    min_supported_deployment?: string | null
    devices?: { total?: number }
    region?: string
    env_vars?: Record<string, string>
    load_code_after_blessing?: boolean
  }
  relationships?: {
    product?: { data: { type: 'product'; id: string } | null }
    current_deployment?: { data: { type: 'deployment'; id: string } | null }
    min_supported_deployment?: { data: { type: 'deployment'; id: string } | null }
  }
}

export interface Device {
  type: 'device'
  id: string
  attributes: {
    name: string
    description?: string
    imp_type?: string
    mac_address?: string
    agent_id?: string
    agent_url?: string
    device_online: boolean
    last_enrolled_at?: string
    created_at: string
    updated_at: string
    firmware_version?: string
  }
  relationships?: {
    devicegroup?: { data: { type: 'devicegroup'; id: string } | null }
    product?: { data: { type: 'product'; id: string } | null }
  }
}

export interface Deployment {
  type: 'deployment'
  id: string
  attributes: {
    sha?: string
    device_code?: string
    agent_code?: string
    description?: string
    origin?: string
    flagged: boolean
    tags?: string[]
    created_at: string
  }
  relationships?: {
    devicegroup?: { data: { type: 'devicegroup'; id: string } }
    creator?: { data: { type: 'account'; id: string } }
  }
}

export interface Account {
  type: 'account'
  id: string
  attributes: {
    username: string
    email: string
    tier?: string
  }
}

export interface LogStream {
  type: 'logstream'
  id: string
}
