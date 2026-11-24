import { Navigate, useParams } from 'react-router-dom'
import { CTABand } from '../components/site/CTABand'
import { PageHero } from '../components/site/PageHero'
import { PageMeta } from '../components/site/PageMeta'
import { ServiceCard } from '../components/site/ServiceCard'
import { GLASS_GALLERY, GLASS_STANDARDS } from '../content/glassMedia'
import { findPillar, servicesFor, type PillarId } from '../content/services'

export function PillarPage() {
  const { pillar: pillarId = '' } = useParams()
  const pillar = findPillar(pillarId)
  if (!pillar) return <Navigate to="/services" replace />

  const services = servicesFor(pillar.id as PillarId)

  return (
    <>
      <PageMeta title={`${pillar.title} — RapidFire AutoCare`} description={pillar.summary} />
      <PageHero eyebrow="Service line" title={pillar.title} lede={pillar.summary} />
      {pillar.id === 'glass' ? (
        <section className="section section--tight">
          <div className="section__inner">
            <div className="gallery">
              {GLASS_GALLERY.map((shot) => (
                <img key={shot.src} src={shot.src} alt={shot.alt} />
              ))}
            </div>
            <div className="grid-3" style={{ marginTop: '1rem' }}>
              {GLASS_STANDARDS.map((item) => (
                <article className="card" key={item.title}>
                  <img className="card__icon" src={item.src} alt="" />
                  <h3>{item.title}</h3>
                  <p>{item.copy}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      ) : null}
      <section className="section">
        <div className="section__inner grid-3">
          {services.map((service) => (
            <ServiceCard key={service.slug} service={service} />
          ))}
        </div>
      </section>
      <CTABand title={`Start a ${pillar.title.toLowerCase()} job`} />
    </>
  )
}
