import * as THREE from 'three'
import type { PropData, PropKind } from '../types/scene'

export interface PropVisual {
  propId: string
  kind: PropKind
  root: THREE.Group
  material: THREE.MeshStandardMaterial
  secondaryMaterial: THREE.MeshStandardMaterial
  meshes: THREE.Mesh[]
  dispose: () => void
}

function addPart(
  parent: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  pos: [number, number, number],
  propId: string,
  bucket: THREE.Mesh[],
  rot: [number, number, number] = [0, 0, 0],
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(pos[0], pos[1], pos[2])
  mesh.rotation.set(rot[0], rot[1], rot[2])
  mesh.castShadow = true
  mesh.receiveShadow = true
  mesh.userData = { entityType: 'prop', propId }
  parent.add(mesh)
  bucket.push(mesh)
  return mesh
}

export function buildPropVisual(data: PropData): PropVisual {
  const root = new THREE.Group()
  root.name = `prop_${data.id}`
  root.userData = { entityType: 'prop', propId: data.id }

  const baseColor = new THREE.Color(data.color)
  const material = new THREE.MeshStandardMaterial({
    color: baseColor,
    roughness: data.roughness,
    metalness: 0.08,
  })
  const secondaryMaterial = new THREE.MeshStandardMaterial({
    color: baseColor.clone().multiplyScalar(0.62),
    roughness: Math.min(1, data.roughness + 0.12),
    metalness: 0.14,
  })

  const meshes: THREE.Mesh[] = []

  switch (data.kind) {
    case 'box':
      addPart(root, new THREE.BoxGeometry(0.5, 0.5, 0.5), material, [0, 0, 0], data.id, meshes)
      break
    case 'sphere':
      addPart(root, new THREE.SphereGeometry(0.28, 24, 18), material, [0, 0, 0], data.id, meshes)
      break
    case 'cylinder':
      addPart(root, new THREE.CylinderGeometry(0.22, 0.22, 0.65, 24), material, [0, 0, 0], data.id, meshes)
      break
    case 'cone':
      addPart(root, new THREE.ConeGeometry(0.28, 0.65, 24), material, [0, 0, 0], data.id, meshes)
      break
    case 'plane':
      addPart(root, new THREE.BoxGeometry(1.0, 1.0, 0.03), material, [0, 0, 0], data.id, meshes)
      break
    case 'torus':
      addPart(root, new THREE.TorusGeometry(0.26, 0.08, 16, 32), material, [0, 0, 0], data.id, meshes)
      break
    case 'chair': {
      // Seat at y = 0.45m (matched to sitting mannequin)
      const seatY = 0.45
      addPart(root, new THREE.BoxGeometry(0.46, 0.045, 0.44), material, [0, seatY, 0], data.id, meshes)
      // Backrest
      addPart(root, new THREE.BoxGeometry(0.46, 0.46, 0.045), material, [0, seatY + 0.25, -0.2], data.id, meshes)
      // 4 legs
      for (const lx of [-0.19, 0.19]) {
        for (const lz of [-0.18, 0.18]) {
          addPart(root, new THREE.BoxGeometry(0.04, seatY, 0.04), secondaryMaterial, [lx, seatY / 2, lz], data.id, meshes)
        }
      }
      break
    }
    case 'table': {
      const topY = 0.72
      addPart(root, new THREE.BoxGeometry(1.2, 0.05, 0.7), material, [0, topY, 0], data.id, meshes)
      for (const lx of [-0.54, 0.54]) {
        for (const lz of [-0.29, 0.29]) {
          addPart(root, new THREE.BoxGeometry(0.05, topY, 0.05), secondaryMaterial, [lx, topY / 2, lz], data.id, meshes)
        }
      }
      break
    }
    case 'stairs': {
      const steps = 5
      const stepH = 0.18
      const stepD = 0.28
      const width = 1.1
      for (let i = 0; i < steps; i++) {
        const totalH = stepH * (i + 1)
        const z = -i * stepD
        addPart(root, new THREE.BoxGeometry(width, totalH, stepD), material, [0, totalH / 2, z], data.id, meshes)
      }
      break
    }
    case 'wall':
      addPart(root, new THREE.BoxGeometry(2.6, 2.4, 0.14), material, [0, 1.2, 0], data.id, meshes)
      break
    case 'pillar':
      addPart(root, new THREE.CylinderGeometry(0.18, 0.18, 2.3, 20), material, [0, 1.15, 0], data.id, meshes)
      addPart(root, new THREE.BoxGeometry(0.46, 0.12, 0.46), secondaryMaterial, [0, 0.06, 0], data.id, meshes)
      addPart(root, new THREE.BoxGeometry(0.46, 0.12, 0.46), secondaryMaterial, [0, 2.26, 0], data.id, meshes)
      break
    case 'sword': {
      // Origin (0,0,0) at grip center; blade extends along +Z so when held in neutral hanging hand it points forward!
      addPart(
        root,
        new THREE.CylinderGeometry(0.016, 0.018, 0.2, 12),
        secondaryMaterial,
        [0, 0, -0.02],
        data.id,
        meshes,
        [Math.PI / 2, 0, 0],
      )
      // Pommel
      addPart(root, new THREE.SphereGeometry(0.026, 12, 10), secondaryMaterial, [0, 0, -0.13], data.id, meshes)
      // Crossguard
      addPart(root, new THREE.BoxGeometry(0.028, 0.2, 0.025), secondaryMaterial, [0, 0, 0.09], data.id, meshes)
      // Blade
      addPart(root, new THREE.BoxGeometry(0.012, 0.052, 0.78), material, [0, 0, 0.49], data.id, meshes)
      // Tip
      addPart(
        root,
        new THREE.ConeGeometry(0.028, 0.12, 4),
        material,
        [0, 0, 0.94],
        data.id,
        meshes,
        [Math.PI / 2, Math.PI / 4, 0],
      )
      break
    }
    case 'staff': {
      // Origin at grip center, extends along Z
      addPart(
        root,
        new THREE.CylinderGeometry(0.018, 0.018, 1.65, 14),
        material,
        [0, 0, 0.2],
        data.id,
        meshes,
        [Math.PI / 2, 0, 0],
      )
      addPart(
        root,
        new THREE.CylinderGeometry(0.024, 0.024, 0.08, 14),
        secondaryMaterial,
        [0, 0, 1.02],
        data.id,
        meshes,
        [Math.PI / 2, 0, 0],
      )
      addPart(
        root,
        new THREE.CylinderGeometry(0.024, 0.024, 0.08, 14),
        secondaryMaterial,
        [0, 0, -0.62],
        data.id,
        meshes,
        [Math.PI / 2, 0, 0],
      )
      break
    }
    case 'phone': {
      // Slim smartphone centered in palm
      addPart(root, new THREE.BoxGeometry(0.01, 0.145, 0.072), secondaryMaterial, [0, 0, 0], data.id, meshes)
      addPart(root, new THREE.BoxGeometry(0.004, 0.13, 0.064), material, [0.005, 0, 0], data.id, meshes)
      break
    }
    case 'cup': {
      // Coffee mug centered near handle/body grip
      addPart(root, new THREE.CylinderGeometry(0.042, 0.036, 0.095, 18), material, [0, 0, 0.04], data.id, meshes)
      addPart(
        root,
        new THREE.TorusGeometry(0.024, 0.007, 10, 18),
        secondaryMaterial,
        [0, 0, -0.008],
        data.id,
        meshes,
        [0, Math.PI / 2, 0],
      )
      break
    }
  }

  const visual: PropVisual = {
    propId: data.id,
    kind: data.kind,
    root,
    material,
    secondaryMaterial,
    meshes,
    dispose: () => {
      for (const m of meshes) {
        m.geometry.dispose()
      }
      material.dispose()
      secondaryMaterial.dispose()
    },
  }

  applyPropStateToVisual(visual, data)
  return visual
}

const DEG2RAD = Math.PI / 180

export function applyPropStateToVisual(visual: PropVisual, data: PropData): void {
  visual.root.visible = data.visible
  visual.root.position.set(data.position[0], data.position[1], data.position[2])
  visual.root.rotation.order = 'XYZ'
  visual.root.rotation.set(
    data.rotation[0] * DEG2RAD,
    data.rotation[1] * DEG2RAD,
    data.rotation[2] * DEG2RAD,
  )
  visual.root.scale.set(data.scale[0], data.scale[1], data.scale[2])

  const baseColor = new THREE.Color(data.color)
  visual.material.color.copy(baseColor)
  visual.material.roughness = data.roughness
  visual.secondaryMaterial.color.copy(baseColor).multiplyScalar(0.62)
  visual.secondaryMaterial.roughness = Math.min(1, data.roughness + 0.12)
}
