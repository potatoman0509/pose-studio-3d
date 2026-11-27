import * as THREE from 'three'
import { ASPECT_RATIO_OPTIONS } from '../data/presets'
import type { AspectRatioId, ExportSettings } from '../types/scene'

export interface CropFrameRect {
  x: number
  y: number
  width: number
  height: number
}

export function getCropPaddingFraction(viewW: number): number {
  return viewW < 640 ? 0.03 : 0.05
}

/**
 * Computes the exact centered crop rectangle inside a viewport of (viewW × viewH)
 * for a given aspect ratio, matching AspectGuideOverlay pixel-for-pixel.
 */
export function computeAspectCropRect(
  viewW: number,
  viewH: number,
  aspectRatio: AspectRatioId,
  paddingFraction = getCropPaddingFraction(viewW),
): CropFrameRect {
  const spec = ASPECT_RATIO_OPTIONS.find((a) => a.id === aspectRatio)
  if (!spec || spec.ratio === null || viewW <= 0 || viewH <= 0) {
    return { x: 0, y: 0, width: viewW, height: viewH }
  }

  const maxW = viewW * (1 - paddingFraction * 2)
  const maxH = viewH * (1 - paddingFraction * 2)
  const targetRatio = spec.ratio

  let w = maxW
  let h = w / targetRatio
  if (h > maxH) {
    h = maxH
    w = h * targetRatio
  }

  return {
    x: (viewW - w) / 2,
    y: (viewH - h) / 2,
    width: w,
    height: h,
  }
}

export function computeExportResolution(
  viewW: number,
  viewH: number,
  aspectRatio: AspectRatioId,
  baseSize: number,
): { width: number; height: number } {
  const spec = ASPECT_RATIO_OPTIONS.find((a) => a.id === aspectRatio)
  const ratio = spec?.ratio ?? (viewH > 0 ? viewW / viewH : 1)

  if (ratio >= 1) {
    return {
      width: Math.round(baseSize),
      height: Math.max(64, Math.round(baseSize / ratio)),
    }
  }
  return {
    width: Math.max(64, Math.round(baseSize * ratio)),
    height: Math.round(baseSize),
  }
}

/**
 * Renders the exact guide-cropped area cleanly (no UI, gizmos, IK handles, or grid)
 * and returns a PNG data URL.
 */
export function renderCroppedPngDataUrl(params: {
  renderer: THREE.WebGLRenderer
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  viewW: number
  viewH: number
  aspectRatio: AspectRatioId
  exportSettings: ExportSettings
  backgroundColor: string
  hideObjects: THREE.Object3D[]
  beforeRender?: () => void
  afterRender?: () => void
}): string {
  const {
    renderer,
    scene,
    camera,
    viewW,
    viewH,
    aspectRatio,
    exportSettings,
    backgroundColor,
    hideObjects,
    beforeRender,
    afterRender,
  } = params

  const crop = computeAspectCropRect(viewW, viewH, aspectRatio)
  const outRes = computeExportResolution(viewW, viewH, aspectRatio, exportSettings.baseSize)

  // Save visibility & renderer/camera state
  const prevVis = hideObjects.map((o) => o.visible)
  const prevBg = scene.background
  const prevClearAlpha = renderer.getClearAlpha()
  const prevClearColor = new THREE.Color()
  renderer.getClearColor(prevClearColor)
  const prevSize = new THREE.Vector2()
  renderer.getSize(prevSize)
  const prevPixelRatio = renderer.getPixelRatio()

  try {
    beforeRender?.()
    for (const o of hideObjects) {
      o.visible = false
    }

    if (exportSettings.transparentBackground) {
      scene.background = null
      renderer.setClearColor(0x000000, 0)
    } else {
      scene.background = new THREE.Color(backgroundColor)
      renderer.setClearColor(new THREE.Color(backgroundColor), 1)
    }

    // Clone camera and apply exact sub-viewport view offset matching the guide overlay
    const exportCam = camera.clone()
    exportCam.aspect = viewW / viewH
    exportCam.setViewOffset(viewW, viewH, crop.x, crop.y, crop.width, crop.height)
    exportCam.updateProjectionMatrix()

    renderer.setPixelRatio(1)
    renderer.setSize(outRes.width, outRes.height, false)
    renderer.render(scene, exportCam)

    return renderer.domElement.toDataURL('image/png')
  } finally {
    // Restore everything immediately so the live viewport never flickers
    for (let i = 0; i < hideObjects.length; i++) {
      hideObjects[i].visible = prevVis[i]
    }
    scene.background = prevBg
    renderer.setClearColor(prevClearColor, prevClearAlpha)
    renderer.setPixelRatio(prevPixelRatio)
    renderer.setSize(prevSize.x, prevSize.y, false)
    afterRender?.()
    renderer.render(scene, camera)
  }
}

export function triggerPngDownload(dataUrl: string): void {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(
    now.getHours(),
  )}${pad(now.getMinutes())}${pad(now.getSeconds())}`

  const link = document.createElement('a')
  link.href = dataUrl
  link.download = `posestudio-${stamp}.png`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}
