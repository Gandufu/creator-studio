import { Cloud, Upload } from 'lucide-react'
import { useRef } from 'react'
import { useIdentity } from '../../app/Session'
import { Dialog } from '../../components/Dialog'
import { fromPicker, imageTypes, upload } from '../../lib/assets'
import { pickFromDrive } from '../../lib/google-picker'
import { useAction, useDrive } from '../../lib/queries'
import { PictureGrid } from '../gallery/Pick'

export function Source({
  kind,
  select,
  close,
}: {
  kind: 'pose' | 'wear' | 'person'
  select: (id: string, name: string) => void
  close: () => void
}) {
  const drive = useDrive()
  const me = useIdentity()
  const a = useAction()
  const file = useRef<HTMLInputElement>(null)
  function load(photo: File | undefined) {
    if (!photo) return
    void a.run(async () => {
      const item = await upload(photo, { purpose: 'reference' })
      select(item.id, item.name)
    })
  }
  return (
    <Dialog
      title={kind === 'person' ? '选择照片' : kind === 'pose' ? '提取姿势' : '提取穿搭'}
      className="wide"
      busy={a.busy}
      onClose={close}
    >
      <div className="stack">
        <div className="line wrap">
          <input
            type="file"
            hidden
            ref={file}
            aria-label="原始照片"
            accept={imageTypes}
            onChange={(e) => {
              load(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          <button
            type="button"
            className="btn btn-secondary"
            disabled={a.busy}
            onClick={() => file.current?.click()}
          >
            <Upload size={15} />
            本地上传
          </button>
          {drive.data?.connected && me.role === 'owner' && drive.data.pickerAppId && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() =>
                a.run(async () => {
                  const picked = await pickFromDrive()
                  if (picked) {
                    const item = await fromPicker(picked.id, { purpose: 'reference' })
                    select(item.id, item.name)
                  }
                })
              }
            >
              <Cloud size={15} />
              Google Drive
            </button>
          )}
          {a.busy && <span className="muted">上传中</span>}
          {a.error && (
            <span className="error" role="alert">
              {a.error}
            </span>
          )}
        </div>
        <b>成品组图库</b>
        <PictureGrid select={(item, title) => select(item.assetId, title)} />
      </div>
    </Dialog>
  )
}
