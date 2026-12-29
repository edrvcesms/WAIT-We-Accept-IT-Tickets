export type Option = { id: number; name: string }
export type RequestType = Option & { subtypes?: Option[] }
export type PriorityOption = Option & {
  code: string
  requires_manager_review: boolean
  score: string
  color: string
  description: string | null
}

export type Catalog = {
  divisions: Option[]
  sections: Option[]
  request_types: RequestType[]
  severities: Option[]
  priorities: PriorityOption[]
  application_settings: {
    app_name: string
    app_description: string
    default_request_type_id: number | null
    default_severity_id: number | null
  }
  attachment_settings: {
    max_file_size_mb: number
    max_files_per_request: number
    allowed_file_types: string[]
  }
}
