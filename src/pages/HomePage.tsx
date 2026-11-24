import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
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
import { markPageStart, markSceneReady } from '../introTimeline'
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

  const onSceneReady = useCallback(() => {
    markSceneReady()
    setIntroLive(true)
  }, [])

  return (
    <div className={introLive ? 'app--intro' : undefined}>
      {reducedMotion ? (
        <SceneFallback />
      ) : assetsReady ? (
        <SceneErrorBoundary>
          <Suspense fallback={null}>
            <Scene onReady={onSceneReady} />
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
    const onScroll = () => {
      const pin = el.querySelector<HTMLElement>('.home-stage__pin')
      const hero = el.querySelector<HTMLElement>('[data-beat="hero"]')
      const pinH = pin?.offsetHeight ?? window.innerHeight
      const scrolled = Math.max(0, -el.getBoundingClientRect().top)
      const heroSpan = hero?.offsetHeight ?? window.innerHeight
      const exit = smoothstep(heroSpan * 0.28, heroSpan * 0.92, scrolled)
      stageScroll.value = exit
      stageLines.scrolled = scrolled
      stageLines.span = heroSpan
      const copy = copyRef.current
      if (copy) copy.style.setProperty('--stage', String(exit))

      const centers = SERVICE_STAGE.map((_, index) => {
        const beat = el.querySelector<HTMLElement>(`[data-beat="${SERVICE_STAGE[index].id}"]`)
        if (!beat) return 0
        const start = beat.offsetTop - pinH
        return start + beat.offsetHeight / 2
      })
      stageLines.centers = centers as typeof stageLines.centers
      stageLines.span = el.querySelector<HTMLElement>('[data-beat="mechanical"]')?.offsetHeight ?? heroSpan
      stageLines.ready = true

      let best = -1
      let bestFade = 0.12
      const fades = centers.map((center) => linePresence(scrolled, center, stageLines.span).fade)
      fades.forEach((fade, index) => {
        if (fade > bestFade) {
          best = index
          bestFade = fade
        }
      })
      el.querySelectorAll<HTMLElement>('.service-stage-copy').forEach((node) => {
        const index = SERVICE_STAGE.findIndex((line) => line.id === node.dataset.line)
        const on = index === best
        node.style.opacity = on ? String(bestFade) : '0'
        node.style.visibility = on ? 'visible' : 'hidden'
        node.setAttribute('aria-hidden', on ? 'false' : 'true')
      })
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)

    // One wheel tick or swipe plays the whole beat. Scrubbing held the logo
    // face-on while the solid and the cage overlapped.
    let snapping = false
    let lockUntil = 0
    let touchY = 0

    const stops = () => {
      const stageTop = window.scrollY + el.getBoundingClientRect().top
      const pin = el.querySelector<HTMLElement>('.home-stage__pin')
      const pinH = pin?.offsetHeight ?? window.innerHeight
      const points = [stageTop]
      for (const line of SERVICE_STAGE) {
        const beat = el.querySelector<HTMLElement>(`[data-beat="${line.id}"]`)
        if (!beat) continue
        const center = beat.offsetTop - pinH + beat.offsetHeight / 2
        points.push(stageTop + center)
      }
      points.push(stageTop + el.offsetHeight - pinH)
      return points
    }

    const pinStuck = () => {
      const rect = el.getBoundingClientRect()
      return rect.top <= 8 && rect.bottom >= window.innerHeight - 8
    }

    const snapTo = (target: number) => {
      snapping = true
      const start = window.scrollY
      const dist = target - start
      const duration = Math.min(720, Math.max(460, Math.abs(dist) * 0.35))
      const t0 = performance.now()
      const tick = (now: number) => {
        const t = Math.min(1, (now - t0) / duration)
        const eased = t * t * (3 - 2 * t)
        window.scrollTo(0, start + dist * eased)
        if (t < 1) requestAnimationFrame(tick)
        else {
          snapping = false
          lockUntil = performance.now() + 380
        }
      }
      requestAnimationFrame(tick)
    }

    const go = (dir: number) => {
      const y = window.scrollY
      const points = stops()
      const next =
        dir > 0
          ? points.find((point) => point > y + 28)
          : [...points].reverse().find((point) => point < y - 28)
      if (next == null) return false
      snapTo(next)
      return true
    }

    const onWheel = (event: WheelEvent) => {
      if (!pinStuck()) return
      if (snapping || performance.now() < lockUntil) {
        event.preventDefault()
        return
      }
      if (Math.abs(event.deltaY) < 6) return
      if (go(event.deltaY > 0 ? 1 : -1)) event.preventDefault()
    }

    const onTouchStart = (event: TouchEvent) => {
      touchY = event.touches[0]?.clientY ?? 0
    }
    const onTouchMove = (event: TouchEvent) => {
      if (pinStuck()) event.preventDefault()
    }
    const onTouchEnd = (event: TouchEvent) => {
      if (!pinStuck() || snapping) return
      const dy = touchY - (event.changedTouches[0]?.clientY ?? touchY)
      if (Math.abs(dy) < 28) return
      go(dy > 0 ? 1 : -1)
    }

    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('touchend', onTouchEnd, { passive: true })

    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onTouchEnd)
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

      <section className="section">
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
