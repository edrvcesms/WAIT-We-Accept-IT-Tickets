export type DatabaseBackup = {
  name: string
  size: number
  created_at: number
}

export type BackupSchedule = {
  frequency: 'disabled' | 'daily' | 'weekly'
  time: string
  day_of_week: number
}

export type BackupManagement = {
  data: DatabaseBackup[]
  schedule: BackupSchedule
  driver: string
}
