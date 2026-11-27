import { useEffect, useState } from 'react'
import { computeAspectCropRect, computeExportResolution } from '../engine/exporter'
import { useSceneStore } from '../store/useSceneStore'

interface AspectGuideOverlayProps {
  containerRef: React.RefObject<HTMLDivElement | null>
}

export function AspectGuideOverlay({ containerRef }: AspectGuideOverlayProps) {
  const aspectRatio = useSceneStore((s) => s.scene.camera.aspectRatio)
  const baseSize = useSceneStore((s) => s.exportSettings.baseSize)
  const [dims, setDims] = useState({ width: 0, height: 0 })

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const update = () => setDims({ width: el.clientWidth, height: el.clientHeight })
    update()
    const obs = new ResizeObserver(update)
    obs.observe(el)
    return () => obs.disconnect()
  }, [containerRef])

  if (aspectRatio === 'free' || dims.width === 0 || dims.height === 0) {
    return null
  }

  const crop = computeAspectCropRect(dims.width, dims.height, aspectRatio)
  const outRes = computeExportResolution(dims.width, dims.height, aspectRatio, baseSize)

  return (
    <div className="aspect-overlay" aria-hidden="true">
      {/* Top letterbox mask */}
      <div
        className="aspect-mask"
        style={{ top: 0, left: 0, right: 0, height: `${crop.y}px` }}
      />
      {/* Bottom letterbox mask */}
      <div
        className="aspect-mask"
        style={{
          top: `${crop.y + crop.height}px`,
          left: 0,
          right: 0,
          bottom: 0,
        }}
      />
      {/* Left letterbox mask */}
      <div
        className="aspect-mask"
        style={{
          top: `${crop.y}px`,
          left: 0,
          width: `${crop.x}px`,
          height: `${crop.height}px`,
        }}
      />
      {/* Right letterbox mask */}
      <div
        className="aspect-mask"
        style={{
          top: `${crop.y}px`,
          left: `${crop.x + crop.width}px`,
          right: 0,
          height: `${crop.height}px`,
        }}
      />

      {/* Active export crop frame */}
      <div
        className="aspect-frame"
        style={{
          left: `${crop.x}px`,
          top: `${crop.y}px`,
          width: `${crop.width}px`,
          height: `${crop.height}px`,
        }}
      >
        <div className="aspect-corner tl" />
        <div className="aspect-corner tr" />
        <div className="aspect-corner bl" />
        <div className="aspect-corner br" />
        <div className="aspect-badge">
          {aspectRatio} · {outRes.width}×{outRes.height}
        </div>
      </div>
    </div>
  )
}
