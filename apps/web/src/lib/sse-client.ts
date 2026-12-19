import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'

const eventTypes = [
  'run.started',
  'shot.updated',
  'run.finished',
  'group.approved',
  'group.cancelled',
  'group.restored',
  'drive.updated',
  'group.updated',
  'version.commented',
  'reset',
]
export function useStudioEvents() {
  const client = useQueryClient()
  const [offline, setOffline] = useState(false)
  useEffect(() => {
    let eventId = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    const pending = new Set<string>()
    const invalidate = (...names: string[]) => {
      for (const name of names) pending.add(name)
      if (timer) return
      timer = setTimeout(() => {
        for (const name of pending) void client.invalidateQueries({ queryKey: [name] })
        pending.clear()
        timer = undefined
      }, 150)
    }
    const source = new EventSource('/api/v1/events/stream')
    source.onopen = () => {
      setOffline(false)
      invalidate('tasks', 'task', 'groups', 'group', 'drive', 'albums', 'proposals', 'run', 'attempts')
    }
    source.onerror = () => setOffline(true)
    source.addEventListener('session.expired', () => {
      source.close()
      window.dispatchEvent(new Event('studio:expired'))
    })
    for (const type of eventTypes) {
      source.addEventListener(type, (event) => {
        if (!(event instanceof MessageEvent)) return
        const id = Number(event.lastEventId)
        if (type !== 'reset' && id && id <= eventId) return
        if (id) eventId = id
        if (type === 'drive.updated') {
          invalidate('drive', 'group', 'groups', 'album', 'albums')
          return
        }
        invalidate(
          'recipe',
          'tasks',
          'task',
          'run',
          'attempts',
          'group',
          'groups',
          'drive',
          'versions',
          'metrics',
        )
        if (type === 'run.started' || type === 'reset') invalidate('proposals')
        if (type === 'group.approved' || type === 'reset') invalidate('albums', 'album')
      })
    }
    return () => {
      clearTimeout(timer)
      source.close()
    }
  }, [client])
  return offline
}
