import { useEffect, useState } from 'react'
import { getCatalog } from '../services/catalogService'

const defaultBranding = {
  app_name: 'DOST-FPRDI WAIT',
  app_description: 'We Accept IT Tickets',
}

export default function useAppBranding() {
  const [branding, setBranding] = useState(defaultBranding)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    void getCatalog()
      .then(({ data }) => {
        if (cancelled) return
        setBranding({
          app_name: data.application_settings.app_name,
          app_description: data.application_settings.app_description,
        })
        setError('')
      })
      .catch((reason: Error) => {
        if (!cancelled) setError(reason.message)
      })

    return () => { cancelled = true }
  }, [])

  return { branding, error }
}
