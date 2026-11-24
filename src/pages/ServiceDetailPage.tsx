import { Link, Navigate, useParams } from 'react-router-dom'
import { CTABand } from '../components/site/CTABand'
import { PageHero } from '../components/site/PageHero'
import { PageMeta } from '../components/site/PageMeta'
import { findPillar, findService } from '../content/services'
import { GLASS_STANDARDS } from '../content/glassMedia'

export function ServiceDetailPage() {
  const { pillar = '', slug = '' } = useParams()
  const service = findService(pillar, slug)
  const pillarInfo = findPillar(pillar)
  if (!service || !pillarInfo) return <Navigate to="/services" replace />

  return (
    <>
      <PageMeta title={`${service.title} — RapidFire AutoCare`} description={service.summary} />
      <PageHero eyebrow={pillarInfo.title} title={service.title} lede={service.summary} />

      {service.image ? (
        <section className="section section--tight">
          <div className="section__inner media-split">
            <img src={service.image} alt={service.imageAlt ?? service.title} />
            <div>
              {(service.overview ?? []).map((paragraph) => (
                <p className="section__lead" key={paragraph}>
                  {paragraph}
                </p>
              ))}
            </div>
          </div>
        </section>
      ) : service.overview ? (
        <section className="section section--tight">
          <div className="section__inner">
            {service.overview.map((paragraph) => (
              <p className="section__lead" key={paragraph}>
                {paragraph}
              </p>
            ))}
          </div>
        </section>
      ) : null}

      <section className="section section--tight">
        <div className="section__inner grid-2">
          <div>
            <p className="eyebrow">What we cover</p>
            <h2>OE-level scope</h2>
            <ul className="prose-list">
              {service.covers.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div>
            <p className="eyebrow">Process</p>
            <h2>How the job runs</h2>
            <ol className="prose-list">
              {service.process.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ol>
            {service.timeline ? <p className="section__lead">{service.timeline}</p> : null}
          </div>
        </div>
        {service.signs ? (
          <div className="section__inner" style={{ marginTop: '2rem' }}>
            <p className="eyebrow">When to call</p>
            <h2>Signs this is the job</h2>
            <ul className="prose-list">
              {service.signs.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="section__inner" style={{ marginTop: '2rem' }}>
          <div className="grid-3">
            {service.highlights.map((item) => (
              <article className="card" key={item}>
                <h3>{item}</h3>
              </article>
            ))}
          </div>
          {pillarInfo.id === 'glass' ? (
            <div className="grid-3" style={{ marginTop: '1rem' }}>
              {GLASS_STANDARDS.map((item) => (
                <article className="card" key={item.title}>
                  <img className="card__icon" src={item.src} alt="" />
                  <h3>{item.title}</h3>
                  <p>{item.copy}</p>
                </article>
              ))}
            </div>
          ) : null}
          <p style={{ marginTop: '1.5rem' }}>
            <Link to={`/services/${pillarInfo.id}`}>All {pillarInfo.title} services</Link>
          </p>
        </div>
      </section>
      <CTABand title={`Get started on ${service.title}`} />
    </>
  )
}
