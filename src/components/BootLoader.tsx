import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { DRACO_PATH, MODEL_PATH, SYSTEMS_MODEL_PATH } from '../brand'
import { SERVICE_STAGE } from '../content/serviceStage'
import { cameraSettleAt, msUntil } from '../introTimeline'
import { boot } from '../lib/bootProgress'

const SIZES: Record<string, number> = {
  'rf-logo.glb': 1_812_156,
  'AudiStaticMesh-compressed.glb': 40_281_820,
  'piston.stl': 895_284,
  'head_gasket_3.stl': 659_484,
  'transmission.glb': 1_714_044,
  'crankshaft.glb': 2_050_656,
  'engine_block.stl': 2_458_384,
  'turbo_2.glb': 3_257_896,
  'ws_base.obj': 1_326_683,
  'mirror.stl': 451_384,
  'door.stl': 2_250_784,
  'bumper.stl': 2_615_184,
  'wheel.glb': 6_543_752,
}

function bytesFor(url: string) {
  const name = url.split('/').pop() ?? ''
  return SIZES[name] ?? 1_500_000
}

function modelUrls() {
  const urls = [
    MODEL_PATH,
    SYSTEMS_MODEL_PATH,
    `${DRACO_PATH}draco_decoder.wasm`,
  ]
  for (const line of SERVICE_STAGE) {
    for (const model of line.models) urls.push(model.url)
  }
  return urls
}

function drive(root: HTMLElement) {
  const arc = document.getElementById('boot-arc')
  const pct = document.getElementById('boot-pct')
  const status = document.getElementById('boot-status')
  const fill = document.getElementById('boot-fill')
  const chips = [...root.querySelectorAll<HTMLElement>('.boot__stage')]
  const radius = arc ? Number(arc.getAttribute('r')) || 46 : 46
  const circumference = 2 * Math.PI * radius
  if (arc) arc.style.strokeDasharray = `${circumference}`
  const painted = new Map<string, number>()

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const minVisible = 420
  let shown = 0
  let lastPct = -1
  let lastLabel = ''
  let frame = 0
  let leaving = false
  let hidden = false
  let looping = false
  let generation = 0
  let visibleSince = performance.now()

  const unlock = () => {
    document.documentElement.classList.remove('is-booting')
    document.querySelector('.app')?.removeAttribute('inert')
  }

  const hide = (gen: number) => {
    if (gen !== generation || hidden) return
    hidden = true
    unlock()
    root.classList.add('is-hidden')
    root.setAttribute('aria-hidden', 'true')
  }

  const leave = () => {
    if (leaving) return
    leaving = true
    looping = false
    const gen = generation
    unlock()
    boot.reveal()
    if (reduced) {
      hide(gen)
      return
    }
    root.classList.add('is-done')
    const done = (event?: Event) => {
      if (event && event.target !== root) return
      hide(gen)
    }
    root.addEventListener('transitionend', done)
    window.setTimeout(() => hide(gen), 1200)
  }

  const tick = (now: number) => {
    if (!looping) return
    const { target, label, finished, stages } = boot.snapshot(now)
    const gap = target - shown
    if (gap > 0) shown += gap * (finished ? 0.22 : 0.14)
    if (gap > 0 && gap < 0.04) shown = target
    const clamped = Math.max(0, Math.min(100, shown))
    const rounded = Math.round(clamped)
    if (rounded !== lastPct) {
      lastPct = rounded
      if (pct) pct.textContent = String(rounded)
      root.setAttribute('aria-valuenow', String(rounded))
    }
    if (label !== lastLabel && status) {
      lastLabel = label
      status.textContent = label
    }
    const liveMax = Math.max(stages.mechanical, stages.glass, stages.collision, stages.systems)
    chips.forEach((chip, index) => {
      const name = chip.dataset.stage
      if (!name) return
      const live = stages[name as keyof typeof stages] ?? 0
      const synth =
        liveMax < 0.02 ? Math.min(1, Math.max(0, (clamped / 100 - index * 0.24) / 0.24)) : 0
      const value = Math.max(live, synth)
      const prev = painted.get(name)
      if (prev !== undefined && Math.abs(prev - value) < 0.015) return
      painted.set(name, value)
      chip.style.setProperty('--p', value.toFixed(3))
      chip.classList.toggle('is-on', value > 0.06)
      chip.classList.toggle('is-done', value > 0.94)
    })
    if (arc) arc.style.strokeDashoffset = String(circumference * (1 - clamped / 100))
    if (fill) fill.style.transform = `scaleX(${clamped / 100})`
    if (finished && clamped >= 99.6 && now - visibleSince >= minVisible) {
      leave()
      return
    }
    frame = requestAnimationFrame(tick)
  }

  const start = () => {
    if (looping) return
    looping = true
    frame = requestAnimationFrame(tick)
  }

  const present = () => {
    generation += 1
    leaving = false
    hidden = false
    looping = false
    cancelAnimationFrame(frame)
    shown = 0
    lastPct = -1
    lastLabel = ''
    visibleSince = performance.now()
    painted.clear()
    for (const chip of chips) {
      chip.style.setProperty('--p', '0')
      chip.classList.remove('is-on', 'is-done')
    }
    if (pct) pct.textContent = '0'
    if (status) status.textContent = 'Preparing the bay'
    if (arc) arc.style.strokeDashoffset = String(circumference)
    if (fill) fill.style.transform = 'scaleX(0)'
    root.classList.remove('is-hidden', 'is-done')
    root.setAttribute('aria-hidden', 'false')
    root.setAttribute('aria-valuenow', '0')
    document.documentElement.classList.add('is-booting')
    document.querySelector('.app')?.setAttribute('inert', '')
    start()
  }

  const stopReplay = boot.onReplay(present)
  start()
  return () => {
    stopReplay()
    looping = false
    cancelAnimationFrame(frame)
  }
}

export function BootLoader() {
  const { pathname } = useLocation()

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const home = pathname === '/'
    const library = modelUrls().filter((url) => !url.includes('AudiStaticMesh'))
    let stopWarm = () => {}
    let warmTimer = 0
    if (home && !reduced) {
      boot.expect(MODEL_PATH, bytesFor(MODEL_PATH))
      boot.expect(`${DRACO_PATH}draco_decoder.wasm`, 1_500_000)
      stopWarm = boot.onReveal(() => {
        warmTimer = window.setTimeout(() => boot.warm(library), Math.max(0, msUntil(cameraSettleAt)))
      })
      if (boot.hasOpened()) boot.replay()
      else boot.armHeavy()
    } else {
      boot.skip()
      boot.warm(library)
    }
    return () => {
      stopWarm()
      window.clearTimeout(warmTimer)
    }
  }, [pathname])

  useEffect(() => {
    const root = document.getElementById('boot')
    const app = document.querySelector('.app')
    app?.setAttribute('inert', '')
    if (!root) {
      document.documentElement.classList.remove('is-booting')
      app?.removeAttribute('inert')
      boot.reveal()
      return
    }
    return drive(root)
  }, [])

  return null
}
