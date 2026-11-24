import { PageMeta } from '../components/site/PageMeta'
import { PageHero } from '../components/site/PageHero'
import { PillarCard } from '../components/site/PillarCard'
import { ServiceCard } from '../components/site/ServiceCard'
import { CTABand } from '../components/site/CTABand'
import { PILLARS, servicesFor } from '../content/services'

export function ServicesPage() {
  return (
    <>
      <PageMeta
        title="Services — RapidFire AutoCare"
        description="Glass, mechanical subsystems, collision, diagnostics, and programming for every year, make, and model."
      />
      <PageHero
        eyebrow="Catalog"
        title="All vehicle services"
        lede="Repair, program, and diagnose every subsystem — sourced and performed to OE-level standards."
      />
      {PILLARS.map((pillar) => (
        <section className="section section--tight" key={pillar.id}>
          <div className="section__inner">
            <PillarCard pillar={pillar} />
            <div className="grid-3" style={{ marginTop: '1rem' }}>
              {servicesFor(pillar.id).map((service) => (
                <ServiceCard key={service.slug} service={service} />
              ))}
            </div>
          </div>
        </section>
      ))}
      <CTABand />
    </>
  )
}
