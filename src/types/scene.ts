export type Vec3 = [number, number, number]

export type BodyType = 'standard' | 'masculine' | 'feminine' | 'chibi'

export type HandSide = 'left' | 'right'

export type FingerName = 'thumb' | 'index' | 'middle' | 'ring' | 'pinky'

export type BodyJointId =
  | 'hips'
  | 'spine'
  | 'chest'
  | 'neck'
  | 'head'
  | 'leftShoulder'
  | 'leftUpperArm'
  | 'leftForearm'
  | 'leftHand'
  | 'rightShoulder'
  | 'rightUpperArm'
  | 'rightForearm'
  | 'rightHand'
  | 'leftThigh'
  | 'leftShin'
  | 'leftFoot'
  | 'rightThigh'
  | 'rightShin'
  | 'rightFoot'

export type FingerJointId =
  | 'leftThumb1' | 'leftThumb2' | 'leftThumb3'
  | 'leftIndex1' | 'leftIndex2' | 'leftIndex3'
  | 'leftMiddle1' | 'leftMiddle2' | 'leftMiddle3'
  | 'leftRing1' | 'leftRing2' | 'leftRing3'
  | 'leftPinky1' | 'leftPinky2' | 'leftPinky3'
  | 'rightThumb1' | 'rightThumb2' | 'rightThumb3'
  | 'rightIndex1' | 'rightIndex2' | 'rightIndex3'
  | 'rightMiddle1' | 'rightMiddle2' | 'rightMiddle3'
  | 'rightRing1' | 'rightRing2' | 'rightRing3'
  | 'rightPinky1' | 'rightPinky2' | 'rightPinky3'

export type JointId = BodyJointId | FingerJointId

export type IKHandleId = 'leftHand' | 'rightHand' | 'leftFoot' | 'rightFoot'

export type JointPoseMap = Record<JointId, Vec3>

export interface MannequinData {
  id: string
  name: string
  visible: boolean
  bodyType: BodyType
  color: string
  position: Vec3
  rotation: Vec3 // Euler degrees [rx, ry, rz]
  heightScale: number
  headScale: number
  bodyWidthScale: number
  armLengthScale: number
  legLengthScale: number
  handScale: number
  hipsOffset: Vec3 // Local pelvis offset for crouching/jumping/sitting
  joints: JointPoseMap
  ikEnabled: boolean
}

export type PropKind =
  | 'box'
  | 'sphere'
  | 'cylinder'
  | 'cone'
  | 'plane'
  | 'torus'
  | 'chair'
  | 'table'
  | 'stairs'
  | 'wall'
  | 'pillar'
  | 'sword'
  | 'staff'
  | 'phone'
  | 'cup'

export type HandSocket = 'leftHand' | 'rightHand'

export interface PropAttachment {
  mannequinId: string
  socket: HandSocket
}

export interface PropData {
  id: string
  name: string
  kind: PropKind
  visible: boolean
  color: string
  roughness: number
  position: Vec3
  rotation: Vec3 // Euler degrees [rx, ry, rz]
  scale: Vec3
  attachedTo: PropAttachment | null
}

export type AspectRatioId = 'free' | '1:1' | '3:4' | '4:3' | '2:3' | '3:2' | '9:16' | '16:9'

export interface CameraSettings {
  aspectRatio: AspectRatioId
  focalLengthMm: number // 35mm full-frame equivalent (18 - 135mm)
  position: Vec3
  target: Vec3
}

export interface LightSettings {
  sunAzimuth: number // degrees 0 - 360
  sunElevation: number // degrees 5 - 85
  sunIntensity: number // 0 - 3
  shadowsEnabled: boolean
  backgroundColor: string
  showGrid: boolean
}

export interface ExportSettings {
  baseSize: 1024 | 1536 | 2048
  transparentBackground: boolean
}

export type TransformMode = 'select' | 'translate' | 'rotate' | 'scale' | 'ik'

export type SelectionTarget =
  | { kind: 'mannequin'; mannequinId: string }
  | { kind: 'joint'; mannequinId: string; jointId: JointId }
  | { kind: 'ik'; mannequinId: string; handleId: IKHandleId }
  | { kind: 'prop'; propId: string }
  | null

export interface SceneDocument {
  version: 1
  mannequins: MannequinData[]
  props: PropData[]
  camera: CameraSettings
  light: LightSettings
}
