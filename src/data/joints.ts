import type {
  BodyJointId,
  FingerJointId,
  FingerName,
  HandSide,
  JointId,
  JointPoseMap,
  Vec3,
} from '../types/scene'

export interface JointMeta {
  id: JointId
  label: string
  parent: JointId | null
  category: 'torso' | 'leftArm' | 'rightArm' | 'leftLeg' | 'rightLeg' | 'leftHand' | 'rightHand'
  limits: {
    x: [number, number]
    y: [number, number]
    z: [number, number]
  }
  mirrorId: JointId
}

export const BODY_JOINT_IDS: BodyJointId[] = [
  'hips',
  'spine',
  'chest',
  'neck',
  'head',
  'leftShoulder',
  'leftUpperArm',
  'leftForearm',
  'leftHand',
  'rightShoulder',
  'rightUpperArm',
  'rightForearm',
  'rightHand',
  'leftThigh',
  'leftShin',
  'leftFoot',
  'rightThigh',
  'rightShin',
  'rightFoot',
]

export const FINGER_NAMES: FingerName[] = ['thumb', 'index', 'middle', 'ring', 'pinky']

export const FINGER_LABELS: Record<FingerName, string> = {
  thumb: '親指',
  index: '人差し指',
  middle: '中指',
  ring: '薬指',
  pinky: '小指',
}

export function getFingerJointIds(side: HandSide, finger: FingerName): [FingerJointId, FingerJointId, FingerJointId] {
  const cap = finger.charAt(0).toUpperCase() + finger.slice(1)
  return [
    `${side}${cap}1` as FingerJointId,
    `${side}${cap}2` as FingerJointId,
    `${side}${cap}3` as FingerJointId,
  ]
}

export const LEFT_FINGER_JOINT_IDS: FingerJointId[] = FINGER_NAMES.flatMap((f) => getFingerJointIds('left', f))
export const RIGHT_FINGER_JOINT_IDS: FingerJointId[] = FINGER_NAMES.flatMap((f) => getFingerJointIds('right', f))
export const FINGER_JOINT_IDS: FingerJointId[] = [...LEFT_FINGER_JOINT_IDS, ...RIGHT_FINGER_JOINT_IDS]
export const ALL_JOINT_IDS: JointId[] = [...BODY_JOINT_IDS, ...FINGER_JOINT_IDS]

const makeFingerMeta = (side: HandSide): JointMeta[] => {
  const isLeft = side === 'left'
  const opposite: HandSide = isLeft ? 'right' : 'left'
  const sideLabel = isLeft ? '左' : '右'
  const parentHand: JointId = isLeft ? 'leftHand' : 'rightHand'
  const category = isLeft ? 'leftHand' : 'rightHand'

  const items: JointMeta[] = []
  for (const finger of FINGER_NAMES) {
    const [j1, j2, j3] = getFingerJointIds(side, finger)
    const [m1, m2, m3] = getFingerJointIds(opposite, finger)
    const fLabel = FINGER_LABELS[finger]

    // Left fingers curl with negative Z; right fingers curl with positive Z
    const curl1: [number, number] = isLeft ? [-95, 25] : [-25, 95]
    const curl2: [number, number] = isLeft ? [-110, 10] : [-10, 110]
    const curl3: [number, number] = isLeft ? [-90, 10] : [-10, 90]

    const thumbCurl1: [number, number] = isLeft ? [-80, 40] : [-40, 80]
    const thumbCurl2: [number, number] = isLeft ? [-85, 20] : [-20, 85]
    const thumbCurl3: [number, number] = isLeft ? [-85, 15] : [-15, 85]

    items.push(
      {
        id: j1,
        label: `${sideLabel}${fLabel} 第1関節`,
        parent: parentHand,
        category,
        limits:
          finger === 'thumb'
            ? { x: [-55, 55], y: [-50, 50], z: thumbCurl1 }
            : { x: [-30, 30], y: [-15, 15], z: curl1 },
        mirrorId: m1,
      },
      {
        id: j2,
        label: `${sideLabel}${fLabel} 第2関節`,
        parent: j1,
        category,
        limits:
          finger === 'thumb'
            ? { x: [-20, 20], y: [-15, 15], z: thumbCurl2 }
            : { x: [-10, 10], y: [-5, 5], z: curl2 },
        mirrorId: m2,
      },
      {
        id: j3,
        label: `${sideLabel}${fLabel} 指先`,
        parent: j2,
        category,
        limits:
          finger === 'thumb'
            ? { x: [-15, 15], y: [-10, 10], z: thumbCurl3 }
            : { x: [-8, 8], y: [-5, 5], z: curl3 },
        mirrorId: m3,
      },
    )
  }
  return items
}

export const JOINT_META_LIST: JointMeta[] = [
  {
    id: 'hips',
    label: '骨盤（ルート）',
    parent: null,
    category: 'torso',
    limits: { x: [-180, 180], y: [-180, 180], z: [-180, 180] },
    mirrorId: 'hips',
  },
  {
    id: 'spine',
    label: '腰（下部体幹）',
    parent: 'hips',
    category: 'torso',
    limits: { x: [-45, 70], y: [-50, 50], z: [-40, 40] },
    mirrorId: 'spine',
  },
  {
    id: 'chest',
    label: '胸（上部体幹）',
    parent: 'spine',
    category: 'torso',
    limits: { x: [-40, 55], y: [-55, 55], z: [-40, 40] },
    mirrorId: 'chest',
  },
  {
    id: 'neck',
    label: '首',
    parent: 'chest',
    category: 'torso',
    limits: { x: [-45, 50], y: [-65, 65], z: [-35, 35] },
    mirrorId: 'neck',
  },
  {
    id: 'head',
    label: '頭',
    parent: 'neck',
    category: 'torso',
    limits: { x: [-50, 55], y: [-75, 75], z: [-40, 40] },
    mirrorId: 'head',
  },
  // Left Arm
  {
    id: 'leftShoulder',
    label: '左鎖骨・肩',
    parent: 'chest',
    category: 'leftArm',
    limits: { x: [-25, 25], y: [-30, 30], z: [-15, 35] },
    mirrorId: 'rightShoulder',
  },
  {
    id: 'leftUpperArm',
    label: '左上腕',
    parent: 'leftShoulder',
    category: 'leftArm',
    limits: { x: [-175, 85], y: [-110, 110], z: [-40, 175] },
    mirrorId: 'rightUpperArm',
  },
  {
    id: 'leftForearm',
    label: '左前腕（肘）',
    parent: 'leftUpperArm',
    category: 'leftArm',
    limits: { x: [-150, 5], y: [-95, 95], z: [-20, 20] },
    mirrorId: 'rightForearm',
  },
  {
    id: 'leftHand',
    label: '左手首',
    parent: 'leftForearm',
    category: 'leftArm',
    limits: { x: [-75, 75], y: [-60, 60], z: [-80, 80] },
    mirrorId: 'rightHand',
  },
  // Right Arm
  {
    id: 'rightShoulder',
    label: '右鎖骨・肩',
    parent: 'chest',
    category: 'rightArm',
    limits: { x: [-25, 25], y: [-30, 30], z: [-35, 15] },
    mirrorId: 'leftShoulder',
  },
  {
    id: 'rightUpperArm',
    label: '右上腕',
    parent: 'rightShoulder',
    category: 'rightArm',
    limits: { x: [-175, 85], y: [-110, 110], z: [-175, 40] },
    mirrorId: 'leftUpperArm',
  },
  {
    id: 'rightForearm',
    label: '右前腕（肘）',
    parent: 'rightUpperArm',
    category: 'rightArm',
    limits: { x: [-150, 5], y: [-95, 95], z: [-20, 20] },
    mirrorId: 'leftForearm',
  },
  {
    id: 'rightHand',
    label: '右手首',
    parent: 'rightForearm',
    category: 'rightArm',
    limits: { x: [-75, 75], y: [-60, 60], z: [-80, 80] },
    mirrorId: 'leftHand',
  },
  // Left Leg
  {
    id: 'leftThigh',
    label: '左太もも（股関節）',
    parent: 'hips',
    category: 'leftLeg',
    limits: { x: [-135, 55], y: [-65, 65], z: [-30, 95] },
    mirrorId: 'rightThigh',
  },
  {
    id: 'leftShin',
    label: '左すね（膝）',
    parent: 'leftThigh',
    category: 'leftLeg',
    limits: { x: [-5, 150], y: [-25, 25], z: [-10, 10] },
    mirrorId: 'rightShin',
  },
  {
    id: 'leftFoot',
    label: '左足首',
    parent: 'leftShin',
    category: 'leftLeg',
    limits: { x: [-55, 65], y: [-35, 35], z: [-35, 35] },
    mirrorId: 'rightFoot',
  },
  // Right Leg
  {
    id: 'rightThigh',
    label: '右太もも（股関節）',
    parent: 'hips',
    category: 'rightLeg',
    limits: { x: [-135, 55], y: [-65, 65], z: [-95, 30] },
    mirrorId: 'leftThigh',
  },
  {
    id: 'rightShin',
    label: '右すね（膝）',
    parent: 'rightThigh',
    category: 'rightLeg',
    limits: { x: [-5, 150], y: [-25, 25], z: [-10, 10] },
    mirrorId: 'leftShin',
  },
  {
    id: 'rightFoot',
    label: '右足首',
    parent: 'rightShin',
    category: 'rightLeg',
    limits: { x: [-55, 65], y: [-35, 35], z: [-35, 35] },
    mirrorId: 'leftFoot',
  },
  ...makeFingerMeta('left'),
  ...makeFingerMeta('right'),
]

export const JOINT_META: Record<JointId, JointMeta> = Object.fromEntries(
  JOINT_META_LIST.map((m) => [m.id, m]),
) as Record<JointId, JointMeta>

export function createZeroJointPose(): JointPoseMap {
  const pose = {} as JointPoseMap
  for (const id of ALL_JOINT_IDS) {
    pose[id] = [0, 0, 0]
  }
  return pose
}

export function clampJointRotation(jointId: JointId, rot: Vec3, enforceLimits: boolean): Vec3 {
  if (!enforceLimits) {
    return [
      Math.max(-180, Math.min(180, rot[0])),
      Math.max(-180, Math.min(180, rot[1])),
      Math.max(-180, Math.min(180, rot[2])),
    ]
  }
  const { limits } = JOINT_META[jointId]
  return [
    Math.max(limits.x[0], Math.min(limits.x[1], rot[0])),
    Math.max(limits.y[0], Math.min(limits.y[1], rot[1])),
    Math.max(limits.z[0], Math.min(limits.z[1], rot[2])),
  ]
}

export function mirrorJointPose(joints: JointPoseMap): JointPoseMap {
  const mirrored = createZeroJointPose()
  for (const id of ALL_JOINT_IDS) {
    const mirrorId = JOINT_META[id].mirrorId
    const src = joints[mirrorId] ?? [0, 0, 0]
    mirrored[id] = [src[0], -src[1], -src[2]]
  }
  return mirrored
}

export function isFingerJoint(jointId: JointId): jointId is FingerJointId {
  return JOINT_META[jointId].category === 'leftHand' || JOINT_META[jointId].category === 'rightHand'
}
