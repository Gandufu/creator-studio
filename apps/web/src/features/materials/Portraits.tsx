import { Plus, Upload } from 'lucide-react'
import { src } from '../../lib/assets'
import { label } from './board'
import { cropStyle, type Slot } from './data'

interface Props {
  main?: Slot
  assist: Slot[]
  front?: Slot
  traits: string
  ignore: boolean
  enabled: boolean
  add: () => void
  pick: (slot: number) => void
  adjust: (slot: Slot) => void
  show: (view: Slot) => void
  remove: (v: Slot) => void
  traitsChange: (s: string) => void
  ignoreChange: (v: boolean) => void
  features: () => void
}
export function Portraits({
  main,
  assist,
  traits,
  ignore,
  front,
  enabled,
  add,
  pick,
  adjust,
  show,
  remove,
  traitsChange,
  ignoreChange,
  features,
}: Props) {
  return (
    <aside className="cast-portraits">
      <div className="face-heading">
        <b>人物肖像</b>
        <small>组图共用</small>
      </div>
      {main ? (
        <>
          <button type="button" className="portrait-main" onClick={() => pick(main.slot)}>
            <img
              className="portrait"
              src={src(main.assetId, 1280)}
              style={cropStyle(main.crop)}
              alt="主肖像"
            />
            <em>主肖像</em>
          </button>
          <div className="portrait-info">
            <small>{label(main)}</small>
          </div>
          <div className="face-actions">
            {enabled && (
              <button className="btn btn-secondary" type="button" onClick={() => adjust(main)}>
                调整取景
              </button>
            )}
            <button type="button" className="cast-link" onClick={() => show(main)}>
              看原图
            </button>
          </div>
        </>
      ) : (
        <button type="button" className="portrait-blank" onClick={add} disabled={!enabled}>
          <Upload size={21} />
          上传主肖像
        </button>
      )}
      <div className="face-heading">
        <b>辅助角度</b>
        {enabled && assist.length === 1 && assist[0] && (
          <button
            type="button"
            className="cast-link"
            onClick={() => {
              if (assist[0]) remove(assist[0])
            }}
          >
            移除
          </button>
        )}
      </div>
      {assist.length ? (
        assist.map((v) => (
          <div className="face-side" key={v.slot}>
            <button type="button" onClick={() => pick(v.slot)}>
              <img className="portrait" src={src(v.assetId, 640)} alt={v.label} style={cropStyle(v.crop)} />
            </button>
            <div>
              <small>{label(v)}</small>
              {enabled && (
                <button type="button" className="cast-link" onClick={() => adjust(v)}>
                  调整取景
                </button>
              )}
              {enabled && assist.length > 1 && (
                <button type="button" className="cast-link" onClick={() => remove(v)}>
                  移除
                </button>
              )}
            </div>
          </div>
        ))
      ) : (
        <button type="button" className="face-hint" onClick={() => pick(main?.slot === 8 ? 7 : 8)}>
          <Plus size={14} />
          选择辅助角度
        </button>
      )}
      {main && main.slot !== 6 && !assist.some((v) => v.slot === 6) && (
        <div className="face-hint">
          <span>未选正脸</span>
          <button type="button" className="cast-link" onClick={() => pick(6)}>
            {front ? '对照正脸' : '补正脸'}
          </button>
        </div>
      )}
      <label className="is-field">
        固定特征
        <textarea
          value={traits}
          onChange={(e) => traitsChange(e.target.value)}
          className="textarea"
          rows={2}
          maxLength={2000}
          placeholder="如眉形、眼型、痣的位置"
          readOnly={!enabled}
        />
      </label>
      <label className="cast-toggle">
        <input
          type="checkbox"
          checked={ignore}
          onChange={(e) => ignoreChange(e.target.checked)}
          disabled={!enabled}
        />
        换装时忽略原穿搭
      </label>
      {enabled && (
        <button type="button" className="cast-link" onClick={features}>
          分组与特征
        </button>
      )}
    </aside>
  )
}
