import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { SceneErrorBoundary } from '../components/SceneErrorBoundary'
import { SceneFallback } from '../components/SceneFallback'
import { CTABand } from '../components/site/CTABand'
import { GetStartedButton } from '../components/site/GetStartedButton'
import { PageMeta } from '../components/site/PageMeta'
import { PillarCard } from '../components/site/PillarCard'
import { ServiceCard } from '../components/site/ServiceCard'
import { PILLARS, SERVICES, withDepth } from '../content/services'
import { SERVICE_STAGE } from '../content/serviceStage'
import { GLASS_GALLERY } from '../content/glassMedia'
import { boot } from '../lib/bootProgress'
import { markPageStart, markSceneReady } from '../introTimeline'
import { isHandheld } from '../lib/browser'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { preloadLogoAssets } from '../lib/preloadLogoAssets'
import { linePresence, smoothstep, stageLines, stageScroll } from '../lib/stageScroll'

const Scene = lazy(() =>
  import('../components/Scene').then((mod) => ({ default: mod.Scene })),
)

const FEATURED = [
  'diagnostics',
  'programming',
  'engine',
  'transmission',
  'windshield-replacement',
  'adas-calibrations',
  'ac-heating',
  'body-paint',
]

function HeroScene() {
  const reducedMotion = usePrefersReducedMotion()
  const [assetsReady, setAssetsReady] = useState(reducedMotion)
  const [introLive, setIntroLive] = useState(reducedMotion)

  useEffect(() => {
    if (reducedMotion) {
      markPageStart()
      return
    }
    let cancelled = false
    ;(async () => {
      try {
        await Promise.all([preloadLogoAssets(), import('../components/Scene')])
      } catch (err) {
        console.warn('[boot] asset preload failed; mounting scene anyway', err)
      } finally {
        if (!cancelled) setAssetsReady(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [reducedMotion])

  useEffect(() => {
    return boot.onReveal(() => {
      if (reducedMotion) return
      markSceneReady()
      setIntroLive(true)
    })
  }, [reducedMotion])

  return (
    <div className={introLive ? 'app--intro' : undefined}>
      {reducedMotion ? (
        <SceneFallback />
      ) : assetsReady ? (
        <SceneErrorBoundary>
          <Suspense fallback={null}>
            <Scene />
          </Suspense>
        </SceneErrorBoundary>
      ) : null}
    </div>
  )
}

export function HomePage() {
  const featured = FEATURED.map((slug) => SERVICES.find((service) => service.slug === slug))
    .filter((service) => service !== undefined)
    .map(withDepth)
  const stageRef = useRef<HTMLElement>(null)
  const copyRef = useRef<HTMLDivElement>(null)
  const reducedMotion = usePrefersReducedMotion()

  useEffect(() => {
    const el = stageRef.current
    if (!el || reducedMotion) {
      stageScroll.value = 0
      return
    }
    const pin = el.querySelector<HTMLElement>('.home-stage__pin')
    const hero = el.querySelector<HTMLElement>('[data-beat="hero"]')
    const scene = el.querySelector<HTMLElement>('.scene-root')
    const beats = SERVICE_STAGE.map((line) =>
      el.querySelector<HTMLElement>(`[data-beat="${line.id}"]`),
    )
    const copies = [...el.querySelectorAll<HTMLElement>('.service-stage-copy')]
    let pinH = 0
    let heroSpan = 1
    let beatSpan = 1
    const centers = [0, 0, 0, 0] as [number, number, number, number]
    const measure = () => {
      pinH = pin?.offsetHeight ?? window.innerHeight
      heroSpan = hero?.offsetHeight ?? window.innerHeight
      beatSpan = beats[0]?.offsetHeight ?? heroSpan
      for (let i = 0; i < beats.length; i++) {
        const beat = beats[i]
        centers[i] = beat ? beat.offsetTop - pinH + beat.offsetHeight / 2 : 0
      }
    }
    measure()

    const apply = () => {
      const scrolled = Math.max(0, -el.getBoundingClientRect().top)
      const exit = smoothstep(heroSpan * 0.06, heroSpan * 1.25, scrolled)
      stageScroll.value = exit
      stageLines.scrolled = scrolled
      stageLines.span = beatSpan
      stageLines.centers = centers
      stageLines.ready = true
      stageLines.lastInput = performance.now()
      const copy = copyRef.current
      if (copy) copy.style.setProperty('--stage', String(exit))

      const systemsOffset = beatSpan > 1 ? (scrolled - centers[centers.length - 1]) / beatSpan : 0
      const handoff = smoothstep(0.24, 0.52, systemsOffset)
      const copyFade = smoothstep(0.16, 0.32, systemsOffset)
      if (scene) {
        if (handoff > 0.001) {
          scene.style.opacity = String(1 - handoff)
        } else if (scene.style.opacity) {
          scene.style.opacity = ''
        }
      }
      if (copy) copy.style.setProperty('--handoff', String(copyFade))

      let best = -1
      let bestFade = 0.12
      const presences = centers.map((center) => linePresence(scrolled, center, beatSpan))
      for (let i = 0; i < presences.length; i++) {
        if (presences[i].fade > bestFade) {
          best = i
          bestFade = presences[i].fade
        }
      }
      for (let i = 0; i < copies.length; i++) {
        const node = copies[i]
        const index = SERVICE_STAGE.findIndex((line) => line.id === node.dataset.line)
        const on = index === best
        const presence = presences[index]
        const shift = presence ? -presence.offset * 72 : 0
        const scale = presence ? 0.86 + presence.fade * 0.14 : 0.86
        node.style.opacity = on ? String(bestFade * (1 - copyFade)) : '0'
        node.style.visibility = on ? 'visible' : 'hidden'
        node.style.transform = `translate3d(0, ${shift}px, 0) scale(${scale})`
        node.setAttribute('aria-hidden', on ? 'false' : 'true')
      }
    }

    let frame = 0
    const onScroll = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        apply()
      })
    }
    apply()
    window.addEventListener('scroll', onScroll, { passive: true })

    // Trackpads coast through every scene. On a fine pointer, follow the wheel
    // exactly. Phones keep the browser's own pan and momentum.
    const coarse =
      isHandheld() || window.matchMedia('(pointer: coarse)').matches
    const coversStage = () => {
      const rect = el.getBoundingClientRect()
      return rect.top <= 1 && rect.bottom >= window.innerHeight - 1
    }
    const pixelDelta = (event: WheelEvent) => {
      if (event.deltaMode === 1) return event.deltaY * 16
      if (event.deltaMode === 2) return event.deltaY * window.innerHeight
      return event.deltaY
    }
    const onWheel = (event: WheelEvent) => {
      const onStage = event.target instanceof Node && el.contains(event.target)
      if (!onStage && !coversStage()) return
      event.preventDefault()
      window.scrollBy(0, pixelDelta(event))
    }
    if (!coarse) window.addEventListener('wheel', onWheel, { passive: false })

    const onResize = () => {
      measure()
      apply()
    }
    window.addEventListener('resize', onResize)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      if (!coarse) window.removeEventListener('wheel', onWheel)
      stageScroll.value = 0
      stageLines.ready = false
    }
  }, [reducedMotion])

  return (
    <>
      <PageMeta
        title="RapidFire AutoCare"
        description="One vehicle service solution. OE-level glass, mechanical, collision, diagnostics, and programming for every year, make, and model."
      />
      <section
        className={`home-stage${reducedMotion ? ' home-stage--still' : ''}`}
        ref={stageRef}
        aria-label="RapidFire"
      >
        <div className="home-stage__pin">
          <HeroScene />
          <div ref={copyRef} className="home-hero__copy" style={{ ['--stage' as string]: 0 }}>
            <p className="eyebrow">Unifying Ubiquity AutoGlass &amp; Ubiquity Automotive</p>
            <h1 className="display" style={{ fontSize: 'clamp(1.6rem, 4vw, 2.6rem)' }}>
              RapidFire AutoCare
            </h1>
            <p className="lede">
              The same AI built for auto glass, expanded across every vehicle subsystem.
              We source and service every year, make, and model to OE-level standards.
            </p>
            <div className="home-hero__actions">
              <GetStartedButton />
              <Link className="btn btn--ghost" to="/services">
                Explore services
              </Link>
            </div>
          </div>
          {SERVICE_STAGE.map((line) => (
            <div
              key={line.id}
              className="home-hero__copy service-stage-copy"
              data-line={line.id}
            >
              <p className="eyebrow">Service line</p>
              <h2 className="display" style={{ fontSize: 'clamp(1.5rem, 3vw, 2.2rem)' }}>
                {line.title}
              </h2>
              <p className="lede">{line.summary}</p>
              <Link className="btn btn--ghost" to={`/services/${line.id}`}>
                Explore {line.title.toLowerCase()}
              </Link>
            </div>
          ))}
        </div>
        <div className="home-stage__runway" data-beat="hero" aria-hidden />
        {SERVICE_STAGE.map((line) => (
          <div key={line.id} className="home-stage__beat" data-beat={line.id} aria-hidden />
        ))}
        <div className="home-stage__tail" aria-hidden />
      </section>

      <section className="section section--tight section--after-stage">
        <div className="section__inner">
          <p className="eyebrow">How it works</p>
          <h2>From intake to OE-level QA.</h2>
          <ol className="steps">
            <li>
              <strong>Intake</strong>
              <span>Year, make, model, and the complaint — photos or a scan.</span>
            </li>
            <li>
              <strong>Identify &amp; source</strong>
              <span>AI matches the subsystem, the part, and the procedure.</span>
            </li>
            <li>
              <strong>Mobile or hub</strong>
              <span>Simple work comes to you. Major jobs go to a equipped bay.</span>
            </li>
            <li>
              <strong>Verify</strong>
              <span>Program, calibrate, and document before the vehicle leaves.</span>
            </li>
          </ol>
        </div>
      </section>

      <section className="section section--tight">
        <div className="section__inner media-split">
          <img src="/media/glass/wshero.png" alt="AI glass identification carried into RapidFire" />
          <div>
            <p className="eyebrow">From the glass platform</p>
            <h2>Iris still reads the glass. The rest of the car came with it.</h2>
            <p className="section__lead">
              Damage classification, OE part identification, and mobile install standards were
              proven on windshields. RapidFire uses that same record — 10,000+ vehicles serviced
              on the Ubiquity glass platform, with zero warranty claims — and applies it to every
              subsystem.
            </p>
            <div className="stat-row">
              <div>
                <strong>10K+</strong>
                <span>Vehicles on the glass platform</span>
              </div>
              <div>
                <strong>0</strong>
                <span>Warranty claims</span>
              </div>
              <div>
                <strong>24/7</strong>
                <span>Fleet glass response</span>
              </div>
            </div>
          </div>
        </div>
        <div className="section__inner gallery">
          {GLASS_GALLERY.map((shot) => (
            <img key={shot.src} src={shot.src} alt={shot.alt} />
          ))}
        </div>
      </section>

      <section className="section section--tight">
        <div className="section__inner">
          <p className="eyebrow">Capabilities</p>
          <h2>Featured services</h2>
          <div className="grid-4">
            {featured.map((service) => (
              <ServiceCard key={service.slug} service={service} />
            ))}
          </div>
        </div>
      </section>

      <section className="section section--tight">
        <div className="section__inner">
          <p className="eyebrow">Service lines</p>
          <h2>Mechanical, glass, collision, and systems.</h2>
          <p className="section__lead">
            Programming, diagnostics, and repairs — one platform instead of a glass company
            and a separate shop.
          </p>
          <div className="grid-4">
            {PILLARS.map((pillar) => (
              <PillarCard key={pillar.id} pillar={pillar} />
            ))}
          </div>
        </div>
      </section>

      <section className="section section--tight">
        <div className="section__inner grid-2">
          <div>
            <p className="eyebrow">Platform</p>
            <h2>FastLane, FrontLine, and Realm.</h2>
            <p className="section__lead">
              Damage assessment, technician execution, and the customer view — the stack
              that started in auto glass now runs the whole vehicle.
            </p>
            <Link className="btn btn--ghost" to="/platform">
              See the platform
            </Link>
          </div>
          <div className="card card--purple">
            <span className="card__kicker">Every subsystem</span>
            <h3>Diagnostics and programming are not add-ons.</h3>
            <p>
              Engine, transmission, chassis, climate, electrical, glass, and collision all
              close through the same scan, code, and calibration loop.
            </p>
          </div>
        </div>
      </section>

      <CTABand />
    </>
  )
}
