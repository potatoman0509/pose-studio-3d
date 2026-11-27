import {
  Box,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  UserPlus,
  UserRound,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { BODY_TYPE_LABELS, PROP_CATALOG } from '../data/presets'
import { useSceneStore } from '../store/useSceneStore'
import type { BodyType } from '../types/scene'

interface LeftSidebarProps {
  open: boolean
  isMobile?: boolean
  expanded?: boolean
  onToggleExpand?: () => void
  onClose?: () => void
}

export function LeftSidebar({
  open,
  isMobile = false,
  expanded = false,
  onToggleExpand,
  onClose,
}: LeftSidebarProps) {
  const mannequins = useSceneStore((s) => s.scene.mannequins)
  const props = useSceneStore((s) => s.scene.props)
  const selection = useSceneStore((s) => s.selection)
  const setSelection = useSceneStore((s) => s.setSelection)
  const addMannequin = useSceneStore((s) => s.addMannequin)
  const duplicateMannequin = useSceneStore((s) => s.duplicateMannequin)
  const removeMannequin = useSceneStore((s) => s.removeMannequin)
  const updateMannequin = useSceneStore((s) => s.updateMannequin)
  const addProp = useSceneStore((s) => s.addProp)
  const duplicateProp = useSceneStore((s) => s.duplicateProp)
  const removeProp = useSceneStore((s) => s.removeProp)
  const updateProp = useSceneStore((s) => s.updateProp)

  const [newBodyType, setNewBodyType] = useState<BodyType>('standard')
  const [propCategory, setPropCategory] = useState<'primitive' | 'furniture' | 'item'>('furniture')

  const filteredCatalog = PROP_CATALOG.filter((p) => p.category === propCategory)
  const unattachedProps = props.filter((p) => !p.attachedTo)

  return (
    <aside
      className={`sidebar sidebar-left ${open ? '' : 'collapsed'} ${isMobile ? 'mobile-sheet' : ''} ${expanded ? 'expanded' : ''}`}
      aria-label="シーン構成"
    >
      {isMobile && (
        <div className="sheet-handle-bar" onClick={onToggleExpand}>
          <span className="sheet-grab-pill" />
        </div>
      )}
      <div className="sidebar-header">
        <span className="sidebar-title">シーン / 追加</span>
        {isMobile && (
          <div className="sheet-header-actions">
            <button
              type="button"
              className="mini-icon-btn"
              onClick={onToggleExpand}
              title={expanded ? '半画面に戻す' : 'パネルを広げる'}
            >
              {expanded ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
            </button>
            <button
              type="button"
              className="mini-icon-btn"
              onClick={onClose}
              title="閉じる"
            >
              <X size={16} />
            </button>
          </div>
        )}
      </div>

      <div className="sidebar-scroll">
        {/* Add Mannequin */}
        <div className="section-block">
          <div className="section-heading">人型マネキンを追加</div>
          <div style={{ display: 'flex', gap: 5 }}>
            <select
              id="select-new-bodytype"
              className="select-input"
              value={newBodyType}
              onChange={(e) => setNewBodyType(e.target.value as BodyType)}
            >
              {(Object.keys(BODY_TYPE_LABELS) as BodyType[]).map((bt) => (
                <option key={bt} value={bt}>
                  {BODY_TYPE_LABELS[bt]}
                </option>
              ))}
            </select>
            <button
              id="btn-add-mannequin"
              type="button"
              className="btn-secondary"
              style={{ flexShrink: 0 }}
              onClick={() => addMannequin(newBodyType)}
            >
              <UserPlus size={14} />
              <span>追加</span>
            </button>
          </div>
        </div>

        {/* Add Props */}
        <div className="section-block">
          <div className="section-heading">オブジェクト / 小道具</div>
          <div className="segmented-group" style={{ width: '100%' }}>
            <button
              type="button"
              className={`tool-btn ${propCategory === 'furniture' ? 'active' : ''}`}
              style={{ flex: 1, height: 24, fontSize: 11 }}
              onClick={() => setPropCategory('furniture')}
            >
              家具・建築
            </button>
            <button
              type="button"
              className={`tool-btn ${propCategory === 'item' ? 'active' : ''}`}
              style={{ flex: 1, height: 24, fontSize: 11 }}
              onClick={() => setPropCategory('item')}
            >
              持ち物
            </button>
            <button
              type="button"
              className={`tool-btn ${propCategory === 'primitive' ? 'active' : ''}`}
              style={{ flex: 1, height: 24, fontSize: 11 }}
              onClick={() => setPropCategory('primitive')}
            >
              基本図形
            </button>
          </div>

          <div className="grid-3">
            {filteredCatalog.map((item) => (
              <button
                key={item.kind}
                id={`btn-add-prop-${item.kind}`}
                type="button"
                className="chip-btn"
                onClick={() => addProp(item.kind)}
              >
                <Plus size={11} />
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Scene Outliner */}
        <div className="section-block">
          <div className="section-heading">
            <span>アウトライナー</span>
            <span className="outliner-sub">{mannequins.length + props.length}件</span>
          </div>

          <div className="outliner-list">
            {mannequins.length === 0 && props.length === 0 && (
              <div className="empty-hint">上のボタンからマネキンや小道具を追加してください</div>
            )}

            {mannequins.map((m) => {
              const isSelected =
                selection &&
                selection.kind !== 'prop' &&
                selection.mannequinId === m.id
              const attachedProps = props.filter((p) => p.attachedTo?.mannequinId === m.id)

              return (
                <div key={m.id}>
                  <div
                    className={`outliner-item ${isSelected ? 'selected' : ''}`}
                    onClick={() => setSelection({ kind: 'mannequin', mannequinId: m.id })}
                  >
                    <div className="outliner-label">
                      <UserRound size={13} style={{ color: 'var(--accent-primary)', flexShrink: 0 }} />
                      <span className="outliner-name">{m.name}</span>
                    </div>
                    <div className="outliner-actions" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="mini-icon-btn"
                        title={m.visible ? '非表示' : '表示'}
                        onClick={() => updateMannequin(m.id, { visible: !m.visible })}
                      >
                        {m.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                      </button>
                      <button
                        type="button"
                        className="mini-icon-btn"
                        title="複製"
                        onClick={() => duplicateMannequin(m.id)}
                      >
                        <Copy size={12} />
                      </button>
                      <button
                        type="button"
                        className="mini-icon-btn danger"
                        title="削除"
                        onClick={() => removeMannequin(m.id)}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>

                  {attachedProps.map((p) => {
                    const pSelected = selection?.kind === 'prop' && selection.propId === p.id
                    const handLabel = p.attachedTo?.socket === 'rightHand' ? '右手' : '左手'
                    return (
                      <div
                        key={p.id}
                        className={`outliner-item nested ${pSelected ? 'selected' : ''}`}
                        onClick={() => setSelection({ kind: 'prop', propId: p.id })}
                      >
                        <div className="outliner-label">
                          <Box size={12} style={{ color: 'var(--accent-ik)', flexShrink: 0 }} />
                          <span className="outliner-name">{p.name}</span>
                          <span className="outliner-sub">({handLabel})</span>
                        </div>
                        <div className="outliner-actions" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            className="mini-icon-btn"
                            title={p.visible ? '非表示' : '表示'}
                            onClick={() => updateProp(p.id, { visible: !p.visible })}
                          >
                            {p.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                          </button>
                          <button
                            type="button"
                            className="mini-icon-btn danger"
                            title="削除"
                            onClick={() => removeProp(p.id)}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )
            })}

            {unattachedProps.map((p) => {
              const pSelected = selection?.kind === 'prop' && selection.propId === p.id
              return (
                <div
                  key={p.id}
                  className={`outliner-item ${pSelected ? 'selected' : ''}`}
                  onClick={() => setSelection({ kind: 'prop', propId: p.id })}
                >
                  <div className="outliner-label">
                    <Box size={13} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                    <span className="outliner-name">{p.name}</span>
                  </div>
                  <div className="outliner-actions" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className="mini-icon-btn"
                      title={p.visible ? '非表示' : '表示'}
                      onClick={() => updateProp(p.id, { visible: !p.visible })}
                    >
                      {p.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                    </button>
                    <button
                      type="button"
                      className="mini-icon-btn"
                      title="複製"
                      onClick={() => duplicateProp(p.id)}
                    >
                      <Copy size={12} />
                    </button>
                    <button
                      type="button"
                      className="mini-icon-btn danger"
                      title="削除"
                      onClick={() => removeProp(p.id)}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </aside>
  )
}
