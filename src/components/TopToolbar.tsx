import {
  ChevronDown,
  Download,
  FolderOpen,
  ImageDown,
  MoreHorizontal,
  PanelLeft,
  PanelRight,
  Redo2,
  RotateCcw,
  Undo2,
  UserRound,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { TRANSFORM_MODES } from '../data/modes'
import { useSceneStore } from '../store/useSceneStore'

interface TopToolbarProps {
  isMobile: boolean
  leftOpen: boolean
  rightOpen: boolean
  onToggleLeft: () => void
  onToggleRight: () => void
  onExportPng: () => void
}

export function TopToolbar({
  isMobile,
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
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
    setMobileMenuOpen(false)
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
    setMobileMenuOpen(false)
  }

  const handleReset = () => {
    setMobileMenuOpen(false)
    if (window.confirm('シーンを初期状態にリセットしますか？（Undoで戻せます）')) {
      resetScene()
    }
  }

  return (
    <header className="topbar">
      <div className="topbar-section">
        {!isMobile && (
          <button
            id="btn-toggle-left"
            type="button"
            className={`tool-btn icon-only ${leftOpen ? 'active' : ''}`}
            onClick={onToggleLeft}
            title="シーンパネル切替"
          >
            <PanelLeft size={15} />
          </button>
        )}

        <div className={`brand ${isMobile ? 'brand-mobile' : ''}`}>
          <div className="brand-mark">
            <UserRound size={14} />
          </div>
          <h1 className="brand-title">PoseStudio 3D</h1>
        </div>

        {!isMobile ? (
          <div className="segmented-group" role="toolbar" aria-label="操作モード">
            {TRANSFORM_MODES.map((m) => {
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
        ) : (
          <div className="topbar-section" style={{ gap: 2 }}>
            <button
              id="btn-undo"
              type="button"
              className="tool-btn icon-only"
              disabled={!canUndo}
              onClick={undo}
              title="元に戻す"
            >
              <Undo2 size={16} />
            </button>
            <button
              id="btn-redo"
              type="button"
              className="tool-btn icon-only"
              disabled={!canRedo}
              onClick={redo}
              title="やり直す"
            >
              <Redo2 size={16} />
            </button>
          </div>
        )}
      </div>

      <div className="topbar-section">
        {!isMobile && (
          <>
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
          </>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          style={{ display: 'none' }}
          onChange={handleLoadJson}
        />

        {isMobile && (
          <div className="export-wrap">
            <button
              id="btn-mobile-menu"
              type="button"
              className={`tool-btn icon-only ${mobileMenuOpen ? 'active' : ''}`}
              onClick={() => {
                setExportMenuOpen(false)
                setMobileMenuOpen((v) => !v)
              }}
              title="メニュー・設定"
            >
              <MoreHorizontal size={17} />
            </button>

            {mobileMenuOpen && (
              <div className="export-popover">
                <div className="section-heading">シーン管理</div>
                <div className="grid-2">
                  <button type="button" className="btn-secondary" onClick={handleSaveJson}>
                    <Download size={13} />
                    <span>JSON保存</span>
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <FolderOpen size={13} />
                    <span>JSON読込</span>
                  </button>
                </div>
                <button
                  type="button"
                  className="btn-secondary btn-danger"
                  onClick={handleReset}
                >
                  <RotateCcw size={13} />
                  <span>シーンを初期化</span>
                </button>

                <div className="section-heading" style={{ marginTop: 4 }}>
                  PNG書き出し設定
                </div>
                <div className="field-row">
                  <span className="field-label">長辺解像度</span>
                  <div className="segmented-group">
                    {([1024, 1536, 2048] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        className={`tool-btn ${exportSettings.baseSize === sz ? 'active' : ''}`}
                        style={{ height: 26, padding: '0 7px', fontSize: 11 }}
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
              </div>
            )}
          </div>
        )}

        <div className="export-wrap">
          <button
            id="btn-export-png"
            type="button"
            className="btn-primary"
            onClick={() => {
              setExportMenuOpen(false)
              setMobileMenuOpen(false)
              onExportPng()
            }}
          >
            <ImageDown size={15} />
            <span>{isMobile ? 'PNG' : 'PNG書き出し'}</span>
          </button>

          {!isMobile && (
            <>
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
            </>
          )}
        </div>

        {!isMobile && (
          <button
            id="btn-toggle-right"
            type="button"
            className={`tool-btn icon-only ${rightOpen ? 'active' : ''}`}
            onClick={onToggleRight}
            title="インスペクタパネル切替"
          >
            <PanelRight size={15} />
          </button>
        )}
      </div>
    </header>
  )
}
