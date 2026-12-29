import { useCallback, useEffect, useState } from 'react'
import useAuth from '../../hooks/useAuth'
import useNotificationRealtime from '../../hooks/useNotificationRealtime'
import { api } from '../../services/apiClient'

type Notification = { id: number; title?: string; message?: string; read_at?: string }

export default function PersonnelNotificationsPage() {
  const { session } = useAuth()
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [error, setError] = useState('')
  const [realtimeError, setRealtimeError] = useState('')

  const load = useCallback(async () => {
    if (!session) return
    try {
      const response = await api<{ data: Notification[] }>('/notifications', { headers: { Authorization: `Bearer ${session.token}` } })
      setNotifications(response.data)
      setError('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load notifications.')
    }
  }, [session])

  useEffect(() => {
    if (!session) return
    let cancelled = false
    void api<{ data: Notification[] }>('/notifications', { headers: { Authorization: `Bearer ${session.token}` } })
      .then((response) => {
        if (!cancelled) {
          setNotifications(response.data)
          setError('')
        }
      })
      .catch((reason: Error) => { if (!cancelled) setError(reason.message) })
    return () => { cancelled = true }
  }, [session])

  useNotificationRealtime(
    session?.token,
    session?.user.id,
    () => { void load() },
    setRealtimeError,
  )

  async function markRead(notification: Notification) {
    if (!session) return
    try {
      await api(`/notifications/${notification.id}`, { method: 'PATCH', headers: { Authorization: `Bearer ${session.token}` } })
      await load()
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'Unable to mark the notification as read.'
      setError(message)
    }
  }

  return (
    <section>
      <h2 className="mb-5 text-2xl font-bold text-slate-900">Notifications</h2>
      {error && <p role="alert" className="mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {realtimeError && <p role="status" className="mb-5 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{realtimeError}</p>}
      <div className="space-y-3">{notifications.map((notification) => <article key={notification.id} className="rounded-xl border border-slate-200 bg-white p-4"><div className="flex items-start justify-between gap-3"><div><h3 className="font-semibold text-slate-900">{notification.title}</h3><p className="mt-1 text-sm text-slate-500">{notification.message}</p></div>{!notification.read_at && <button type="button" onClick={() => void markRead(notification)} className="shrink-0 text-xs font-semibold text-blue-700">Mark read</button>}</div></article>)}</div>
      {!notifications.length && !error && <p className="text-sm text-slate-500">No notifications.</p>}
    </section>
  )
}
