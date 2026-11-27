import {
  Magnet,
  Maximize2,
  MousePointer2,
  Move,
  RotateCw,
} from 'lucide-react'
import type { TransformMode } from '../types/scene'

export const TRANSFORM_MODES: Array<{
  id: TransformMode
  label: string
  keyHint: string
  icon: typeof MousePointer2
}> = [
  { id: 'select', label: '選択', keyHint: 'Q', icon: MousePointer2 },
  { id: 'translate', label: '移動', keyHint: 'W', icon: Move },
  { id: 'rotate', label: '回転', keyHint: 'E', icon: RotateCw },
  { id: 'scale', label: '拡縮', keyHint: 'R', icon: Maximize2 },
  { id: 'ik', label: 'IK操作', keyHint: 'K', icon: Magnet },
]
