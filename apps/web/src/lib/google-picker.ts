import { api, request } from './api-client'
import { imageTypes } from './assets'

interface PickerWindow extends Window {
  gapi?: {
    load: (
      name: string,
      events: { callback: () => void; onerror: () => void; timeout: number; ontimeout: () => void },
    ) => void
  }
}
let loader: Promise<void> | undefined
function loadPicker() {
  if (loader) return loader
  loader = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    const failed = () => {
      loader = undefined
      script.remove()
      reject(new Error('Picker unavailable'))
    }
    script.src = 'https://apis.google.com/js/api.js'
    script.async = true
    script.referrerPolicy = 'origin'
    script.onerror = failed
    script.onload = () => {
      const client = (window as PickerWindow).gapi
      if (!client) return failed()
      client.load('picker', { callback: resolve, onerror: failed, timeout: 15000, ontimeout: failed })
    }
    document.head.append(script)
  })
  return loader
}
export async function pickFromDrive(folder = false) {
  await loadPicker()
  const { data } = await request(api.POST('/api/v1/drive/picker', { params: { query: { folder } } }))
  const scope = google.picker
  const view = new scope.DocsView()
    .setIncludeFolders(true)
    .setSelectFolderEnabled(folder)
    .setMimeTypes(folder ? 'application/vnd.google-apps.folder' : imageTypes)
  return new Promise<{ id: string; name: string } | null>((resolve, reject) => {
    const picker = new scope.PickerBuilder()
      .addView(view)
      .setAppId(data.appId)
      .setDeveloperKey(data.apiKey)
      .setOAuthToken(data.accessToken)
      .setLocale('zh-CN')
      .setOrigin(window.location.origin)
      .setMaxItems(1)
      .setCallback((event) => {
        if (event.action === scope.Action.PICKED) {
          const doc = event.docs?.[0]
          if (doc?.id) resolve({ id: doc.id, name: doc.name ?? doc.id })
          else reject(new Error('Missing Drive file'))
          picker.dispose()
        } else if (event.action === scope.Action.CANCEL) {
          resolve(null)
          picker.dispose()
        } else if (event.action === 'error') {
          reject(new Error('Picker unavailable'))
          picker.dispose()
        }
      })
      .build()
    picker.setVisible(true)
  })
}
