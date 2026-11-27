import type {
  AspectRatioId,
  BodyType,
  HandSide,
  JointId,
  JointPoseMap,
  MannequinData,
  PropData,
  PropKind,
  SceneDocument,
  Vec3,
} from '../types/scene'
import { createZeroJointPose, getFingerJointIds } from './joints'

export interface PosePreset {
  id: string
  name: string
  hipsOffset: Vec3
  joints: Partial<Record<JointId, Vec3>>
}

export interface HandPreset {
  id: string
  name: string
  /** Defined for LEFT hand; automatically mirrored when applied to right hand */
  leftFingers: Partial<Record<string, Vec3>>
}

function buildHandAngles(
  side: HandSide,
  leftMap: Record<string, Vec3>,
): Partial<Record<JointId, Vec3>> {
  const result: Partial<Record<JointId, Vec3>> = {}
  const mirror = side === 'right'
  const sign = mirror ? -1 : 1
  for (const [key, vec] of Object.entries(leftMap)) {
    // key like 'thumb1' -> 'leftThumb1' or 'rightThumb1'
    const cap = key.charAt(0).toUpperCase() + key.slice(1)
    const id = `${side}${cap}` as JointId
    result[id] = [vec[0], vec[1] * sign, vec[2] * sign]
  }
  return result
}

const RELAXED_LEFT_HAND: Record<string, Vec3> = {
  thumb1: [8, 12, -16],
  thumb2: [0, 0, -14],
  thumb3: [0, 0, -10],
  index1: [4, 0, -16],
  index2: [0, 0, -20],
  index3: [0, 0, -14],
  middle1: [0, 0, -20],
  middle2: [0, 0, -24],
  middle3: [0, 0, -16],
  ring1: [-3, 0, -24],
  ring2: [0, 0, -28],
  ring3: [0, 0, -18],
  pinky1: [-6, 0, -28],
  pinky2: [0, 0, -32],
  pinky3: [0, 0, -20],
}

export const HAND_PRESETS: HandPreset[] = [
  {
    id: 'open',
    name: 'パー（開き）',
    leftFingers: {
      thumb1: [16, 8, -4],
      thumb2: [0, 0, -4],
      thumb3: [0, 0, -2],
      index1: [10, 0, -2],
      index2: [0, 0, -4],
      index3: [0, 0, -2],
      middle1: [2, 0, -2],
      middle2: [0, 0, -4],
      middle3: [0, 0, -2],
      ring1: [-6, 0, -3],
      ring2: [0, 0, -5],
      ring3: [0, 0, -3],
      pinky1: [-14, 0, -4],
      pinky2: [0, 0, -6],
      pinky3: [0, 0, -4],
    },
  },
  {
    id: 'relaxed',
    name: 'リラックス',
    leftFingers: RELAXED_LEFT_HAND,
  },
  {
    id: 'fist',
    name: 'グー（握り拳）',
    leftFingers: {
      thumb1: [-18, 28, -45],
      thumb2: [0, 0, -55],
      thumb3: [0, 0, -45],
      index1: [2, 0, -86],
      index2: [0, 0, -96],
      index3: [0, 0, -65],
      middle1: [0, 0, -88],
      middle2: [0, 0, -98],
      middle3: [0, 0, -68],
      ring1: [-2, 0, -88],
      ring2: [0, 0, -98],
      ring3: [0, 0, -68],
      pinky1: [-4, 0, -88],
      pinky2: [0, 0, -98],
      pinky3: [0, 0, -68],
    },
  },
  {
    id: 'grip',
    name: '握り（持ち物用）',
    leftFingers: {
      thumb1: [-10, 22, -32],
      thumb2: [0, 0, -36],
      thumb3: [0, 0, -28],
      index1: [2, 0, -62],
      index2: [0, 0, -72],
      index3: [0, 0, -45],
      middle1: [0, 0, -64],
      middle2: [0, 0, -74],
      middle3: [0, 0, -48],
      ring1: [-2, 0, -66],
      ring2: [0, 0, -76],
      ring3: [0, 0, -50],
      pinky1: [-4, 0, -68],
      pinky2: [0, 0, -78],
      pinky3: [0, 0, -52],
    },
  },
  {
    id: 'point',
    name: '指差し',
    leftFingers: {
      thumb1: [-12, 24, -40],
      thumb2: [0, 0, -42],
      thumb3: [0, 0, -30],
      index1: [4, 0, -4],
      index2: [0, 0, -4],
      index3: [0, 0, -2],
      middle1: [0, 0, -84],
      middle2: [0, 0, -96],
      middle3: [0, 0, -64],
      ring1: [-2, 0, -86],
      ring2: [0, 0, -98],
      ring3: [0, 0, -66],
      pinky1: [-4, 0, -88],
      pinky2: [0, 0, -98],
      pinky3: [0, 0, -68],
    },
  },
  {
    id: 'peace',
    name: 'ピース',
    leftFingers: {
      thumb1: [-16, 28, -48],
      thumb2: [0, 0, -52],
      thumb3: [0, 0, -38],
      index1: [14, 0, -4],
      index2: [0, 0, -4],
      index3: [0, 0, -2],
      middle1: [-10, 0, -4],
      middle2: [0, 0, -4],
      middle3: [0, 0, -2],
      ring1: [-4, 0, -86],
      ring2: [0, 0, -98],
      ring3: [0, 0, -66],
      pinky1: [-6, 0, -88],
      pinky2: [0, 0, -98],
      pinky3: [0, 0, -68],
    },
  },
  {
    id: 'thumbsUp',
    name: 'サムズアップ',
    leftFingers: {
      thumb1: [24, -10, 8],
      thumb2: [0, 0, -4],
      thumb3: [0, 0, -4],
      index1: [0, 0, -86],
      index2: [0, 0, -98],
      index3: [0, 0, -68],
      middle1: [0, 0, -88],
      middle2: [0, 0, -98],
      middle3: [0, 0, -68],
      ring1: [-2, 0, -88],
      ring2: [0, 0, -98],
      ring3: [0, 0, -68],
      pinky1: [-4, 0, -88],
      pinky2: [0, 0, -98],
      pinky3: [0, 0, -68],
    },
  },
]

export function applyHandPresetToPose(
  base: JointPoseMap,
  side: HandSide | 'both',
  presetId: string,
): JointPoseMap {
  const preset = HAND_PRESETS.find((p) => p.id === presetId)
  if (!preset) return base
  const next: JointPoseMap = { ...base }
  const sides: HandSide[] = side === 'both' ? ['left', 'right'] : [side]
  for (const s of sides) {
    const mapped = buildHandAngles(s, preset.leftFingers as Record<string, Vec3>)
    for (const [id, vec] of Object.entries(mapped)) {
      if (vec) next[id as JointId] = [...vec] as Vec3
    }
  }
  return next
}

export function resetHandPose(base: JointPoseMap, side: HandSide | 'both'): JointPoseMap {
  const next: JointPoseMap = { ...base }
  const sides: HandSide[] = side === 'both' ? ['left', 'right'] : [side]
  for (const s of sides) {
    for (const finger of ['thumb', 'index', 'middle', 'ring', 'pinky'] as const) {
      for (const jid of getFingerJointIds(s, finger)) {
        next[jid] = [0, 0, 0]
      }
    }
  }
  return next
}

export const POSE_PRESETS: PosePreset[] = [
  {
    id: 'natural',
    name: '自然な立ち姿',
    hipsOffset: [0, -0.015, 0],
    joints: {
      hips: [0, -8, -4],
      spine: [2, 6, 4],
      chest: [-2, 6, 2],
      neck: [2, -4, -2],
      head: [3, -6, 2],
      leftShoulder: [0, 0, -2],
      leftUpperArm: [6, 6, 12],
      leftForearm: [-16, 4, 0],
      leftHand: [0, 0, -8],
      rightShoulder: [0, 0, 2],
      rightUpperArm: [-8, -10, -14],
      rightForearm: [-22, -6, 0],
      rightHand: [0, 0, 10],
      leftThigh: [-6, 8, 7],
      leftShin: [12, 0, 0],
      leftFoot: [-6, 0, -4],
      rightThigh: [4, -4, -3],
      rightShin: [4, 0, 0],
      rightFoot: [-4, 0, 2],
      ...buildHandAngles('left', RELAXED_LEFT_HAND),
      ...buildHandAngles('right', RELAXED_LEFT_HAND),
    },
  },
  {
    id: 'apose',
    name: '基本Aポーズ',
    hipsOffset: [0, 0, 0],
    joints: {
      leftUpperArm: [0, 0, 18],
      leftForearm: [-8, 0, 0],
      rightUpperArm: [0, 0, -18],
      rightForearm: [-8, 0, 0],
      leftThigh: [0, 0, 4],
      rightThigh: [0, 0, -4],
      ...buildHandAngles('left', RELAXED_LEFT_HAND),
      ...buildHandAngles('right', RELAXED_LEFT_HAND),
    },
  },
  {
    id: 'sitting',
    name: '椅子に座る',
    hipsOffset: [0, -0.42, 0],
    joints: {
      hips: [-6, 0, 0],
      spine: [8, 0, 0],
      chest: [4, 0, 0],
      neck: [-4, 0, 0],
      head: [2, 6, 0],
      leftUpperArm: [-24, 14, 14],
      leftForearm: [-58, 20, 0],
      leftHand: [6, 0, -8],
      rightUpperArm: [-24, -14, -14],
      rightForearm: [-58, -20, 0],
      rightHand: [6, 0, 8],
      leftThigh: [-88, 6, 6],
      leftShin: [88, 0, 0],
      leftFoot: [4, 0, 0],
      rightThigh: [-88, -6, -6],
      rightShin: [88, 0, 0],
      rightFoot: [4, 0, 0],
      ...buildHandAngles('left', RELAXED_LEFT_HAND),
      ...buildHandAngles('right', RELAXED_LEFT_HAND),
    },
  },
  {
    id: 'walking',
    name: '歩く',
    hipsOffset: [0, -0.04, 0],
    joints: {
      hips: [4, -10, -3],
      spine: [4, 10, 3],
      chest: [2, 10, 1],
      head: [-4, -8, 0],
      leftUpperArm: [24, 0, 10],
      leftForearm: [-28, 0, 0],
      rightUpperArm: [-28, 0, -10],
      rightForearm: [-42, 0, 0],
      leftThigh: [-32, 0, 3],
      leftShin: [16, 0, 0],
      leftFoot: [-10, 0, 0],
      rightThigh: [26, 0, -3],
      rightShin: [34, 0, 0],
      rightFoot: [16, 0, 0],
      ...buildHandAngles('left', RELAXED_LEFT_HAND),
      ...buildHandAngles('right', RELAXED_LEFT_HAND),
    },
  },
  {
    id: 'running',
    name: '走る',
    hipsOffset: [0, -0.1, 0],
    joints: {
      hips: [16, -16, -4],
      spine: [12, 16, 3],
      chest: [8, 16, 2],
      neck: [-10, -10, 0],
      head: [-12, -6, 0],
      leftUpperArm: [48, -10, 16],
      leftForearm: [-95, 16, 0],
      rightUpperArm: [-58, 12, -16],
      rightForearm: [-105, -16, 0],
      leftThigh: [-62, 0, 4],
      leftShin: [52, 0, 0],
      leftFoot: [-8, 0, 0],
      rightThigh: [42, 0, -4],
      rightShin: [86, 0, 0],
      rightFoot: [28, 0, 0],
      ...buildHandAngles('left', HAND_PRESETS[2].leftFingers as Record<string, Vec3>),
      ...buildHandAngles('right', HAND_PRESETS[2].leftFingers as Record<string, Vec3>),
    },
  },
  {
    id: 'action',
    name: '構え・アクション',
    hipsOffset: [0, -0.18, 0],
    joints: {
      hips: [12, -36, 4],
      spine: [10, 22, -4],
      chest: [6, 24, -4],
      neck: [-4, -6, 0],
      head: [-6, -12, 4],
      leftShoulder: [0, -10, 8],
      leftUpperArm: [-58, 28, 34],
      leftForearm: [-98, 22, 0],
      leftHand: [-10, 0, -12],
      rightShoulder: [0, 12, -6],
      rightUpperArm: [-42, -32, -26],
      rightForearm: [-112, -28, 0],
      rightHand: [8, 0, 14],
      leftThigh: [-52, 16, 18],
      leftShin: [64, 0, 0],
      leftFoot: [-16, 0, -8],
      rightThigh: [28, -22, -20],
      rightShin: [44, 0, 0],
      rightFoot: [-8, 0, 10],
      ...buildHandAngles('left', HAND_PRESETS[2].leftFingers as Record<string, Vec3>),
      ...buildHandAngles('right', HAND_PRESETS[2].leftFingers as Record<string, Vec3>),
    },
  },
  {
    id: 'crouching',
    name: 'しゃがむ',
    hipsOffset: [0, -0.56, 0],
    joints: {
      hips: [16, 0, 0],
      spine: [18, 0, 0],
      chest: [14, 0, 0],
      neck: [-18, 0, 0],
      head: [-16, 0, 0],
      leftUpperArm: [-52, 22, 16],
      leftForearm: [-76, 18, 0],
      rightUpperArm: [-52, -22, -16],
      rightForearm: [-76, -18, 0],
      leftThigh: [-116, 10, 14],
      leftShin: [132, 0, 0],
      leftFoot: [-24, 0, 0],
      rightThigh: [-116, -10, -14],
      rightShin: [132, 0, 0],
      rightFoot: [-24, 0, 0],
      ...buildHandAngles('left', RELAXED_LEFT_HAND),
      ...buildHandAngles('right', RELAXED_LEFT_HAND),
    },
  },
  {
    id: 'jumping',
    name: 'ジャンプ',
    hipsOffset: [0, 0.34, 0],
    joints: {
      hips: [-10, -14, 6],
      spine: [-8, 12, -4],
      chest: [-10, 12, -4],
      neck: [6, -6, 0],
      head: [8, -8, 4],
      leftUpperArm: [-128, 12, 32],
      leftForearm: [-48, 0, 0],
      rightUpperArm: [24, -18, -42],
      rightForearm: [-76, -12, 0],
      leftThigh: [-76, 8, 12],
      leftShin: [96, 0, 0],
      leftFoot: [36, 0, 0],
      rightThigh: [18, -6, -10],
      rightShin: [54, 0, 0],
      rightFoot: [42, 0, 0],
      ...buildHandAngles('left', HAND_PRESETS[0].leftFingers as Record<string, Vec3>),
      ...buildHandAngles('right', HAND_PRESETS[2].leftFingers as Record<string, Vec3>),
    },
  },
]

export function buildPoseFromPreset(presetId: string): { hipsOffset: Vec3; joints: JointPoseMap } {
  const pose = createZeroJointPose()
  const preset = POSE_PRESETS.find((p) => p.id === presetId) ?? POSE_PRESETS[0]
  for (const [id, vec] of Object.entries(preset.joints)) {
    if (vec) pose[id as JointId] = [...vec] as Vec3
  }
  return {
    hipsOffset: [...preset.hipsOffset] as Vec3,
    joints: pose,
  }
}

export const BODY_TYPE_LABELS: Record<BodyType, string> = {
  standard: '標準（7.5頭身）',
  masculine: '男性体型',
  feminine: '女性体型',
  chibi: 'デフォルメ（4頭身）',
}

export const MANNEQUIN_COLOR_SWATCHES = [
  { name: 'デッサングレー', value: '#c4c7ce' },
  { name: '木彫ベージュ', value: '#d2b494' },
  { name: '磁器ホワイト', value: '#e3e4e8' },
  { name: 'テラコッタ', value: '#c78b72' },
  { name: 'スレートブルー', value: '#8fa3b8' },
  { name: 'チャコール', value: '#5c6270' },
]

export const PROP_CATALOG: Array<{
  kind: PropKind
  label: string
  category: 'primitive' | 'furniture' | 'item'
  defaultColor: string
  defaultPosition: Vec3
  defaultScale: Vec3
}> = [
  // Primitives
  { kind: 'box', label: '立方体', category: 'primitive', defaultColor: '#7d8594', defaultPosition: [0.8, 0.25, 0], defaultScale: [1, 1, 1] },
  { kind: 'sphere', label: '球', category: 'primitive', defaultColor: '#7d8594', defaultPosition: [0.8, 0.25, 0], defaultScale: [1, 1, 1] },
  { kind: 'cylinder', label: '円柱', category: 'primitive', defaultColor: '#7d8594', defaultPosition: [0.8, 0.35, 0], defaultScale: [1, 1, 1] },
  { kind: 'cone', label: '円錐', category: 'primitive', defaultColor: '#7d8594', defaultPosition: [0.8, 0.35, 0], defaultScale: [1, 1, 1] },
  { kind: 'plane', label: '板', category: 'primitive', defaultColor: '#7d8594', defaultPosition: [0.8, 0.5, 0], defaultScale: [1, 1, 1] },
  { kind: 'torus', label: 'トーラス', category: 'primitive', defaultColor: '#7d8594', defaultPosition: [0.8, 0.35, 0], defaultScale: [1, 1, 1] },
  // Furniture / Architecture
  { kind: 'chair', label: '椅子', category: 'furniture', defaultColor: '#8c725a', defaultPosition: [0, 0, -0.15], defaultScale: [1, 1, 1] },
  { kind: 'table', label: '机', category: 'furniture', defaultColor: '#87725e', defaultPosition: [0, 0, 0.75], defaultScale: [1, 1, 1] },
  { kind: 'stairs', label: '階段', category: 'furniture', defaultColor: '#6d7380', defaultPosition: [0, 0, -1.2], defaultScale: [1, 1, 1] },
  { kind: 'wall', label: '壁', category: 'furniture', defaultColor: '#5c6270', defaultPosition: [0, 0, -1.4], defaultScale: [1, 1, 1] },
  { kind: 'pillar', label: '柱', category: 'furniture', defaultColor: '#747b89', defaultPosition: [-1.1, 0, -0.7], defaultScale: [1, 1, 1] },
  // Handheld items (origin at grip)
  { kind: 'sword', label: '剣', category: 'item', defaultColor: '#aeb6c4', defaultPosition: [0.7, 1.0, 0.2], defaultScale: [1, 1, 1] },
  { kind: 'staff', label: '棒・杖', category: 'item', defaultColor: '#9c7c5c', defaultPosition: [0.7, 1.0, 0.2], defaultScale: [1, 1, 1] },
  { kind: 'phone', label: 'スマホ', category: 'item', defaultColor: '#3a404d', defaultPosition: [0.6, 1.1, 0.2], defaultScale: [1, 1, 1] },
  { kind: 'cup', label: 'カップ', category: 'item', defaultColor: '#d4cfc7', defaultPosition: [0.6, 1.0, 0.2], defaultScale: [1, 1, 1] },
]

export const ASPECT_RATIO_OPTIONS: Array<{
  id: AspectRatioId
  label: string
  ratio: number | null
}> = [
  { id: 'free', label: 'フリー', ratio: null },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '3:4', label: '3:4', ratio: 3 / 4 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '2:3', label: '2:3', ratio: 2 / 3 },
  { id: '3:2', label: '3:2', ratio: 3 / 2 },
  { id: '9:16', label: '9:16', ratio: 9 / 16 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
]

export function focalLengthToVerticalFov(focalLengthMm: number): number {
  // 35mm full-frame sensor height is 24mm
  const rad = 2 * Math.atan(24 / (2 * focalLengthMm))
  return (rad * 180) / Math.PI
}

let idCounter = 1
export function createUid(prefix: string): string {
  idCounter += 1
  return `${prefix}_${Date.now().toString(36)}_${idCounter.toString(36)}`
}

export const BODY_BASE_HEIGHT_CM: Record<BodyType, number> = {
  standard: 170,
  masculine: 178,
  feminine: 162,
  chibi: 115,
}

export function createMannequin(
  index: number,
  bodyType: BodyType = 'standard',
  offset: Vec3 = [0, 0, 0],
): MannequinData {
  const { hipsOffset, joints } = buildPoseFromPreset('natural')
  return {
    id: createUid('mannequin'),
    name: `マネキン ${index}`,
    visible: true,
    bodyType,
    color: '#c4c7ce',
    position: [...offset] as Vec3,
    rotation: [0, 0, 0],
    heightScale: 1,
    headScale: 1,
    bodyWidthScale: 1,
    armLengthScale: 1,
    legLengthScale: 1,
    handScale: 1,
    hipsOffset,
    joints,
    ikEnabled: false,
  }
}

export function createProp(kind: PropKind, index: number): PropData {
  const spec = PROP_CATALOG.find((p) => p.kind === kind) ?? PROP_CATALOG[0]
  return {
    id: createUid('prop'),
    name: `${spec.label} ${index}`,
    kind,
    visible: true,
    color: spec.defaultColor,
    roughness: 0.65,
    position: [...spec.defaultPosition] as Vec3,
    rotation: [0, 0, 0],
    scale: [...spec.defaultScale] as Vec3,
    attachedTo: null,
  }
}

export function createDefaultScene(): SceneDocument {
  const isPortrait =
    typeof window !== 'undefined' && window.innerHeight > window.innerWidth
  const distScale = isPortrait ? 1.38 : 1

  return {
    version: 1,
    mannequins: [createMannequin(1, 'standard', [0, 0, 0])],
    props: [],
    camera: {
      aspectRatio: '3:4',
      focalLengthMm: 50,
      position: [1.85 * distScale, 0.88 + (1.35 - 0.88) * distScale, 3.85 * distScale],
      target: [0, 0.88, 0],
    },
    light: {
      sunAzimuth: 42,
      sunElevation: 52,
      sunIntensity: 1.8,
      shadowsEnabled: true,
      backgroundColor: '#1b1d23',
      showGrid: true,
    },
  }
}
