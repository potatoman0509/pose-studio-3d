import { create } from 'zustand'
import {
  ALL_JOINT_IDS,
  clampJointRotation,
  createZeroJointPose,
  mirrorJointPose,
} from '../data/joints'
import {
  applyHandPresetToPose,
  buildPoseFromPreset,
  createDefaultScene,
  createMannequin,
  createProp,
  createUid,
  resetHandPose,
} from '../data/presets'
import type {
  BodyType,
  CameraSettings,
  ExportSettings,
  HandSide,
  HandSocket,
  JointId,
  LightSettings,
  MannequinData,
  PropData,
  PropKind,
  SceneDocument,
  SelectionTarget,
  TransformMode,
  Vec3,
} from '../types/scene'

export const STORAGE_KEY = 'posestudio3d_scene_v1'
const MAX_HISTORY = 50

function cloneScene(scene: SceneDocument): SceneDocument {
  return JSON.parse(JSON.stringify(scene)) as SceneDocument
}

function isVec3(value: unknown): value is Vec3 {
  return (
    Array.isArray(value) &&
    value.length === 3 &&
    value.every((n) => typeof n === 'number' && Number.isFinite(n))
  )
}

export function validateSceneDocument(raw: unknown): SceneDocument | null {
  if (!raw || typeof raw !== 'object') return null
  const obj = raw as Partial<SceneDocument>
  if (obj.version !== 1 || !Array.isArray(obj.mannequins) || !Array.isArray(obj.props)) {
    return null
  }
  const fallback = createDefaultScene()

  const mannequins: MannequinData[] = obj.mannequins
    .filter((m): m is MannequinData => Boolean(m && typeof m === 'object' && typeof m.id === 'string'))
    .map((m, idx) => {
      const zero = createZeroJointPose()
      if (m.joints && typeof m.joints === 'object') {
        for (const id of ALL_JOINT_IDS) {
          const j = (m.joints as Record<string, unknown>)[id]
          if (isVec3(j)) zero[id] = [...j] as Vec3
        }
      }
      return {
        id: m.id,
        name: typeof m.name === 'string' ? m.name : `マネキン ${idx + 1}`,
        visible: typeof m.visible === 'boolean' ? m.visible : true,
        bodyType:
          m.bodyType === 'standard' ||
          m.bodyType === 'masculine' ||
          m.bodyType === 'feminine' ||
          m.bodyType === 'chibi'
            ? m.bodyType
            : 'standard',
        color: typeof m.color === 'string' ? m.color : '#c4c7ce',
        position: isVec3(m.position) ? [...m.position] : [0, 0, 0],
        rotation: isVec3(m.rotation) ? [...m.rotation] : [0, 0, 0],
        heightScale:
          typeof m.heightScale === 'number' && Number.isFinite(m.heightScale)
            ? Math.max(0.25, Math.min(3, m.heightScale))
            : 1,
        headScale:
          typeof m.headScale === 'number' && Number.isFinite(m.headScale)
            ? Math.max(0.5, Math.min(1.8, m.headScale))
            : 1,
        bodyWidthScale:
          typeof m.bodyWidthScale === 'number' && Number.isFinite(m.bodyWidthScale)
            ? Math.max(0.6, Math.min(1.6, m.bodyWidthScale))
            : 1,
        armLengthScale:
          typeof m.armLengthScale === 'number' && Number.isFinite(m.armLengthScale)
            ? Math.max(0.7, Math.min(1.4, m.armLengthScale))
            : 1,
        legLengthScale:
          typeof m.legLengthScale === 'number' && Number.isFinite(m.legLengthScale)
            ? Math.max(0.7, Math.min(1.4, m.legLengthScale))
            : 1,
        handScale:
          typeof m.handScale === 'number' && Number.isFinite(m.handScale)
            ? Math.max(0.6, Math.min(1.6, m.handScale))
            : 1,
        hipsOffset: isVec3(m.hipsOffset) ? [...m.hipsOffset] : [0, 0, 0],
        joints: zero,
        ikEnabled: Boolean(m.ikEnabled),
      }
    })

  const mannequinIds = new Set(mannequins.map((m) => m.id))

  const props: PropData[] = obj.props
    .filter((p): p is PropData => Boolean(p && typeof p === 'object' && typeof p.id === 'string'))
    .map((p, idx) => {
      const attachedTo =
        p.attachedTo &&
        typeof p.attachedTo === 'object' &&
        typeof p.attachedTo.mannequinId === 'string' &&
        mannequinIds.has(p.attachedTo.mannequinId) &&
        (p.attachedTo.socket === 'leftHand' || p.attachedTo.socket === 'rightHand')
          ? { mannequinId: p.attachedTo.mannequinId, socket: p.attachedTo.socket }
          : null

      return {
        id: p.id,
        name: typeof p.name === 'string' ? p.name : `オブジェクト ${idx + 1}`,
        kind: typeof p.kind === 'string' ? p.kind : 'box',
        visible: typeof p.visible === 'boolean' ? p.visible : true,
        color: typeof p.color === 'string' ? p.color : '#7d8594',
        roughness: typeof p.roughness === 'number' && Number.isFinite(p.roughness) ? p.roughness : 0.65,
        position: isVec3(p.position) ? [...p.position] : [0, 0, 0],
        rotation: isVec3(p.rotation) ? [...p.rotation] : [0, 0, 0],
        scale: isVec3(p.scale) ? [...p.scale] : [1, 1, 1],
        attachedTo,
      }
    })

  const cam = obj.camera && typeof obj.camera === 'object' ? obj.camera : fallback.camera
  const light = obj.light && typeof obj.light === 'object' ? obj.light : fallback.light

  return {
    version: 1,
    mannequins,
    props,
    camera: {
      aspectRatio: cam.aspectRatio ?? fallback.camera.aspectRatio,
      focalLengthMm:
        typeof cam.focalLengthMm === 'number' && Number.isFinite(cam.focalLengthMm)
          ? Math.max(18, Math.min(135, cam.focalLengthMm))
          : fallback.camera.focalLengthMm,
      position: isVec3(cam.position) ? [...cam.position] : [...fallback.camera.position],
      target: isVec3(cam.target) ? [...cam.target] : [...fallback.camera.target],
    },
    light: {
      sunAzimuth: typeof light.sunAzimuth === 'number' ? light.sunAzimuth : fallback.light.sunAzimuth,
      sunElevation: typeof light.sunElevation === 'number' ? light.sunElevation : fallback.light.sunElevation,
      sunIntensity: typeof light.sunIntensity === 'number' ? light.sunIntensity : fallback.light.sunIntensity,
      shadowsEnabled: typeof light.shadowsEnabled === 'boolean' ? light.shadowsEnabled : fallback.light.shadowsEnabled,
      backgroundColor: typeof light.backgroundColor === 'string' ? light.backgroundColor : fallback.light.backgroundColor,
      showGrid: typeof light.showGrid === 'boolean' ? light.showGrid : fallback.light.showGrid,
    },
  }
}

function loadInitialScene(): SceneDocument {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createDefaultScene()
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return createDefaultScene()
    const parsed = validateSceneDocument(JSON.parse(raw))
    return parsed ?? createDefaultScene()
  } catch {
    return createDefaultScene()
  }
}

export interface SceneStore {
  scene: SceneDocument
  past: SceneDocument[]
  future: SceneDocument[]
  selection: SelectionTarget
  transformMode: TransformMode
  enforceJointLimits: boolean
  exportSettings: ExportSettings
  cameraSyncVersion: number
  toastMessage: string | null

  // History helper
  pushHistorySnapshot: (snapshot?: SceneDocument) => void
  undo: () => void
  redo: () => void

  // UI state
  setSelection: (selection: SelectionTarget) => void
  setTransformMode: (mode: TransformMode) => void
  setEnforceJointLimits: (enforce: boolean) => void
  setExportSettings: (patch: Partial<ExportSettings>) => void
  showToast: (message: string) => void
  clearToast: () => void

  // Mannequin actions
  addMannequin: (bodyType?: BodyType) => string
  duplicateMannequin: (id: string) => string | null
  removeMannequin: (id: string) => void
  updateMannequin: (
    id: string,
    patch: Partial<Omit<MannequinData, 'id' | 'joints'>>,
    commitHistory?: boolean,
  ) => void
  setJointRotation: (
    mannequinId: string,
    jointId: JointId,
    rotation: Vec3,
    commitHistory?: boolean,
  ) => void
  setMultipleJointRotations: (
    mannequinId: string,
    updates: Partial<Record<JointId, Vec3>>,
    commitHistory?: boolean,
  ) => void
  applyPosePreset: (mannequinId: string, presetId: string) => void
  resetMannequinPose: (mannequinId: string) => void
  mirrorMannequinPose: (mannequinId: string) => void
  applyHandPreset: (mannequinId: string, side: HandSide | 'both', presetId: string) => void
  clearHandPose: (mannequinId: string, side: HandSide | 'both') => void

  // Prop actions
  addProp: (kind: PropKind) => string
  duplicateProp: (id: string) => string | null
  removeProp: (id: string) => void
  updateProp: (
    id: string,
    patch: Partial<Omit<PropData, 'id'>>,
    commitHistory?: boolean,
  ) => void
  attachPropToHand: (
    propId: string,
    target: { mannequinId: string; socket: HandSocket } | null,
    snapToGrip?: boolean,
  ) => void

  // Camera & Light
  updateCamera: (patch: Partial<CameraSettings>, triggerEngineSync?: boolean) => void
  setCameraPresetView: (view: 'front' | 'back' | 'left' | 'right' | 'top' | 'reset') => void
  updateLight: (patch: Partial<LightSettings>, commitHistory?: boolean) => void

  // Scene IO
  resetScene: () => void
  importSceneJson: (jsonText: string) => boolean
  exportSceneJson: () => string
}

function withHistory(
  state: SceneStore,
  nextScene: SceneDocument,
  commitHistory = true,
): Partial<SceneStore> {
  if (!commitHistory) {
    return { scene: nextScene }
  }
  const nextPast = [...state.past.slice(-(MAX_HISTORY - 1)), cloneScene(state.scene)]
  return {
    scene: nextScene,
    past: nextPast,
    future: [],
  }
}

const initialScene = loadInitialScene()

export const useSceneStore = create<SceneStore>((set, get) => ({
  scene: initialScene,
  past: [],
  future: [],
  selection: initialScene.mannequins[0]
    ? { kind: 'mannequin', mannequinId: initialScene.mannequins[0].id }
    : null,
  transformMode: 'rotate',
  enforceJointLimits: true,
  exportSettings: {
    baseSize: 1024,
    transparentBackground: false,
  },
  cameraSyncVersion: 0,
  toastMessage: null,

  pushHistorySnapshot: (snapshot) =>
    set((state) => ({
      past: [...state.past.slice(-(MAX_HISTORY - 1)), cloneScene(snapshot ?? state.scene)],
      future: [],
    })),

  undo: () =>
    set((state) => {
      if (state.past.length === 0) return state
      const previous = state.past[state.past.length - 1]
      const nextPast = state.past.slice(0, -1)
      return {
        scene: cloneScene(previous),
        past: nextPast,
        future: [cloneScene(state.scene), ...state.future].slice(0, MAX_HISTORY),
        cameraSyncVersion: state.cameraSyncVersion + 1,
      }
    }),

  redo: () =>
    set((state) => {
      if (state.future.length === 0) return state
      const next = state.future[0]
      const nextFuture = state.future.slice(1)
      return {
        scene: cloneScene(next),
        past: [...state.past, cloneScene(state.scene)].slice(-MAX_HISTORY),
        future: nextFuture,
        cameraSyncVersion: state.cameraSyncVersion + 1,
      }
    }),

  setSelection: (selection) => set({ selection }),

  setTransformMode: (mode) =>
    set((state) => {
      if (mode === 'ik') {
        // Automatically enable IK handles on selected mannequin (or first mannequin)
        const targetId =
          state.selection && (state.selection.kind === 'mannequin' || state.selection.kind === 'joint' || state.selection.kind === 'ik')
            ? state.selection.mannequinId
            : state.scene.mannequins[0]?.id
        if (targetId) {
          const mannequins = state.scene.mannequins.map((m) =>
            m.id === targetId ? { ...m, ikEnabled: true } : m,
          )
          return {
            transformMode: mode,
            scene: { ...state.scene, mannequins },
          }
        }
      }
      return { transformMode: mode }
    }),

  setEnforceJointLimits: (enforce) => set({ enforceJointLimits: enforce }),

  setExportSettings: (patch) =>
    set((state) => ({ exportSettings: { ...state.exportSettings, ...patch } })),

  showToast: (message) => set({ toastMessage: message }),
  clearToast: () => set({ toastMessage: null }),

  addMannequin: (bodyType = 'standard') => {
    const state = get()
    const count = state.scene.mannequins.length
    const offsetX = count === 0 ? 0 : (count % 2 === 1 ? 0.75 : -0.75) * Math.ceil(count / 2)
    const item = createMannequin(count + 1, bodyType, [offsetX, 0, 0])
    const nextScene: SceneDocument = {
      ...state.scene,
      mannequins: [...state.scene.mannequins, item],
    }
    set({
      ...withHistory(state, nextScene, true),
      selection: { kind: 'mannequin', mannequinId: item.id },
    })
    return item.id
  },

  duplicateMannequin: (id) => {
    const state = get()
    const src = state.scene.mannequins.find((m) => m.id === id)
    if (!src) return null
    const copy: MannequinData = {
      ...cloneScene({ ...state.scene, mannequins: [src], props: [] }).mannequins[0],
      id: createUid('mannequin'),
      name: `${src.name} コピー`,
      position: [src.position[0] + 0.65, src.position[1], src.position[2]],
    }
    const nextScene: SceneDocument = {
      ...state.scene,
      mannequins: [...state.scene.mannequins, copy],
    }
    set({
      ...withHistory(state, nextScene, true),
      selection: { kind: 'mannequin', mannequinId: copy.id },
    })
    return copy.id
  },

  removeMannequin: (id) =>
    set((state) => {
      const mannequins = state.scene.mannequins.filter((m) => m.id !== id)
      const props = state.scene.props.map((p) =>
        p.attachedTo?.mannequinId === id ? { ...p, attachedTo: null } : p,
      )
      const nextScene: SceneDocument = { ...state.scene, mannequins, props }
      const selCleared =
        state.selection &&
        state.selection.kind !== 'prop' &&
        state.selection.mannequinId === id
      return {
        ...withHistory(state, nextScene, true),
        selection: selCleared ? null : state.selection,
      }
    }),

  updateMannequin: (id, patch, commitHistory = true) =>
    set((state) => {
      const mannequins = state.scene.mannequins.map((m) =>
        m.id === id ? { ...m, ...patch } : m,
      )
      return withHistory(state, { ...state.scene, mannequins }, commitHistory)
    }),

  setJointRotation: (mannequinId, jointId, rotation, commitHistory = true) =>
    set((state) => {
      const clamped = clampJointRotation(jointId, rotation, state.enforceJointLimits)
      const mannequins = state.scene.mannequins.map((m) =>
        m.id === mannequinId
          ? {
              ...m,
              joints: {
                ...m.joints,
                [jointId]: clamped,
              },
            }
          : m,
      )
      return withHistory(state, { ...state.scene, mannequins }, commitHistory)
    }),

  setMultipleJointRotations: (mannequinId, updates, commitHistory = false) =>
    set((state) => {
      const mannequins = state.scene.mannequins.map((m) => {
        if (m.id !== mannequinId) return m
        const nextJoints = { ...m.joints }
        for (const [jid, rot] of Object.entries(updates)) {
          if (rot) {
            nextJoints[jid as JointId] = clampJointRotation(
              jid as JointId,
              rot,
              state.enforceJointLimits,
            )
          }
        }
        return { ...m, joints: nextJoints }
      })
      return withHistory(state, { ...state.scene, mannequins }, commitHistory)
    }),

  applyPosePreset: (mannequinId, presetId) =>
    set((state) => {
      const { hipsOffset, joints } = buildPoseFromPreset(presetId)
      const mannequins = state.scene.mannequins.map((m) =>
        m.id === mannequinId ? { ...m, hipsOffset, joints } : m,
      )
      return withHistory(state, { ...state.scene, mannequins }, true)
    }),

  resetMannequinPose: (mannequinId) =>
    set((state) => {
      const mannequins = state.scene.mannequins.map((m) =>
        m.id === mannequinId
          ? { ...m, hipsOffset: [0, 0, 0] as Vec3, joints: createZeroJointPose() }
          : m,
      )
      return withHistory(state, { ...state.scene, mannequins }, true)
    }),

  mirrorMannequinPose: (mannequinId) =>
    set((state) => {
      const mannequins = state.scene.mannequins.map((m) =>
        m.id === mannequinId
          ? {
              ...m,
              hipsOffset: [-m.hipsOffset[0], m.hipsOffset[1], m.hipsOffset[2]] as Vec3,
              joints: mirrorJointPose(m.joints),
            }
          : m,
      )
      return withHistory(state, { ...state.scene, mannequins }, true)
    }),

  applyHandPreset: (mannequinId, side, presetId) =>
    set((state) => {
      const mannequins = state.scene.mannequins.map((m) =>
        m.id === mannequinId
          ? { ...m, joints: applyHandPresetToPose(m.joints, side, presetId) }
          : m,
      )
      return withHistory(state, { ...state.scene, mannequins }, true)
    }),

  clearHandPose: (mannequinId, side) =>
    set((state) => {
      const mannequins = state.scene.mannequins.map((m) =>
        m.id === mannequinId ? { ...m, joints: resetHandPose(m.joints, side) } : m,
      )
      return withHistory(state, { ...state.scene, mannequins }, true)
    }),

  addProp: (kind) => {
    const state = get()
    const count = state.scene.props.filter((p) => p.kind === kind).length + 1
    const prop = createProp(kind, count)
    const nextScene: SceneDocument = {
      ...state.scene,
      props: [...state.scene.props, prop],
    }
    set({
      ...withHistory(state, nextScene, true),
      selection: { kind: 'prop', propId: prop.id },
      transformMode: 'translate',
    })
    return prop.id
  },

  duplicateProp: (id) => {
    const state = get()
    const src = state.scene.props.find((p) => p.id === id)
    if (!src) return null
    const copy: PropData = {
      ...src,
      id: createUid('prop'),
      name: `${src.name} コピー`,
      position: [src.position[0] + 0.3, src.position[1], src.position[2]],
      rotation: [...src.rotation] as Vec3,
      scale: [...src.scale] as Vec3,
      attachedTo: null,
    }
    const nextScene: SceneDocument = {
      ...state.scene,
      props: [...state.scene.props, copy],
    }
    set({
      ...withHistory(state, nextScene, true),
      selection: { kind: 'prop', propId: copy.id },
    })
    return copy.id
  },

  removeProp: (id) =>
    set((state) => {
      const props = state.scene.props.filter((p) => p.id !== id)
      const selCleared = state.selection?.kind === 'prop' && state.selection.propId === id
      return {
        ...withHistory(state, { ...state.scene, props }, true),
        selection: selCleared ? null : state.selection,
      }
    }),

  updateProp: (id, patch, commitHistory = true) =>
    set((state) => {
      const props = state.scene.props.map((p) => (p.id === id ? { ...p, ...patch } : p))
      return withHistory(state, { ...state.scene, props }, commitHistory)
    }),

  attachPropToHand: (propId, target, snapToGrip = true) =>
    set((state) => {
      const props = state.scene.props.map((p) => {
        if (p.id !== propId) return p
        if (!target) {
          return {
            ...p,
            attachedTo: null,
            position: [0.6, 0.9, 0.2] as Vec3,
            rotation: [0, 0, 0] as Vec3,
          }
        }
        return {
          ...p,
          attachedTo: target,
          ...(snapToGrip
            ? {
                position: [0, 0, 0] as Vec3,
                rotation: [0, 0, 0] as Vec3,
              }
            : {}),
        }
      })
      return withHistory(state, { ...state.scene, props }, true)
    }),

  updateCamera: (patch, triggerEngineSync = false) =>
    set((state) => ({
      scene: {
        ...state.scene,
        camera: { ...state.scene.camera, ...patch },
      },
      cameraSyncVersion: triggerEngineSync ? state.cameraSyncVersion + 1 : state.cameraSyncVersion,
    })),

  setCameraPresetView: (view) =>
    set((state) => {
      const isPortrait =
        typeof window !== 'undefined' && window.innerHeight > window.innerWidth
      const s = isPortrait ? 1.38 : 1
      const target: Vec3 = [0, 0.88, 0]
      let position: Vec3 = [1.85 * s, 0.88 + 0.47 * s, 3.85 * s]
      switch (view) {
        case 'front':
          position = [0, 0.95, 4.15 * s]
          break
        case 'back':
          position = [0, 0.95, -4.15 * s]
          break
        case 'left':
          position = [4.15 * s, 0.95, 0]
          break
        case 'right':
          position = [-4.15 * s, 0.95, 0]
          break
        case 'top':
          position = [0, 4.6 * s, 0.01]
          break
        case 'reset':
        default:
          position = [1.85 * s, 0.88 + 0.47 * s, 3.85 * s]
          break
      }
      return {
        scene: {
          ...state.scene,
          camera: { ...state.scene.camera, position, target },
        },
        cameraSyncVersion: state.cameraSyncVersion + 1,
      }
    }),

  updateLight: (patch, commitHistory = false) =>
    set((state) =>
      withHistory(
        state,
        { ...state.scene, light: { ...state.scene.light, ...patch } },
        commitHistory,
      ),
    ),

  resetScene: () => {
    const fresh = createDefaultScene()
    set((state) => ({
      ...withHistory(state, fresh, true),
      selection: fresh.mannequins[0]
        ? { kind: 'mannequin', mannequinId: fresh.mannequins[0].id }
        : null,
      cameraSyncVersion: state.cameraSyncVersion + 1,
      toastMessage: 'シーンを初期状態にリセットしました',
    }))
  },

  importSceneJson: (jsonText) => {
    try {
      const parsed = validateSceneDocument(JSON.parse(jsonText))
      if (!parsed) return false
      const state = get()
      set({
        ...withHistory(state, parsed, true),
        selection: parsed.mannequins[0]
          ? { kind: 'mannequin', mannequinId: parsed.mannequins[0].id }
          : null,
        cameraSyncVersion: state.cameraSyncVersion + 1,
        toastMessage: 'シーンJSONを読み込みました',
      })
      return true
    } catch {
      return false
    }
  },

  exportSceneJson: () => JSON.stringify(get().scene, null, 2),
}))

// Debounced localStorage persistence
let saveTimer: ReturnType<typeof setTimeout> | null = null
if (typeof window !== 'undefined' && window.localStorage) {
  useSceneStore.subscribe((state, prevState) => {
    if (state.scene === prevState.scene) return
    if (saveTimer) clearTimeout(saveTimer)
    saveTimer = setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.scene))
      } catch {
        // Ignore storage quota errors
      }
    }, 350)
  })
}
