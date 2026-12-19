import { useQuery } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { api, message, request } from './api-client'

export function useAction() {
  const [error, fail] = useState('')
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const run = async (job: () => Promise<void>) => {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    fail('')
    try {
      await job()
    } catch (err) {
      fail(message(err))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  return { error, busy, run, clear: () => fail('') }
}

export function useModels() {
  return useQuery({
    queryKey: ['models'],
    queryFn: async () => (await request(api.GET('/api/v1/image/models'))).data,
  })
}

export function useDrive() {
  return useQuery({
    queryKey: ['drive', 'connection'],
    queryFn: async () => (await request(api.GET('/api/v1/drive/connection'))).data,
    refetchInterval: (q) => (q.state.data?.unsynced ? 5000 : 60000),
  })
}

export function money(value: number | null, currency: string) {
  if (value === null) return '待核对'
  return new Intl.NumberFormat('zh-CN', { style: 'currency', currency }).format(value / 100)
}
