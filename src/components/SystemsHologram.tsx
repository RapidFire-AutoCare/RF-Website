import { useGLTF } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { SERVICE_STAGE } from '../content/serviceStage'
import { SYSTEMS_MODEL_PATH } from '../brand'
import { boot } from '../lib/bootProgress'
import { withAsyncMeshopt } from '../lib/meshoptAsync'
import { GLASS_TRAVEL, glassPass, linePresence, stageLines } from '../lib/stageScroll'
import { LOGO_HOVER_Y } from './platform'

const AUDI_URL = SYSTEMS_MODEL_PATH

const BODY = new THREE.Color('#ff6a1a')
const LIDAR_A = new THREE.Color('#ff6a1a')
const LIDAR_B = new THREE.Color('#ff4500')
const CYAN = new THREE.Color('#ff6a1a')

// Road dashes move at 0.85 / 0.42 tilt-space units per second toward the camera.
const SCROLL = 0.85 / 0.42
const WORLD_FAR = -8.2
const WORLD_NEAR = 7.6
const LDWS_FOV = 110
const LDWS_REACH = 140
const LDWS_APEX_X = -0.34

function wrapRange(z: number) {
  const span = WORLD_NEAR - WORLD_FAR
  let t = (z - WORLD_FAR) % span
  if (t < 0) t += span
  return WORLD_FAR + t
}

type HoloHandles = {
  root: THREE.Group
  body: THREE.MeshStandardMaterial
  glass: THREE.MeshStandardMaterial
  interior: THREE.MeshStandardMaterial
  wheel: THREE.MeshStandardMaterial
  road: THREE.ShaderMaterial
  sky: THREE.ShaderMaterial
  lidar: THREE.ShaderMaterial
  lidarFill: THREE.ShaderMaterial
  cage: THREE.ShaderMaterial
  cageLines: THREE.LineSegments
  sceneWire: THREE.ShaderMaterial
  person: THREE.MeshBasicMaterial
}

/**
 * Three-point LDWS frustum in car space.
 * The mesh nose is -X, so the wedge only travels that way, out of the windshield.
 */
function ldwsTriangle(apex: THREE.Vector3, fovDeg: number, distance: number, roadY: number) {
  const half = THREE.MathUtils.degToRad(fovDeg * 0.5)
  const halfWidth = Math.tan(half) * distance
  const left = new THREE.Vector3(apex.x - distance, roadY, apex.z - halfWidth)
  const right = new THREE.Vector3(apex.x - distance, roadY, apex.z + halfWidth)
  const stroke = 0.016
  const ribbon: number[] = []
  const ribbonT: number[] = []
  const pushRibbon = (a: THREE.Vector3, b: THREE.Vector3, ta: number, tb: number) => {
    const lift = (p: THREE.Vector3, t: number) => [p.x, p.y + stroke, p.z, t]
    const flat = (p: THREE.Vector3, t: number) => [p.x, p.y, p.z, t]
    const quad = [flat(a, ta), flat(b, tb), lift(a, ta), lift(a, ta), flat(b, tb), lift(b, tb)]
    for (const vert of quad) {
      ribbon.push(vert[0], vert[1], vert[2])
      ribbonT.push(vert[3])
    }
  }
  pushRibbon(apex, left, 0, 1)
  pushRibbon(apex, right, 0, 1)
  pushRibbon(left, right, 1, 1)
  const lineGeo = new THREE.BufferGeometry()
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(ribbon, 3))
  lineGeo.setAttribute('lineT', new THREE.Float32BufferAttribute(ribbonT, 1))
  const fillGeo = new THREE.BufferGeometry()
  fillGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [apex.x, apex.y, apex.z, left.x, left.y, left.z, right.x, right.y, right.z],
      3,
    ),
  )
  fillGeo.setAttribute('lineT', new THREE.Float32BufferAttribute([0, 1, 1], 1))
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    side: THREE.DoubleSide,
    uniforms: {
      uProgress: { value: 0 },
      uOpacity: { value: 0 },
      uColor: { value: LIDAR_A.clone() },
    },
    vertexShader: /* glsl */ `
      attribute float lineT;
      varying float vT;
      void main() {
        vT = lineT;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uProgress;
      uniform float uOpacity;
      uniform vec3 uColor;
      varying float vT;
      void main() {
        float drawn = 1.0 - smoothstep(uProgress, uProgress + 0.04, vT);
        if (drawn < 0.02) discard;
        gl_FragColor = vec4(uColor, drawn * uOpacity);
      }
    `,
  })
  const fillMat = material.clone()
  fillMat.uniforms = {
    uProgress: { value: 0 },
    uOpacity: { value: 0 },
    uScan: { value: 0 },
    uColor: { value: LIDAR_B.clone() },
  }
  fillMat.vertexShader = /* glsl */ `
    attribute float lineT;
    attribute float sweep;
    varying float vT;
    varying float vSweep;
    void main() {
      vT = lineT;
      vSweep = sweep;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `
  fillMat.fragmentShader = /* glsl */ `
    uniform float uProgress;
    uniform float uOpacity;
    uniform float uScan;
    uniform vec3 uColor;
    varying float vT;
    varying float vSweep;
    void main() {
      float drawn = 1.0 - smoothstep(uProgress, uProgress + 0.04, vT);
      if (drawn < 0.02) discard;
      float scan = exp(-pow((vSweep - uScan) * 10.0, 2.0));
      float lines = smoothstep(0.045, 0.0, abs(fract(vT * 22.0) - 0.5));
      float alpha = (0.028 + lines * 0.035 + scan * 0.16) * uOpacity * drawn;
      gl_FragColor = vec4(uColor, alpha);
    }
  `
  fillGeo.setAttribute('sweep', new THREE.Float32BufferAttribute([0.5, 0.0, 1.0], 1))
  const lines = new THREE.Mesh(lineGeo, material)
  const fill = new THREE.Mesh(fillGeo, fillMat)
  lines.raycast = () => {}
  fill.raycast = () => {}
  lines.frustumCulled = false
  fill.frustumCulled = false
  lines.renderOrder = 6
  fill.renderOrder = 5
  const group = new THREE.Group()
  group.add(fill, lines)
  return { group, material, fillMat }
}

function sceneWireMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
    uniforms: {
      uProgress: { value: 0 },
      uOpacity: { value: 0 },
      uColor: { value: CYAN.clone() },
    },
    vertexShader: /* glsl */ `
      attribute float lineT;
      varying float vT;
      void main() {
        vT = lineT;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uProgress;
      uniform float uOpacity;
      uniform vec3 uColor;
      varying float vT;
      void main() {
        float drawn = 1.0 - smoothstep(uProgress, uProgress + 0.035, vT);
        if (drawn < 0.02) discard;
        gl_FragColor = vec4(uColor, drawn * uOpacity);
      }
    `,
  })
}

function tagStroke(geometry: THREE.BufferGeometry) {
  const pos = geometry.getAttribute('position')
  const lineT = new Float32Array(pos.count)
  const segments = Math.max(1, Math.floor(pos.count / 2))
  for (let s = 0; s < segments; s++) {
    const t0 = s / segments
    const t1 = (s + 1) / segments
    lineT[s * 2] = t0
    if (s * 2 + 1 < pos.count) lineT[s * 2 + 1] = t1
  }
  geometry.setAttribute('lineT', new THREE.BufferAttribute(lineT, 1))
}

function wireBox(width: number, height: number, depth: number, material: THREE.ShaderMaterial) {
  const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(width, height, depth))
  tagStroke(edges)
  const lines = new THREE.LineSegments(edges, material)
  lines.raycast = () => {}
  return lines
}

function makeLabel(text: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 96
  const g = canvas.getContext('2d')
  if (g) {
    g.clearRect(0, 0, 512, 96)
    g.font = '600 54px sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillStyle = '#ff6a1a'
    g.fillText(text, 256, 50)
  }
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  const mat = new THREE.SpriteMaterial({
    map,
    transparent: true,
    depthTest: false,
    toneMapped: false,
  })
  const sprite = new THREE.Sprite(mat)
  sprite.scale.set(1.05, 0.2, 1)
  sprite.center.set(0.5, 0)
  sprite.raycast = () => {}
  sprite.renderOrder = 8
  sprite.name = 'label'
  return sprite
}

function attachCapture(parent: THREE.Group, box: THREE.Object3D, text: string, labelY: number) {
  const capture = new THREE.Group()
  capture.name = 'capture'
  capture.visible = false
  capture.add(box)
  const label = makeLabel(text)
  label.position.y = labelY
  capture.add(label)
  parent.add(capture)
}

function addSolid(
  parent: THREE.Group,
  size: [number, number, number],
  position: [number, number, number],
  material: THREE.Material,
) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), material)
  mesh.position.set(position[0], position[1], position[2])
  mesh.castShadow = false
  mesh.receiveShadow = false
  mesh.raycast = () => {}
  parent.add(mesh)
}

const WHEEL_GEO = new THREE.CylinderGeometry(1, 1, 1, 20)
WHEEL_GEO.rotateZ(Math.PI / 2)

/** Side profile in the length/height plane. +X in the profile becomes the vehicle's front (+Z). */
function profileGeometry(points: Array<[number, number]>, width: number) {
  const shape = new THREE.Shape()
  shape.moveTo(points[0][0], points[0][1])
  for (let i = 1; i < points.length; i++) shape.lineTo(points[i][0], points[i][1])
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.016,
    bevelSegments: 1,
    curveSegments: 1,
  })
  geo.rotateY(-Math.PI / 2)
  geo.translate(width / 2, 0, 0)
  geo.computeVertexNormals()
  return geo
}

function addProfile(parent: THREE.Group, points: Array<[number, number]>, width: number, material: THREE.Material) {
  const mesh = new THREE.Mesh(profileGeometry(points, width), material)
  mesh.castShadow = false
  mesh.receiveShadow = false
  mesh.raycast = () => {}
  parent.add(mesh)
}

function addQuad(
  parent: THREE.Group,
  corners: Array<[number, number, number]>,
  material: THREE.Material,
) {
  const [a, b, c, d] = corners
  const geo = new THREE.BufferGeometry()
  geo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]],
      3,
    ),
  )
  geo.computeVertexNormals()
  const mesh = new THREE.Mesh(geo, material)
  mesh.raycast = () => {}
  parent.add(mesh)
}

function addWheel(
  parent: THREE.Group,
  x: number,
  z: number,
  radius: number,
  width: number,
  rubber: THREE.Material,
  metal: THREE.Material,
) {
  const tire = new THREE.Mesh(WHEEL_GEO, rubber)
  tire.scale.set(width, radius, radius)
  tire.position.set(x, radius, z)
  tire.raycast = () => {}
  const rim = new THREE.Mesh(WHEEL_GEO, metal)
  rim.scale.set(width * 0.7, radius * 0.58, radius * 0.58)
  rim.position.set(x, radius, z)
  rim.raycast = () => {}
  parent.add(tire, rim)
}

function attachBodyWires(vehicle: THREE.Group, material: THREE.ShaderMaterial) {
  const meshes: THREE.Mesh[] = []
  vehicle.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (!mesh.isMesh) return
    let parent: THREE.Object3D | null = mesh.parent
    while (parent) {
      if (parent.name === 'capture') return
      parent = parent.parent
    }
    meshes.push(mesh)
  })
  for (const mesh of meshes) {
    const edges = new THREE.EdgesGeometry(mesh.geometry, 24)
    tagStroke(edges)
    const lines = new THREE.LineSegments(edges, material)
    lines.name = 'body-wire'
    lines.raycast = () => {}
    lines.frustumCulled = false
    mesh.add(lines)
  }
}

/** Oncoming vehicles face +Z, toward the Audi. Sizes match the Audi (~1.85 long). */
function makeTrafficVehicle(kind: 'car' | 'truck', wire: THREE.ShaderMaterial) {
  const vehicle = new THREE.Group()
  const paint = new THREE.MeshStandardMaterial({
    color: kind === 'car' ? '#eceae4' : '#d4cfc6',
    metalness: 0.62,
    roughness: 0.32,
    emissive: '#2a211c',
    emissiveIntensity: 0.28,
    envMapIntensity: 0,
    transparent: true,
    depthWrite: true,
  })
  const glass = new THREE.MeshStandardMaterial({
    color: '#1a1918',
    metalness: 0.15,
    roughness: 0.08,
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  })
  const trim = new THREE.MeshStandardMaterial({
    color: '#3a3836',
    metalness: 0.4,
    roughness: 0.45,
    transparent: true,
    depthWrite: true,
  })
  const rubber = new THREE.MeshStandardMaterial({
    color: '#121214',
    roughness: 0.86,
    metalness: 0.04,
    transparent: true,
    depthWrite: true,
  })
  const metal = new THREE.MeshStandardMaterial({
    color: '#c8c6c2',
    metalness: 0.75,
    roughness: 0.28,
    transparent: true,
    depthWrite: true,
  })
  const lamp = new THREE.MeshBasicMaterial({ color: '#fff6ee', transparent: true, toneMapped: false })
  if (kind === 'car') {
    addProfile(
      vehicle,
      [
        [-0.84, 0.08],
        [-0.78, 0.22],
        [-0.58, 0.3],
        [-0.38, 0.46],
        [-0.2, 0.52],
        [0.16, 0.52],
        [0.42, 0.31],
        [0.7, 0.27],
        [0.84, 0.17],
        [0.86, 0.08],
      ],
      0.72,
      paint,
    )
    addQuad(vehicle, [[-0.28, 0.32, 0.4], [0.28, 0.32, 0.4], [0.26, 0.5, 0.18], [-0.26, 0.5, 0.18]], glass)
    addQuad(vehicle, [[-0.26, 0.32, -0.56], [0.26, 0.32, -0.56], [0.24, 0.47, -0.36], [-0.24, 0.47, -0.36]], glass)
    addQuad(vehicle, [[0.37, 0.34, 0.12], [0.37, 0.34, -0.28], [0.37, 0.48, -0.2], [0.37, 0.48, 0.08]], glass)
    addQuad(vehicle, [[-0.37, 0.34, -0.28], [-0.37, 0.34, 0.12], [-0.37, 0.48, 0.08], [-0.37, 0.48, -0.2]], glass)
    addSolid(vehicle, [0.3, 0.07, 0.02], [0, 0.15, 0.86], trim)
    addSolid(vehicle, [0.14, 0.055, 0.025], [-0.24, 0.19, 0.85], lamp)
    addSolid(vehicle, [0.14, 0.055, 0.025], [0.24, 0.19, 0.85], lamp)
    addSolid(vehicle, [0.05, 0.04, 0.07], [-0.4, 0.38, 0.22], paint)
    addSolid(vehicle, [0.05, 0.04, 0.07], [0.4, 0.38, 0.22], paint)
    addWheel(vehicle, -0.34, -0.5, 0.155, 0.14, rubber, metal)
    addWheel(vehicle, 0.34, -0.5, 0.155, 0.14, rubber, metal)
    addWheel(vehicle, -0.34, 0.52, 0.155, 0.14, rubber, metal)
    addWheel(vehicle, 0.34, 0.52, 0.155, 0.14, rubber, metal)
    const box = wireBox(0.86, 0.6, 1.8, wire)
    box.position.y = 0.3
    attachCapture(vehicle, box, 'car', 0.68)
  } else {
    addSolid(vehicle, [0.78, 0.16, 2.36], [0, 0.2, 0], trim)
    addProfile(
      vehicle,
      [
        [0.18, 0.22],
        [0.24, 0.4],
        [0.36, 0.76],
        [0.62, 0.78],
        [0.9, 0.4],
        [1.08, 0.32],
        [1.16, 0.16],
        [1.16, 0.1],
        [0.18, 0.1],
      ],
      0.82,
      paint,
    )
    addSolid(vehicle, [0.92, 0.66, 1.28], [0, 0.66, -0.42], paint)
    addSolid(vehicle, [0.86, 0.5, 0.02], [0, 0.68, -1.05], trim)
    addQuad(vehicle, [[-0.32, 0.42, 0.86], [0.32, 0.42, 0.86], [0.3, 0.74, 0.64], [-0.3, 0.74, 0.64]], glass)
    addSolid(vehicle, [0.36, 0.1, 0.02], [0, 0.22, 1.16], trim)
    addSolid(vehicle, [0.12, 0.07, 0.025], [-0.26, 0.28, 1.15], lamp)
    addSolid(vehicle, [0.12, 0.07, 0.025], [0.26, 0.28, 1.15], lamp)
    addSolid(vehicle, [0.06, 0.05, 0.08], [-0.44, 0.58, 0.7], paint)
    addSolid(vehicle, [0.06, 0.05, 0.08], [0.44, 0.58, 0.7], paint)
    addWheel(vehicle, -0.4, 0.86, 0.2, 0.16, rubber, metal)
    addWheel(vehicle, 0.4, 0.86, 0.2, 0.16, rubber, metal)
    addWheel(vehicle, -0.4, -0.72, 0.2, 0.16, rubber, metal)
    addWheel(vehicle, 0.4, -0.72, 0.2, 0.16, rubber, metal)
    const box = wireBox(1.06, 1.08, 2.5, wire)
    box.position.y = 0.54
    attachCapture(vehicle, box, 'truck', 1.16)
  }
  const bodyWire = sceneWireMaterial()
  vehicle.userData.bodyWire = bodyWire
  attachBodyWires(vehicle, bodyWire)
  vehicle.traverse((obj) => {
    obj.renderOrder = obj.name === 'label' ? 8 : 4
  })
  return vehicle
}

function pushSegment(out: number[], ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
  out.push(ax, ay, az, bx, by, bz)
}

function pushFrame(
  out: number[],
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  depth: number,
) {
  const x0 = x - width / 2
  const x1 = x + width / 2
  const y0 = y
  const y1 = y + height
  const z0 = z - depth / 2
  const z1 = z + depth / 2
  const v = [
    [x0, y0, z0],
    [x1, y0, z0],
    [x1, y0, z1],
    [x0, y0, z1],
    [x0, y1, z0],
    [x1, y1, z0],
    [x1, y1, z1],
    [x0, y1, z1],
  ]
  const edges = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 0],
    [4, 5],
    [5, 6],
    [6, 7],
    [7, 4],
    [0, 4],
    [1, 5],
    [2, 6],
    [3, 7],
  ]
  for (const [a, b] of edges) {
    pushSegment(out, v[a][0], v[a][1], v[a][2], v[b][0], v[b][1], v[b][2])
  }
  const floors = Math.max(2, Math.round(height / 0.055))
  for (let i = 1; i < floors; i++) {
    const fy = y0 + (height * i) / floors
    pushSegment(out, x0, fy, z0, x1, fy, z0)
    pushSegment(out, x1, fy, z0, x1, fy, z1)
    pushSegment(out, x1, fy, z1, x0, fy, z1)
    pushSegment(out, x0, fy, z1, x0, fy, z0)
  }
}

function cityMaterial(source: THREE.ShaderMaterial) {
  const mat = source.clone()
  mat.uniforms = {
    uProgress: { value: 0 },
    uOpacity: { value: 0 },
    uColor: { value: CYAN.clone() },
  }
  return mat
}

function makeTower(seed: number, material: THREE.ShaderMaterial) {
  const positions: number[] = []
  const n = Math.abs(Math.sin(seed * 12.9898) * 43758.5453) % 1
  const width = 0.36 + (seed % 3) * 0.08
  const depth = 0.4 + (seed % 4) * 0.07
  const height = 0.6 + n * 2.3
  const podium = height * 0.55
  pushFrame(positions, 0, 0, 0, width, podium, depth)
  pushFrame(positions, 0, podium, 0, width * 0.58, height - podium, depth * 0.55)
  if (n > 0.72) pushSegment(positions, 0, height, 0, 0, height + 0.3, 0)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  tagStroke(geometry)
  const lines = new THREE.LineSegments(geometry, material)
  lines.raycast = () => {}
  lines.frustumCulled = false
  lines.renderOrder = 3
  return lines
}

function buildDiorama(source: THREE.Object3D): HoloHandles {
  const root = new THREE.Group()
  root.name = 'systems-holo'
  root.raycast = () => {}
  const tilt = new THREE.Group()
  // Chase view: just above the trunk, looking up the road. Not a top-down shot.
  tilt.rotation.set(0.32, -0.2, 0)
  root.add(tilt)
  const sceneWire = sceneWireMaterial()

  const road = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vP;
      void main() {
        vP = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vP;
      void main() {
        float x = vP.x;
        float y = vP.y;
        vec3 asphalt = vec3(0.012, 0.012, 0.014);
        float edge = smoothstep(0.045, 0.0, abs(abs(x) - 1.7));
        float dashBand = smoothstep(0.04, 0.0, abs(x));
        float dash = step(0.52, fract(y * 0.42 + uTime * 0.85));
        float walkL = smoothstep(0.06, 0.0, abs(x + 2.35));
        float walkR = smoothstep(0.06, 0.0, abs(x - 2.35));
        vec3 col = asphalt;
        col = mix(col, vec3(0.95, 0.95, 0.93), edge);
        col = mix(col, vec3(1.0, 0.42, 0.1), dashBand * dash);
        col = mix(col, vec3(0.07, 0.07, 0.08), clamp(walkL + walkR, 0.0, 1.0));
        gl_FragColor = vec4(col, uOpacity);
      }
    `,
  })
  const roadGeo = new THREE.PlaneGeometry(16, 96)
  roadGeo.translate(0, 39, 0)
  const roadMesh = new THREE.Mesh(roadGeo, road)
  roadMesh.rotation.x = -Math.PI / 2
  roadMesh.position.y = 0
  roadMesh.raycast = () => {}
  roadMesh.renderOrder = 1
  tilt.add(roadMesh)
  const roadLines = new THREE.LineSegments(new THREE.BufferGeometry(), sceneWire)
  const roadPts: number[] = []
  const roadSegments = 140
  for (let i = 0; i < roadSegments; i++) {
    const y0 = -8.6 + (i / roadSegments) * 95
    const y1 = -8.6 + ((i + 1) / roadSegments) * 95
    roadPts.push(-1.7, y0, 0, -1.7, y1, 0, 1.7, y0, 0, 1.7, y1, 0)
    if (i % 2 === 0) roadPts.push(0, y0, 0, 0, y0 + (y1 - y0) * 0.45, 0)
  }
  roadLines.geometry.setAttribute('position', new THREE.Float32BufferAttribute(roadPts, 3))
  tagStroke(roadLines.geometry)
  roadLines.raycast = () => {}
  roadMesh.add(roadLines)

  const sky = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    uniforms: { uOpacity: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        vec3 left = vec3(0.16, 0.18, 0.55);
        vec3 right = vec3(1.0, 0.48, 0.16);
        vec3 col = mix(left, right, smoothstep(0.15, 0.9, vUv.x));
        col = mix(vec3(0.02, 0.03, 0.08), col, smoothstep(0.0, 0.55, vUv.y));
        gl_FragColor = vec4(col, uOpacity * 0.72);
      }
    `,
  })
  const span = WORLD_NEAR - WORLD_FAR
  const cityCount = 16
  const cityStep = span / cityCount
  const city: { lines: THREE.LineSegments; mat: THREE.ShaderMaterial; z0: number }[] = []
  for (const bank of [-3.15, 3.15]) {
    for (let i = 0; i < cityCount; i++) {
      const z0 = WORLD_FAR + i * cityStep + (bank > 0 ? cityStep * 0.4 : 0)
      const mat = cityMaterial(sceneWire)
      const lines = makeTower(i + bank * 3, mat)
      lines.position.set(bank, 0, z0)
      tilt.add(lines)
      city.push({ lines, mat, z0 })
    }
  }
  root.userData.city = city

  const clone = source.clone(true)
  clone.updateMatrixWorld(true)
  const box = new THREE.Box3()
  clone.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (!mesh.isMesh || !mesh.geometry.getAttribute('position')) return
    mesh.geometry.computeBoundingBox()
    if (!mesh.geometry.boundingBox) return
    box.union(mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld))
  })
  const size = box.getSize(new THREE.Vector3())
  const center = box.getCenter(new THREE.Vector3())
  const longest = Math.max(size.x, size.y, size.z, 0.0001)
  const fit = 1.85 / longest
  const body = new THREE.MeshStandardMaterial({
    color: BODY,
    metalness: 0.55,
    roughness: 0.38,
    envMapIntensity: 0,
  })
  const glass = new THREE.MeshStandardMaterial({
    color: '#9aa8ad',
    metalness: 0.08,
    roughness: 0.12,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
    side: THREE.DoubleSide,
    envMapIntensity: 0,
  })
  const interior = new THREE.MeshStandardMaterial({
    color: '#070708',
    metalness: 0.18,
    roughness: 0.8,
    envMapIntensity: 0,
  })
  const wheel = new THREE.MeshStandardMaterial({
    color: '#0b0b0d',
    metalness: 0.3,
    roughness: 0.72,
    envMapIntensity: 0,
  })
  const cage = sceneWireMaterial()
  const carSize = box.getSize(new THREE.Vector3())
  clone.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (!mesh.isMesh) return
    mesh.castShadow = false
    mesh.receiveShadow = false
    mesh.raycast = () => {}
    const named = mesh.material as THREE.Material | THREE.Material[]
    const matName = (Array.isArray(named) ? named[0]?.name : named?.name) ?? ''
    const part = new THREE.Box3().setFromObject(mesh)
    const partSize = part.getSize(new THREE.Vector3())
    const partCenter = part.getCenter(new THREE.Vector3())
    const ny = (partCenter.y - box.min.y) / carSize.y
    const nx = (partCenter.x - box.min.x) / carSize.x
    const lowWheel = ny < 0.34 && partSize.x < carSize.x * 0.2 && (partSize.z < carSize.z * 0.22 || Math.abs(partCenter.z - center.z) > carSize.z * 0.22)
    const shell =
      partSize.x > carSize.x * 0.7 ||
      partSize.z > carSize.z * 0.7 ||
      part.min.x < box.min.x + carSize.x * 0.08 ||
      part.max.x > box.max.x - carSize.x * 0.08 ||
      part.min.z < box.min.z + carSize.z * 0.12 ||
      part.max.z > box.max.z - carSize.z * 0.12
    const cabin = nx > 0.2 && nx < 0.8 && ny > 0.22 && ny < 0.86 && !shell && partSize.x < carSize.x * 0.55 && partSize.z < carSize.z * 0.6
    if (/glass/i.test(matName)) mesh.material = glass
    else if (lowWheel) mesh.material = wheel
    else if (cabin) mesh.material = interior
    else mesh.material = body
    const verts = mesh.geometry.getAttribute('position')?.count ?? 0
    if (verts > 0 && verts < 160000) {
      const edges = new THREE.EdgesGeometry(mesh.geometry, verts > 40000 ? 50 : 28)
      if (edges.getAttribute('position').count <= 24000) {
        tagStroke(edges)
        const lines = new THREE.LineSegments(edges, cage)
        lines.name = 'audi-wire'
        lines.raycast = () => {}
        lines.frustumCulled = false
        lines.visible = false
        mesh.add(lines)
      } else edges.dispose()
    }
  })
  const pivot = new THREE.Group()
  clone.scale.setScalar(fit)
  clone.position.copy(center).multiplyScalar(-fit)
  pivot.add(clone)
  // The mesh's +X is the trunk. -90° yaw puts the rear toward the camera and the nose down the road.
  pivot.rotation.y = -Math.PI / 2
  const carHeight = size.y * fit
  pivot.position.set(0.96, carHeight * 0.5, 2.3)
  tilt.add(pivot)

  // Opposite lane is centered between the center dashes (x=0) and the left edge (x=-1.7).
  const oncomingLane = -0.85
  const lead = makeTrafficVehicle('car', sceneWire)
  lead.userData.lane = oncomingLane
  lead.userData.z0 = -1.2
  lead.userData.rate = 1
  lead.userData.dir = 1
  lead.name = 'lead-car'
  tilt.add(lead)

  const far = makeTrafficVehicle('truck', sceneWire)
  far.userData.lane = oncomingLane
  far.userData.z0 = -1.2 + (WORLD_NEAR - WORLD_FAR) * 0.5
  far.userData.rate = 1
  far.userData.dir = 1
  far.name = 'far-car'
  tilt.add(far)

  const personMat = new THREE.MeshBasicMaterial({
    color: CYAN,
    transparent: true,
    opacity: 0.35,
    toneMapped: false,
  })
  const makePerson = (x: number, z: number, scale: number) => {
    const person = new THREE.Group()
    const mat = personMat.clone()
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.16, 0.04), mat)
    torso.position.y = 0.12
    torso.raycast = () => {}
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), mat)
    head.position.y = 0.24
    head.raycast = () => {}
    person.add(torso, head)
    const marker = wireBox(0.14, 0.32, 0.1, sceneWire)
    marker.position.y = 0.16
    attachCapture(person, marker, 'pedestrian', 0.4)
    person.position.set(x, 0, z)
    person.scale.setScalar(scale)
    person.name = 'person'
    person.traverse((obj) => {
      obj.renderOrder = obj.name === 'label' ? 8 : 4
    })
    tilt.add(person)
    return person
  }
  const personA = makePerson(2.35, 0, 0.85)
  personA.userData.lane = 2.35
  personA.userData.z0 = 1.4
  personA.userData.rate = 0.84
  personA.userData.dir = 1
  const personB = makePerson(-2.35, 0, 0.85)
  personB.userData.lane = -2.35
  personB.userData.z0 = 6.2
  personB.userData.rate = 0.84
  personB.userData.dir = 1
  root.userData.traffic = [lead, far, personA, personB]

  // Mid-windshield, just proud of the glass. Nose is -X. The wedge runs off the screen.
  const lens = new THREE.Vector3(LDWS_APEX_X, 0.17, 0)
  const lidar = ldwsTriangle(lens, LDWS_FOV, LDWS_REACH, -carHeight * 0.5 + 0.02)
  root.userData.pivot = pivot
  pivot.add(lidar.group)

  return {
    root,
    body,
    glass,
    interior,
    wheel,
    road,
    sky,
    lidar: lidar.material,
    lidarFill: lidar.fillMat,
    cage,
    cageLines: new THREE.LineSegments(),
    sceneWire,
    person: personMat,
  }
}

export function SystemsHologram() {
  const gltf = useGLTF(AUDI_URL, false, false, withAsyncMeshopt)
  const { camera } = useThree()
  const holo = useMemo(() => buildDiorama(gltf.scene), [gltf.scene])
  const index = SERVICE_STAGE.findIndex((line) => line.id === 'systems')
  const warmup = useRef(0)

  useEffect(() => {
    boot.mark('systems')
  }, [])

  useFrame(() => {
    const group = holo.root
    // Upload the car to the GPU while the loader is still up, so the first
    // scroll into this scene does not stall.
    if (warmup.current < 2) {
      warmup.current += 1
      group.visible = true
      group.position.set(0, 0, 0)
      group.scale.setScalar(0.02)
      group.traverse((obj) => {
        obj.frustumCulled = false
      })
      return
    }
    if (!stageLines.ready || index < 0) {
      group.visible = false
      return
    }
    const { offset } = linePresence(stageLines.scrolled, stageLines.centers[index], stageLines.span)
    const dist = Math.abs(offset)
    const persp = camera as THREE.PerspectiveCamera
    const halfH = Math.tan(((persp.fov || 34) * Math.PI) / 360) * Math.max(0.5, persp.position.z)
    const halfW = halfH * persp.aspect
    const pass = glassPass(dist)
    const shown = dist < 0.98
    group.visible = shown
    if (!shown) return
    const fit = Math.min(1, (halfW * 1.15) / 5)
    // Enter from the pedestal. On the way out, hold the finished scene and let the page cover it.
    const leaving = offset > 0
    group.visible = shown && !(leaving && offset > 0.5)
    if (!group.visible) return
    const collapse = leaving ? 1 : 1 - THREE.MathUtils.smoothstep(dist, 0.04, 0.78)
    group.position.y = LOGO_HOVER_Y + offset * halfH * (leaving ? 0.12 : GLASS_TRAVEL)
    group.scale.setScalar(fit * (leaving ? 1 : 0.14 + 0.86 * collapse))
    const solid = leaving ? 1 : pass.solid
    const wireOpacity = leaving ? 0 : pass.wireOpacity
    const draw = leaving ? 1 : pass.wireProgress
    const time = performance.now() * 0.001
    const fading = solid < 0.98
    holo.body.transparent = fading
    holo.body.opacity = solid
    holo.body.depthWrite = solid > 0.85
    holo.interior.transparent = fading
    holo.interior.opacity = solid
    holo.interior.depthWrite = solid > 0.85
    holo.glass.opacity = 0.35 * solid
    holo.wheel.transparent = fading
    holo.wheel.opacity = solid
    holo.wheel.depthWrite = solid > 0.85
    holo.road.uniforms.uTime.value = time
    holo.road.uniforms.uOpacity.value = solid
    holo.road.depthWrite = solid > 0.9
    holo.sky.uniforms.uOpacity.value = solid
    const projection = Math.max(solid, wireOpacity)
    const projectionDraw = solid > 0.9 ? 1 : draw
    const scanPhase = (time * 0.65) % 2
    holo.lidar.uniforms.uProgress.value = projectionDraw
    holo.lidar.uniforms.uOpacity.value = projection * 0.42
    holo.lidarFill.uniforms.uProgress.value = projectionDraw
    holo.lidarFill.uniforms.uOpacity.value = projection
    holo.lidarFill.uniforms.uScan.value = scanPhase < 1 ? scanPhase : 2 - scanPhase
    holo.cage.uniforms.uProgress.value = draw
    holo.cage.uniforms.uOpacity.value = wireOpacity
    const audiWire = wireOpacity > 0.03 && draw > 0.004
    group.traverse((obj) => {
      if (obj.name === 'audi-wire') obj.visible = audiWire
    })
    holo.sceneWire.uniforms.uProgress.value = draw
    holo.sceneWire.uniforms.uOpacity.value = Math.max(wireOpacity, solid)
    holo.person.opacity = solid * 0.85
    const present = Math.max(solid, wireOpacity)
    const scroll = time * SCROLL
    const city = (group.userData.city ?? []) as { lines: THREE.LineSegments; mat: THREE.ShaderMaterial; z0: number }[]
    for (const tower of city) {
      const z = wrapRange(tower.z0 + scroll)
      tower.lines.position.z = z
      const emerge = THREE.MathUtils.smoothstep(z, -6.6, -3.4)
      tower.mat.uniforms.uProgress.value = draw
      tower.mat.uniforms.uOpacity.value = emerge * present
    }
    const pivot = group.userData.pivot as THREE.Object3D | undefined
    const halfAngle = Math.tan((LDWS_FOV * 0.5 * Math.PI) / 180)
    const traffic = (group.userData.traffic ?? []) as THREE.Object3D[]
    for (const item of traffic) {
      const rate = (item.userData.rate as number) ?? 1
      const z0 = (item.userData.z0 as number) ?? 0
      const lane = (item.userData.lane as number) ?? 0
      const dir = (item.userData.dir as number) ?? 1
      const z = wrapRange(z0 + scroll * rate * dir)
      item.position.x = lane
      item.position.z = z
      const emerge = THREE.MathUtils.smoothstep(z, -6.6, -3.2)
      const alpha = emerge * solid
      item.traverse((obj) => {
        const mesh = obj as THREE.Mesh
        const mat = mesh.material as THREE.Material | undefined
        if (mat && 'opacity' in mat && !(mat instanceof THREE.ShaderMaterial)) {
          ;(mat as THREE.Material & { opacity: number }).opacity = alpha
        }
      })
      const bodyWire = item.userData.bodyWire as THREE.ShaderMaterial | undefined
      if (bodyWire) {
        bodyWire.uniforms.uProgress.value = draw
        bodyWire.uniforms.uOpacity.value = emerge * wireOpacity
      }
      const capture = item.getObjectByName('capture')
      if (!capture || !pivot) continue
      const localX = z - pivot.position.z
      const localZ = -(lane - pivot.position.x)
      const along = LDWS_APEX_X - localX
      const inside = along > 0.25 && along < LDWS_REACH && Math.abs(localZ) <= halfAngle * along
      capture.visible = inside && emerge > 0.55
    }
  })

  return <primitive object={holo.root} />
}
