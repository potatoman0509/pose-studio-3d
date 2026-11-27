import { useEffect, useRef } from 'react'
import { ViewportEngine } from '../engine/ViewportEngine'
import { useSceneStore } from '../store/useSceneStore'
import { AspectGuideOverlay } from './AspectGuideOverlay'

interface Viewport3DProps {
  engineRef: React.MutableRefObject<ViewportEngine | null>
}

export function Viewport3D({ engineRef }: Viewport3DProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const hostRef = useRef<HTMLDivElement | null>(null)
  const setCameraPresetView = useSceneStore((s) => s.setCameraPresetView)
  const selection = useSceneStore((s) => s.selection)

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
    </main>
  )
}
