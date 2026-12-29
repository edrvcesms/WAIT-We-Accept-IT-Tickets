export type Identity = {
  id: number
  name: string
  email: string
  roles: string[]
  permissions: string[]
}

export type Session = {
  token: string
  user: Identity
}
