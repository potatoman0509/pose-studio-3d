import * as THREE from 'three'
import { ALL_JOINT_IDS, FINGER_NAMES, getFingerJointIds } from '../data/joints'
import type {
  BodyType,
  HandSide,
  HandSocket,
  IKHandleId,
  JointId,
  MannequinData,
} from '../types/scene'

export interface BodyProportions {
  pelvisY: number
  pelvisWidth: number
  pelvisHeight: number
  pelvisDepth: number
  spineLen: number
  chestWidth: number
  chestHeight: number
  chestDepth: number
  neckLen: number
  headRadius: number
  headHeight: number
  shoulderOffsetX: number
  shoulderOffsetY: number
  upperArmLen: number
  upperArmRadius: number
  forearmLen: number
  forearmRadius: number
  handLen: number
  handWidth: number
  hipOffsetX: number
  thighLen: number
  thighRadius: number
  shinLen: number
  shinRadius: number
  footLen: number
  footHeight: number
  footWidth: number
}

export const BODY_PROPORTIONS: Record<BodyType, BodyProportions> = {
  standard: {
    pelvisY: 0.93,
    pelvisWidth: 0.27,
    pelvisHeight: 0.14,
    pelvisDepth: 0.17,
    spineLen: 0.16,
    chestWidth: 0.34,
    chestHeight: 0.28,
    chestDepth: 0.2,
    neckLen: 0.085,
    headRadius: 0.095,
    headHeight: 0.225,
    shoulderOffsetX: 0.195,
    shoulderOffsetY: 0.24,
    upperArmLen: 0.28,
    upperArmRadius: 0.044,
    forearmLen: 0.255,
    forearmRadius: 0.036,
    handLen: 0.085,
    handWidth: 0.072,
    hipOffsetX: 0.095,
    thighLen: 0.43,
    thighRadius: 0.068,
    shinLen: 0.42,
    shinRadius: 0.048,
    footLen: 0.23,
    footHeight: 0.075,
    footWidth: 0.085,
  },
  masculine: {
    pelvisY: 0.97,
    pelvisWidth: 0.28,
    pelvisHeight: 0.145,
    pelvisDepth: 0.18,
    spineLen: 0.17,
    chestWidth: 0.41,
    chestHeight: 0.305,
    chestDepth: 0.225,
    neckLen: 0.09,
    headRadius: 0.098,
    headHeight: 0.23,
    shoulderOffsetX: 0.225,
    shoulderOffsetY: 0.26,
    upperArmLen: 0.3,
    upperArmRadius: 0.052,
    forearmLen: 0.27,
    forearmRadius: 0.041,
    handLen: 0.09,
    handWidth: 0.078,
    hipOffsetX: 0.1,
    thighLen: 0.45,
    thighRadius: 0.074,
    shinLen: 0.44,
    shinRadius: 0.052,
    footLen: 0.25,
    footHeight: 0.08,
    footWidth: 0.092,
  },
  feminine: {
    pelvisY: 0.89,
    pelvisWidth: 0.29,
    pelvisHeight: 0.14,
    pelvisDepth: 0.175,
    spineLen: 0.155,
    chestWidth: 0.295,
    chestHeight: 0.255,
    chestDepth: 0.185,
    neckLen: 0.085,
    headRadius: 0.091,
    headHeight: 0.215,
    shoulderOffsetX: 0.168,
    shoulderOffsetY: 0.225,
    upperArmLen: 0.265,
    upperArmRadius: 0.038,
    forearmLen: 0.24,
    forearmRadius: 0.031,
    handLen: 0.078,
    handWidth: 0.064,
    hipOffsetX: 0.098,
    thighLen: 0.415,
    thighRadius: 0.065,
    shinLen: 0.405,
    shinRadius: 0.043,
    footLen: 0.215,
    footHeight: 0.068,
    footWidth: 0.076,
  },
  chibi: {
    pelvisY: 0.56,
    pelvisWidth: 0.23,
    pelvisHeight: 0.11,
    pelvisDepth: 0.16,
    spineLen: 0.1,
    chestWidth: 0.26,
    chestHeight: 0.19,
    chestDepth: 0.17,
    neckLen: 0.05,
    headRadius: 0.145,
    headHeight: 0.3,
    shoulderOffsetX: 0.155,
    shoulderOffsetY: 0.16,
    upperArmLen: 0.17,
    upperArmRadius: 0.038,
    forearmLen: 0.155,
    forearmRadius: 0.033,
    handLen: 0.068,
    handWidth: 0.062,
    hipOffsetX: 0.075,
    thighLen: 0.245,
    thighRadius: 0.056,
    shinLen: 0.245,
    shinRadius: 0.044,
    footLen: 0.165,
    footHeight: 0.065,
    footWidth: 0.078,
  },
}

export interface MannequinRig {
  mannequinId: string
  bodyType: BodyType
  heightScale: number
  headScale: number
  bodyWidthScale: number
  armLengthScale: number
  legLengthScale: number
  handScale: number
  root: THREE.Group
  joints: Record<JointId, THREE.Group>
  handSockets: Record<HandSocket, THREE.Group>
  ikHandles: Record<IKHandleId, THREE.Mesh>
  bodyMaterial: THREE.MeshStandardMaterial
  jointMaterial: THREE.MeshStandardMaterial
  accentMaterial: THREE.MeshStandardMaterial
  selectableMeshes: THREE.Mesh[]
  proportions: BodyProportions
  dispose: () => void
}

function computeScaledProportions(data: MannequinData): BodyProportions {
  const base = BODY_PROPORTIONS[data.bodyType]
  const w = data.bodyWidthScale ?? 1
  const arm = data.armLengthScale ?? 1
  const leg = data.legLengthScale ?? 1
  const hand = data.handScale ?? 1

  const thighLen = base.thighLen * leg
  const shinLen = base.shinLen * leg
  // Adjust pelvis height so feet stay grounded at y = 0 regardless of leg length
  const pelvisY = base.pelvisY + (thighLen - base.thighLen) + (shinLen - base.shinLen)
  const limbThick = 1 + (w - 1) * 0.75

  return {
    ...base,
    pelvisY,
    pelvisWidth: base.pelvisWidth * w,
    pelvisDepth: base.pelvisDepth * w,
    chestWidth: base.chestWidth * w,
    chestDepth: base.chestDepth * w,
    shoulderOffsetX: base.shoulderOffsetX * w,
    hipOffsetX: base.hipOffsetX * w,
    upperArmLen: base.upperArmLen * arm,
    upperArmRadius: base.upperArmRadius * limbThick,
    forearmLen: base.forearmLen * arm,
    forearmRadius: base.forearmRadius * limbThick,
    handLen: base.handLen * hand,
    handWidth: base.handWidth * hand,
    thighLen,
    thighRadius: base.thighRadius * limbThick,
    shinLen,
    shinRadius: base.shinRadius * limbThick,
    footWidth: base.footWidth * limbThick,
  }
}

function tagPickable(
  mesh: THREE.Mesh,
  mannequinId: string,
  jointId: JointId,
  bucket: THREE.Mesh[],
): THREE.Mesh {
  mesh.castShadow = true
  mesh.receiveShadow = true
  mesh.userData = {
    entityType: 'joint',
    mannequinId,
    jointId,
  }
  bucket.push(mesh)
  return mesh
}

function createTaperedLimbMesh(
  topRadius: number,
  bottomRadius: number,
  length: number,
  material: THREE.Material,
): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(topRadius, bottomRadius, length, 16)
  const mesh = new THREE.Mesh(geo, material)
  mesh.position.y = -length / 2
  return mesh
}

function createJointSphere(radius: number, material: THREE.Material): THREE.Mesh {
  const geo = new THREE.SphereGeometry(radius, 14, 12)
  return new THREE.Mesh(geo, material)
}

export function buildMannequinRig(data: MannequinData): MannequinRig {
  const p = computeScaledProportions(data)
  const root = new THREE.Group()
  root.name = `mannequin_${data.id}`
  root.userData = { entityType: 'mannequin', mannequinId: data.id }

  const bodyColor = new THREE.Color(data.color)
  const jointColor = bodyColor.clone().multiplyScalar(0.76)
  const accentColor = bodyColor.clone().multiplyScalar(0.58)

  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: 0.58,
    metalness: 0.04,
  })
  const jointMaterial = new THREE.MeshStandardMaterial({
    color: jointColor,
    roughness: 0.45,
    metalness: 0.08,
  })
  const accentMaterial = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.55,
    metalness: 0.05,
  })

  const selectableMeshes: THREE.Mesh[] = []
  const joints = {} as Record<JointId, THREE.Group>

  const createJointGroup = (id: JointId, parent: THREE.Object3D, pos: [number, number, number]): THREE.Group => {
    const g = new THREE.Group()
    g.name = `joint_${id}`
    g.position.set(pos[0], pos[1], pos[2])
    g.rotation.order = 'XYZ'
    g.userData = { entityType: 'joint', mannequinId: data.id, jointId: id }
    parent.add(g)
    joints[id] = g
    return g
  }

  // HIPS (pelvis root)
  const hips = createJointGroup('hips', root, [0, p.pelvisY, 0])
  {
    const pelvisGeo = new THREE.CylinderGeometry(
      p.pelvisWidth * 0.46,
      p.pelvisWidth * 0.42,
      p.pelvisHeight,
      18,
    )
    pelvisGeo.scale(1, 1, p.pelvisDepth / p.pelvisWidth)
    const pelvisMesh = new THREE.Mesh(pelvisGeo, bodyMaterial)
    pelvisMesh.position.y = 0
    tagPickable(pelvisMesh, data.id, 'hips', selectableMeshes)
    hips.add(pelvisMesh)

    // Subtle front belt/centerline cue
    const beltGeo = new THREE.BoxGeometry(p.pelvisWidth * 0.12, p.pelvisHeight * 0.72, 0.012)
    const belt = new THREE.Mesh(beltGeo, accentMaterial)
    belt.position.set(0, 0, p.pelvisDepth * 0.46)
    tagPickable(belt, data.id, 'hips', selectableMeshes)
    hips.add(belt)
  }

  // SPINE (waist)
  const spine = createJointGroup('spine', hips, [0, p.pelvisHeight * 0.48, 0])
  {
    const waistJoint = createJointSphere(p.pelvisWidth * 0.34, jointMaterial)
    waistJoint.scale.set(1, 0.65, p.pelvisDepth / p.pelvisWidth)
    tagPickable(waistJoint, data.id, 'spine', selectableMeshes)
    spine.add(waistJoint)

    const abdomenGeo = new THREE.CylinderGeometry(
      p.chestWidth * 0.39,
      p.pelvisWidth * 0.4,
      p.spineLen,
      18,
    )
    abdomenGeo.scale(1, 1, p.pelvisDepth / p.pelvisWidth)
    const abdomen = new THREE.Mesh(abdomenGeo, bodyMaterial)
    abdomen.position.y = p.spineLen * 0.5
    tagPickable(abdomen, data.id, 'spine', selectableMeshes)
    spine.add(abdomen)
  }

  // CHEST (ribcage)
  const chest = createJointGroup('chest', spine, [0, p.spineLen, 0])
  {
    const ribGeo = new THREE.CylinderGeometry(
      p.chestWidth * 0.48,
      p.chestWidth * 0.38,
      p.chestHeight,
      20,
    )
    ribGeo.scale(1, 1, p.chestDepth / p.chestWidth)
    const rib = new THREE.Mesh(ribGeo, bodyMaterial)
    rib.position.y = p.chestHeight * 0.5
    tagPickable(rib, data.id, 'chest', selectableMeshes)
    chest.add(rib)

    // Rounded upper chest cap
    const capGeo = new THREE.SphereGeometry(p.chestWidth * 0.47, 18, 12)
    capGeo.scale(1, 0.32, p.chestDepth / p.chestWidth)
    const cap = new THREE.Mesh(capGeo, bodyMaterial)
    cap.position.y = p.chestHeight * 0.96
    tagPickable(cap, data.id, 'chest', selectableMeshes)
    chest.add(cap)

    // Sternum / facing centerline landmark so torso twist is immediately legible
    const sternumGeo = new THREE.BoxGeometry(0.012, p.chestHeight * 0.68, 0.01)
    const sternum = new THREE.Mesh(sternumGeo, accentMaterial)
    sternum.position.set(0, p.chestHeight * 0.5, p.chestDepth * 0.43)
    tagPickable(sternum, data.id, 'chest', selectableMeshes)
    chest.add(sternum)

    // Smooth torso transition ball at chest base
    const chestJoint = createJointSphere(p.chestWidth * 0.36, jointMaterial)
    chestJoint.scale.set(1, 0.42, p.chestDepth / p.chestWidth)
    tagPickable(chestJoint, data.id, 'chest', selectableMeshes)
    chest.add(chestJoint)
  }

  // NECK
  const neck = createJointGroup('neck', chest, [0, p.chestHeight, 0])
  {
    const neckJoint = createJointSphere(p.headRadius * 0.5, jointMaterial)
    tagPickable(neckJoint, data.id, 'neck', selectableMeshes)
    neck.add(neckJoint)

    const neckCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(p.headRadius * 0.44, p.headRadius * 0.5, p.neckLen + 0.025, 16),
      bodyMaterial,
    )
    neckCyl.position.y = (p.neckLen + 0.025) * 0.5
    tagPickable(neckCyl, data.id, 'neck', selectableMeshes)
    neck.add(neckCyl)
  }

  // HEAD (sculpted artist mannequin head with clear facial plane, nose ridge, eye-line & chin)
  const head = createJointGroup('head', neck, [0, p.neckLen, 0])
  const headScaleGroup = new THREE.Group()
  headScaleGroup.scale.setScalar(data.headScale)
  head.add(headScaleGroup)
  {
    const headBaseJoint = createJointSphere(p.headRadius * 0.44, jointMaterial)
    headBaseJoint.position.y = 0.005
    tagPickable(headBaseJoint, data.id, 'head', selectableMeshes)
    headScaleGroup.add(headBaseJoint)

    const craniumGeo = new THREE.SphereGeometry(p.headRadius, 24, 18)
    craniumGeo.scale(0.92, p.headHeight / (p.headRadius * 2), 1.02)
    const cranium = new THREE.Mesh(craniumGeo, bodyMaterial)
    cranium.position.y = p.headHeight * 0.48
    tagPickable(cranium, data.id, 'head', selectableMeshes)
    headScaleGroup.add(cranium)

    // Jaw / chin wedge for readable head tilt
    const jawGeo = new THREE.ConeGeometry(p.headRadius * 0.6, p.headHeight * 0.34, 16)
    jawGeo.rotateX(Math.PI)
    jawGeo.scale(0.84, 1, 0.9)
    const jaw = new THREE.Mesh(jawGeo, bodyMaterial)
    jaw.position.set(0, p.headHeight * 0.14, p.headRadius * 0.22)
    tagPickable(jaw, data.id, 'head', selectableMeshes)
    headScaleGroup.add(jaw)

    // Centerline vertical face cross + eye-line horizontal cross (Loomis drawing head cues)
    const noseBridge = new THREE.Mesh(
      new THREE.BoxGeometry(p.headRadius * 0.11, p.headHeight * 0.46, p.headRadius * 0.16),
      accentMaterial,
    )
    noseBridge.position.set(0, p.headHeight * 0.4, p.headRadius * 0.93)
    tagPickable(noseBridge, data.id, 'head', selectableMeshes)
    headScaleGroup.add(noseBridge)

    const browLine = new THREE.Mesh(
      new THREE.BoxGeometry(p.headRadius * 1.12, p.headRadius * 0.09, p.headRadius * 0.12),
      accentMaterial,
    )
    browLine.position.set(0, p.headHeight * 0.5, p.headRadius * 0.85)
    tagPickable(browLine, data.id, 'head', selectableMeshes)
    headScaleGroup.add(browLine)

    // Ears
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(
        new THREE.CylinderGeometry(p.headRadius * 0.15, p.headRadius * 0.13, p.headRadius * 0.1, 10),
        jointMaterial,
      )
      ear.rotation.z = Math.PI / 2
      ear.position.set(s * p.headRadius * 0.88, p.headHeight * 0.44, -p.headRadius * 0.04)
      tagPickable(ear, data.id, 'head', selectableMeshes)
      headScaleGroup.add(ear)
    }
  }

  // ARMS + DETAILED ARTICULATED HANDS (with 5 fingers × 3 phalanges + grip socket)
  const handSockets = {} as Record<HandSocket, THREE.Group>

  const buildArm = (side: HandSide) => {
    const sign = side === 'left' ? 1 : -1 // +X is mannequin's left, -X is mannequin's right
    const shId: JointId = side === 'left' ? 'leftShoulder' : 'rightShoulder'
    const uaId: JointId = side === 'left' ? 'leftUpperArm' : 'rightUpperArm'
    const faId: JointId = side === 'left' ? 'leftForearm' : 'rightForearm'
    const haId: JointId = side === 'left' ? 'leftHand' : 'rightHand'

    const shoulder = createJointGroup(shId, chest, [
      sign * p.chestWidth * 0.24,
      p.shoulderOffsetY,
      0,
    ])
    const shoulderOffsetFromClavicle = sign * (p.shoulderOffsetX - p.chestWidth * 0.24)
    const clavBridge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.026, Math.abs(shoulderOffsetFromClavicle), 10),
      jointMaterial,
    )
    clavBridge.rotation.z = Math.PI / 2
    clavBridge.position.x = shoulderOffsetFromClavicle * 0.5
    tagPickable(clavBridge, data.id, shId, selectableMeshes)
    shoulder.add(clavBridge)

    const upperArm = createJointGroup(uaId, shoulder, [shoulderOffsetFromClavicle, 0, 0])
    const deltoid = createJointSphere(p.upperArmRadius * 1.18, jointMaterial)
    tagPickable(deltoid, data.id, uaId, selectableMeshes)
    upperArm.add(deltoid)

    const upperArmMesh = createTaperedLimbMesh(
      p.upperArmRadius * 1.05,
      p.upperArmRadius * 0.85,
      p.upperArmLen,
      bodyMaterial,
    )
    tagPickable(upperArmMesh, data.id, uaId, selectableMeshes)
    upperArm.add(upperArmMesh)

    const forearm = createJointGroup(faId, upperArm, [0, -p.upperArmLen, 0])
    const elbowBall = createJointSphere(p.forearmRadius * 1.08, jointMaterial)
    tagPickable(elbowBall, data.id, faId, selectableMeshes)
    forearm.add(elbowBall)

    const forearmMesh = createTaperedLimbMesh(
      p.forearmRadius * 1.05,
      p.forearmRadius * 0.74,
      p.forearmLen,
      bodyMaterial,
    )
    tagPickable(forearmMesh, data.id, faId, selectableMeshes)
    forearm.add(forearmMesh)

    // Hand (palm faces inward: left palm faces -X, right palm faces +X; thumb on +Z front edge)
    const hand = createJointGroup(haId, forearm, [0, -p.forearmLen, 0])
    const wristBall = createJointSphere(p.forearmRadius * 0.78, jointMaterial)
    tagPickable(wristBall, data.id, haId, selectableMeshes)
    hand.add(wristBall)

    const palmThickness = p.handWidth * 0.34
    const palmMesh = new THREE.Mesh(
      new THREE.BoxGeometry(palmThickness, p.handLen, p.handWidth),
      bodyMaterial,
    )
    palmMesh.position.set(0, -p.handLen * 0.5, 0)
    tagPickable(palmMesh, data.id, haId, selectableMeshes)
    hand.add(palmMesh)

    // Subtle dorsal/back-of-hand marker so palm vs back reads clearly
    const backMarker = new THREE.Mesh(
      new THREE.BoxGeometry(0.005, p.handLen * 0.55, p.handWidth * 0.65),
      accentMaterial,
    )
    backMarker.position.set(sign * palmThickness * 0.51, -p.handLen * 0.48, 0)
    tagPickable(backMarker, data.id, haId, selectableMeshes)
    hand.add(backMarker)

    // Hand grip socket (positioned in the center of the closed palm)
    const socket = new THREE.Group()
    socket.name = `${side}HandSocket`
    socket.position.set(-sign * (palmThickness * 0.5 + 0.022), -p.handLen * 0.72, 0.006)
    hand.add(socket)
    handSockets[haId as HandSocket] = socket

    // 5 Individually Posable Fingers × 3 Phalanges
    const fingerSpecs: Record<
      (typeof FINGER_NAMES)[number],
      { zFrac: number; yFrac: number; xInward: number; lens: [number, number, number]; rad: number }
    > = {
      thumb: {
        zFrac: 0.52,
        yFrac: 0.42,
        xInward: -sign * palmThickness * 0.35,
        lens: [p.handLen * 0.34, p.handLen * 0.28, p.handLen * 0.22],
        rad: p.handWidth * 0.125,
      },
      index: {
        zFrac: 0.36,
        yFrac: 0.98,
        xInward: 0,
        lens: [p.handLen * 0.42, p.handLen * 0.27, p.handLen * 0.21],
        rad: p.handWidth * 0.105,
      },
      middle: {
        zFrac: 0.12,
        yFrac: 1.0,
        xInward: 0,
        lens: [p.handLen * 0.46, p.handLen * 0.3, p.handLen * 0.22],
        rad: p.handWidth * 0.108,
      },
      ring: {
        zFrac: -0.13,
        yFrac: 0.98,
        xInward: 0,
        lens: [p.handLen * 0.43, p.handLen * 0.28, p.handLen * 0.21],
        rad: p.handWidth * 0.102,
      },
      pinky: {
        zFrac: -0.37,
        yFrac: 0.92,
        xInward: 0,
        lens: [p.handLen * 0.34, p.handLen * 0.23, p.handLen * 0.18],
        rad: p.handWidth * 0.09,
      },
    }

    for (const fName of FINGER_NAMES) {
      const spec = fingerSpecs[fName]
      const [j1Id, j2Id, j3Id] = getFingerJointIds(side, fName)
      const [l1, l2, l3] = spec.lens

      const j1 = createJointGroup(j1Id, hand, [
        spec.xInward,
        -p.handLen * spec.yFrac,
        p.handWidth * spec.zFrac,
      ])
      const knuckle1 = createJointSphere(spec.rad * 1.05, jointMaterial)
      tagPickable(knuckle1, data.id, j1Id, selectableMeshes)
      j1.add(knuckle1)
      const seg1 = createTaperedLimbMesh(spec.rad, spec.rad * 0.9, l1, bodyMaterial)
      tagPickable(seg1, data.id, j1Id, selectableMeshes)
      j1.add(seg1)

      const j2 = createJointGroup(j2Id, j1, [0, -l1, 0])
      const knuckle2 = createJointSphere(spec.rad * 0.92, jointMaterial)
      tagPickable(knuckle2, data.id, j2Id, selectableMeshes)
      j2.add(knuckle2)
      const seg2 = createTaperedLimbMesh(spec.rad * 0.9, spec.rad * 0.8, l2, bodyMaterial)
      tagPickable(seg2, data.id, j2Id, selectableMeshes)
      j2.add(seg2)

      const j3 = createJointGroup(j3Id, j2, [0, -l2, 0])
      const knuckle3 = createJointSphere(spec.rad * 0.82, jointMaterial)
      tagPickable(knuckle3, data.id, j3Id, selectableMeshes)
      j3.add(knuckle3)
      const seg3 = createTaperedLimbMesh(spec.rad * 0.8, spec.rad * 0.62, l3, bodyMaterial)
      tagPickable(seg3, data.id, j3Id, selectableMeshes)
      j3.add(seg3)
    }
  }

  buildArm('left')
  buildArm('right')

  // LEGS
  const buildLeg = (side: HandSide) => {
    const sign = side === 'left' ? 1 : -1
    const thId: JointId = side === 'left' ? 'leftThigh' : 'rightThigh'
    const shId: JointId = side === 'left' ? 'leftShin' : 'rightShin'
    const ftId: JointId = side === 'left' ? 'leftFoot' : 'rightFoot'

    const thigh = createJointGroup(thId, hips, [sign * p.hipOffsetX, -p.pelvisHeight * 0.35, 0])
    const hipBall = createJointSphere(p.thighRadius * 0.98, jointMaterial)
    tagPickable(hipBall, data.id, thId, selectableMeshes)
    thigh.add(hipBall)

    const thighMesh = createTaperedLimbMesh(
      p.thighRadius,
      p.thighRadius * 0.74,
      p.thighLen,
      bodyMaterial,
    )
    tagPickable(thighMesh, data.id, thId, selectableMeshes)
    thigh.add(thighMesh)

    const shin = createJointGroup(shId, thigh, [0, -p.thighLen, 0])
    const kneeBall = createJointSphere(p.shinRadius * 1.12, jointMaterial)
    tagPickable(kneeBall, data.id, shId, selectableMeshes)
    shin.add(kneeBall)

    const shinMesh = createTaperedLimbMesh(
      p.shinRadius * 1.05,
      p.shinRadius * 0.68,
      p.shinLen,
      bodyMaterial,
    )
    tagPickable(shinMesh, data.id, shId, selectableMeshes)
    shin.add(shinMesh)

    const foot = createJointGroup(ftId, shin, [0, -p.shinLen, 0])
    const ankleBall = createJointSphere(p.shinRadius * 0.74, jointMaterial)
    tagPickable(ankleBall, data.id, ftId, selectableMeshes)
    foot.add(ankleBall)

    const footMesh = new THREE.Mesh(
      new THREE.BoxGeometry(p.footWidth, p.footHeight, p.footLen),
      bodyMaterial,
    )
    footMesh.position.set(0, -p.footHeight * 0.5, p.footLen * 0.26)
    tagPickable(footMesh, data.id, ftId, selectableMeshes)
    foot.add(footMesh)

    // Toe cap accent
    const toeMesh = new THREE.Mesh(
      new THREE.BoxGeometry(p.footWidth * 0.92, p.footHeight * 0.6, p.footLen * 0.25),
      accentMaterial,
    )
    toeMesh.position.set(0, -p.footHeight * 0.68, p.footLen * 0.78)
    tagPickable(toeMesh, data.id, ftId, selectableMeshes)
    foot.add(toeMesh)
  }

  buildLeg('left')
  buildLeg('right')

  // IK Target Handle Spheres (positioned in world space by ViewportEngine when ikEnabled)
  const ikHandles = {} as Record<IKHandleId, THREE.Mesh>
  const ikIds: IKHandleId[] = ['leftHand', 'rightHand', 'leftFoot', 'rightFoot']
  for (const hid of ikIds) {
    const isHand = hid === 'leftHand' || hid === 'rightHand'
    const mat = new THREE.MeshBasicMaterial({
      color: isHand ? 0x38bdf8 : 0xf59e0b,
      transparent: true,
      opacity: 0.85,
      depthTest: false,
    })
    const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 1), mat)
    mesh.renderOrder = 999
    mesh.visible = false
    mesh.userData = {
      entityType: 'ik',
      mannequinId: data.id,
      handleId: hid,
    }
    ikHandles[hid] = mesh
  }

  const rig: MannequinRig = {
    mannequinId: data.id,
    bodyType: data.bodyType,
    heightScale: data.heightScale,
    headScale: data.headScale,
    bodyWidthScale: data.bodyWidthScale ?? 1,
    armLengthScale: data.armLengthScale ?? 1,
    legLengthScale: data.legLengthScale ?? 1,
    handScale: data.handScale ?? 1,
    root,
    joints,
    handSockets,
    ikHandles,
    bodyMaterial,
    jointMaterial,
    accentMaterial,
    selectableMeshes,
    proportions: p,
    dispose: () => {
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose()
        }
      })
      for (const h of Object.values(ikHandles)) {
        h.geometry.dispose()
        ;(h.material as THREE.Material).dispose()
      }
      bodyMaterial.dispose()
      jointMaterial.dispose()
      accentMaterial.dispose()
    },
  }

  applyMannequinStateToRig(rig, data)
  return rig
}

const DEG2RAD = Math.PI / 180

export function applyMannequinStateToRig(rig: MannequinRig, data: MannequinData): void {
  rig.root.visible = data.visible
  rig.root.position.set(data.position[0], data.position[1], data.position[2])
  rig.root.rotation.order = 'XYZ'
  rig.root.rotation.set(
    data.rotation[0] * DEG2RAD,
    data.rotation[1] * DEG2RAD,
    data.rotation[2] * DEG2RAD,
  )
  rig.heightScale = data.heightScale
  rig.root.scale.setScalar(data.heightScale)

  // Update colors
  const bodyColor = new THREE.Color(data.color)
  rig.bodyMaterial.color.copy(bodyColor)
  rig.jointMaterial.color.copy(bodyColor).multiplyScalar(0.76)
  rig.accentMaterial.color.copy(bodyColor).multiplyScalar(0.58)

  // Hips local offset
  rig.joints.hips.position.set(
    data.hipsOffset[0],
    rig.proportions.pelvisY + data.hipsOffset[1],
    data.hipsOffset[2],
  )

  // Apply all 48 joint Euler rotations
  for (const jid of ALL_JOINT_IDS) {
    const rot = data.joints[jid] ?? [0, 0, 0]
    rig.joints[jid].rotation.set(rot[0] * DEG2RAD, rot[1] * DEG2RAD, rot[2] * DEG2RAD)
  }

  rig.root.updateMatrixWorld(true)
}
