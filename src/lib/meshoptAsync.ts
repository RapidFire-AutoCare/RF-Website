import type { GLTFLoader } from 'three-stdlib'

type Pending = {
  resolve: (value: Uint8Array) => void
  reject: (reason: unknown) => void
}

let worker: Worker | null = null
let nextId = 0
const pending = new Map<number, Pending>()

function decoderWorker() {
  if (worker) return worker
  worker = new Worker(new URL('../workers/meshoptDecode.worker.ts', import.meta.url), {
    type: 'module',
  })
  worker.onmessage = (event: MessageEvent<{ id: number; result?: ArrayBuffer; error?: string }>) => {
    const job = pending.get(event.data.id)
    if (!job) return
    pending.delete(event.data.id)
    if (event.data.error || !event.data.result) job.reject(new Error(event.data.error || 'Meshopt decode failed'))
    else job.resolve(new Uint8Array(event.data.result))
  }
  worker.onerror = (event) => {
    for (const job of pending.values()) job.reject(event.error ?? new Error('Meshopt worker failed'))
    pending.clear()
  }
  return worker
}

/** Meshopt decode off the main thread. GLTFLoader uses this instead of a blocking wasm call. */
export const asyncMeshoptDecoder = {
  ready: Promise.resolve(),
  supported: true,
  decodeGltfBufferAsync(count: number, stride: number, source: Uint8Array, mode: string, filter?: string) {
    const id = nextId++
    const copy = source.slice()
    return new Promise<Uint8Array>((resolve, reject) => {
      pending.set(id, { resolve, reject })
      decoderWorker().postMessage(
        {
          id,
          count,
          size: stride,
          source: copy.buffer,
          mode,
          filter,
        },
        [copy.buffer],
      )
    }).then(async (decoded) => {
      await new Promise((resolve) => window.setTimeout(resolve, 0))
      return decoded
    })
  },
}

export function withAsyncMeshopt(loader: GLTFLoader) {
  loader.setMeshoptDecoder(asyncMeshoptDecoder)
}
