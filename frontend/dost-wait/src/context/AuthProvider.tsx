import { useState } from 'react'
import type { ReactNode } from 'react'
import type { Session } from '../types/auth'
import { AuthContext } from './authContext'

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSessionState] = useState<Session | null>(() => {
    try { return JSON.parse(sessionStorage.getItem('wait-session') ?? 'null') as Session | null }
    catch { return null }
  })

  function setSession(value: Session | null) {
    setSessionState(value)
    if (value) sessionStorage.setItem('wait-session', JSON.stringify(value))
    else sessionStorage.removeItem('wait-session')
  }

  return <AuthContext.Provider value={{ session, setSession }}>{children}</AuthContext.Provider>
}
