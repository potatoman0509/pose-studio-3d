import {
  ChevronDown,
  Download,
  FolderOpen,
  ImageDown,
  Magnet,
  Maximize2,
  MousePointer2,
  Move,
  PanelLeft,
  PanelRight,
  Redo2,
  RotateCcw,
  RotateCw,
  Undo2,
  UserRound,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { useSceneStore } from '../store/useSceneStore'
import type { TransformMode } from '../types/scene'

interface TopToolbarProps {
  leftOpen: boolean
  rightOpen: boolean
  onToggleLeft: () => void
  onToggleRight: () => void
  onExportPng: () => void
}

const MODES: Array<{ id: TransformMode; label: string; keyHint: string; icon: typeof MousePointer2 }> = [
  { id: 'select', label: '選択', keyHint: 'Q', icon: MousePointer2 },
  { id: 'translate', label: '移動', keyHint: 'W', icon: Move },
  { id: 'rotate', label: '回転', keyHint: 'E', icon: RotateCw },
  { id: 'scale', label: '拡縮', keyHint: 'R', icon: Maximize2 },
  { id: 'ik', label: 'IK操作', keyHint: 'K', icon: Magnet },
]

export function TopToolbar({
  leftOpen,
  rightOpen,
  onToggleLeft,
  onToggleRight,
  onExportPng,
}: TopToolbarProps) {
  const transformMode = useSceneStore((s) => s.transformMode)
  const setTransformMode = useSceneStore((s) => s.setTransformMode)
  const canUndo = useSceneStore((s) => s.past.length > 0)
  const canRedo = useSceneStore((s) => s.future.length > 0)
  const undo = useSceneStore((s) => s.undo)
  const redo = useSceneStore((s) => s.redo)
  const resetScene = useSceneStore((s) => s.resetScene)
  const exportSceneJson = useSceneStore((s) => s.exportSceneJson)
  const importSceneJson = useSceneStore((s) => s.importSceneJson)
  const showToast = useSceneStore((s) => s.showToast)
  const exportSettings = useSceneStore((s) => s.exportSettings)
  const setExportSettings = useSceneStore((s) => s.setExportSettings)

  const [exportMenuOpen, setExportMenuOpen] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const handleSaveJson = () => {
    const json = exportSceneJson()
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `posestudio-scene-${Date.now()}.json`
    a.click()
    URL.revokeObjectURL(url)
    showToast('シーンJSONを保存しました')
  }

  const handleLoadJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const ok = importSceneJson(String(reader.result ?? ''))
      if (!ok) {
        showToast('JSONファイルの形式が正しくありません')
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  const handleReset = () => {
    if (window.confirm('シーンを初期状態にリセットしますか？（Undoで戻せます）')) {
      resetScene()
    }
  }

  return (
    <header className="topbar">
      <div className="topbar-section">
        <button
          id="btn-toggle-left"
          type="button"
          className={`tool-btn icon-only ${leftOpen ? 'active' : ''}`}
          onClick={onToggleLeft}
          title="シーンパネル切替"
        >
          <PanelLeft size={15} />
        </button>
        <div className="brand">
          <div className="brand-mark">
            <UserRound size={14} />
          </div>
          <h1 className="brand-title">PoseStudio 3D</h1>
        </div>

        <div className="segmented-group" role="toolbar" aria-label="操作モード">
          {MODES.map((m) => {
            const Icon = m.icon
            const isActive = transformMode === m.id
            const activeClass = isActive ? (m.id === 'ik' ? 'active-ik' : 'active') : ''
            return (
              <button
                key={m.id}
                id={`mode-${m.id}`}
                type="button"
                className={`tool-btn ${activeClass}`}
                onClick={() => setTransformMode(m.id)}
                title={`${m.label} (${m.keyHint})`}
              >
                <Icon size={14} />
                <span>{m.label}</span>
                <span className="kbd">{m.keyHint}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="topbar-section">
        <button
          id="btn-undo"
          type="button"
          className="tool-btn icon-only"
          disabled={!canUndo}
          onClick={undo}
          title="元に戻す (Ctrl+Z)"
        >
          <Undo2 size={15} />
        </button>
        <button
          id="btn-redo"
          type="button"
          className="tool-btn icon-only"
          disabled={!canRedo}
          onClick={redo}
          title="やり直す (Ctrl+Y)"
        >
          <Redo2 size={15} />
        </button>

        <div className="divider-v" />

        <button
          id="btn-save-json"
          type="button"
          className="tool-btn"
          onClick={handleSaveJson}
          title="シーンをJSONファイルとして保存"
        >
          <Download size={14} />
          <span>JSON保存</span>
        </button>
        <button
          id="btn-load-json"
          type="button"
          className="tool-btn"
          onClick={() => fileInputRef.current?.click()}
          title="JSONファイルからシーンを読み込む"
        >
          <FolderOpen size={14} />
          <span>読込</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          style={{ display: 'none' }}
          onChange={handleLoadJson}
        />
        <button
          id="btn-reset-scene"
          type="button"
          className="tool-btn icon-only"
          onClick={handleReset}
          title="シーンを初期化"
        >
          <RotateCcw size={14} />
        </button>

        <div className="divider-v" />

        <div className="export-wrap">
          <button
            id="btn-export-png"
            type="button"
            className="btn-primary"
            onClick={() => {
              setExportMenuOpen(false)
              onExportPng()
            }}
          >
            <ImageDown size={15} />
            <span>PNG書き出し</span>
          </button>
          <button
            id="btn-export-options"
            type="button"
            className="tool-btn icon-only"
            onClick={() => setExportMenuOpen((v) => !v)}
            title="書き出し設定"
          >
            <ChevronDown size={14} />
          </button>

          {exportMenuOpen && (
            <div className="export-popover">
              <div className="section-heading">PNG書き出し設定</div>
              <div className="field-row">
                <span className="field-label">長辺解像度</span>
                <div className="segmented-group">
                  {([1024, 1536, 2048] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      className={`tool-btn ${exportSettings.baseSize === sz ? 'active' : ''}`}
                      style={{ height: 24, padding: '0 7px', fontSize: 11 }}
                      onClick={() => setExportSettings({ baseSize: sz })}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>
              <label className="toggle-row">
                <span className="field-label">背景を透過する</span>
                <span
                  className={`switch-track ${exportSettings.transparentBackground ? 'on' : ''}`}
                  onClick={() =>
                    setExportSettings({
                      transparentBackground: !exportSettings.transparentBackground,
                    })
                  }
                >
                  <span className="switch-thumb" />
                </span>
              </label>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  setExportMenuOpen(false)
                  onExportPng()
                }}
              >
                <ImageDown size={14} />
                <span>ガイド枠内を書き出す</span>
              </button>
            </div>
          )}
        </div>

        <button
          id="btn-toggle-right"
          type="button"
          className={`tool-btn icon-only ${rightOpen ? 'active' : ''}`}
          onClick={onToggleRight}
          title="インスペクタパネル切替"
        >
          <PanelRight size={15} />
        </button>
      </div>
    </header>
  )
}
