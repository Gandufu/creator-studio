import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react'
import { Busy, Failure } from '../components/State'
import { ApiError, api, identify, type Model, message, request, setSession } from '../lib/api-client'

const identityKey = ['identity']
const IdentityContext = createContext<Model['Identity'] | null>(null)
export function useIdentity() {
  const me = useContext(IdentityContext)
  if (!me) throw new Error('Missing authenticated session')
  return me
}

export function Session({ children }: { children: ReactNode }) {
  const query = useQueryClient()
  const me = useQuery({ queryKey: identityKey, queryFn: identify, retry: false, staleTime: 60_000 })
  useEffect(() => {
    const expire = () => {
      setSession(null)
      query.clear()
      void me.refetch()
    }
    window.addEventListener('studio:expired', expire)
    return () => window.removeEventListener('studio:expired', expire)
  }, [query, me.refetch])
  if (me.isPending) return <Busy />
  if (me.isError) {
    if (me.error instanceof ApiError && me.error.status === 401) return <Login />
    return <Failure error={me.error} retry={() => me.refetch()} />
  }
  return <IdentityContext.Provider value={me.data}>{children}</IdentityContext.Provider>
}

function Login() {
  const query = useQueryClient()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <main className="login">
      <form
        className="panel stack"
        onSubmit={async (e) => {
          e.preventDefault()
          const form = new FormData(e.currentTarget)
          setBusy(true)
          try {
            const { data } = await request(
              api.POST('/api/v1/auth/login', {
                body: { email: String(form.get('email')), password: String(form.get('password')) },
              }),
            )
            setSession(data)
            query.setQueryData(identityKey, data)
          } catch (err) {
            setError(message(err))
          } finally {
            setBusy(false)
          }
        }}
      >
        <h1 className="page-title">Creator Studio</h1>
        <label className="field">
          邮箱
          <input className="input" name="email" type="email" required autoComplete="username" />
        </label>
        <label className="field">
          密码
          <input className="input" name="password" type="password" required autoComplete="current-password" />
        </label>
        {error && (
          <div role="alert" className="error">
            {error}
          </div>
        )}
        <button type="submit" className="btn btn-primary" disabled={busy}>
          登录
        </button>
      </form>
    </main>
  )
}
