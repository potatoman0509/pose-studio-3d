import * as THREE from 'three'
import type { IKHandleId, JointId, Vec3 } from '../types/scene'
import type { MannequinRig } from './mannequin'

const RAD2DEG = 180 / Math.PI

export interface TwoBoneIKInput {
  /** Upper bone origin in upperParent's local space */
  rootPos: THREE.Vector3
  /** Target position in upperParent's local space */
  targetPos: THREE.Vector3
  /** Pole point in upperParent's local space (direction mid-joint bends toward) */
  polePos: THREE.Vector3
  /** Length of upper segment (bone lies along local -Y) */
  upperLen: number
  /** Length of lower segment (bone lies along local -Y) */
  lowerLen: number
  /** 'elbow' bends lower bone with negative X (protrusion toward -Z); 'knee' bends positive X (protrusion toward +Z) */
  bendMode: 'elbow' | 'knee'
}

export interface TwoBoneIKResult {
  upperEulerDeg: Vec3
  lowerEulerDeg: Vec3
}

/**
 * Analytic closed-form 2-bone IK solver for downward (-Y) bone chains.
 * Returns exact XYZ Euler rotations (in degrees) for upper and lower joints.
 */
export function solveTwoBoneIK(input: TwoBoneIKInput): TwoBoneIKResult {
  const { rootPos, targetPos, polePos, upperLen, lowerLen, bendMode } = input

  const diff = new THREE.Vector3().subVectors(targetPos, rootPos)
  const rawDist = diff.length()
  const minDist = Math.abs(upperLen - lowerLen) + 1e-4
  const maxDist = upperLen + lowerLen - 1e-4
  const dist = THREE.MathUtils.clamp(rawDist, minDist, maxDist)

  const dir =
    rawDist > 1e-6
      ? diff.clone().divideScalar(rawDist)
      : new THREE.Vector3(0, -1, 0)

  // Law of cosines for shoulder/hip angle alpha and interior angle beta
  const cosAlpha = THREE.MathUtils.clamp(
    (upperLen * upperLen + dist * dist - lowerLen * lowerLen) / (2 * upperLen * dist),
    -1,
    1,
  )
  const alpha = Math.acos(cosAlpha)

  const cosBeta = THREE.MathUtils.clamp(
    (upperLen * upperLen + lowerLen * lowerLen - dist * dist) / (2 * upperLen * lowerLen),
    -1,
    1,
  )
  const beta = Math.acos(cosBeta)
  const bendAngle = Math.PI - beta // 0 when fully straight, >0 when bent

  // Project pole direction perpendicular to dir
  const toPole = new THREE.Vector3().subVectors(polePos, rootPos)
  const poleDir = toPole.sub(dir.clone().multiplyScalar(toPole.dot(dir)))
  if (poleDir.lengthSq() < 1e-8) {
    // Stable fallback perpendicular to dir
    const fallback = Math.abs(dir.z) < 0.9 ? new THREE.Vector3(0, 0, bendMode === 'knee' ? 1 : -1) : new THREE.Vector3(1, 0, 0)
    poleDir.copy(fallback).sub(dir.clone().multiplyScalar(fallback.dot(dir)))
  }
  poleDir.normalize()

  // Upper bone axis (-Y of upper joint in parent space)
  const uBone = dir
    .clone()
    .multiplyScalar(Math.cos(alpha))
    .add(poleDir.clone().multiplyScalar(Math.sin(alpha)))
    .normalize()

  // Unit vector perpendicular to uBone inside the bend plane, pointing toward the target side
  const bendPlaneTarget = dir
    .clone()
    .multiplyScalar(Math.sin(alpha))
    .add(poleDir.clone().multiplyScalar(-Math.cos(alpha)))
    .normalize()

  const yAxis = uBone.clone().negate()
  // For elbows: rx < 0 swings lower bone toward +Z, so +Z = bendPlaneTarget
  // For knees:  rx > 0 swings lower bone toward -Z, so +Z = -bendPlaneTarget (toward knee protrusion)
  const zAxis = bendMode === 'elbow' ? bendPlaneTarget : bendPlaneTarget.clone().negate()
  const xAxis = new THREE.Vector3().crossVectors(yAxis, zAxis).normalize()
  // Re-orthogonalize zAxis for numerical exactness
  zAxis.crossVectors(xAxis, yAxis).normalize()

  const rotMat = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis)
  const upperEuler = new THREE.Euler().setFromRotationMatrix(rotMat, 'XYZ')

  const lowerRx = bendMode === 'elbow' ? -bendAngle : bendAngle

  return {
    upperEulerDeg: [
      upperEuler.x * RAD2DEG,
      upperEuler.y * RAD2DEG,
      upperEuler.z * RAD2DEG,
    ],
    lowerEulerDeg: [lowerRx * RAD2DEG, 0, 0],
  }
}

export function solveLimbIKForRig(
  rig: MannequinRig,
  handleId: IKHandleId,
  targetWorldPos: THREE.Vector3,
): Partial<Record<JointId, Vec3>> {
  rig.root.updateMatrixWorld(true)

  const config: Record<
    IKHandleId,
    {
      upperId: JointId
      lowerId: JointId
      endId: JointId
      bendMode: 'elbow' | 'knee'
      poleLocalToRoot: THREE.Vector3
    }
  > = {
    leftHand: {
      upperId: 'leftUpperArm',
      lowerId: 'leftForearm',
      endId: 'leftHand',
      bendMode: 'elbow',
      poleLocalToRoot: new THREE.Vector3(0.5, 0.0, -1.0),
    },
    rightHand: {
      upperId: 'rightUpperArm',
      lowerId: 'rightForearm',
      endId: 'rightHand',
      bendMode: 'elbow',
      poleLocalToRoot: new THREE.Vector3(-0.5, 0.0, -1.0),
    },
    leftFoot: {
      upperId: 'leftThigh',
      lowerId: 'leftShin',
      endId: 'leftFoot',
      bendMode: 'knee',
      poleLocalToRoot: new THREE.Vector3(0.25, 0.0, 1.2),
    },
    rightFoot: {
      upperId: 'rightThigh',
      lowerId: 'rightShin',
      endId: 'rightFoot',
      bendMode: 'knee',
      poleLocalToRoot: new THREE.Vector3(-0.25, 0.0, 1.2),
    },
  }

  const cfg = config[handleId]
  const upperJoint = rig.joints[cfg.upperId]
  const lowerJoint = rig.joints[cfg.lowerId]
  const endJoint = rig.joints[cfg.endId]
  const upperParent = upperJoint.parent
  if (!upperParent) return {}

  const upperLen = lowerJoint.position.length()
  const lowerLen = endJoint.position.length()

  // Convert targetWorldPos to upperParent's local space
  const targetLocal = upperParent.worldToLocal(targetWorldPos.clone())

  // Compute natural pole point in world space using mannequin's facing direction, then convert to upperParent local space
  const upperWorld = new THREE.Vector3()
  upperJoint.getWorldPosition(upperWorld)
  const poleWorld = cfg.poleLocalToRoot
    .clone()
    .applyQuaternion(rig.root.getWorldQuaternion(new THREE.Quaternion()))
    .add(upperWorld)
  const poleLocal = upperParent.worldToLocal(poleWorld)

  const solved = solveTwoBoneIK({
    rootPos: upperJoint.position.clone(),
    targetPos: targetLocal,
    polePos: poleLocal,
    upperLen,
    lowerLen,
    bendMode: cfg.bendMode,
  })

  return {
    [cfg.upperId]: solved.upperEulerDeg,
    [cfg.lowerId]: solved.lowerEulerDeg,
  }
}
