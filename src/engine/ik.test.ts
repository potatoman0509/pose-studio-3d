import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { solveTwoBoneIK } from './ik'

const DEG2RAD = Math.PI / 180

function forwardKinematicsEndPos(
  rootPos: THREE.Vector3,
  upperLen: number,
  lowerLen: number,
  upperEulerDeg: [number, number, number],
  lowerEulerDeg: [number, number, number],
): THREE.Vector3 {
  const upper = new THREE.Group()
  upper.position.copy(rootPos)
  upper.rotation.order = 'XYZ'
  upper.rotation.set(
    upperEulerDeg[0] * DEG2RAD,
    upperEulerDeg[1] * DEG2RAD,
    upperEulerDeg[2] * DEG2RAD,
  )

  const lower = new THREE.Group()
  lower.position.set(0, -upperLen, 0)
  lower.rotation.order = 'XYZ'
  lower.rotation.set(
    lowerEulerDeg[0] * DEG2RAD,
    lowerEulerDeg[1] * DEG2RAD,
    lowerEulerDeg[2] * DEG2RAD,
  )

  const end = new THREE.Group()
  end.position.set(0, -lowerLen, 0)

  upper.add(lower)
  lower.add(end)
  upper.updateMatrixWorld(true)

  return end.getWorldPosition(new THREE.Vector3())
}

describe('solveTwoBoneIK', () => {
  it('converges accurately for elbow bend mode across reachable 3D targets', () => {
    const rootPos = new THREE.Vector3(0.18, 0.24, 0)
    const upperLen = 0.28
    const lowerLen = 0.255
    const polePos = new THREE.Vector3(0.4, 0.24, -0.8)

    const targets = [
      new THREE.Vector3(0.2, 0.05, 0.35),
      new THREE.Vector3(0.42, 0.35, 0.18),
      new THREE.Vector3(0.05, -0.1, 0.28),
    ]

    for (const targetPos of targets) {
      const result = solveTwoBoneIK({
        rootPos,
        targetPos,
        polePos,
        upperLen,
        lowerLen,
        bendMode: 'elbow',
      })

      expect(result.lowerEulerDeg[0]).toBeLessThanOrEqual(0)
      const solvedEnd = forwardKinematicsEndPos(
        rootPos,
        upperLen,
        lowerLen,
        result.upperEulerDeg,
        result.lowerEulerDeg,
      )
      expect(solvedEnd.distanceTo(targetPos)).toBeLessThan(1e-3)
    }
  })

  it('converges accurately for knee bend mode across reachable 3D targets', () => {
    const rootPos = new THREE.Vector3(0.1, -0.05, 0)
    const upperLen = 0.43
    const lowerLen = 0.42
    const polePos = new THREE.Vector3(0.15, -0.05, 1.0)

    const targets = [
      new THREE.Vector3(0.12, -0.65, 0.22),
      new THREE.Vector3(0.18, -0.55, -0.15),
      new THREE.Vector3(0.1, -0.8, 0.05),
    ]

    for (const targetPos of targets) {
      const result = solveTwoBoneIK({
        rootPos,
        targetPos,
        polePos,
        upperLen,
        lowerLen,
        bendMode: 'knee',
      })

      expect(result.lowerEulerDeg[0]).toBeGreaterThanOrEqual(0)
      const solvedEnd = forwardKinematicsEndPos(
        rootPos,
        upperLen,
        lowerLen,
        result.upperEulerDeg,
        result.lowerEulerDeg,
      )
      expect(solvedEnd.distanceTo(targetPos)).toBeLessThan(1e-3)
    }
  })

  it('handles unreachable overstretched and collapsed targets without NaN', () => {
    const rootPos = new THREE.Vector3(0, 0, 0)
    const overstretched = solveTwoBoneIK({
      rootPos,
      targetPos: new THREE.Vector3(0, -5, 3),
      polePos: new THREE.Vector3(0, 0, -1),
      upperLen: 0.3,
      lowerLen: 0.25,
      bendMode: 'elbow',
    })
    for (const v of [...overstretched.upperEulerDeg, ...overstretched.lowerEulerDeg]) {
      expect(Number.isFinite(v)).toBe(true)
    }

    const collapsed = solveTwoBoneIK({
      rootPos,
      targetPos: new THREE.Vector3(0, 0, 0),
      polePos: new THREE.Vector3(0, 0, 1),
      upperLen: 0.4,
      lowerLen: 0.4,
      bendMode: 'knee',
    })
    for (const v of [...collapsed.upperEulerDeg, ...collapsed.lowerEulerDeg]) {
      expect(Number.isFinite(v)).toBe(true)
    }
  })
})
