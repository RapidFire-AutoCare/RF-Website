/**
 * Bake the dense service scans into indexed GLBs.
 * meshoptimizer's error cap keeps the surface within a fraction of a percent
 * of the scan, which is sub-pixel at the size these parts hover. Hard edges
 * stay creased so the parts do not turn into smooth blobs.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

// GLTFExporter reads blobs through FileReader, which Node does not provide.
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
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as THREE from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { STLLoader } from 'three/addons/loaders/STLLoader.js'
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { MeshoptSimplifier } from 'meshoptimizer'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const files = [
  ['mechanical/turbo_2.stl', 'mechanical/turbo_2.glb'],
  ['mechanical/crankshaft.stl', 'mechanical/crankshaft.glb'],
  ['mechanical/transmission.stl', 'mechanical/transmission.glb'],
  ['collision/door.stl', 'collision/door.glb'],
  ['collision/bumper.stl', 'collision/bumper.glb'],
  ['collision/wheel.stl', 'collision/wheel.glb'],
]

await MeshoptSimplifier.ready
const loader = new STLLoader()
const exporter = new GLTFExporter()

function compact(indices, positions) {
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
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i]
    const b = indices[i + 1]
    const c = indices[i + 2]
    if (a === b || b === c || a === c) continue
    kept.push(corner(a), corner(b), corner(c))
  }
  return {
    index: new Uint32Array(kept),
    position: new Float32Array(next),
  }
}

for (const [srcRel, outRel] of files) {
  const buf = readFileSync(join(root, 'public/brand/models', srcRel))
  const array = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)
  const parsed = loader.parse(array)
  const srcPos = parsed.getAttribute('position')
  const positions = new Float32Array(srcPos.count * 3)
  const indices = new Uint32Array(srcPos.count)
  for (let i = 0; i < srcPos.count; i++) {
    positions[i * 3] = srcPos.getX(i)
    positions[i * 3 + 1] = srcPos.getY(i)
    positions[i * 3 + 2] = srcPos.getZ(i)
    indices[i] = i
  }
  const sourceTris = indices.length / 3
  const target = Math.max(9000, Math.floor((sourceTris * 0.28) / 3) * 3) * 3
  const [simplified, error] = MeshoptSimplifier.simplifySloppy(
    indices,
    positions,
    3,
    null,
    target,
    0.0045,
  )
  const packed = compact(simplified, positions)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(packed.position, 3))
  geometry.setIndex(new THREE.BufferAttribute(packed.index, 1))
  const creased = toCreasedNormals(geometry, (35 * Math.PI) / 180)
  geometry.dispose()
  creased.computeBoundingBox()
  creased.computeBoundingSphere()
  const mesh = new THREE.Mesh(creased, new THREE.MeshStandardMaterial())
  const glb = await exporter.parseAsync(mesh, { binary: true })
  const outPath = join(root, 'public/brand/models', outRel)
  mkdirSync(dirname(outPath), { recursive: true })
  writeFileSync(outPath, Buffer.from(glb))
  creased.dispose()
  const kept = packed.index.length / 3
  console.log(
    `${srcRel}  ${sourceTris} → ${kept} tris  error ${(error * 100).toFixed(2)}%  ${(glb.byteLength / 1024).toFixed(0)} KB`,
  )
}
