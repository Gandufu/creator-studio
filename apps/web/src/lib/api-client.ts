import createClient from 'openapi-fetch'
import type { components, paths } from './api-types.gen'

export type Model = components['schemas']
export const api = createClient<paths>({ credentials: 'same-origin' })
let csrf = ''
export function setSession(identity: Model['Identity'] | null) {
  csrf = identity?.csrfToken ?? ''
}

api.use({
  onRequest({ request }) {
    if (csrf && !['GET', 'HEAD'].includes(request.method)) request.headers.set('X-CSRF-Token', csrf)
    return request
  },
  onResponse({ response, schemaPath }) {
    if (response.status === 401 && schemaPath !== '/api/v1/auth/login' && schemaPath !== '/api/v1/auth/me') {
      window.dispatchEvent(new Event('studio:expired'))
    }
    return response
  },
})

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly info: Model['ErrorInfo'],
  ) {
    super(info.message)
  }
}

function errorInfo(value: unknown): value is Model['ErrorResponse'] {
  if (!value || typeof value !== 'object' || !('error' in value)) return false
  const e = value.error
  return !!e && typeof e === 'object' && 'message' in e && typeof e.message === 'string' && 'code' in e
}

export async function request<T>(
  pending: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  const { data, error, response } = await pending
  if (!response.ok || data === undefined) {
    if (errorInfo(error)) throw new ApiError(response.status, error.error)
    throw new Error('服务暂不可用')
  }
  return data
}

export class InputError extends Error {}
export function message(error: unknown): string {
  return error instanceof ApiError || error instanceof InputError ? error.message : '连接中断，请重试'
}

export async function identify() {
  const { data } = await request(api.GET('/api/v1/auth/me'))
  setSession(data)
  return data
}
