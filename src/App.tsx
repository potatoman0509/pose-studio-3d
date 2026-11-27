import { PanelLeft, PanelRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { LeftSidebar } from './components/LeftSidebar'
import { RightSidebar } from './components/RightSidebar'
import { TopToolbar } from './components/TopToolbar'
import { Viewport3D } from './components/Viewport3D'
import type { ViewportEngine } from './engine/ViewportEngine'
import { useSceneStore } from './store/useSceneStore'

export function App() {
  const [leftOpen, setLeftOpen] = useState(true)
  const [rightOpen, setRightOpen] = useState(true)
  const engineRef = useRef<ViewportEngine | null>(null)
  const toastMessage = useSceneStore((s) => s.toastMessage)
  const clearToast = useSceneStore((s) => s.clearToast)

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

  return (
    <div className="studio-shell">
      <TopToolbar
        leftOpen={leftOpen}
        rightOpen={rightOpen}
        onToggleLeft={() => setLeftOpen((v) => !v)}
        onToggleRight={() => setRightOpen((v) => !v)}
        onExportPng={() => engineRef.current?.exportPng()}
      />

      <div className="workspace">
        <LeftSidebar open={leftOpen} />

        {!leftOpen && (
          <button
            type="button"
            className="panel-toggle-float left"
            onClick={() => setLeftOpen(true)}
            title="シーンパネルを開く"
          >
            <PanelLeft size={15} />
          </button>
        )}

        <Viewport3D engineRef={engineRef} />

        {!rightOpen && (
          <button
            type="button"
            className="panel-toggle-float right"
            onClick={() => setRightOpen(true)}
            title="インスペクタを開く"
          >
            <PanelRight size={15} />
          </button>
        )}

        <RightSidebar open={rightOpen} />
      </div>

      {toastMessage && (
        <div className="toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </div>
  )
}

export default App
