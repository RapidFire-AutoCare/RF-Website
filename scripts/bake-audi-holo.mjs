/**
 * The showroom Audi is about 4.3 million triangles. The systems hologram
 * only needs the silhouette, so this writes a small GLB beside the source.
 */
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { Worker as NodeWorker } from 'node:worker_threads'
import { fileURLToPath, pathToFileURL } from 'node:url'
import * as THREE from 'three'
import { FileLoader } from 'three'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { MeshoptSimplifier } from 'meshoptimizer'

if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class FileReader {
    constructor() {
      this.result = null
      this.onloadend = null
    }
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((buffer) => {
        this.result = buffer
        this.onloadend?.()
      })
    }
    readAsDataURL(blob) {
      blob.arrayBuffer().then((buffer) => {
        this.result = `data:application/octet-stream;base64,${Buffer.from(buffer).toString('base64')}`
        this.onloadend?.()
      })
    }
  }
}

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const srcPath = join(root, 'public/brand/models/systems/AudiStaticMesh.glb')
const outPath = join(root, 'public/brand/models/systems/audi-holo.glb')

const workerDir = mkdtempSync(join(tmpdir(), 'audi-draco-'))
let workerSeq = 0
const NativeBlob = globalThis.Blob
globalThis.Blob = class CapturedBlob extends NativeBlob {
  constructor(parts, options) {
    super(parts, options)
    this.parts = parts
  }
}
globalThis.URL.createObjectURL = (blob) => {
  const text = (blob.parts ?? []).map((part) => (typeof part === 'string' ? part : '')).join('')
  const file = join(workerDir, `draco-${++workerSeq}.cjs`)
  writeFileSync(
    file,
    `const { parentPort } = require('node:worker_threads');\nglobalThis.postMessage = function (data, transfer) { parentPort.postMessage(data, transfer); };\nglobalThis.self = globalThis;\nvar onmessage = null;\nglobalThis.onmessage = null;\nparentPort.on('message', (data) => { const handler = typeof onmessage === 'function' ? onmessage : globalThis.onmessage; if (typeof handler === 'function') handler({ data }); });\n${text}`,
  )
  return pathToFileURL(file).href
}
globalThis.Worker = class {
  constructor(url) {
    this._worker = new NodeWorker(fileURLToPath(url))
    this._worker.on('message', (data) => {
      this.onmessage?.({ data })
    })
    this._worker.on('error', (error) => {
      this.onerror?.(error)
    })
  }
  postMessage(data, transfer) {
    this._worker.postMessage(data, transfer)
  }
  terminate() {
    return this._worker.terminate()
  }
}

const fileLoad = FileLoader.prototype.load
FileLoader.prototype.load = function (url, onLoad, onProgress, onError) {
  if (String(url).startsWith('file:')) {
    const path = fileURLToPath(url)
    const data = readFileSync(path)
    const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)
    onLoad(this.responseType === 'arraybuffer' ? buffer : data.toString())
    return
  }
  return fileLoad.call(this, url, onLoad, onProgress, onError)
}

await MeshoptSimplifier.ready
const loader = new GLTFLoader()
const draco = new DRACOLoader()
draco.setDecoderPath(`${pathToFileURL(join(root, 'node_modules/three/examples/jsm/libs/draco/gltf')).href}/`)
loader.setDRACOLoader(draco)
const bytes = readFileSync(srcPath)
const gltf = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')
gltf.scene.updateMatrixWorld(true)

const parts = []
gltf.scene.traverse((obj) => {
  if (!obj.isMesh) return
  const geometry = obj.geometry.clone()
  geometry.applyMatrix4(obj.matrixWorld)
  parts.push(geometry)
})
const merged = mergeGeometries(parts, false)
for (const geometry of parts) geometry.dispose()
const welded = mergeVertices(merged, 0.15)
if (welded !== merged) merged.dispose()

const position = welded.getAttribute('position')
const index = welded.getIndex()
const positions = new Float32Array(position.array)
const indices = index ? new Uint32Array(index.array) : new Uint32Array(position.count).map((_, i) => i)
const sourceTris = indices.length / 3
const target = 110000 * 3
const [simplified, error] = MeshoptSimplifier.simplify(indices, positions, 3, target, 0.02, ['Permissive'])
const remap = new Map()
const next = []
const kept = []
const corner = (id) => {
  let n = remap.get(id)
  if (n === undefined) {
    n = next.length / 3
    remap.set(id, n)
    next.push(positions[id * 3], positions[id * 3 + 1], positions[id * 3 + 2])
  }
  return n
}
for (let i = 0; i < simplified.length; i += 3) {
  const a = simplified[i]
  const b = simplified[i + 1]
  const c = simplified[i + 2]
  if (a === b || b === c || a === c) continue
  kept.push(corner(a), corner(b), corner(c))
}
const geometry = new THREE.BufferGeometry()
geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(next), 3))
geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(kept), 1))
const creased = toCreasedNormals(geometry, (40 * Math.PI) / 180)
geometry.dispose()
welded.dispose()
creased.computeBoundingBox()
creased.computeBoundingSphere()
const mesh = new THREE.Mesh(creased, new THREE.MeshStandardMaterial({ color: '#3d86d6', metalness: 0.45, roughness: 0.38 }))
const exporter = new GLTFExporter()
const glb = await exporter.parseAsync(mesh, { binary: true })
writeFileSync(outPath, Buffer.from(glb))
creased.dispose()
console.log(
  `${sourceTris} → ${kept.length / 3} tris  error ${(error * 100).toFixed(2)}%  ${(glb.byteLength / 1024).toFixed(0)} KB`,
)
process.exit(0)
