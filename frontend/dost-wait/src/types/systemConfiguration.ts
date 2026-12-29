export type SystemSettingValue = string | number | boolean | null
export type SystemSettingValues = Record<string, SystemSettingValue>
export type SystemSettingsGroup = 'general' | 'notifications'

export type ConfigurationOption = {
  id: number
  name: string
}

export type SystemSettingsResponse = {
  data: SystemSettingValues
  options?: {
    categories: ConfigurationOption[]
    statuses: ConfigurationOption[]
  }
}

export type ConfigurableStatus = {
  id: number
  code: 'pending' | 'in_progress' | 'accomplished'
  name: string
  color: string
  tickets_count: number
}

export type ConfigurationRecordResponse = {
  data: ConfigurableStatus[]
  current_page: number
  last_page: number
  total: number
}

export type StatusColorPayload = {
  color: string
}
