import { create } from 'zustand'

type UI = {
  theme: 'light' | 'dark'
  compact: boolean
  toast: string
  switchTheme: () => void
  toggle: () => void
}

const theme = new URLSearchParams(location.search).get('theme') || localStorage.getItem('studio.theme')
export const useUi = create<UI>((set) => ({
  theme: theme === 'light' ? 'light' : 'dark',
  compact: false,
  toast: '',
  switchTheme: () =>
    set((s) => {
      const next = s.theme === 'dark' ? 'light' : 'dark'
      localStorage.setItem('studio.theme', next)
      return { theme: next }
    }),
  toggle: () => set((s) => ({ compact: !s.compact })),
}))

let timer: ReturnType<typeof setTimeout>
export function notify(text: string) {
  clearTimeout(timer)
  useUi.setState({ toast: text })
  timer = setTimeout(() => useUi.setState({ toast: '' }), 3000)
}

export async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    notify('已复制')
  } catch {
    notify('复制失败，请手动复制')
  }
}
