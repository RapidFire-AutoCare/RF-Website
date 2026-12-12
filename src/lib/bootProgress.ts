/**
 * First-paint load progress. Watches asset responses as their callers read
 * them, so nothing is downloaded or decoded twice.
 */

type Item = { loaded: number; total: number; done: boolean }
type Mark = 'logo' | 'parts' | 'systems'

const ASSET = /\.(glb|gltf|stl|obj|wasm)(\?|$)/i
const files = new Map<string, Item>()
const marks = new Set<Mark>()
const revealers = new Set<() => void>()

let mode: 'pending' | 'heavy' | 'skip' = 'pending'
let render = 0
let finished = false
let opened = false
let pass = 0
const replayers = new Set<() => void>()
let label = 'Preparing the bay'
let labelLock = false
let labelAt = 0
let skipAt = 0
let skipTimer = 0
let watchdog = 0
let holdSince = 0

function keyOf(url: string) {
  try {
    return new URL(url, location.href).pathname
  } catch {
    return url
  }
}

function labelFor(url: string) {
  const path = url.toLowerCase()
  if (path.includes('audi') || path.includes('/systems/')) return 'Preparing systems'
  if (path.includes('windshield') || path.includes('/glass')) return 'Preparing glass'
  if (path.includes('collision')) return 'Preparing collision'
  if (path.includes('mechanical')) return 'Preparing mechanical'
  return 'Preparing the bay'
}

function note(url: string, loaded: number, total: number, ended: boolean) {
  const key = keyOf(url)
  let item = files.get(key)
  if (!item) {
    item = { loaded: 0, total: total || loaded || 1, done: false }
    files.set(key, item)
  }
  if (total > 0) item.total = total
  item.loaded = Math.max(item.loaded, loaded)
  if (ended) {
    item.done = true
    item.loaded = Math.max(item.loaded, item.total || item.loaded)
    if (item.loaded > 0) item.total = item.loaded
  } else if (item.total > 0 && item.loaded >= item.total) {
    item.done = true
  }
  if (!labelLock) {
    const next = labelFor(url)
    const now = performance.now()
    if (next !== label && now - labelAt > 220) {
      label = next
      labelAt = now
    }
  }
}

type StageName = 'mechanical' | 'glass' | 'collision' | 'systems'

function stageOf(key: string): StageName | null {
  const path = key.toLowerCase()
  if (path.includes('/systems/') || path.includes('audi')) return 'systems'
  if (path.includes('windshield') || path.includes('/glass')) return 'glass'
  if (path.includes('collision')) return 'collision'
  if (path.includes('mechanical')) return 'mechanical'
  return null
}

function tally() {
  let loaded = 0
  let total = 0
  const stageLoaded: Record<StageName, number> = {
    mechanical: 0,
    glass: 0,
    collision: 0,
    systems: 0,
  }
  const stageTotal: Record<StageName, number> = {
    mechanical: 0,
    glass: 0,
    collision: 0,
    systems: 0,
  }
  for (const [key, item] of files) {
    const cap = Math.max(item.total, 1)
    total += cap
    loaded += Math.min(item.loaded, cap)
    const stage = stageOf(key)
    if (!stage) continue
    stageTotal[stage] += cap
    stageLoaded[stage] += Math.min(item.loaded, cap)
  }
  const stages: Record<StageName, number> = {
    mechanical: 0,
    glass: 0,
    collision: 0,
    systems: 0,
  }
  for (const name of Object.keys(stages) as StageName[]) {
    stages[name] = stageTotal[name] > 0 ? stageLoaded[name] / stageTotal[name] : 0
  }
  if (labelLock) {
    stages.mechanical = 1
    stages.glass = 1
    stages.collision = 1
    stages.systems = Math.max(stages.systems, render)
  }
  return { ratio: total <= 0 ? 0.02 : loaded / total, stages }
}

function easeOut(t: number) {
  const x = Math.min(1, Math.max(0, t))
  return 1 - (1 - x) ** 3
}

function visualTarget(now: number, ratio: number) {
  if (finished) return 100
  if (mode === 'skip') return easeOut((now - skipAt) / 780) * 96
  const bytes = Math.min(1, Math.max(0, ratio))
  if (bytes > 0.98 && render < 1) {
    if (!holdSince) holdSince = now
  } else {
    holdSince = 0
  }
  // Bytes top out at 84. Keep creeping while shaders and the car finish
  // so the ring never looks stuck.
  const creep = holdSince ? Math.min(12, (now - holdSince) / 600) : 0
  return Math.min(98, bytes * 84 + render * 8 + creep)
}

function notify() {
  for (const fn of revealers) fn()
}

function finish() {
  if (finished) return
  finished = true
  opened = true
  window.clearTimeout(watchdog)
  window.clearTimeout(skipTimer)
}

function armWatchdog() {
  window.clearTimeout(watchdog)
  watchdog = window.setTimeout(() => finish(), 120_000)
}

const MODEL_CACHE = 'rf-models-v1'
const buffers = new Map<string, Promise<ArrayBuffer>>()
const warmQueue: string[] = []
let warming = false

function absoluteUrl(input: RequestInfo | URL) {
  const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  return new URL(raw, location.href).href
}

function assetCache() {
  if (!('caches' in window)) return Promise.resolve(null)
  return caches.open(MODEL_CACHE).catch(() => null)
}

/** One in-flight read per URL. Later visits reuse memory, then Cache Storage. */
function loadBuffer(abs: string): Promise<ArrayBuffer> {
  const running = buffers.get(abs)
  if (running) return running
  const job = (async () => {
    const cache = await assetCache()
    const hit = cache ? await cache.match(abs) : undefined
    if (hit) {
      const buf = await hit.arrayBuffer()
      note(abs, buf.byteLength, buf.byteLength, true)
      return buf
    }
    const res = await origFetch(abs)
    if (!res.ok || !res.body) throw new Error(`Failed to load ${abs}`)
    const declared = Number(res.headers.get('Content-Length') || res.headers.get('X-File-Size') || 0)
    const reader = res.body.getReader()
    const chunks: Uint8Array[] = []
    let loaded = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      chunks.push(value)
      loaded += value.byteLength
      note(abs, loaded, declared || loaded, false)
    }
    const bytes = new Uint8Array(loaded)
    let offset = 0
    for (const chunk of chunks) {
      bytes.set(chunk, offset)
      offset += chunk.byteLength
    }
    note(abs, loaded, loaded, true)
    if (cache) {
      void cache
        .put(
          abs,
          new Response(bytes.slice().buffer, {
            headers: { 'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream' },
          }),
        )
        .catch(() => {})
    }
    return bytes.buffer
  })().catch((err) => {
    buffers.delete(abs)
    throw err
  })
  buffers.set(abs, job)
  return job
}

let origFetch: typeof window.fetch = window.fetch.bind(window)

function installFetch() {
  const current = window.fetch
  if ((current as { __rf?: boolean }).__rf) return
  origFetch = current.bind(window)
  const wrapped = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const abs = absoluteUrl(input)
    let path = abs
    try {
      path = new URL(abs).pathname
    } catch {
      /* keep raw */
    }
    if (!ASSET.test(path)) return origFetch(input, init)
    const buf = await loadBuffer(abs)
    return new Response(buf.slice(0), { status: 200 })
  }) as typeof window.fetch & { __rf?: boolean }
  wrapped.__rf = true
  window.fetch = wrapped
}

installFetch()

export const boot = {
  expect(url: string, bytes: number) {
    const key = keyOf(url)
    const item = files.get(key)
    if (!item) files.set(key, { loaded: 0, total: Math.max(bytes, 1), done: false })
    else if (!item.done && item.loaded === 0) item.total = Math.max(item.total, bytes)
  },
  armHeavy() {
    if (finished || mode === 'skip') return
    mode = 'heavy'
    armWatchdog()
  },
  skip() {
    if (finished || mode === 'skip') return
    mode = 'skip'
    if (!skipAt) skipAt = performance.now()
    armWatchdog()
    window.clearTimeout(skipTimer)
    const token = ++pass
    const fonts = document.fonts?.ready ?? Promise.resolve()
    void Promise.all([
      Promise.race([
        fonts.catch(() => undefined),
        new Promise<void>((resolve) => window.setTimeout(resolve, 1200)),
      ]),
      new Promise<void>((resolve) => {
        skipTimer = window.setTimeout(resolve, 760)
      }),
    ]).then(() => {
      if (token === pass) finish()
    })
  },
  /** Show the loader again. Scene marks must be earned by the new mount. */
  replay() {
    pass += 1
    finished = false
    holdSince = 0
    labelLock = false
    label = 'Preparing the bay'
    render = 0
    marks.clear()
    mode = 'heavy'
    armWatchdog()
    for (const fn of replayers) fn()
  },
  onReplay(fn: () => void) {
    replayers.add(fn)
    return () => replayers.delete(fn)
  },
  hasOpened() {
    return opened
  },
  warm(urls: string[]) {
    for (const url of urls) {
      if (url.includes('AudiStaticMesh')) continue
      if (warmQueue.includes(url)) continue
      warmQueue.push(url)
    }
    if (warming) return
    warming = true
    void (async () => {
      try {
        while (warmQueue.length) {
          const url = warmQueue.shift()
          if (!url || files.get(keyOf(url))?.done) continue
          try {
            await loadBuffer(absoluteUrl(url))
          } catch {
            /* next file */
          }
          await new Promise((resolve) => window.setTimeout(resolve, 48))
        }
      } finally {
        warming = false
        if (warmQueue.length) boot.warm([])
      }
    })()
  },
  isHeavy() {
    return mode === 'heavy'
  },
  mark(id: Mark) {
    marks.add(id)
  },
  /** The hero can open once the logo is on the GPU. The rest of the library keeps loading. */
  heroReady() {
    return mode === 'heavy' && marks.has('logo')
  },
  heavyReady() {
    return mode === 'heavy' && marks.has('logo') && marks.has('parts') && marks.has('systems')
  },
  setRender(value: number) {
    render = Math.max(render, Math.min(1, value))
  },
  setLabel(value: string) {
    label = value
    labelLock = true
  },
  finish,
  isFinished() {
    return finished
  },
  snapshot(now = performance.now()) {
    const { ratio, stages } = tally()
    return { target: visualTarget(now, ratio), label, finished, stages }
  },
  onReveal(fn: () => void) {
    revealers.add(fn)
    return () => {
      revealers.delete(fn)
    }
  },
  reveal: notify,
}
