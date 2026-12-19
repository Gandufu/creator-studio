import { useSearchParams } from 'react-router'

type Params = Record<string, string | number | null | undefined>
export const pageSizes = [6, 12, 24, 48, 96]
export function useListState() {
  const [params, update] = useSearchParams()
  const page = Math.min(1_000_000, Math.max(1, Math.floor(Number(params.get('page')) || 1)))
  const size = Number(params.get('size'))
  function set(values: Params, push = false) {
    update(
      (previous) => {
        const result = new URLSearchParams(previous)
        for (const [key, value] of Object.entries(values)) {
          if (value == null || value === '' || (key === 'page' && value === 1)) result.delete(key)
          else result.set(key, String(value))
        }
        return result
      },
      { replace: !push },
    )
  }
  return {
    params,
    page,
    pageSize: pageSizes.includes(size) ? size : 12,
    q: params.get('q') ?? '',
    set,
    filter: (values: Params) => set({ page: 1, ...values }),
    change: (n: number, count: number) => set({ page: n, size: count }),
  }
}
