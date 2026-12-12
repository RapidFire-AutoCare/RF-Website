import { MeshoptDecoder } from 'three-stdlib'

type Job = {
  id: number
  count: number
  size: number
  source: ArrayBuffer
  mode: string
  filter?: string
}

const decoder = (typeof MeshoptDecoder === 'function' ? MeshoptDecoder() : MeshoptDecoder) as unknown as {
  ready: Promise<void>
  decodeGltfBuffer: (
    target: Uint8Array,
    count: number,
    size: number,
    source: Uint8Array,
    mode: string,
    filter?: string,
  ) => void
}
const queue: Job[] = []
let busy = false

async function drain() {
  if (busy) return
  busy = true
  try {
    await decoder.ready
    while (queue.length) {
      const job = queue.shift()
      if (!job) continue
      const result = new ArrayBuffer(job.count * job.size)
      decoder.decodeGltfBuffer(
        new Uint8Array(result),
        job.count,
        job.size,
        new Uint8Array(job.source),
        job.mode,
        job.filter,
      )
      self.postMessage({ id: job.id, result }, { transfer: [result] })
    }
  } finally {
    busy = false
    if (queue.length) void drain()
  }
}

self.onmessage = (event: MessageEvent<Job>) => {
  queue.push(event.data)
  void drain()
}
