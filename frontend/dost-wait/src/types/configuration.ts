export type ManagedDivision = {
  id: number
  name: string
  code: string
  is_active: boolean
  sections_count: number
}

export type ManagedSection = {
  id: number
  name: string
  code: string
  is_active: boolean
  divisions: Array<{ id: number; name: string }>
}

export type ManagedRequestSubtype = {
  id: number
  request_type_id: number
  name: string
  code: string
  description: string | null
  is_active: boolean
}

export type ManagedRequestType = {
  id: number
  name: string
  code: string
  description: string | null
  is_active: boolean
  subtypes: ManagedRequestSubtype[]
}

export type ManagedPersonnelExpertise = {
  id: number
  request_type_id: number
  request_subtype_id: number | null
  request_type: { id: number; name: string }
  request_subtype: { id: number; name: string } | null
}

export type ManagedPersonnelProfile = {
  id: number
  is_active: boolean
  user: { id: number; name: string }
  expertise: ManagedPersonnelExpertise[]
}

export type ManagedCatalogs = {
  divisions: ManagedDivision[]
  sections: ManagedSection[]
  request_types: ManagedRequestType[]
  personnel_profiles: ManagedPersonnelProfile[]
}
