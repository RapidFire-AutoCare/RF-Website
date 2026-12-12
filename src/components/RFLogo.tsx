import { Center, useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Group, LineSegments, Mesh } from 'three'
import { DRACO_PATH, MODEL_PATH } from '../brand'
import { boot } from '../lib/bootProgress'
import { INTRO, pageElapsedSec } from '../introTimeline'
import { glassPass, logoGlassShift } from '../lib/stageScroll'

useGLTF.setDecoderPath(DRACO_PATH)

const ORANGE = new THREE.Color('#ff6a1a')

function enhanceMaterial(mat: THREE.Material): THREE.Material {
  const std = mat as THREE.MeshStandardMaterial
  if (!std?.isMeshStandardMaterial) return mat

  const color = std.color
  const isOrange =
    color.r > 0.45 && color.g < 0.55 && color.b < 0.35 && color.r > color.g
  const isChrome =
    std.metalness > 0.5 || (color.r > 0.6 && color.g > 0.6 && color.b > 0.6)

  // Lambert plus the color map only. Normal, bump, and displacement maps on
  // this mesh are a second lighting pass the scroll cannot afford.
  const base = new THREE.MeshLambertMaterial({
    color: std.color.clone(),
    map: std.map,
    emissive: std.emissive?.clone() ?? new THREE.Color(0x000000),
    emissiveIntensity: std.emissiveIntensity ?? 0,
    emissiveMap: std.emissiveMap,
    side: std.side,
  })

  if (isOrange) {
    base.color = std.color.clone().offsetHSL(0, 0.06, 0.08)
    base.emissive = new THREE.Color('#ff4500')
    base.emissiveIntensity = 0.42
  } else if (isChrome) {
    base.color.offsetHSL(0, 0, 0.12)
    base.emissive = new THREE.Color('#2a241c')
    base.emissiveIntensity = 0.1
  }

  base.transparent = true
  base.opacity = 1
  base.userData.baseEmissive = base.emissiveIntensity ?? 0
  base.needsUpdate = true
  return base
}

function materialsOf(mesh: Mesh) {
  return (
    Array.isArray(mesh.material) ? mesh.material : [mesh.material]
  ).filter(Boolean) as THREE.Material[]
}

function setMeshOpacity(mesh: Mesh, opacity: number) {
  const o = THREE.MathUtils.clamp(opacity, 0, 1)
  for (const mat of materialsOf(mesh)) {
    const m = mat as THREE.MeshStandardMaterial
    const prev = m.userData.lastOpacity as number | undefined
    if (prev !== undefined && Math.abs(prev - o) < 0.004) continue
    m.userData.lastOpacity = o
    if (!m.transparent) m.transparent = true
    m.opacity = o
    const depthWrite = o > 0.92
    if (m.depthWrite !== depthWrite) m.depthWrite = depthWrite
    const emissive = ((m.userData.baseEmissive as number) ?? 0) * o
    if (m.emissiveIntensity !== emissive) m.emissiveIntensity = emissive
  }
}

type Vec3 = [number, number, number]

function distPointSeg(p: Vec3, a: Vec3, b: Vec3) {
  const abx = b[0] - a[0]
  const aby = b[1] - a[1]
  const abz = b[2] - a[2]
  const apx = p[0] - a[0]
  const apy = p[1] - a[1]
  const apz = p[2] - a[2]
  const ab2 = abx * abx + aby * aby + abz * abz || 1e-12
  const t = THREE.MathUtils.clamp((apx * abx + apy * aby + apz * abz) / ab2, 0, 1)
  return Math.hypot(apx - abx * t, apy - aby * t, apz - abz * t)
}

/** Keep corners of the real emblem; drop the tiny steps along each crease. */
function simplifyChain(points: Vec3[], epsilon: number): Vec3[] {
  if (points.length < 3) return points
  let maxDist = 0
  let index = 0
  const end = points.length - 1
  for (let i = 1; i < end; i++) {
    const dist = distPointSeg(points[i], points[0], points[end])
    if (dist > maxDist) {
      maxDist = dist
      index = i
    }
  }
  if (maxDist <= epsilon) return [points[0], points[end]]
  const left = simplifyChain(points.slice(0, index + 1), epsilon)
  const right = simplifyChain(points.slice(index), epsilon)
  return left.slice(0, -1).concat(right)
}

/**
 * Wireframe of the logo's actual creases — ring, letters, bolt, speed lines —
 * not a coarse grid of the triangle soup. The source mesh is ~250k unshared
 * tris, so vertices are welded first and only hard edges are kept.
 */
function createConstructionWireframe(source: THREE.BufferGeometry) {
  const posAttr = source.getAttribute('position')
  const index = source.getIndex()
  if (!posAttr || !index) return new THREE.BufferGeometry()

  const weld = 0.0055
  const creaseCos = Math.cos((26 * Math.PI) / 180)
  const simplify = 0.004
  const vertCount = posAttr.count
  const triCount = index.count

  const weldKey = new Map<number, number>()
  const accX: number[] = []
  const accY: number[] = []
  const accZ: number[] = []
  const accN: number[] = []
  const welded = new Int32Array(vertCount)
  welded.fill(-1)

  const weldId = (vi: number) => {
    const cached = welded[vi]
    if (cached >= 0) return cached
    const x = posAttr.getX(vi)
    const y = posAttr.getY(vi)
    const z = posAttr.getZ(vi)
    const key =
      Math.round(x / weld) + 800 +
      (Math.round(y / weld) + 800) * 2000 +
      (Math.round(z / weld) + 200) * 4_000_000
    let id = weldKey.get(key)
    if (id === undefined) {
      id = accX.length
      weldKey.set(key, id)
      accX.push(0)
      accY.push(0)
      accZ.push(0)
      accN.push(0)
    }
    accX[id] += x
    accY[id] += y
    accZ[id] += z
    accN[id] += 1
    welded[vi] = id
    return id
  }

  const faces: number[] = []
  for (let i = 0; i + 2 < triCount; i += 3) {
    const a = weldId(index.getX(i))
    const b = weldId(index.getX(i + 1))
    const c = weldId(index.getX(i + 2))
    if (a === b || b === c || c === a) continue
    faces.push(a, b, c)
  }

  const pointCount = accX.length
  const points: Vec3[] = new Array(pointCount)
  for (let i = 0; i < pointCount; i++) {
    const n = accN[i]
    points[i] = [accX[i] / n, accY[i] / n, accZ[i] / n]
  }

  const faceCount = faces.length / 3
  const normals = new Float32Array(faceCount * 3)
  for (let f = 0; f < faceCount; f++) {
    const ia = faces[f * 3]
    const ib = faces[f * 3 + 1]
    const ic = faces[f * 3 + 2]
    const ax = points[ia][0]
    const ay = points[ia][1]
    const az = points[ia][2]
    const bx = points[ib][0]
    const by = points[ib][1]
    const bz = points[ib][2]
    const cx = points[ic][0]
    const cy = points[ic][1]
    const cz = points[ic][2]
    let nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay)
    let ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az)
    let nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
    const len = Math.hypot(nx, ny, nz) || 1
    normals[f * 3] = nx / len
    normals[f * 3 + 1] = ny / len
    normals[f * 3 + 2] = nz / len
  }

  const edgeKey = (a: number, b: number) => (a < b ? a * 1000003 + b : b * 1000003 + a)
  const edgeFaces = new Map<number, [number, number, number, number]>()
  for (let f = 0; f < faceCount; f++) {
    const tri = [faces[f * 3], faces[f * 3 + 1], faces[f * 3 + 2]]
    for (let e = 0; e < 3; e++) {
      let u = tri[e]
      let v = tri[(e + 1) % 3]
      if (u > v) {
        const swap = u
        u = v
        v = swap
      }
      const key = edgeKey(u, v)
      const hit = edgeFaces.get(key)
      if (!hit) edgeFaces.set(key, [f, -1, u, v])
      else if (hit[1] < 0) hit[1] = f
    }
  }

  const adj = new Map<number, number[]>()
  const link = (a: number, b: number) => {
    let list = adj.get(a)
    if (!list) adj.set(a, (list = []))
    list.push(b)
  }
  for (const [f0, f1, u, v] of edgeFaces.values()) {
    if (f1 >= 0) {
      const dot =
        normals[f0 * 3] * normals[f1 * 3] +
        normals[f0 * 3 + 1] * normals[f1 * 3 + 1] +
        normals[f0 * 3 + 2] * normals[f1 * 3 + 2]
      if (dot > creaseCos) continue
    }
    link(u, v)
    link(v, u)
  }

  const used = new Set<number>()
  const walk = (start: number, next: number) => {
    const chain = [start]
    let prev = start
    let cur = next
    used.add(edgeKey(start, next))
    for (let guard = 0; guard < pointCount; guard++) {
      chain.push(cur)
      const nbrs = adj.get(cur)
      if (!nbrs || nbrs.length !== 2) break
      const nxt = nbrs[0] === prev ? nbrs[1] : nbrs[0]
      const key = edgeKey(cur, nxt)
      if (used.has(key)) break
      used.add(key)
      prev = cur
      cur = nxt
      if (cur === start) {
        chain.push(start)
        break
      }
    }
    return chain
  }

  const chains: number[][] = []
  for (const [vertex, nbrs] of adj) {
    if (nbrs.length === 2) continue
    for (const next of nbrs) {
      if (used.has(edgeKey(vertex, next))) continue
      chains.push(walk(vertex, next))
    }
  }
  for (const [vertex, nbrs] of adj) {
    for (const next of nbrs) {
      if (used.has(edgeKey(vertex, next))) continue
      chains.push(walk(vertex, next))
    }
  }

  let cx = 0
  let cy = 0
  for (const p of points) {
    cx += p[0]
    cy += p[1]
  }
  cx /= Math.max(points.length, 1)
  cy /= Math.max(points.length, 1)

  const strokes: { ang: number; pts: Vec3[] }[] = []
  for (const chain of chains) {
    if (chain.length < 2) continue
    const raw = chain.map((id) => points[id])
    const simplified = simplifyChain(raw, simplify)
    if (simplified.length < 2) continue
    let sx = 0
    let sy = 0
    for (const p of simplified) {
      sx += p[0]
      sy += p[1]
    }
    strokes.push({
      ang: Math.atan2(sy / simplified.length - cy, sx / simplified.length - cx),
      pts: simplified,
    })
  }
  strokes.sort((a, b) => a.ang - b.ang)

  let segmentCount = 0
  for (const stroke of strokes) segmentCount += stroke.pts.length - 1
  const positions = new Float32Array(Math.max(segmentCount, 1) * 6)
  const lineDistance = new Float32Array(Math.max(segmentCount, 1) * 2)
  let cursor = 0
  let distance = 0
  for (const stroke of strokes) {
    for (let i = 0; i < stroke.pts.length - 1; i++) {
      const a = stroke.pts[i]
      const b = stroke.pts[i + 1]
      const o = cursor * 6
      positions[o] = a[0]
      positions[o + 1] = a[1]
      positions[o + 2] = a[2]
      positions[o + 3] = b[0]
      positions[o + 4] = b[1]
      positions[o + 5] = b[2]
      const seg = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
      lineDistance[cursor * 2] = distance
      distance += seg
      lineDistance[cursor * 2 + 1] = distance
      cursor += 1
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geo.setAttribute('lineDistance', new THREE.BufferAttribute(lineDistance, 1))
  geo.userData.totalDistance = Math.max(distance, 1)
  return geo
}

function createTraceMaterial(color: THREE.Color) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uProgress: { value: 0 },
      uTotal: { value: 1 },
      uColor: { value: color.clone() },
      uOpacity: { value: 1 },
      uTime: { value: 0 },
      uPulse: { value: 0 },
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
      uniform float uTime;
      uniform float uPulse;
      varying float vDist;

      void main() {
        float head = uProgress * uTotal;
        float width = max(uTotal * 0.028, 0.02);
        float drawn = 1.0 - smoothstep(head, head + width, vDist);
        if (uProgress <= 0.001 && uPulse < 0.01) discard;

        float norm = vDist / max(uTotal, 0.0001);
        float travel = fract(norm - uTime * 0.14);
        float band = 1.0 - smoothstep(0.0, 0.075, min(travel, 1.0 - travel));
        float breathe = 0.4 + 0.6 * (0.5 + 0.5 * sin(uTime * 1.9));
        float pulseAlpha = breathe * (0.2 + band * 0.85);

        float alpha = mix(drawn, pulseAlpha, uPulse) * uOpacity;
        if (alpha < 0.02) discard;

        float tip = 1.0 - smoothstep(0.0, width * 1.5, max(head - vDist, 0.0));
        float glow = mix(tip * 0.75, band * 0.95, uPulse);
        vec3 col = mix(uColor, vec3(1.0, 0.94, 0.75), glow);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
  })
}

type Layer = {
  mesh: Mesh
  trace: LineSegments
  traceMat: THREE.ShaderMaterial
  /** Triangle cage — geometry only, no maps or shaded surface */
  wire: LineSegments
  wireMat: THREE.ShaderMaterial
}

type RFLogoProps = {
  scale?: number
  /** Fit the logo's bounding diameter to this world size (overrides scale) */
  fitDiameter?: number
  reducedMotion?: boolean
}

export function RFLogo({
  scale = 1,
  fitDiameter,
  reducedMotion = false,
}: RFLogoProps) {
  const { scene } = useGLTF(MODEL_PATH, true)
  useEffect(() => {
    boot.mark('logo')
  }, [])
  const root = useRef<Group>(null)
  const layersRef = useRef<Layer[]>([])
  const meshesRef = useRef<Mesh[]>([])
  const armed = useRef(false)
  const done = useRef(reducedMotion)
  /** Local clock — starts when the logo is ready AND its intro slot opens */
  const revealStartedAt = useRef(-1)

  const built = useMemo(() => {
    const clone = scene.clone(true)
    const meshes: Mesh[] = []

    clone.traverse((obj) => {
      if (!(obj as Mesh).isMesh) return
      const mesh = obj as Mesh
      mesh.visible = true
      mesh.castShadow = false
      mesh.receiveShadow = false
      mesh.renderOrder = 20
      if (mesh.geometry && !mesh.geometry.attributes.normal) {
        mesh.geometry.computeVertexNormals()
      }
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((m) => enhanceMaterial(m))
      } else if (mesh.material) {
        mesh.material = enhanceMaterial(mesh.material)
      }
      setMeshOpacity(mesh, 1)
      meshes.push(mesh)
    })

    if (reducedMotion) {
      return { model: clone, layers: [] as Layer[], meshes }
    }

    // Outlines are siblings under clone (not mesh children) so solids can hide
    clone.updateMatrixWorld(true)
    const cloneInv = clone.matrixWorld.clone().invert()
    const outlineRoot = new THREE.Group()
    outlineRoot.name = 'logo-outlines'
    clone.add(outlineRoot)

    const layers: Layer[] = []
    for (const mesh of meshes) {
      // One crease cage, shared. EdgesGeometry on the raw 250k mesh turned
      // every triangle into a line and redrew the logo on top of itself.
      const wireGeo = createConstructionWireframe(mesh.geometry)
      const total = wireGeo.userData.totalDistance as number

      const traceMat = createTraceMaterial(ORANGE)
      traceMat.uniforms.uTotal.value = total
      const trace = new THREE.LineSegments(wireGeo, traceMat)
      trace.name = 'logo-trace'
      trace.frustumCulled = false
      trace.renderOrder = 30
      trace.matrixAutoUpdate = false
      trace.matrix
        .copy(mesh.matrixWorld)
        .premultiply(cloneInv)
        .multiply(new THREE.Matrix4().makeScale(1.015, 1.015, 1.015))
      outlineRoot.add(trace)

      const wireMat = createTraceMaterial(ORANGE)
      wireMat.uniforms.uTotal.value = total
      const wire = new THREE.LineSegments(wireGeo, wireMat)
      wire.name = 'logo-wire'
      wire.frustumCulled = false
      wire.renderOrder = 28
      wire.matrixAutoUpdate = false
      wire.matrix.copy(mesh.matrixWorld).premultiply(cloneInv)
      wire.visible = false
      outlineRoot.add(wire)

      layers.push({ mesh, trace, traceMat, wire, wireMat })
    }

    return { model: clone, layers, meshes }
  }, [scene, reducedMotion])

  // Bind during render so the committed model and its cage stay the same object.
  // Writing these refs inside useMemo can diverge under Strict Mode.
  const model = built.model
  layersRef.current = built.layers
  meshesRef.current = built.meshes

  const fittedScale = useMemo(() => {
    if (!fitDiameter) return scale
    // Measure mesh geometry only (ignore outline lines). Use min(x,y) so
    // speed-flame overhang doesn't shrink the circular badge relative to the pad.
    const box = new THREE.Box3()
    const temp = new THREE.Box3()
    model.updateMatrixWorld(true)
    model.traverse((obj) => {
      const mesh = obj as Mesh
      if (!mesh.isMesh || !mesh.geometry) return
      const geo = mesh.geometry
      if (!geo.boundingBox) geo.computeBoundingBox()
      if (!geo.boundingBox) return
      temp.copy(geo.boundingBox).applyMatrix4(mesh.matrixWorld)
      box.union(temp)
    })
    const size = box.getSize(new THREE.Vector3())
    const ringDiameter = Math.max(Math.min(size.x, size.y), 0.0001)
    return (fitDiameter / ringDiameter) * scale
  }, [fitDiameter, model, scale])

  useEffect(() => {
    done.current = reducedMotion
    armed.current = false
    revealStartedAt.current = -1

    if (reducedMotion) {
      for (const mesh of meshesRef.current) {
        mesh.visible = true
        setMeshOpacity(mesh, 1)
      }
      return
    }

    // Center already measured — hide until reveal plays from the start
    for (const mesh of meshesRef.current) {
      mesh.visible = false
      setMeshOpacity(mesh, 0)
    }
    for (const layer of layersRef.current) {
      layer.trace.visible = false
      layer.traceMat.uniforms.uProgress.value = 0
      layer.traceMat.uniforms.uPulse.value = 0
      layer.traceMat.uniforms.uOpacity.value = 0
      layer.wire.visible = false
      layer.wireMat.uniforms.uProgress.value = 0
      layer.wireMat.uniforms.uPulse.value = 0
      layer.wireMat.uniforms.uOpacity.value = 0
    }
    if (root.current) root.current.scale.setScalar(0.82)
    armed.current = true

    const failsafe = window.setTimeout(() => {
      done.current = true
      for (const mesh of meshesRef.current) {
        mesh.visible = true
        setMeshOpacity(mesh, 1)
      }
      for (const layer of layersRef.current) {
        layer.trace.visible = true
        layer.traceMat.uniforms.uProgress.value = 1
        layer.traceMat.uniforms.uPulse.value = 1
        layer.traceMat.uniforms.uOpacity.value = 0.85
        layer.wire.visible = false
        layer.wireMat.uniforms.uOpacity.value = 0
      }
      if (root.current) root.current.scale.setScalar(1)
    }, 5000)

    return () => window.clearTimeout(failsafe)
  }, [model, reducedMotion])

  useFrame((state) => {
    if (!root.current || reducedMotion) return

    const layers = layersRef.current
    const meshes = meshesRef.current
    const clock = state.clock.elapsedTime

    if (!layers.length) {
      for (const mesh of meshes) {
        mesh.visible = true
        setMeshOpacity(mesh, 1)
      }
      return
    }

    if (!armed.current) return

    const exit = logoGlassShift()
    // Once the cage has undrawn, leave the 250k solid out of the frame entirely.
    if (exit > 0.93) {
      root.current.visible = false
      return
    }
    root.current.visible = true
    // Back at the hero. The exit used to leave the surface hidden, so only the
    // cage was left when the page returned to the top.
    if (exit <= 0.02 && done.current) {
      root.current.scale.setScalar(1)
      for (const mesh of meshes) {
        mesh.visible = true
        setMeshOpacity(mesh, 1)
      }
      for (const layer of layers) {
        layer.wire.visible = false
        layer.wireMat.uniforms.uOpacity.value = 0
        layer.wireMat.uniforms.uProgress.value = 0
        layer.trace.visible = true
        layer.traceMat.uniforms.uProgress.value = 1
        layer.traceMat.uniforms.uPulse.value = 1
        layer.traceMat.uniforms.uTime.value = clock
        layer.traceMat.uniforms.uOpacity.value = 0.8
      }
      return
    }
    if (exit > 0.02) {
        // Surface fades and scales while the logo slides up, then the
        // wireframe draws off. Scrolling back plays it in reverse.
        const pass = glassPass(exit)

        for (const mesh of meshes) {
          mesh.visible = pass.solid > 0.04
          setMeshOpacity(mesh, pass.solid)
        }
        for (const layer of layers) {
          layer.trace.visible = false
          layer.traceMat.uniforms.uOpacity.value = 0

          layer.wire.visible = pass.wireOpacity > 0.02 && pass.wireProgress > 0.004
          layer.wireMat.uniforms.uProgress.value = pass.wireProgress
          layer.wireMat.uniforms.uPulse.value = 0
          layer.wireMat.uniforms.uTime.value = clock
          layer.wireMat.uniforms.uOpacity.value = pass.wireOpacity
        }
        root.current.scale.setScalar(pass.scale)
        return
      }

    // Wait for the intro slot, then always play the full entrance from 0
    // (even if the GLB loaded late — never skip the first animated appearance)
    if (pageElapsedSec() < INTRO.logoDrawAt) {
      for (const mesh of meshes) {
        mesh.visible = false
        setMeshOpacity(mesh, 0)
      }
      for (const layer of layers) {
        layer.trace.visible = false
        layer.traceMat.uniforms.uProgress.value = 0
        layer.traceMat.uniforms.uOpacity.value = 0
        layer.wire.visible = false
        layer.wireMat.uniforms.uProgress.value = 0
        layer.wireMat.uniforms.uOpacity.value = 0
      }
      root.current.scale.setScalar(0.82)
      return
    }

    if (revealStartedAt.current < 0) {
      revealStartedAt.current = performance.now()
    }

    const logoElapsed = (performance.now() - revealStartedAt.current) / 1000
    const drawEnd = INTRO.logoDrawDur
    const fillEnd = INTRO.logoDrawDur + INTRO.logoFillDur

    // Entrance: scale + fade the wireframe in as it begins drawing
    const enterT = THREE.MathUtils.clamp(logoElapsed / 0.4, 0, 1)
    const enterEase = 1 - (1 - enterT) ** 3
    if (!done.current) {
      root.current.scale.setScalar(THREE.MathUtils.lerp(0.82, 1, enterEase))
    }

    if (logoElapsed < drawEnd) {
      // 1) Draw the triangle cage. No texture, no shaded surface yet.
      const drawT = logoElapsed / drawEnd
      const drawEase = 1 - (1 - drawT) ** 2.5

      for (const mesh of meshes) {
        mesh.visible = false
        setMeshOpacity(mesh, 0)
      }
      for (const layer of layers) {
        layer.trace.visible = false
        layer.traceMat.uniforms.uOpacity.value = 0
        layer.wire.visible = true
        layer.wireMat.uniforms.uProgress.value = drawEase
        layer.wireMat.uniforms.uPulse.value = 0
        layer.wireMat.uniforms.uTime.value = clock
        layer.wireMat.uniforms.uOpacity.value = enterEase
      }
      return
    }

    if (logoElapsed < fillEnd) {
      // 2) Apply the textured surface over the finished cage, then retire it.
      const fillT = (logoElapsed - drawEnd) / INTRO.logoFillDur
      const fillEase = fillT * fillT * (3 - 2 * fillT)
      const wireLeft = 1 - THREE.MathUtils.smoothstep(fillEase, 0.28, 1)

      for (const mesh of meshes) {
        mesh.visible = true
        setMeshOpacity(mesh, fillEase)
      }
      for (const layer of layers) {
        layer.wire.visible = wireLeft > 0.02
        layer.wireMat.uniforms.uProgress.value = 1
        layer.wireMat.uniforms.uPulse.value = 0
        layer.wireMat.uniforms.uTime.value = clock
        layer.wireMat.uniforms.uOpacity.value = wireLeft

        layer.trace.visible = true
        layer.traceMat.uniforms.uProgress.value = 1
        layer.traceMat.uniforms.uPulse.value = THREE.MathUtils.smoothstep(fillEase, 0.45, 1)
        layer.traceMat.uniforms.uTime.value = clock
        layer.traceMat.uniforms.uOpacity.value = THREE.MathUtils.smoothstep(fillEase, 0.4, 1)
      }
      return
    }

    // 3) HOLD — textured surface + soft crease glow. Cage stays hidden.
    // Materials are already settled; writing them every frame kept the GPU dirty.
    if (!done.current) {
      root.current.scale.setScalar(1)
      done.current = true
      for (const mesh of meshes) {
        mesh.visible = true
        setMeshOpacity(mesh, 1)
      }
    }

    for (const layer of layers) {
      layer.wire.visible = false
      layer.wireMat.uniforms.uOpacity.value = 0
      layer.trace.visible = true
      layer.traceMat.uniforms.uProgress.value = 1
      layer.traceMat.uniforms.uPulse.value = 1
      layer.traceMat.uniforms.uTime.value = clock
      layer.traceMat.uniforms.uOpacity.value = 0.8
    }
  })

  return (
    <Center cacheKey={`rf-logo-${fittedScale.toFixed(3)}`}>
      <group ref={root}>
        <primitive object={model} scale={fittedScale} />
      </group>
    </Center>
  )
}

useGLTF.preload(MODEL_PATH, true)
