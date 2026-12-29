import { useEffect, useRef } from 'react'
import type Echo from 'laravel-echo'
import { API_BASE, api } from '../services/apiClient'

type RealtimeConfig = {
  key: string
  host: string
  port: number
  scheme: 'http' | 'https'
}

export default function useNotificationRealtime(
  token: string | undefined,
  userId: number | undefined,
  onNotification: () => void,
  onError: (message: string) => void,
) {
  const onNotificationRef = useRef(onNotification)
  const onErrorRef = useRef(onError)

  useEffect(() => {
    onNotificationRef.current = onNotification
    onErrorRef.current = onError
  }, [onNotification, onError])

  useEffect(() => {
    if (!token || !userId) return

    let cancelled = false
    let echo: Echo<'reverb'> | null = null

    async function connect() {
      try {
        const [response, echoModule, pusherModule] = await Promise.all([
          api<{ data: RealtimeConfig }>('/realtime/config', {
            headers: { Authorization: `Bearer ${token}` },
          }),
          import('laravel-echo'),
          import('pusher-js'),
        ])
        if (cancelled) return

        const apiOrigin = new URL(API_BASE, window.location.origin).origin
        echo = new echoModule.default({
          broadcaster: 'reverb',
          key: response.data.key,
          Pusher: pusherModule.default,
          wsHost: response.data.host,
          wsPort: response.data.port,
          wssPort: response.data.port,
          forceTLS: response.data.scheme === 'https',
          enabledTransports: ['ws', 'wss'],
          authEndpoint: new URL('/api/broadcasting/auth', apiOrigin).toString(),
          auth: {
            headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
          },
        })

        echo.connector.pusher.connection.bind('error', () => {
          onErrorRef.current('Live notifications are unavailable. Check that the Laravel Reverb server is running.')
        })
        echo.connector.pusher.connection.bind('connected', () => onErrorRef.current(''))
        echo.private(`users.${userId}`).listen('.notification.created', () => onNotificationRef.current())
      } catch (reason) {
        if (!cancelled) {
          onErrorRef.current(reason instanceof Error ? reason.message : 'Unable to connect to live notifications.')
        }
      }
    }

    void connect()

    return () => {
      cancelled = true
      if (echo) {
        echo.leave(`users.${userId}`)
        echo.disconnect()
      }
    }
  }, [token, userId])
}
