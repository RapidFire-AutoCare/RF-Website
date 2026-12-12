import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js'
import { STLLoader } from 'three/addons/loaders/STLLoader.js'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { SERVICE_STAGE, type StageModel } from '../content/serviceStage'
import { boot } from '../lib/bootProgress'
import { GLASS_TRAVEL, glassPass, linePresence, stageLines } from '../lib/stageScroll'
import { LOGO_HOVER_Y } from './platform'

const METAL = new THREE.MeshLambertMaterial({
  color: '#d5d8de',
  emissive: '#ff4500',
  emissiveIntensity: 0.06,
})

const glassTextureRoot = `${import.meta.env.BASE_URL}brand/models/windshield/textures/`

function glassMap(file: string, color = false) {
  const texture = new THREE.TextureLoader().load(`${glassTextureRoot}${file}`)
  texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace
  // 3ds Max writes OBJ UVs from the top, so the maps stay unflipped.
  texture.flipY = true
  texture.wrapS = THREE.ClampToEdgeWrapping
  texture.wrapT = THREE.ClampToEdgeWrapping
  return texture
}

let sharedGlass: THREE.MeshPhysicalMaterial | null = null

function glassPaneMaterial() {
  if (sharedGlass) return sharedGlass
  // The base-color atlas is a mint mask with two stacked panes. Using it as
  // albedo paints that atlas onto the glass. Roughness, normal, and refraction
  // carry the surface; the color stays a smoked gray like the reference.
  const mat = new THREE.MeshPhysicalMaterial({
    color: '#d5dee4',
    transmissionMap: glassMap('Glas_Front_Refraction.png'),
    metalness: 0,
    roughness: 0.04,
    transmission: 0.94,
    thickness: 0.12,
    ior: 1.5,
    attenuationColor: new THREE.Color('#c5d0d6'),
    attenuationDistance: 2.5,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
    side: THREE.DoubleSide,
    envMapIntensity: 0,
    clearcoat: 0,
    specularIntensity: 0,
    reflectivity: 0,
  })
  mat.userData.baseOpacity = 0.35
  mat.userData.glass = true
  sharedGlass = mat
  return mat
}

/** The glass mesh is a closed shell. Keeping both sides stacks two panes. */
function keepOutwardShell(geometry: THREE.BufferGeometry) {
  const src = geometry.index ? geometry.toNonIndexed() : geometry
  const pos = src.getAttribute('position')
  const uv = src.getAttribute('uv')
  const kept: number[] = []
  for (let i = 0; i + 2 < pos.count; i += 3) {
    const ax = pos.getX(i)
    const ay = pos.getY(i)
    const bx = pos.getX(i + 1)
    const by = pos.getY(i + 1)
    const cx = pos.getX(i + 2)
    const cy = pos.getY(i + 2)
    const nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
    if (nz > 0) kept.push(i, i + 1, i + 2)
  }
  const count = kept.length
  const positions = new Float32Array(count * 3)
  const uvs = uv ? new Float32Array(count * 2) : null
  for (let n = 0; n < count; n++) {
    const i = kept[n]
    positions[n * 3] = pos.getX(i)
    positions[n * 3 + 1] = pos.getY(i)
    positions[n * 3 + 2] = pos.getZ(i)
    if (uvs && uv) {
      uvs[n * 2] = uv.getX(i)
      uvs[n * 2 + 1] = uv.getY(i)
    }
  }
  const next = new THREE.BufferGeometry()
  next.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  if (uvs) next.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  if (src !== geometry) src.dispose()
  // Weld the split triangles so the pane shades as one surface, not facets.
  const smooth = mergeVertices(next, 1e-3)
  next.dispose()
  smooth.computeVertexNormals()
  return smooth
}

function blackLayerMaterial() {
  const mat = new THREE.MeshLambertMaterial({
    color: '#14161a',
    transparent: true,
    opacity: 1,
    side: THREE.DoubleSide,
  })
  mat.userData.baseOpacity = 1
  return mat
}

function mirrorBracketMaterial() {
  const mat = new THREE.MeshStandardMaterial({
    color: '#d7dee6',
    metalness: 0.72,
    roughness: 0.32,
    envMapIntensity: 0,
  })
  mat.userData.baseOpacity = 1
  return mat
}

function cameraBracketMaterial() {
  const mat = new THREE.MeshStandardMaterial({
    color: '#14161a',
    metalness: 0.4,
    roughness: 0.48,
    envMapIntensity: 0,
  })
  mat.userData.baseOpacity = 1
  return mat
}

/** The windshield file stores both brackets in one mesh. They sit apart on X. */
function splitBrackets(geometry: THREE.BufferGeometry) {
  const src = geometry.index ? geometry.toNonIndexed() : geometry
  const pos = src.getAttribute('position')
  const tris = Math.floor(pos.count / 3)
  const cx = new Float32Array(tris)
  for (let t = 0; t < tris; t++) {
    const i = t * 3
    cx[t] = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3
  }
  const order = Array.from({ length: tris }, (_, i) => i).sort((a, b) => cx[a] - cx[b])
  let gap = 0
  let gapAt = 1
  for (let i = 1; i < order.length; i++) {
    const d = cx[order[i]] - cx[order[i - 1]]
    if (d > gap) {
      gap = d
      gapAt = i
    }
  }
  const build = (ids: number[]) => {
    const positions = new Float32Array(ids.length * 9)
    let w = 0
    for (const t of ids) {
      const i = t * 3
      for (let k = 0; k < 3; k++) {
        positions[w++] = pos.getX(i + k)
        positions[w++] = pos.getY(i + k)
        positions[w++] = pos.getZ(i + k)
      }
    }
    const next = new THREE.BufferGeometry()
    next.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    next.computeVertexNormals()
    return next
  }
  const left = build(order.slice(0, gapAt))
  const right = build(order.slice(gapAt))
  if (src !== geometry) src.dispose()
  // The larger cluster is the camera mount. The smaller one is the mirror bracket.
  const camera = order.slice(0, gapAt).length >= order.length / 2 ? left : right
  const mirror = camera === left ? right : left
  return { mirror, camera }
}

const BODY = ['#e6e7ea', '#ff6a1a', '#8d939c', '#f2f3f5', '#2a2d33']

function metalFinish(finish: 'steel' | 'iron' | 'aluminum' | 'gasket' | 'housing') {
  const tone = {
    aluminum: { color: '#d7dee6', metalness: 0.72, roughness: 0.32 },
    steel: { color: '#b4bdc6', metalness: 0.8, roughness: 0.28 },
    iron: { color: '#7d868e', metalness: 0.48, roughness: 0.46 },
    gasket: { color: '#5e666e', metalness: 0.12, roughness: 0.74 },
    housing: { color: '#ffffff', metalness: 0.66, roughness: 0.34 },
  }[finish]
  // No environment map. The key light alone picks out fins, bores, and parting lines.
  return new THREE.MeshStandardMaterial({
    color: tone.color,
    metalness: tone.metalness,
    roughness: tone.roughness,
    envMapIntensity: 0,
  })
}

/** The turbo is one shell. Mark the wheel ends so the impeller reads apart from the housing. */
function accentTurboWheels(geometry: THREE.BufferGeometry) {
  geometry.computeBoundingBox()
  const box = geometry.boundingBox
  if (!box) return
  const span = box.max.y - box.min.y || 1
  const pos = geometry.getAttribute('position')
  const colors = new Float32Array(pos.count * 3)
  const housing = new THREE.Color('#6f777f')
  const compressor = new THREE.Color('#f4f7fa')
  const turbine = new THREE.Color('#c5ced6')
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getY(i) - box.min.y) / span
    const color = t > 0.74 ? compressor : t < 0.18 ? turbine : housing
    colors[i * 3] = color.r
    colors[i * 3 + 1] = color.g
    colors[i * 3 + 2] = color.b
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
}

function partMaterial(
  line: number,
  index: number,
  finish?: 'lens' | 'steel' | 'iron' | 'aluminum' | 'gasket' | 'housing' | 'paint' | 'pearl',
  color?: string,
) {
  const mat =
    finish === 'pearl'
      ? new THREE.MeshStandardMaterial({
          color: color ?? '#f6f3ee',
          metalness: 0.18,
          roughness: 0.22,
          envMapIntensity: 0,
        })
      : finish === 'paint'
      ? new THREE.MeshStandardMaterial({
          color: color ?? '#ff6a1a',
          metalness: 0.62,
          roughness: 0.34,
          envMapIntensity: 0,
        })
      : finish === 'lens'
      ? new THREE.MeshPhysicalMaterial({
          color: '#f3f6f8',
          metalness: 0.04,
          roughness: 0.08,
          transmission: 0.45,
          thickness: 0.2,
          clearcoat: 0,
          clearcoatRoughness: 1,
          envMapIntensity: 0,
          specularIntensity: 0,
        })
      : finish === 'steel' ||
          finish === 'iron' ||
          finish === 'aluminum' ||
          finish === 'gasket' ||
          finish === 'housing'
        ? metalFinish(finish)
        : line === 2
          ? new THREE.MeshStandardMaterial({
              color: color ?? BODY[index % BODY.length],
              metalness: 0.22,
              roughness: 0.42,
              envMapIntensity: 0,
            })
          : METAL.clone()
  if (line === 0 && !finish) mat.color.offsetHSL(0, 0, (index % 3) * 0.03 - 0.03)
  mat.transparent = true
  mat.opacity = 0
  mat.depthWrite = false
  return mat
}

function centerOnly(geometry: THREE.BufferGeometry) {
  geometry.center()
  geometry.computeBoundingBox()
  const size = geometry.boundingBox?.getSize(new THREE.Vector3()) ?? new THREE.Vector3(1, 1, 1)
  return Math.max(size.x, size.y, size.z, 0.0001)
}

/** Turn the thinnest axis toward the camera so each part reads as a part. */
function presentToCamera(geometry: THREE.BufferGeometry) {
  geometry.computeBoundingBox()
  const size = geometry.boundingBox?.getSize(new THREE.Vector3()) ?? new THREE.Vector3(1, 1, 1)
  const axes = [size.x, size.y, size.z]
  const thin = axes.indexOf(Math.min(...axes))
  if (thin === 0) geometry.rotateY(Math.PI / 2)
  else if (thin === 1) geometry.rotateX(Math.PI / 2)
  geometry.center()
  geometry.computeBoundingBox()
  const fitted = geometry.boundingBox?.getSize(new THREE.Vector3()) ?? size
  return Math.max(fitted.x, fitted.y, fitted.z, 0.0001)
}

function layoutSlot(index: number, count: number, height: number, centered = false) {
  if (centered || count <= 1) return new THREE.Vector3(0, height, 0.04)
  const angle = (index / count) * Math.PI * 2 - Math.PI / 2
  return new THREE.Vector3(Math.sin(angle) * 0.86, height, Math.cos(angle) * 0.18)
}

type YawRig = {
  limit: number
  yaw: number
  pitch: number
  freePitch: boolean
}

const WIRE_ORANGE = new THREE.Color('#ff6a1a')

function partWireMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uProgress: { value: 0 },
      uTotal: { value: 1 },
      uColor: { value: WIRE_ORANGE.clone() },
      uOpacity: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute float lineDistance;
      varying float vDist;
      void main() {
        vDist = lineDistance;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uProgress;
      uniform float uTotal;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vDist;
      void main() {
        float head = uProgress * uTotal;
        float width = max(uTotal * 0.028, 0.02);
        float drawn = 1.0 - smoothstep(head, head + width, vDist);
        if (uProgress <= 0.001) discard;
        float alpha = drawn * uOpacity;
        if (alpha < 0.02) discard;
        float tip = 1.0 - smoothstep(0.0, width * 1.5, max(head - vDist, 0.0));
        vec3 col = mix(uColor, vec3(1.0, 0.94, 0.75), tip * 0.75);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
  })
}

function isDense(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute('position')
  return !!position && position.count > 48000
}

/** One linear pass. Dense parts stay light enough to build during scroll. */
function fastWireGeometry(geometry: THREE.BufferGeometry) {
  const pos = geometry.getAttribute('position')
  const index = geometry.getIndex()
  const triCount = index ? Math.floor(index.count / 3) : Math.floor(pos.count / 3)
  const step = Math.max(1, Math.ceil(triCount / 7000))
  const edges: { y: number; a: number; b: number }[] = []
  for (let tri = 0; tri < triCount; tri += step) {
    const base = tri * 3
    const i0 = index ? index.getX(base) : base
    const i1 = index ? index.getX(base + 1) : base + 1
    const i2 = index ? index.getX(base + 2) : base + 2
    const y = (pos.getY(i0) + pos.getY(i1) + pos.getY(i2)) / 3
    edges.push({ y, a: i0, b: i1 }, { y, a: i1, b: i2 }, { y, a: i2, b: i0 })
  }
  edges.sort((p, q) => p.y - q.y)
  const positions = new Float32Array(Math.max(edges.length, 1) * 6)
  const lineDistance = new Float32Array(Math.max(edges.length, 1) * 2)
  let dist = 0
  for (let n = 0; n < edges.length; n++) {
    const edge = edges[n]
    const o = n * 6
    const ax = pos.getX(edge.a)
    const ay = pos.getY(edge.a)
    const az = pos.getZ(edge.a)
    const bx = pos.getX(edge.b)
    const by = pos.getY(edge.b)
    const bz = pos.getZ(edge.b)
    positions[o] = ax
    positions[o + 1] = ay
    positions[o + 2] = az
    positions[o + 3] = bx
    positions[o + 4] = by
    positions[o + 5] = bz
    const len = Math.hypot(bx - ax, by - ay, bz - az)
    lineDistance[n * 2] = dist
    dist += len
    lineDistance[n * 2 + 1] = dist
  }
  const wire = new THREE.BufferGeometry()
  wire.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  wire.setAttribute('lineDistance', new THREE.BufferAttribute(lineDistance, 1))
  wire.userData.total = dist
  return wire
}

/** Crease cage so a part can unskin to a logo-style outline, then undraw. */
function attachPartWire(mesh: THREE.Mesh, created: THREE.BufferGeometry[]) {
  if (!mesh.geometry) return
  const edges = isDense(mesh.geometry) ? fastWireGeometry(mesh.geometry) : new THREE.EdgesGeometry(mesh.geometry, 40)
  if (isDense(mesh.geometry)) {
    created.push(edges)
    const mat = partWireMaterial()
    mat.uniforms.uTotal.value = Math.max((edges.userData.total as number) || 0, 0.0001)
    const wire = new THREE.LineSegments(edges, mat)
    wire.name = 'part-wire'
    wire.visible = false
    wire.frustumCulled = false
    wire.renderOrder = 4
    wire.raycast = () => {}
    mesh.add(wire)
    return
  }
  const src = edges.getAttribute('position')
  const pairs: { y: number; ax: number; ay: number; az: number; bx: number; by: number; bz: number }[] = []
  for (let i = 0; i + 1 < src.count; i += 2) {
    pairs.push({
      y: (src.getY(i) + src.getY(i + 1)) * 0.5,
      ax: src.getX(i),
      ay: src.getY(i),
      az: src.getZ(i),
      bx: src.getX(i + 1),
      by: src.getY(i + 1),
      bz: src.getZ(i + 1),
    })
  }
  // Bottom edges first, so the cage draws on from the bottom and draws off
  // at the top as the scene slides under the glass.
  pairs.sort((a, b) => a.y - b.y)
  const positions = new Float32Array(Math.max(pairs.length, 1) * 6)
  const lineDistance = new Float32Array(Math.max(pairs.length, 1) * 2)
  let dist = 0
  pairs.forEach((seg, n) => {
    const o = n * 6
    positions[o] = seg.ax
    positions[o + 1] = seg.ay
    positions[o + 2] = seg.az
    positions[o + 3] = seg.bx
    positions[o + 4] = seg.by
    positions[o + 5] = seg.bz
    const len = Math.hypot(seg.bx - seg.ax, seg.by - seg.ay, seg.bz - seg.az)
    lineDistance[n * 2] = dist
    dist += len
    lineDistance[n * 2 + 1] = dist
  })
  edges.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  edges.setAttribute('lineDistance', new THREE.BufferAttribute(lineDistance, 1))
  created.push(edges)
  const mat = partWireMaterial()
  mat.uniforms.uTotal.value = Math.max(dist, 0.0001)
  const wire = new THREE.LineSegments(edges, mat)
  wire.name = 'part-wire'
  wire.visible = false
  wire.frustumCulled = false
  wire.renderOrder = 4
  // Lines pick from a wide radius and were stealing drags from the part behind them.
  wire.raycast = () => {}
  mesh.add(wire)
}

/**
 * The solid mesh is hidden while the stroke scrubs. A wire parented under
 * that mesh hides with it, so the cage only exists once it is already complete.
 * Bake each wire into the holder's space, next to the mesh, like the logo.
 */
function releaseWires(anchor: THREE.Object3D) {
  anchor.updateMatrixWorld(true)
  const wires: THREE.Object3D[] = []
  anchor.traverse((obj) => {
    if (obj.name === 'part-wire') wires.push(obj)
  })
  const inv = anchor.matrixWorld.clone().invert()
  for (const wire of wires) {
    wire.updateMatrixWorld(true)
    wire.matrix.copy(wire.matrixWorld).premultiply(inv)
    wire.matrix.decompose(wire.position, wire.quaternion, wire.scale)
    wire.matrixAutoUpdate = true
    anchor.add(wire)
  }
}

function setOpacity(object: THREE.Object3D, opacity: number) {
  object.traverse((child) => {
    const mesh = child as THREE.Mesh
    if (!mesh.isMesh || mesh.name === 'part-wire') return
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    for (const mat of mats) {
      const standard = mat as THREE.MeshStandardMaterial
      const base = (standard.userData.baseOpacity as number | undefined) ?? 1
      const shown = base * opacity
      const solid = shown > 0.97
      standard.transparent = !solid
      standard.opacity = solid ? 1 : shown
      standard.depthWrite = shown > 0.85
    }
  })
}

export function ServiceParts({ reducedMotion = false }: { reducedMotion?: boolean }) {
  const root = useRef<THREE.Group>(null)
  const groups = useMemo(() => SERVICE_STAGE.map(() => new THREE.Group()), [])
  const { gl, camera } = useThree()
  const raycaster = useMemo(() => new THREE.Raycaster(), [])
  const drag = useRef<{ holder: THREE.Object3D; lastX: number; lastY: number } | null>(null)

  useEffect(() => {
    if (reducedMotion) return
    let cancelled = false
    const stl = new STLLoader()
    const obj = new OBJLoader()
    const gltf = new GLTFLoader()
    const created: THREE.BufferGeometry[] = []

    const load = async (file: StageModel) => {
      const response = await fetch(file.url)
      if (!response.ok) throw new Error(`${response.status} ${file.url}`)
      if (file.format === 'obj') {
        const text = await response.text()
        return obj.parse(text)
      }
      if (file.format === 'glb') {
        const buffer = await response.arrayBuffer()
        const parsed = await gltf.parseAsync(buffer, '')
        let geometry: THREE.BufferGeometry | null = null
        parsed.scene.traverse((child) => {
          const mesh = child as THREE.Mesh
          if (!mesh.isMesh || geometry) return
          geometry = mesh.geometry
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
          for (const mat of mats) mat.dispose()
        })
        if (!geometry) throw new Error(`No mesh in ${file.url}`)
        created.push(geometry)
        return geometry
      }
      const buffer = await response.arrayBuffer()
      const parsed = stl.parse(buffer)
      if (isDense(parsed)) {
        if (!parsed.getAttribute('normal')) parsed.computeVertexNormals()
        created.push(parsed)
        return parsed
      }
      const geometry = mergeVertices(parsed, 1e-4)
      if (geometry !== parsed) parsed.dispose()
      geometry.computeVertexNormals()
      created.push(geometry)
      return geometry
    }

    const jobs: { line: number; file: StageModel; around: StageModel[] }[] = []
    for (let line = 0; line < SERVICE_STAGE.length; line++) {
      const files = SERVICE_STAGE[line].models
      const around = files.filter((file) => file.anchor !== 'center')
      for (const file of files) jobs.push({ line, file, around })
    }

    const attach = async (job: (typeof jobs)[number]) => {
      const { line, file, around } = job
      const loaded = await load(file)
      if (cancelled) return
      const holder = new THREE.Group()
      const place = file.place
      if (place) {
        holder.position.set(place[0], place[1], place[2])
      } else {
        const centered = file.anchor === 'center'
        const aroundIndex = around.indexOf(file)
        holder.position.copy(layoutSlot(aroundIndex, around.length, file.height ?? 0, centered))
      }
      const yawRig: YawRig = {
        limit: file.yawLimit ?? 0.5,
        yaw: 0,
        pitch: 0,
        freePitch: file.axes === 'xy',
      }
      holder.userData.yawRig = yawRig
      if (loaded instanceof THREE.BufferGeometry) {
        const longest = file.pose ? centerOnly(loaded) : presentToCamera(loaded)
        if (!loaded.getAttribute('normal')) loaded.computeVertexNormals()
        const turbo = file.url.includes('turbo')
        if (turbo) accentTurboWheels(loaded)
        const material = partMaterial(line, around.indexOf(file), file.finish, file.color)
        if (turbo) material.vertexColors = true
        const mesh = new THREE.Mesh(loaded, material)
        mesh.scale.setScalar(file.fit / longest)
        const pose = file.pose
        if (pose) mesh.rotation.set(pose[0], pose[1], pose[2])
        mesh.castShadow = false
        mesh.receiveShadow = false
        attachPartWire(mesh, created)
        holder.add(mesh)
        releaseWires(holder)
        if (!file.pose) holder.rotation.y = around.indexOf(file) * 0.35
      } else {
        loaded.traverse((child) => {
          const mesh = child as THREE.Mesh
          if (!mesh.isMesh || mesh.name === 'Camera_Bracket') return
          const name = mesh.name
          const glass = /glass/i.test(name)
          const mount = /asset/i.test(name)
          if (glass && mesh.geometry) {
            const shell = keepOutwardShell(mesh.geometry)
            mesh.geometry.dispose()
            created.push(shell)
            mesh.geometry = shell
          } else if (mount && mesh.geometry) {
            const smooth = mergeVertices(mesh.geometry, 1e-3)
            mesh.geometry.dispose()
            const parts = splitBrackets(smooth)
            smooth.dispose()
            created.push(parts.mirror, parts.camera)
            mesh.geometry = parts.mirror
            mesh.material = mirrorBracketMaterial()
            const camera = new THREE.Mesh(parts.camera, cameraBracketMaterial())
            camera.name = 'Camera_Bracket'
            camera.renderOrder = 1
            camera.castShadow = false
            camera.receiveShadow = false
            mesh.add(camera)
            attachPartWire(camera, created)
          } else if (mesh.geometry && !isDense(mesh.geometry)) {
            const smooth = mergeVertices(mesh.geometry, 1e-3)
            mesh.geometry.dispose()
            smooth.computeVertexNormals()
            created.push(smooth)
            mesh.geometry = smooth
          } else if (mesh.geometry && !mesh.geometry.getAttribute('normal')) {
            mesh.geometry.computeVertexNormals()
          }
          if (!(mount && mesh.material)) {
            mesh.material = glass ? glassPaneMaterial() : blackLayerMaterial()
          }
          if (!glass && !mount) mesh.scale.multiplyScalar(1.015)
          mesh.renderOrder = glass ? 2 : 1
          mesh.castShadow = false
          mesh.receiveShadow = false
          attachPartWire(mesh, created)
        })
        loaded.updateMatrixWorld(true)
        const box = new THREE.Box3().setFromObject(loaded)
        const size = box.getSize(new THREE.Vector3())
        const center = box.getCenter(new THREE.Vector3())
        const longest = Math.max(size.x, size.y, size.z, 0.0001)
        const fitScale = file.fit / longest
        loaded.scale.setScalar(fitScale)
        loaded.position.copy(center).multiplyScalar(-fitScale)
        holder.rotation.set(-0.72, 0.18, 0)
        yawRig.pitch = holder.rotation.x
        yawRig.yaw = holder.rotation.y
        holder.add(loaded)
        releaseWires(holder)
      }
      setOpacity(holder, 0)
      groups[line].add(holder)
    }

    let cursor = 0
    let active = 0
    const pump = () => {
      if (cancelled) return
      if (cursor >= jobs.length && active === 0) {
        boot.mark('parts')
        return
      }
      while (active < 2 && cursor < jobs.length) {
        const job = jobs[cursor]
        cursor += 1
        active += 1
        void attach(job)
          .catch((err) => console.warn('[parts] failed to load', job.file.url, err))
          .finally(() => {
            active -= 1
            if (!cancelled) window.setTimeout(pump, 16)
          })
      }
    }
    pump()

    return () => {
      cancelled = true
      for (const geometry of created) geometry.dispose()
      const disposed = new Set<THREE.Material>()
      for (const group of groups) {
        group.traverse((child) => {
          const mesh = child as THREE.Mesh
          if (!mesh.isMesh) return
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
          for (const mat of mats) {
            if (disposed.has(mat)) continue
            disposed.add(mat)
            const textured = mat as THREE.MeshPhysicalMaterial
            for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'transmissionMap'] as const) {
              textured[key]?.dispose()
            }
            mat.dispose()
          }
        })
        group.clear()
      }
      sharedGlass = null
    }
  }, [groups, reducedMotion])

  useEffect(() => {
    if (reducedMotion) return
    const el = gl.domElement
    const ndc = new THREE.Vector2()

    const rigOf = (object: THREE.Object3D | null) => {
      let current = object
      while (current) {
        if (current.userData.yawRig) return current
        current = current.parent
      }
      return null
    }

    const pick = (event: PointerEvent) => {
      const rect = el.getBoundingClientRect()
      ndc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
      ndc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(ndc, camera)
      const targets = groups.filter((group) => group.visible)
      const hits = raycaster.intersectObjects(targets, true)
      const hit = hits.find((item) => item.object.name !== 'part-wire' && (item.object as THREE.Mesh).isMesh)
      return hit ? rigOf(hit.object) : null
    }

    const onDown = (event: PointerEvent) => {
      const holder = pick(event)
      if (!holder) return
      drag.current = { holder, lastX: event.clientX, lastY: event.clientY }
      el.style.cursor = 'grabbing'
    }
    const onMove = (event: PointerEvent) => {
      const active = drag.current
      if (!active) return
      const dx = event.clientX - active.lastX
      const dy = event.clientY - active.lastY
      active.lastX = event.clientX
      active.lastY = event.clientY
      const rig = active.holder.userData.yawRig as YawRig
      rig.yaw = THREE.MathUtils.clamp(rig.yaw + dx * 0.007, -rig.limit, rig.limit)
      if (rig.freePitch) rig.pitch += dy * 0.007
    }
    const onUp = () => {
      drag.current = null
      el.style.cursor = 'default'
    }

    el.addEventListener('pointerdown', onDown)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    return () => {
      el.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      el.style.cursor = 'default'
    }
  }, [camera, gl, groups, raycaster, reducedMotion])

  useFrame(() => {
    const rootGroup = root.current
    if (!rootGroup || reducedMotion) return
    const time = performance.now() * 0.001
    const persp = camera as THREE.PerspectiveCamera
    const distance = Math.max(0.5, persp.position.z)
    const halfH = Math.tan(((persp.fov || 34) * Math.PI) / 360) * distance
    const halfW = halfH * persp.aspect
    // The widest piece is the door at the right of the beam. Shrink the whole
    // cluster on a narrow screen so nothing is clipped, and leave desktop at 1.
    const fit = Math.min(1, (halfW * 0.88) / 1.55, (halfH * 0.7) / 1.25)
    rootGroup.scale.setScalar(fit)
    groups.forEach((group, index) => {
      const { fade, offset } = linePresence(stageLines.scrolled, stageLines.centers[index], stageLines.span)
      const dist = Math.abs(offset)
      const shown = dist < 0.98
      if (!shown) {
        if (group.visible) {
          group.visible = false
          setOpacity(group, 0)
          group.userData.fade = 0
          group.userData.solid = 0
        }
        return
      }
      group.visible = true
      // Locked to the scroll. Down pushes the scene up under the glass;
      // up brings the next one back down. The stroke plays while it travels.
      const pass = glassPass(dist)
      group.position.y = LOGO_HOVER_Y + offset * halfH * GLASS_TRAVEL
      group.scale.setScalar(pass.scale)
      const solidOpacity = pass.solid
      const wireProgress = pass.wireProgress
      const wireOpacity = pass.wireOpacity
      group.traverse((child) => {
        const mesh = child as THREE.Mesh
        if (!mesh.isMesh || mesh.name === 'part-wire') return
        mesh.visible = solidOpacity > 0.04
      })
      const prevSolid = group.userData.solid as number | undefined
      if (prevSolid === undefined || Math.abs(prevSolid - solidOpacity) > 0.02) {
        group.userData.solid = solidOpacity
        group.userData.fade = fade
        setOpacity(group, solidOpacity)
      }
      group.traverse((child) => {
        if (child.name !== 'part-wire') return
        const wire = child as THREE.LineSegments
        const mat = wire.material as THREE.ShaderMaterial
        wire.visible = wireOpacity > 0.02 && wireProgress > 0.004
        mat.uniforms.uProgress.value = wireProgress
        mat.uniforms.uOpacity.value = wireOpacity
      })
      group.children.forEach((child, childIndex) => {
        const rig = child.userData.yawRig as YawRig | undefined
        if (rig) {
          const idle =
            drag.current?.holder === child
              ? 0
              : Math.sin(time * 0.55 + childIndex) * Math.min(0.05, rig.limit * 0.35)
          child.rotation.y = THREE.MathUtils.clamp(rig.yaw + idle, -rig.limit, rig.limit)
          if (rig.freePitch) child.rotation.x = rig.pitch
        }
        const base = (child.userData.baseY as number | undefined) ?? child.position.y
        if (child.userData.baseY === undefined) child.userData.baseY = child.position.y
        child.position.y = base + Math.sin(time * 1.05 + childIndex * 1.7) * 0.035 * fade
      })
    })
  })

  if (reducedMotion) return null

  return (
    <group ref={root}>
      {groups.map((group, index) => (
        <primitive key={SERVICE_STAGE[index].id} object={group} />
      ))}
    </group>
  )
}
