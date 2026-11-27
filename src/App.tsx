import {
  Camera,
  Hand,
  Layers,
  PanelLeft,
  PanelRight,
  SlidersHorizontal,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { LeftSidebar } from './components/LeftSidebar'
import { type InspectorTab, RightSidebar } from './components/RightSidebar'
import { TopToolbar } from './components/TopToolbar'
import { Viewport3D } from './components/Viewport3D'
import type { ViewportEngine } from './engine/ViewportEngine'
import { useSceneStore } from './store/useSceneStore'

const MOBILE_QUERY = '(max-width: 768px)'

function getInitialIsMobile(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia(MOBILE_QUERY).matches
}

export function App() {
  const [isMobile, setIsMobile] = useState(getInitialIsMobile)
  const [leftOpen, setLeftOpen] = useState(() => !getInitialIsMobile())
  const [rightOpen, setRightOpen] = useState(() => !getInitialIsMobile())
  const [sheetExpanded, setSheetExpanded] = useState(false)
  const [requestedTab, setRequestedTab] = useState<{ tab: InspectorTab; seq: number } | null>(null)

  const engineRef = useRef<ViewportEngine | null>(null)
  const toastMessage = useSceneStore((s) => s.toastMessage)
  const clearToast = useSceneStore((s) => s.clearToast)
  const selection = useSceneStore((s) => s.selection)

  // Listen for viewport breakpoint changes (desktop <-> mobile portrait)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mql = window.matchMedia(MOBILE_QUERY)
    const onChange = (e: MediaQueryListEvent) => {
      setIsMobile(e.matches)
      if (e.matches) {
        setLeftOpen(false)
        setRightOpen(false)
        setSheetExpanded(false)
      } else {
        setLeftOpen(true)
        setRightOpen(true)
        setSheetExpanded(false)
      }
    }
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [])

  // Auto-hide toast notifications
  useEffect(() => {
    if (!toastMessage) return
    const t = setTimeout(clearToast, 2600)
    return () => clearTimeout(t)
  }, [toastMessage, clearToast])

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return
      }

      const store = useSceneStore.getState()
      const mod = e.ctrlKey || e.metaKey

      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) {
          store.redo()
        } else {
          store.undo()
        }
        return
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        store.redo()
        return
      }

      if (mod) return

      switch (e.key.toLowerCase()) {
        case 'q':
          store.setTransformMode('select')
          break
        case 'w':
          store.setTransformMode('translate')
          break
        case 'e':
          store.setTransformMode('rotate')
          break
        case 'r':
          store.setTransformMode('scale')
          break
        case 'k':
          store.setTransformMode('ik')
          break
        case 'escape':
          store.setSelection(null)
          break
        case 'delete':
        case 'backspace': {
          const sel = store.selection
          if (sel?.kind === 'prop') {
            store.removeProp(sel.propId)
          } else if (sel?.kind === 'mannequin') {
            store.removeMannequin(sel.mannequinId)
          }
          break
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const openMobileSceneSheet = () => {
    const next = !leftOpen
    setLeftOpen(next)
    if (next) {
      setRightOpen(false)
      setSheetExpanded(false)
    }
  }

  const openMobileInspectorTab = (targetTab: InspectorTab) => {
    const isSameTabOpen = rightOpen && requestedTab?.tab === targetTab
    if (isSameTabOpen) {
      setRightOpen(false)
      return
    }
    // Ensure a mannequin is selected if user opens pose/fingers while nothing selected
    if ((targetTab === 'pose' || targetTab === 'fingers') && !selection) {
      const first = useSceneStore.getState().scene.mannequins[0]
      if (first) {
        useSceneStore.getState().setSelection({ kind: 'mannequin', mannequinId: first.id })
      }
    }
    setLeftOpen(false)
    setRightOpen(true)
    setSheetExpanded(false)
    setRequestedTab((prev) => ({ tab: targetTab, seq: (prev?.seq ?? 0) + 1 }))
  }

  const hasOpenSheet = isMobile && (leftOpen || rightOpen)

  return (
    <div className="studio-shell">
      <TopToolbar
        isMobile={isMobile}
        leftOpen={leftOpen}
        rightOpen={rightOpen}
        onToggleLeft={() => setLeftOpen((v) => !v)}
        onToggleRight={() => setRightOpen((v) => !v)}
        onExportPng={() => engineRef.current?.exportPng()}
      />

      <div className="workspace">
        <LeftSidebar
          open={leftOpen}
          isMobile={isMobile}
          expanded={sheetExpanded}
          onToggleExpand={() => setSheetExpanded((v) => !v)}
          onClose={() => setLeftOpen(false)}
        />

        {!isMobile && !leftOpen && (
          <button
            type="button"
            className="panel-toggle-float left"
            onClick={() => setLeftOpen(true)}
            title="シーンパネルを開く"
          >
            <PanelLeft size={15} />
          </button>
        )}

        <Viewport3D
          engineRef={engineRef}
          isMobile={isMobile}
          hasOpenSheet={hasOpenSheet}
        />

        {!isMobile && !rightOpen && (
          <button
            type="button"
            className="panel-toggle-float right"
            onClick={() => setRightOpen(true)}
            title="インスペクタを開く"
          >
            <PanelRight size={15} />
          </button>
        )}

        <RightSidebar
          open={rightOpen}
          isMobile={isMobile}
          expanded={sheetExpanded}
          requestedTab={requestedTab}
          onToggleExpand={() => setSheetExpanded((v) => !v)}
          onClose={() => setRightOpen(false)}
        />
      </div>

      {/* Mobile Portrait Bottom Navigation Dock */}
      {isMobile && (
        <nav className="mobile-dock" aria-label="モバイルツールバー">
          <button
            id="mobile-dock-scene"
            type="button"
            className={`dock-btn ${leftOpen ? 'active' : ''}`}
            onClick={openMobileSceneSheet}
          >
            <Layers size={18} />
            <span>追加・一覧</span>
          </button>
          <button
            id="mobile-dock-pose"
            type="button"
            className={`dock-btn ${rightOpen && requestedTab?.tab !== 'fingers' && requestedTab?.tab !== 'env' ? 'active' : ''}`}
            onClick={() =>
              openMobileInspectorTab(selection?.kind === 'prop' ? 'prop' : 'pose')
            }
          >
            <SlidersHorizontal size={18} />
            <span>{selection?.kind === 'prop' ? '小道具' : 'ポーズ'}</span>
          </button>
          <button
            id="mobile-dock-fingers"
            type="button"
            className={`dock-btn ${rightOpen && requestedTab?.tab === 'fingers' ? 'active' : ''}`}
            onClick={() => openMobileInspectorTab('fingers')}
          >
            <Hand size={18} />
            <span>手指</span>
          </button>
          <button
            id="mobile-dock-env"
            type="button"
            className={`dock-btn ${rightOpen && requestedTab?.tab === 'env' ? 'active' : ''}`}
            onClick={() => openMobileInspectorTab('env')}
          >
            <Camera size={18} />
            <span>カメラ・光</span>
          </button>
        </nav>
      )}

      {toastMessage && (
        <div className="toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </div>
  )
}

export default App
