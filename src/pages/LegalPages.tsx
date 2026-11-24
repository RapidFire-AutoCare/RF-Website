import { PageHero } from '../components/site/PageHero'
import { PageMeta } from '../components/site/PageMeta'
import { SITE } from '../content/site'

export function PrivacyPage() {
  return (
    <>
      <PageMeta title="Privacy — RapidFire AutoCare" />
      <PageHero
        eyebrow="Legal"
        title="Privacy"
        lede={`${SITE.legal} collects only what a service request, site visit, or support email requires.`}
        actions={null}
      />
      <section className="section">
        <article className="legal">
          <h2>What we collect</h2>
          <p>
            Contact details, vehicle information, and job photos you submit through Get Started
            or email. The public site does not sell that information.
          </p>
          <h2>How it is used</h2>
          <p>
            To identify parts, schedule service, and communicate about a repair. Analytics, if
            enabled later, will be described here.
          </p>
          <h2>Contact</h2>
          <p>
            Privacy questions: <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
          </p>
        </article>
      </section>
    </>
  )
}

export function TermsPage() {
  return (
    <>
      <PageMeta title="Terms — RapidFire AutoCare" />
      <PageHero
        eyebrow="Legal"
        title="Terms"
        lede="Using rapidfire.care means you agree to these site terms. A specific repair is governed by the service authorization for that job."
        actions={null}
      />
      <section className="section">
        <article className="legal">
          <h2>Site</h2>
          <p>
            Content describes RapidFire AutoCare services. Availability, pricing, and procedures
            are confirmed when a job is authorized — not by this marketing site alone.
          </p>
          <h2>Service standard</h2>
          <p>
            We aim for OE-level parts identification and workmanship. Warranties are stated on
            the work order for the vehicle, not implied by website copy.
          </p>
          <h2>Contact</h2>
          <p>
            {SITE.legal} · {SITE.hq} · <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
          </p>
        </article>
      </section>
    </>
  )
}
