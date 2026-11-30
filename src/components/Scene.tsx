import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Float } from '@react-three/drei'
import { lazy, Suspense, useCallback, useEffect, useMemo, useState, useRef } from 'react'
import * as THREE from 'three'
import type { Group } from 'three'
import { SERVICE_STAGE } from '../content/serviceStage'
import { INTRO, easeCamera, isIntroClockRunning, pageElapsedSec, segmentProgress, smoothstep01 } from '../introTimeline'
import { GLASS_TRAVEL, logoGlassShift, stageLines, stageScroll } from '../lib/stageScroll'
import { isHandheld, isWebKit } from '../lib/browser'
import { LevitationBeam } from './LevitationBeam'
import { LOGO_FIT_DIAMETER, LOGO_HOVER_Y } from './platform'
import { RFLogo } from './RFLogo'
import { ServiceParts } from './ServiceParts'
const SystemsHologram = lazy(() =>
  import('./SystemsHologram').then((mod) => ({ default: mod.SystemsHologram })),
)

/**
 * The Audi decode locks the main thread. Leave the settled hero alone and
 * only start once Systems is the scene on screen.
 */
function DeferredSystems() {
  const [show, setShow] = useState(false)

  useEffect(() => {
    if (show) return
    let live = true
    const systemsArriving = () => {
      if (!stageLines.ready) return false
      const index = SERVICE_STAGE.findIndex((line) => line.id === 'systems')
      if (index < 0) return false
      const span = Math.max(stageLines.span, 1)
      const center = stageLines.centers[index] ?? 0
      return stageLines.scrolled > center - span * 0.15
    }
    const consider = () => {
      if (live && systemsArriving()) setShow(true)
    }
    window.addEventListener('scroll', consider, { passive: true })
    consider()
    return () => {
      live = false
      window.removeEventListener('scroll', consider)
    }
  }, [show])

  if (!show) return null
  return (
    <Suspense fallback={null}>
      <SystemsHologram />
    </Suspense>
  )
}
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'

type Pointer = { x: number; y: number }

const TWO_PI = Math.PI * 2

const CAM_HOME = new THREE.Vector3(0, 0.22, 6.35)
const LOOK_HOME = new THREE.Vector3(0, -0.05, 0)

/** B-roll start — low/wide beside the pedestal */
const CAM_START_AZ = -1.22
const CAM_START_RADIUS = 8.6
const CAM_START_Y = -0.28
const CAM_START_FOV = 40
const CAM_HOME_FOV = 34
const LOOK_START = new THREE.Vector3(0.12, -0.55, 0)

/** Scales follow snappiness, drag throw, spin boost, and settle momentum */
const INTERACTIVITY = 1.35

const FOLLOW_TILT_X = 0.42
const FOLLOW_TILT_Y = 0.7
/** Top-left 3/4 view. The face-on pose stacks the solid and the cage. */
const SCROLL_TURN_X = -0.4
const SCROLL_TURN_Y = -0.78
const DRAG_THRESHOLD_PX = 7
const DRAG_SENSITIVITY = 0.012 * INTERACTIVITY
const FOLLOW_DAMP = 5.5 * INTERACTIVITY
const RETURN_DAMP = 3.2 * INTERACTIVITY
const VELOCITY_DECAY = 3.8 / INTERACTIVITY

/** Click spin — speed multiplier (not a queue) */
const MAX_SPIN_MULT = 5
const BASE_SPIN_RAD_PER_SEC = TWO_PI * 1.25 * INTERACTIVITY
const SPIN_IDLE_MS = 420
const SPIN_MULT_DECAY_PER_SEC = 2.8
const SPIN_SETTLE_DAMP = 7

function usePointer() {
  const pointer = useRef<Pointer>({ x: 0, y: 0 })

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      const w = window.innerWidth || 1
      const h = window.innerHeight || 1
      pointer.current.x = (event.clientX / w) * 2 - 1
      pointer.current.y = -((event.clientY / h) * 2 - 1)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [])

  return pointer
}

/**
 * Page-load b-roll: low/wide side orbit → front hero push-in,
 * then lock to CAM_HOME (no mouse pan).
 */
function IntroCamera({ reducedMotion }: { reducedMotion: boolean }) {
  const { camera } = useThree()
  const pos = useRef(new THREE.Vector3())
  const look = useRef(new THREE.Vector3())
  const settled = useRef(reducedMotion)
  /** Local clock — always plays the full b-roll once the Canvas is alive */
  const localStartedAt = useRef(-1)

  useEffect(() => {
    if (reducedMotion) {
      camera.position.copy(CAM_HOME)
      camera.lookAt(LOOK_HOME)
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = CAM_HOME_FOV
        camera.updateProjectionMatrix()
      }
      settled.current = true
      return
    }

    // Seed start pose immediately so the first frame isn't the hero shot
    const x = Math.sin(CAM_START_AZ) * CAM_START_RADIUS
    const z = Math.cos(CAM_START_AZ) * CAM_START_RADIUS
    camera.position.set(x, CAM_START_Y, z)
    camera.lookAt(LOOK_START)
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = CAM_START_FOV
      camera.updateProjectionMatrix()
    }
    settled.current = false
    localStartedAt.current = -1
  }, [camera, reducedMotion])

  useFrame(() => {
    if (reducedMotion || settled.current) {
      camera.position.copy(CAM_HOME)
      camera.lookAt(LOOK_HOME)
      return
    }

    // Wait until the shared intro clock starts (WebGL + assets ready)
    if (!isIntroClockRunning()) {
      return
    }

    if (localStartedAt.current < 0) {
      localStartedAt.current = performance.now()
    }

    // Local clock guarantees the full orbit even if the page clock raced ahead
    const localElapsed = (performance.now() - localStartedAt.current) / 1000
    const t = THREE.MathUtils.clamp(
      (localElapsed - INTRO.cameraAt) / Math.max(INTRO.cameraDur, 0.0001),
      0,
      1,
    )
    const e = easeCamera(t)

    // Azimuth arcs from the side toward front (0)
    const az = THREE.MathUtils.lerp(CAM_START_AZ, 0, e)
    // Radius pushes in toward hero distance
    const radius = THREE.MathUtils.lerp(CAM_START_RADIUS, CAM_HOME.z, e)
    // Height: low → slight crest mid-arc → hero
    const crest = 0.55
    const y =
      e < 0.55
        ? THREE.MathUtils.lerp(CAM_START_Y, crest, e / 0.55)
        : THREE.MathUtils.lerp(crest, CAM_HOME.y, (e - 0.55) / 0.45)

    pos.current.set(Math.sin(az) * radius, y, Math.cos(az) * radius)

    // Look climbs from the plinth rim up to the floating logo
    look.current.lerpVectors(LOOK_START, LOOK_HOME, e)

    camera.position.copy(pos.current)
    camera.lookAt(look.current)

    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = THREE.MathUtils.lerp(CAM_START_FOV, CAM_HOME_FOV, e)
      camera.updateProjectionMatrix()
    }

    if (t >= 1) {
      settled.current = true
      camera.position.copy(CAM_HOME)
      camera.lookAt(LOOK_HOME)
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = CAM_HOME_FOV
        camera.updateProjectionMatrix()
      }
    }
  })

  return null
}

function IntroLights({ reducedMotion }: { reducedMotion: boolean }) {
  const ambient = useRef<THREE.AmbientLight>(null)
  const hemi = useRef<THREE.HemisphereLight>(null)
  const key = useRef<THREE.DirectionalLight>(null)

  useFrame(() => {
    const t = reducedMotion
      ? 1
      : smoothstep01(segmentProgress(INTRO.lightsAt, INTRO.lightsDur))

    // Ambient stays low so the key can describe edges. A hemisphere wraps the
    // shadow side without a second specular.
    if (ambient.current) ambient.current.intensity = 0.32 * t
    if (hemi.current) hemi.current.intensity = 1.15 * t
    if (key.current) key.current.intensity = 3.8 * t
  })

  return (
    <>
      <ambientLight ref={ambient} intensity={0} color="#fff4ec" />
      <hemisphereLight ref={hemi} args={['#fff6ee', '#1c1816', 0]} />
      <directionalLight ref={key} position={[3.4, 4.6, 4.2]} intensity={0} color="#fff8f2" />
    </>
  )
}

/**
 * Logo interactions:
 * - Follows cursor with momentum
 * - Click / tap → spin speed multiplier (caps, decays when idle)
 * - Press + drag → rotate on axis; release coasts then returns to follow
 */
function LogoRig({
  reducedMotion,
  onReady,
}: {
  reducedMotion: boolean
  onReady?: () => void
}) {
  const followGroup = useRef<Group>(null)
  const spinGroup = useRef<Group>(null)
  const pointer = usePointer()
  const { gl, camera } = useThree()

  const interactive = useRef(reducedMotion)
  const [floatOn, setFloatOn] = useState(reducedMotion)
  const [hovered, setHovered] = useState(false)

  const spinMult = useRef(0)
  const spinAngle = useRef(0)
  const lastSpinInputAt = useRef(0)
  const bumpedThisPress = useRef(false)

  const pressing = useRef(false)
  const dragging = useRef(false)
  const dragMoved = useRef(false)
  const pointerId = useRef<number | null>(null)
  const pressOrigin = useRef({ x: 0, y: 0 })
  const lastClient = useRef({ x: 0, y: 0, t: 0 })
  const dragOffset = useRef({ x: 0, y: 0 })
  const dragBase = useRef({ x: 0, y: 0 })
  const velocity = useRef({ x: 0, y: 0 })

  const bumpSpin = useCallback(() => {
    spinMult.current = Math.min(MAX_SPIN_MULT, spinMult.current + 1)
    lastSpinInputAt.current = performance.now()
  }, [])

  useEffect(() => {
    if (reducedMotion) {
      interactive.current = true
      setFloatOn(true)
    }
  }, [reducedMotion])

  useEffect(() => {
    gl.domElement.style.cursor = hovered || pressing.current ? 'grab' : 'default'
    return () => {
      gl.domElement.style.cursor = 'default'
    }
  }, [gl, hovered])

  const endPress = useCallback(
    (event: PointerEvent) => {
      if (pointerId.current !== null && event.pointerId !== pointerId.current) return

      const wasDragging = dragging.current

      pressing.current = false
      dragging.current = false
      pointerId.current = null
      bumpedThisPress.current = false
      gl.domElement.style.cursor = hovered ? 'grab' : 'default'

      try {
        gl.domElement.releasePointerCapture(event.pointerId)
      } catch {
        /* already released */
      }

      if (!interactive.current || reducedMotion) return

      if (wasDragging) {
        velocity.current.x *= INTERACTIVITY
        velocity.current.y *= INTERACTIVITY
      }
    },
    [gl, hovered, reducedMotion],
  )

  useEffect(() => {
    const el = gl.domElement

    const onMove = (event: PointerEvent) => {
      if (!pressing.current || pointerId.current !== event.pointerId) return

      const dx = event.clientX - pressOrigin.current.x
      const dy = event.clientY - pressOrigin.current.y
      if (!dragging.current) {
        if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return
        dragging.current = true
        dragMoved.current = true
        el.style.cursor = 'grabbing'
        // Cancel the tap spin boost — this press is a drag
        if (bumpedThisPress.current) {
          spinMult.current = Math.max(0, spinMult.current - 1)
          bumpedThisPress.current = false
        }
        if (followGroup.current) {
          dragBase.current = {
            x: followGroup.current.rotation.x,
            y: followGroup.current.rotation.y,
          }
          dragOffset.current = { x: 0, y: 0 }
        }
      }

      const now = performance.now()
      const dt = Math.max((now - lastClient.current.t) / 1000, 1 / 120)
      const moveX = event.clientX - lastClient.current.x
      const moveY = event.clientY - lastClient.current.y

      dragOffset.current.y += moveX * DRAG_SENSITIVITY
      dragOffset.current.x += moveY * DRAG_SENSITIVITY

      const vx = THREE.MathUtils.clamp((moveX * DRAG_SENSITIVITY) / dt, -8, 8)
      const vy = THREE.MathUtils.clamp((moveY * DRAG_SENSITIVITY) / dt, -8, 8)
      velocity.current.y = vx
      velocity.current.x = vy

      lastClient.current = { x: event.clientX, y: event.clientY, t: now }
    }

    const onUp = (event: PointerEvent) => endPress(event)
    const onCancel = (event: PointerEvent) => endPress(event)

    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerup', onUp)
    el.addEventListener('pointercancel', onCancel)
    return () => {
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointercancel', onCancel)
    }
  }, [endPress, gl])

  const onPointerDown = useCallback(
    (event: ThreeEvent<PointerEvent>) => {
      event.stopPropagation()
      if (!interactive.current || reducedMotion) return

      const e = event.nativeEvent
      pressing.current = true
      dragging.current = false
      dragMoved.current = false
      pointerId.current = e.pointerId
      pressOrigin.current = { x: e.clientX, y: e.clientY }
      lastClient.current = { x: e.clientX, y: e.clientY, t: performance.now() }
      velocity.current = { x: 0, y: 0 }
      gl.domElement.style.cursor = 'grabbing'

      // Instant spin boost on press — visible the same frame (undone if this becomes a drag)
      bumpSpin()
      bumpedThisPress.current = true

      try {
        gl.domElement.setPointerCapture(e.pointerId)
      } catch {
        /* ignore */
      }
    },
    [bumpSpin, gl, reducedMotion],
  )

  useFrame((state, delta) => {
    if (!followGroup.current || !spinGroup.current) return

    if (!reducedMotion && !interactive.current && pageElapsedSec() >= INTRO.extrasAt) {
      interactive.current = true
      if (!floatOn) setFloatOn(true)
    }

    const dt = Math.min(delta, 1 / 30)

    if (!reducedMotion) {
      const enter = smoothstep01(segmentProgress(INTRO.logoDrawAt, 0.55))
      followGroup.current.position.y = THREE.MathUtils.lerp(
        LOGO_HOVER_Y - 0.35,
        LOGO_HOVER_Y,
        enter,
      )
    } else {
      followGroup.current.position.y = LOGO_HOVER_Y
    }
    // The logo rides the scroll up under the glass, same track as the scenes
    // that follow it. At the top of the page it stays on its intro height.
    if (logoGlassShift() > 0.001) {
      const persp = camera as THREE.PerspectiveCamera
      const halfH = Math.tan(((persp.fov || 34) * Math.PI) / 360) * Math.max(0.5, persp.position.z)
      followGroup.current.position.y = LOGO_HOVER_Y + logoGlassShift() * halfH * GLASS_TRAVEL
    }

    const live = interactive.current && !reducedMotion
    const followX = live ? -pointer.current.y * FOLLOW_TILT_X : 0
    const followY =
      live
        ? pointer.current.x * FOLLOW_TILT_Y +
          (floatOn ? Math.sin(state.clock.elapsedTime * 0.3) * 0.03 : 0)
        : 0
    // Reach the corner before the cage replaces the solid.
    const turn = Math.min(1, stageScroll.value / 0.08)

    if (dragging.current && turn < 0.02) {
      followGroup.current.rotation.x = dragBase.current.x + dragOffset.current.x
      followGroup.current.rotation.y = dragBase.current.y + dragOffset.current.y
    } else {
      dragOffset.current.x += velocity.current.x * dt
      dragOffset.current.y += velocity.current.y * dt
      velocity.current.x = THREE.MathUtils.damp(velocity.current.x, 0, VELOCITY_DECAY, dt)
      velocity.current.y = THREE.MathUtils.damp(velocity.current.y, 0, VELOCITY_DECAY, dt)
      dragOffset.current.x = THREE.MathUtils.damp(dragOffset.current.x, 0, RETURN_DAMP, dt)
      dragOffset.current.y = THREE.MathUtils.damp(dragOffset.current.y, 0, RETURN_DAMP, dt)

      const targetX = THREE.MathUtils.lerp(followX + dragOffset.current.x, SCROLL_TURN_X, turn)
      const targetY = THREE.MathUtils.lerp(followY + dragOffset.current.y, SCROLL_TURN_Y, turn)
      const damp = turn > 0.02 ? 14 : FOLLOW_DAMP
      followGroup.current.rotation.x = THREE.MathUtils.damp(
        followGroup.current.rotation.x,
        targetX,
        damp,
        dt,
      )
      followGroup.current.rotation.y = THREE.MathUtils.damp(
        followGroup.current.rotation.y,
        targetY,
        damp,
        dt,
      )
    }

    // Continuous spin from click speed multiplier
    const idleMs = performance.now() - lastSpinInputAt.current
    if (spinMult.current > 0 && idleMs > SPIN_IDLE_MS) {
      spinMult.current = Math.max(0, spinMult.current - SPIN_MULT_DECAY_PER_SEC * dt)
    }

    if (spinMult.current > 0.05) {
      spinAngle.current += BASE_SPIN_RAD_PER_SEC * spinMult.current * dt
      spinGroup.current.rotation.y = spinAngle.current
    } else {
      spinMult.current = 0
      // Ease back to the follow-facing pose (0 yaw on the spin layer)
      let a = ((spinAngle.current % TWO_PI) + TWO_PI) % TWO_PI
      if (a > Math.PI) {
        a = THREE.MathUtils.damp(a, TWO_PI, SPIN_SETTLE_DAMP, dt)
        if (a > TWO_PI - 0.03) a = 0
      } else {
        a = THREE.MathUtils.damp(a, 0, SPIN_SETTLE_DAMP, dt)
        if (a < 0.03) a = 0
      }
      spinAngle.current = a
      spinGroup.current.rotation.y = a
    }
  })

  return (
    <>
      <group ref={followGroup} position={[0, LOGO_HOVER_Y, 0]}>
        <Float
          speed={floatOn ? 0.7 : 0}
          rotationIntensity={0}
          floatIntensity={floatOn ? 0.12 : 0}
        >
          <group
            ref={spinGroup}
            onPointerDown={onPointerDown}
            onPointerOver={(e) => {
              e.stopPropagation()
              setHovered(true)
            }}
            onPointerOut={() => setHovered(false)}
          >
            <RFLogo
              fitDiameter={LOGO_FIT_DIAMETER}
              reducedMotion={reducedMotion}
              onReady={onReady}
            />
          </group>
        </Float>
      </group>
    </>
  )
}

function SceneContents({
  reducedMotion,
  webkit,
  handheld,
  onReady,
}: {
  reducedMotion: boolean
  webkit: boolean
  handheld: boolean
  onReady?: () => void
}) {
  const lite = webkit || handheld
  return (
    <>
      <IntroCamera reducedMotion={reducedMotion} />
      <IntroLights reducedMotion={reducedMotion} />

      <LevitationBeam reducedMotion={reducedMotion} webkit={lite} />

      <Suspense fallback={null}>
        <LogoRig reducedMotion={reducedMotion} onReady={onReady} />
      </Suspense>
      <ServiceParts reducedMotion={reducedMotion} />
      {reducedMotion ? null : <DeferredSystems />}
    </>
  )
}

export function Scene({ onReady }: { onReady?: () => void }) {
  const reducedMotion = usePrefersReducedMotion()
  const [ready, setReady] = useState(false)
  const [visible, setVisible] = useState(true)
  const notified = useRef(false)
  const webkit = useMemo(() => isWebKit(), [])
  const handheld = useMemo(() => isHandheld(), [])
  const lite = webkit || handheld

  const glProps = useMemo(
    () => ({
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance' as const,
      toneMapping: THREE.ACESFilmicToneMapping,
      toneMappingExposure: lite ? 1.25 : 1.45,
      stencil: false,
      depth: true,
      failIfMajorPerformanceCaveat: false,
      preserveDrawingBuffer: false,
    }),
    [lite],
  )

  useEffect(() => {
    const onVis = () => setVisible(document.visibilityState !== 'hidden')
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  return (
    <div className={`scene-root${ready ? ' scene-root--ready' : ''}`} aria-hidden>
      <Canvas
        dpr={lite ? [1, 1] : [1, 1.25]}
        frameloop={visible ? 'always' : 'never'}
        performance={handheld ? { min: 0.5 } : undefined}
        camera={{
          position: [
            Math.sin(CAM_START_AZ) * CAM_START_RADIUS,
            CAM_START_Y,
            Math.cos(CAM_START_AZ) * CAM_START_RADIUS,
          ],
          fov: handheld ? 38 : CAM_START_FOV,
          near: 0.1,
          far: 40,
        }}
        gl={glProps}
        onCreated={({ gl, scene }) => {
          gl.setPixelRatio(lite ? 1 : Math.min(window.devicePixelRatio || 1, 1.25))
          gl.setClearColor(0x050507, 1)
          scene.background = new THREE.Color(0x050507)
          const canvas = gl.domElement
          canvas.addEventListener('webglcontextlost', (event) => event.preventDefault(), false)
        }}
      >
        <SceneContents
          reducedMotion={reducedMotion}
          webkit={webkit}
          handheld={handheld}
          onReady={() => {
            if (notified.current) return
            notified.current = true
            setReady(true)
            onReady?.()
          }}
        />
      </Canvas>
    </div>
  )
}
