import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js'
import { focalLengthToVerticalFov } from '../data/presets'
import { useSceneStore } from '../store/useSceneStore'
import type {
  IKHandleId,
  JointId,
  SceneDocument,
  SelectionTarget,
  TransformMode,
  Vec3,
} from '../types/scene'
import { renderCroppedPngDataUrl, triggerPngDownload } from './exporter'
import { solveLimbIKForRig } from './ik'
import {
  applyMannequinStateToRig,
  buildMannequinRig,
  type MannequinRig,
} from './mannequin'
import {
  applyPropStateToVisual,
  buildPropVisual,
  type PropVisual,
} from './props'

const RAD2DEG = 180 / Math.PI
const DEG2RAD = Math.PI / 180

export class ViewportEngine {
  private container: HTMLElement
  private renderer: THREE.WebGLRenderer
  private scene: THREE.Scene
  private camera: THREE.PerspectiveCamera
  private orbit: OrbitControls
  private transform: TransformControls
  private transformHelper: THREE.Object3D

  private sunLight: THREE.DirectionalLight
  private hemiLight: THREE.HemisphereLight
  private rimLight: THREE.DirectionalLight
  private gridHelper: THREE.GridHelper
  private shadowPlane: THREE.Mesh

  private mannequins = new Map<string, MannequinRig>()
  private props = new Map<string, PropVisual>()
  private raycaster = new THREE.Raycaster()
  private pointerDownPos = new THREE.Vector2()
  private isDraggingGizmo = false
  private dragStartSnapshot: SceneDocument | null = null
  private dragStartMannequinScale = 1
  private lastCameraSyncVersion = -1
  private highlightedMeshes: THREE.Mesh[] = []

  private rafId = 0
  private resizeObserver: ResizeObserver
  private unsubscribeStore: () => void

  constructor(container: HTMLElement) {
    this.container = container

    const width = Math.max(1, container.clientWidth)
    const height = Math.max(1, container.clientHeight)

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.setSize(width, height)
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05
    this.renderer.domElement.style.touchAction = 'none'
    container.appendChild(this.renderer.domElement)

    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color('#1b1d23')

    const initialCam = useSceneStore.getState().scene.camera
    this.camera = new THREE.PerspectiveCamera(
      focalLengthToVerticalFov(initialCam.focalLengthMm),
      width / height,
      0.05,
      100,
    )
    this.camera.position.set(...initialCam.position)

    this.orbit = new OrbitControls(this.camera, this.renderer.domElement)
    this.orbit.enableDamping = true
    this.orbit.dampingFactor = 0.08
    this.orbit.minDistance = 0.45
    this.orbit.maxDistance = 18
    this.orbit.target.set(...initialCam.target)
    this.orbit.update()

    this.orbit.addEventListener('end', () => {
      if (this.isDraggingGizmo) return
      const p = this.camera.position
      const t = this.orbit.target
      useSceneStore.getState().updateCamera(
        {
          position: [round3(p.x), round3(p.y), round3(p.z)],
          target: [round3(t.x), round3(t.y), round3(t.z)],
        },
        false,
      )
    })

    // Lights
    this.hemiLight = new THREE.HemisphereLight(0xeef4ff, 0x2b2e38, 0.72)
    this.scene.add(this.hemiLight)

    this.sunLight = new THREE.DirectionalLight(0xfff8ef, 1.8)
    this.sunLight.castShadow = true
    this.sunLight.shadow.mapSize.set(2048, 2048)
    this.sunLight.shadow.camera.near = 0.5
    this.sunLight.shadow.camera.far = 25
    const d = 4.5
    this.sunLight.shadow.camera.left = -d
    this.sunLight.shadow.camera.right = d
    this.sunLight.shadow.camera.top = d
    this.sunLight.shadow.camera.bottom = -d
    this.sunLight.shadow.bias = -0.0005
    this.scene.add(this.sunLight)

    // Subtle cool rim/fill light for readable 3D silhouette separation
    this.rimLight = new THREE.DirectionalLight(0x9ec5ff, 0.42)
    this.rimLight.position.set(-4, 3, -5)
    this.scene.add(this.rimLight)

    // Ground shadow catcher + Grid
    this.shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 30),
      new THREE.ShadowMaterial({ opacity: 0.34 }),
    )
    this.shadowPlane.rotation.x = -Math.PI / 2
    this.shadowPlane.receiveShadow = true
    this.scene.add(this.shadowPlane)

    this.gridHelper = new THREE.GridHelper(12, 24, 0x3b4150, 0x282c36)
    this.gridHelper.position.y = 0.001
    this.scene.add(this.gridHelper)

    // TransformControls
    this.transform = new TransformControls(this.camera, this.renderer.domElement)
    this.transform.setSize(width < 640 ? 0.95 : 0.75)
    this.transformHelper = this.transform.getHelper()
    this.scene.add(this.transformHelper)

    this.transform.addEventListener('dragging-changed', (event) => {
      const dragging = Boolean(event.value)
      this.isDraggingGizmo = dragging
      this.orbit.enabled = !dragging
      if (dragging) {
        const state = useSceneStore.getState()
        this.dragStartSnapshot = JSON.parse(JSON.stringify(state.scene)) as SceneDocument
        if (this.transform.object) {
          this.dragStartMannequinScale = this.transform.object.scale.y || 1
        }
      } else if (this.dragStartSnapshot) {
        useSceneStore.getState().pushHistorySnapshot(this.dragStartSnapshot)
        this.dragStartSnapshot = null
      }
    })

    this.transform.addEventListener('objectChange', () => {
      this.handleGizmoChange()
    })

    // Pointer picking
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown)
    this.renderer.domElement.addEventListener('pointerup', this.onPointerUp)

    // Resize observer
    this.resizeObserver = new ResizeObserver(() => this.handleResize())
    this.resizeObserver.observe(this.container)

    // Subscribe to Zustand store
    this.syncFromStore()
    this.unsubscribeStore = useSceneStore.subscribe(() => {
      this.syncFromStore()
    })

    this.animate()
  }

  private handleResize(): void {
    const width = Math.max(1, this.container.clientWidth)
    const height = Math.max(1, this.container.clientHeight)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(width, height)
    this.transform.setSize(width < 640 ? 0.95 : 0.75)
  }

  private syncFromStore(): void {
    const state = useSceneStore.getState()
    const { scene: doc, selection, transformMode, cameraSyncVersion } = state

    // 1. Sync Camera focal length & optional camera preset/reset sync
    const targetFov = focalLengthToVerticalFov(doc.camera.focalLengthMm)
    if (Math.abs(this.camera.fov - targetFov) > 0.01) {
      this.camera.fov = targetFov
      this.camera.updateProjectionMatrix()
    }
    if (cameraSyncVersion !== this.lastCameraSyncVersion) {
      this.lastCameraSyncVersion = cameraSyncVersion
      this.camera.position.set(...doc.camera.position)
      this.orbit.target.set(...doc.camera.target)
      this.orbit.update()
    }

    // 2. Sync Lighting & environment
    const az = doc.light.sunAzimuth * DEG2RAD
    const el = doc.light.sunElevation * DEG2RAD
    const sunDist = 8
    this.sunLight.position.set(
      sunDist * Math.cos(el) * Math.sin(az),
      sunDist * Math.sin(el),
      sunDist * Math.cos(el) * Math.cos(az),
    )
    this.sunLight.intensity = doc.light.sunIntensity
    this.sunLight.castShadow = doc.light.shadowsEnabled
    this.shadowPlane.visible = doc.light.shadowsEnabled
    this.gridHelper.visible = doc.light.showGrid
    this.scene.background = new THREE.Color(doc.light.backgroundColor)

    // 3. Sync Mannequins
    const activeMannequinIds = new Set(doc.mannequins.map((m) => m.id))
    for (const [id, rig] of this.mannequins.entries()) {
      if (!activeMannequinIds.has(id)) {
        this.detachGizmoIfInside(rig.root)
        this.scene.remove(rig.root)
        for (const h of Object.values(rig.ikHandles)) {
          this.detachGizmoIfInside(h)
          this.scene.remove(h)
        }
        rig.dispose()
        this.mannequins.delete(id)
      }
    }

    for (const mData of doc.mannequins) {
      let rig = this.mannequins.get(mData.id)
      const needsRebuild =
        !rig ||
        rig.bodyType !== mData.bodyType ||
        Math.abs(rig.headScale - mData.headScale) > 1e-4 ||
        Math.abs(rig.bodyWidthScale - (mData.bodyWidthScale ?? 1)) > 1e-4 ||
        Math.abs(rig.armLengthScale - (mData.armLengthScale ?? 1)) > 1e-4 ||
        Math.abs(rig.legLengthScale - (mData.legLengthScale ?? 1)) > 1e-4 ||
        Math.abs(rig.handScale - (mData.handScale ?? 1)) > 1e-4

      if (needsRebuild) {
        if (rig) {
          this.detachGizmoIfInside(rig.root)
          this.scene.remove(rig.root)
          for (const h of Object.values(rig.ikHandles)) {
            this.detachGizmoIfInside(h)
            this.scene.remove(h)
          }
          rig.dispose()
        }
        rig = buildMannequinRig(mData)
        this.scene.add(rig.root)
        for (const h of Object.values(rig.ikHandles)) {
          this.scene.add(h)
        }
        this.mannequins.set(mData.id, rig)
      } else if (rig) {
        applyMannequinStateToRig(rig, mData)
      }

      // Sync IK handles world positions (unless user is currently dragging that IK handle)
      if (rig) {
        const showIk = mData.visible && (mData.ikEnabled || transformMode === 'ik')
        const handlePairs: Array<[IKHandleId, JointId]> = [
          ['leftHand', 'leftHand'],
          ['rightHand', 'rightHand'],
          ['leftFoot', 'leftFoot'],
          ['rightFoot', 'rightFoot'],
        ]
        for (const [hid, jid] of handlePairs) {
          const handleMesh = rig.ikHandles[hid]
          handleMesh.visible = showIk
          const isBeingDragged =
            this.isDraggingGizmo &&
            selection?.kind === 'ik' &&
            selection.mannequinId === mData.id &&
            selection.handleId === hid
          if (!isBeingDragged) {
            const wp = new THREE.Vector3()
            rig.joints[jid].getWorldPosition(wp)
            handleMesh.position.copy(wp)
          }
        }
      }
    }

    // 4. Sync Props (including parent-to-hand socket attachment)
    const activePropIds = new Set(doc.props.map((p) => p.id))
    for (const [id, vis] of this.props.entries()) {
      if (!activePropIds.has(id)) {
        this.detachGizmoIfInside(vis.root)
        vis.root.parent?.remove(vis.root)
        vis.dispose()
        this.props.delete(id)
      }
    }

    for (const pData of doc.props) {
      let vis = this.props.get(pData.id)
      if (!vis || vis.kind !== pData.kind) {
        if (vis) {
          this.detachGizmoIfInside(vis.root)
          vis.root.parent?.remove(vis.root)
          vis.dispose()
        }
        vis = buildPropVisual(pData)
        this.props.set(pData.id, vis)
      } else {
        applyPropStateToVisual(vis, pData)
      }

      // Determine desired parent (world scene or mannequin hand socket)
      let desiredParent: THREE.Object3D = this.scene
      if (pData.attachedTo) {
        const rig = this.mannequins.get(pData.attachedTo.mannequinId)
        if (rig) {
          desiredParent = rig.handSockets[pData.attachedTo.socket]
        }
      }
      if (vis.root.parent !== desiredParent) {
        vis.root.parent?.remove(vis.root)
        desiredParent.add(vis.root)
      }
    }

    // 5. Sync Gizmo Attachment & Selection Highlight
    this.syncGizmoAndHighlight(selection, transformMode)
  }

  private detachGizmoIfInside(obj: THREE.Object3D): void {
    const attached = this.transform.object
    if (!attached) return
    let cur: THREE.Object3D | null = attached
    while (cur) {
      if (cur === obj) {
        this.transform.detach()
        return
      }
      cur = cur.parent
    }
  }

  private clearHighlight(): void {
    for (const mesh of this.highlightedMeshes) {
      const mat = mesh.material
      if (mat instanceof THREE.MeshStandardMaterial) {
        mat.emissive.setHex(0x000000)
        mat.emissiveIntensity = 0
      }
    }
    this.highlightedMeshes = []
  }

  private syncGizmoAndHighlight(selection: SelectionTarget, mode: TransformMode): void {
    this.clearHighlight()

    if (!selection) {
      this.transform.detach()
      return
    }

    if (selection.kind === 'ik') {
      const rig = this.mannequins.get(selection.mannequinId)
      if (!rig) {
        this.transform.detach()
        return
      }
      const handle = rig.ikHandles[selection.handleId]
      handle.visible = true
      this.transform.setMode('translate')
      this.transform.setSpace('world')
      if (this.transform.object !== handle) {
        this.transform.attach(handle)
      }
      return
    }

    if (selection.kind === 'joint') {
      const rig = this.mannequins.get(selection.mannequinId)
      if (!rig) {
        this.transform.detach()
        return
      }
      if (mode === 'select' || mode === 'ik') {
        this.transform.detach()
      } else if (mode === 'scale') {
        // In Scale mode, attach scale gizmo directly to the mannequin root for intuitive resizing
        this.transform.setMode('scale')
        this.transform.setSpace('local')
        if (this.transform.object !== rig.root) {
          this.transform.attach(rig.root)
        }
      } else {
        const joint = rig.joints[selection.jointId]
        // Joints rotate cleanly in local space; hips also supports translate when mode === 'translate'
        const effectiveMode =
          mode === 'translate' && selection.jointId === 'hips' ? 'translate' : 'rotate'
        this.transform.setMode(effectiveMode)
        this.transform.setSpace('local')
        if (this.transform.object !== joint) {
          this.transform.attach(joint)
        }
      }
      return
    }

    if (selection.kind === 'mannequin') {
      const rig = this.mannequins.get(selection.mannequinId)
      if (!rig) {
        this.transform.detach()
        return
      }
      if (mode === 'select' || mode === 'ik') {
        this.transform.detach()
      } else {
        this.transform.setMode(mode)
        this.transform.setSpace(mode === 'translate' ? 'world' : 'local')
        if (this.transform.object !== rig.root) {
          this.transform.attach(rig.root)
        }
      }
      return
    }

    if (selection.kind === 'prop') {
      const vis = this.props.get(selection.propId)
      if (!vis) {
        this.transform.detach()
        return
      }
      // Subtle selection highlight on prop
      vis.material.emissive.setHex(0x14384c)
      vis.material.emissiveIntensity = 0.45
      this.highlightedMeshes.push(...vis.meshes)

      if (mode === 'select' || mode === 'ik') {
        this.transform.detach()
      } else {
        this.transform.setMode(mode)
        this.transform.setSpace(mode === 'translate' ? 'world' : 'local')
        if (this.transform.object !== vis.root) {
          this.transform.attach(vis.root)
        }
      }
    }
  }

  private handleGizmoChange(): void {
    if (!this.isDraggingGizmo) return
    const store = useSceneStore.getState()
    const sel = store.selection
    const obj = this.transform.object
    if (!sel || !obj) return

    if (sel.kind === 'ik') {
      const rig = this.mannequins.get(sel.mannequinId)
      if (!rig) return
      const solved = solveLimbIKForRig(rig, sel.handleId, obj.position.clone())
      store.setMultipleJointRotations(sel.mannequinId, solved, false)
      return
    }

    // Uniformly resize mannequin when using the 3D Scale gizmo (prevents child joint shearing)
    if (
      this.transform.mode === 'scale' &&
      (sel.kind === 'mannequin' || sel.kind === 'joint')
    ) {
      const base = this.dragStartMannequinScale || 1
      const candidates = [obj.scale.x, obj.scale.y, obj.scale.z]
      let dominant = obj.scale.y
      let maxDelta = -1
      for (const c of candidates) {
        const d = Math.abs(c - base)
        if (d > maxDelta) {
          maxDelta = d
          dominant = c
        }
      }
      const nextScale = Math.max(0.25, Math.min(3, round3(dominant)))
      obj.scale.setScalar(nextScale)
      store.updateMannequin(sel.mannequinId, { heightScale: nextScale }, false)
      return
    }

    if (sel.kind === 'joint') {
      const rig = this.mannequins.get(sel.mannequinId)
      if (!rig) return
      if (sel.jointId === 'hips' && this.transform.mode === 'translate') {
        const offset: Vec3 = [
          round3(obj.position.x),
          round3(obj.position.y - rig.proportions.pelvisY),
          round3(obj.position.z),
        ]
        store.updateMannequin(sel.mannequinId, { hipsOffset: offset }, false)
      } else {
        const rot: Vec3 = [
          round1(obj.rotation.x * RAD2DEG),
          round1(obj.rotation.y * RAD2DEG),
          round1(obj.rotation.z * RAD2DEG),
        ]
        store.setJointRotation(sel.mannequinId, sel.jointId, rot, false)
      }
      return
    }

    if (sel.kind === 'mannequin') {
      store.updateMannequin(
        sel.mannequinId,
        {
          position: [round3(obj.position.x), round3(obj.position.y), round3(obj.position.z)],
          rotation: [
            round1(obj.rotation.x * RAD2DEG),
            round1(obj.rotation.y * RAD2DEG),
            round1(obj.rotation.z * RAD2DEG),
          ],
        },
        false,
      )
      return
    }

    if (sel.kind === 'prop') {
      store.updateProp(
        sel.propId,
        {
          position: [round3(obj.position.x), round3(obj.position.y), round3(obj.position.z)],
          rotation: [
            round1(obj.rotation.x * RAD2DEG),
            round1(obj.rotation.y * RAD2DEG),
            round1(obj.rotation.z * RAD2DEG),
          ],
          scale: [
            Math.max(0.05, round3(obj.scale.x)),
            Math.max(0.05, round3(obj.scale.y)),
            Math.max(0.05, round3(obj.scale.z)),
          ],
        },
        false,
      )
    }
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (e.button !== 0) return
    this.pointerDownPos.set(e.clientX, e.clientY)
  }

  private onPointerUp = (e: PointerEvent): void => {
    if (e.button !== 0) return
    if (this.isDraggingGizmo) return
    const dist = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y,
    )
    if (dist > 5) return // User orbited camera instead of clicking

    const rect = this.renderer.domElement.getBoundingClientRect()
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    )
    this.raycaster.setFromCamera(ndc, this.camera)

    // 1. Check visible IK handles first (highest priority when IK is active)
    const visibleIkHandles: THREE.Object3D[] = []
    for (const rig of this.mannequins.values()) {
      for (const h of Object.values(rig.ikHandles)) {
        if (h.visible) visibleIkHandles.push(h)
      }
    }
    const ikHits = this.raycaster.intersectObjects(visibleIkHandles, false)
    if (ikHits.length > 0) {
      const ud = ikHits[0].object.userData as { mannequinId: string; handleId: IKHandleId }
      useSceneStore.getState().setSelection({
        kind: 'ik',
        mannequinId: ud.mannequinId,
        handleId: ud.handleId,
      })
      return
    }

    // 2. Check Mannequin joints & Props
    const pickTargets: THREE.Object3D[] = []
    for (const rig of this.mannequins.values()) {
      if (rig.root.visible) pickTargets.push(...rig.selectableMeshes)
    }
    for (const vis of this.props.values()) {
      if (vis.root.visible) pickTargets.push(...vis.meshes)
    }

    const hits = this.raycaster.intersectObjects(pickTargets, false)
    if (hits.length === 0) {
      useSceneStore.getState().setSelection(null)
      return
    }

    const hitData = hits[0].object.userData as {
      entityType: 'joint' | 'prop'
      mannequinId?: string
      jointId?: JointId
      propId?: string
    }

    const store = useSceneStore.getState()
    if (hitData.entityType === 'prop' && hitData.propId) {
      store.setSelection({ kind: 'prop', propId: hitData.propId })
      if (store.transformMode === 'ik') store.setTransformMode('translate')
    } else if (hitData.entityType === 'joint' && hitData.mannequinId && hitData.jointId) {
      // Shift+Click or Scale mode selects whole mannequin root; normal click selects clicked joint
      if (e.shiftKey || store.transformMode === 'scale') {
        store.setSelection({ kind: 'mannequin', mannequinId: hitData.mannequinId })
      } else {
        store.setSelection({
          kind: 'joint',
          mannequinId: hitData.mannequinId,
          jointId: hitData.jointId,
        })
        if (store.transformMode === 'select') {
          store.setTransformMode('rotate')
        }
      }
    }
  }

  public exportPng(): void {
    const state = useSceneStore.getState()
    const viewW = this.container.clientWidth
    const viewH = this.container.clientHeight

    const hideObjects: THREE.Object3D[] = [this.gridHelper, this.transformHelper]
    for (const rig of this.mannequins.values()) {
      for (const h of Object.values(rig.ikHandles)) {
        hideObjects.push(h)
      }
    }

    const dataUrl = renderCroppedPngDataUrl({
      renderer: this.renderer,
      scene: this.scene,
      camera: this.camera,
      viewW,
      viewH,
      aspectRatio: state.scene.camera.aspectRatio,
      exportSettings: state.exportSettings,
      backgroundColor: state.scene.light.backgroundColor,
      hideObjects,
      beforeRender: () => this.clearHighlight(),
      afterRender: () => this.syncGizmoAndHighlight(state.selection, state.transformMode),
    })

    triggerPngDownload(dataUrl)
    useSceneStore.getState().showToast('PNG画像を書き出しました')
  }

  private animate = (): void => {
    this.rafId = requestAnimationFrame(this.animate)
    this.orbit.update()
    this.renderer.render(this.scene, this.camera)
  }

  public dispose(): void {
    cancelAnimationFrame(this.rafId)
    this.unsubscribeStore()
    this.resizeObserver.disconnect()
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown)
    this.renderer.domElement.removeEventListener('pointerup', this.onPointerUp)
    this.orbit.dispose()
    this.transform.dispose()
    for (const rig of this.mannequins.values()) rig.dispose()
    for (const vis of this.props.values()) vis.dispose()
    this.renderer.dispose()
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement)
    }
  }
}

function round1(v: number): number {
  return Math.round(v * 10) / 10
}

function round3(v: number): number {
  return Math.round(v * 1000) / 1000
}
