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
  // The devicegroup SUBTYPE lives here, in the JSON:API resource `type`
  // (e.g. "development_devicegroup") — NOT in attributes. Confirmed live.
  type: DeviceGroupType
  id: string
  attributes: {
    name: string
    description?: string
    created_at: string
    updated_at: string
    current_deployment?: string | null
    min_supported_deployment?: string | null
    region?: string | null
    target_os?: string
    env_vars?: Record<string, string> | null
    load_code_after_blessing?: boolean
  }
  // NOTE: read responses flatten relationships to { type, id } (no JSON:API
  // `data` envelope). Write payloads still use the `data` wrapper — see api/*.ts.
  relationships?: {
    owner?: { type: 'account'; id: string }
    creator?: { type: 'account'; id: string }
    product?: { type: 'product'; id: string }
    current_deployment?: { type: 'deployment'; id: string }
    min_supported_deployment?: { type: 'deployment'; id: string }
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
    owner?: { type: 'account'; id: string }
    product?: { type: 'product'; id: string }
    // type is the specific devicegroup subtype, e.g. 'development_devicegroup'
    devicegroup?: { type: string; id: string }
    deployment?: { type: 'deployment'; id: string }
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
    devicegroup?: { type: string; id: string }
    creator?: { type: 'account'; id: string }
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
