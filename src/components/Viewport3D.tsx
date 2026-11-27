import { useEffect, useRef } from 'react'
import { TRANSFORM_MODES } from '../data/modes'
import { ViewportEngine } from '../engine/ViewportEngine'
import { useSceneStore } from '../store/useSceneStore'
import { AspectGuideOverlay } from './AspectGuideOverlay'

interface Viewport3DProps {
  engineRef: React.MutableRefObject<ViewportEngine | null>
  isMobile: boolean
  hasOpenSheet: boolean
}

export function Viewport3D({ engineRef, isMobile, hasOpenSheet }: Viewport3DProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const hostRef = useRef<HTMLDivElement | null>(null)
  const setCameraPresetView = useSceneStore((s) => s.setCameraPresetView)
  const selection = useSceneStore((s) => s.selection)
  const transformMode = useSceneStore((s) => s.transformMode)
  const setTransformMode = useSceneStore((s) => s.setTransformMode)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const engine = new ViewportEngine(host)
    engineRef.current = engine
    return () => {
      engine.dispose()
      engineRef.current = null
    }
  }, [engineRef])

  return (
    <main className="viewport-wrap" ref={wrapRef}>
      <div className="viewport-canvas-host" ref={hostRef} />
      <AspectGuideOverlay containerRef={wrapRef} />

      {isMobile ? (
        <>
          {/* Compact top-right camera view pills on mobile */}
          <div className="mobile-cam-bar" role="group" aria-label="クイック視点">
            <button
              type="button"
              className="hud-cam-btn"
              onClick={() => setCameraPresetView('front')}
            >
              正面
            </button>
            <button
              type="button"
              className="hud-cam-btn"
              onClick={() => setCameraPresetView('right')}
            >
              側面
            </button>
            <button
              type="button"
              className="hud-cam-btn"
              onClick={() => setCameraPresetView('back')}
            >
              背面
            </button>
            <button
              type="button"
              className="hud-cam-btn"
              onClick={() => setCameraPresetView('reset')}
            >
              3/4
            </button>
          </div>

          {/* Floating thumb-friendly transform mode bar above mobile dock */}
          {!hasOpenSheet && (
            <div className="mobile-mode-bar" role="toolbar" aria-label="操作モード">
              {TRANSFORM_MODES.map((m) => {
                const Icon = m.icon
                const isActive = transformMode === m.id
                const activeClass = isActive ? (m.id === 'ik' ? 'active-ik' : 'active') : ''
                return (
                  <button
                    key={m.id}
                    id={`mode-${m.id}`}
                    type="button"
                    className={`mobile-mode-btn ${activeClass}`}
                    onClick={() => setTransformMode(m.id)}
                  >
                    <Icon size={15} />
                    <span>{m.id === 'ik' ? 'IK' : m.label}</span>
                  </button>
                )
              })}
            </div>
          )}
        </>
      ) : (
        <div className="viewport-hud">
          <div className="hud-pill">
            <span>左ドラッグ: 回転</span>
            <span>·</span>
            <span>右ドラッグ: 平行移動</span>
            <span>·</span>
            <span>ホイール: ズーム</span>
            <span>·</span>
            <span>Shift+クリック: マネキン全体選択</span>
          </div>

          <div className="hud-pill" role="group" aria-label="クイック視点">
            {selection?.kind === 'joint' && (
              <span style={{ color: 'var(--accent-primary)', paddingRight: 6 }}>
                関節選択中
              </span>
            )}
            <button
              type="button"
              className="hud-cam-btn"
              onClick={() => setCameraPresetView('front')}
            >
              正面
            </button>
            <button
              type="button"
              className="hud-cam-btn"
              onClick={() => setCameraPresetView('right')}
            >
              側面
            </button>
            <button
              type="button"
              className="hud-cam-btn"
              onClick={() => setCameraPresetView('back')}
            >
              背面
            </button>
            <button
              type="button"
              className="hud-cam-btn"
              onClick={() => setCameraPresetView('reset')}
            >
              3/4
            </button>
          </div>
        </div>
      )}
    </main>
  )
}
