import { beforeEach, describe, expect, it } from 'vitest'
import { computeAspectCropRect, computeExportResolution } from '../engine/exporter'
import { useSceneStore } from './useSceneStore'

describe('useSceneStore & exporter math', () => {
  beforeEach(() => {
    useSceneStore.getState().resetScene()
    useSceneStore.setState({ past: [], future: [] })
  })

  it('adds, duplicates, and removes mannequins with Undo/Redo support', () => {
    const store = useSceneStore.getState()
    expect(store.scene.mannequins).toHaveLength(1)

    const id2 = store.addMannequin('feminine')
    expect(useSceneStore.getState().scene.mannequins).toHaveLength(2)
    expect(useSceneStore.getState().scene.mannequins[1].bodyType).toBe('feminine')

    const copyId = useSceneStore.getState().duplicateMannequin(id2)
    expect(copyId).toBeTruthy()
    expect(useSceneStore.getState().scene.mannequins).toHaveLength(3)

    useSceneStore.getState().undo()
    expect(useSceneStore.getState().scene.mannequins).toHaveLength(2)

    useSceneStore.getState().redo()
    expect(useSceneStore.getState().scene.mannequins).toHaveLength(3)

    useSceneStore.getState().removeMannequin(id2)
    expect(useSceneStore.getState().scene.mannequins).toHaveLength(2)
  })

  it('applies hand presets, individual finger rotations, and pose mirroring', () => {
    const mId = useSceneStore.getState().scene.mannequins[0].id
    useSceneStore.getState().setJointRotation(mId, 'leftUpperArm', [-40, 15, 30])
    useSceneStore.getState().setJointRotation(mId, 'rightUpperArm', [10, -5, -12])

    useSceneStore.getState().mirrorMannequinPose(mId)
    const mirrored = useSceneStore.getState().scene.mannequins[0]
    expect(mirrored.joints.rightUpperArm).toEqual([-40, -15, -30])
    expect(mirrored.joints.leftUpperArm).toEqual([10, 5, 12])

    // Hand preset applies curled fingers to right hand (+Z) and left hand (-Z)
    useSceneStore.getState().applyHandPreset(mId, 'both', 'fist')
    const fistPose = useSceneStore.getState().scene.mannequins[0]
    expect(fistPose.joints.leftIndex1[2]).toBeLessThan(-60)
    expect(fistPose.joints.rightIndex1[2]).toBeGreaterThan(60)
  })

  it('attaches props to mannequin hand and detaches safely when mannequin is removed', () => {
    const mId = useSceneStore.getState().scene.mannequins[0].id
    const propId = useSceneStore.getState().addProp('sword')

    useSceneStore.getState().attachPropToHand(propId, { mannequinId: mId, socket: 'rightHand' }, true)
    const attached = useSceneStore.getState().scene.props.find((p) => p.id === propId)
    expect(attached?.attachedTo).toEqual({ mannequinId: mId, socket: 'rightHand' })
    expect(attached?.position).toEqual([0, 0, 0])

    // Removing mannequin should detach the prop cleanly without deleting it
    useSceneStore.getState().removeMannequin(mId)
    const afterRemove = useSceneStore.getState().scene.props.find((p) => p.id === propId)
    expect(afterRemove).toBeTruthy()
    expect(afterRemove?.attachedTo).toBeNull()
  })

  it('round-trips scene JSON export and import accurately', () => {
    const mId = useSceneStore.getState().scene.mannequins[0].id
    useSceneStore.getState().applyPosePreset(mId, 'action')
    const propId = useSceneStore.getState().addProp('chair')
    useSceneStore.getState().updateProp(propId, { color: '#ff5500' })

    const exported = useSceneStore.getState().exportSceneJson()
    useSceneStore.getState().resetScene()
    expect(useSceneStore.getState().scene.props).toHaveLength(0)

    const ok = useSceneStore.getState().importSceneJson(exported)
    expect(ok).toBe(true)
    expect(useSceneStore.getState().scene.props).toHaveLength(1)
    expect(useSceneStore.getState().scene.props[0].color).toBe('#ff5500')

    // Rejects invalid JSON
    expect(useSceneStore.getState().importSceneJson('{"bad":true}')).toBe(false)
  })

  it('supports variable mannequin sizing, proportions, and backward-compatible JSON import', () => {
    const mId = useSceneStore.getState().scene.mannequins[0].id
    useSceneStore.getState().updateMannequin(mId, {
      heightScale: 1.65,
      bodyWidthScale: 1.3,
      headScale: 1.2,
      armLengthScale: 1.15,
      legLengthScale: 1.25,
      handScale: 1.1,
    })

    const updated = useSceneStore.getState().scene.mannequins[0]
    expect(updated.heightScale).toBe(1.65)
    expect(updated.bodyWidthScale).toBe(1.3)
    expect(updated.armLengthScale).toBe(1.15)
    expect(updated.legLengthScale).toBe(1.25)
    expect(updated.handScale).toBe(1.1)

    // Round-trip JSON preserves all proportion fields
    const exported = useSceneStore.getState().exportSceneJson()
    useSceneStore.getState().resetScene()
    expect(useSceneStore.getState().importSceneJson(exported)).toBe(true)
    const restored = useSceneStore.getState().scene.mannequins[0]
    expect(restored.heightScale).toBe(1.65)
    expect(restored.bodyWidthScale).toBe(1.3)
    expect(restored.legLengthScale).toBe(1.25)

    // Legacy JSON without new proportion fields defaults safely to 1
    const legacyObj = JSON.parse(exported)
    delete legacyObj.mannequins[0].bodyWidthScale
    delete legacyObj.mannequins[0].armLengthScale
    delete legacyObj.mannequins[0].legLengthScale
    delete legacyObj.mannequins[0].handScale
    expect(useSceneStore.getState().importSceneJson(JSON.stringify(legacyObj))).toBe(true)
    const legacyRestored = useSceneStore.getState().scene.mannequins[0]
    expect(legacyRestored.bodyWidthScale).toBe(1)
    expect(legacyRestored.armLengthScale).toBe(1)
    expect(legacyRestored.legLengthScale).toBe(1)
    expect(legacyRestored.handScale).toBe(1)
  })

  it('computes exact aspect crop rects and export resolutions', () => {
    const crop = computeAspectCropRect(1200, 800, '1:1', 0.05)
    expect(Math.round(crop.width)).toBe(Math.round(crop.height))
    expect(crop.width).toBeCloseTo(720, 2)

    const res34 = computeExportResolution(1200, 800, '3:4', 1024)
    expect(res34).toEqual({ width: 768, height: 1024 })

    const res169 = computeExportResolution(1200, 800, '16:9', 1024)
    expect(res169).toEqual({ width: 1024, height: 576 })
  })
})
