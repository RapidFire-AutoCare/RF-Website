import { Link } from 'react-router-dom'
import { CTABand } from '../components/site/CTABand'
import { PageHero } from '../components/site/PageHero'
import { PageMeta } from '../components/site/PageMeta'

export function AboutPage() {
  return (
    <>
      <PageMeta
        title="About — RapidFire AutoCare"
        description="RapidFire AutoCare unifies Ubiquity AutoGlass and Ubiquity Automotive into one OE-level vehicle service platform."
      />
      <PageHero
        eyebrow="Company"
        title="One company for the whole vehicle"
        lede="Ubiquity AutoGlass proved the AI. Ubiquity Automotive proved the rest of the car. RapidFire is both — one service solution."
      />
      <section className="section">
        <div className="section__inner grid-2">
          <div>
            <h2>From glass to every subsystem</h2>
            <p className="section__lead">
              The identification, sourcing, technician routing, and quality control built for
              windshields now covers engines, transmissions, chassis, climate, electrical,
              collision, diagnostics, and programming.
            </p>
            <p className="section__lead">
              If it has a year, make, and model, we can source the part and perform the
              service to OE-level standards.
            </p>
          </div>
          <ul className="prose-list">
            <li>Successor to Ubiquity AutoGlass and Ubiquity Automotive</li>
            <li>OE-level procedures and parts identification</li>
            <li>Mobile when the job is light, hubs when it is not</li>
            <li>Diagnostics and programming close every repair</li>
            <li>
              <Link to="/services">Browse the full catalog</Link>
            </li>
          </ul>
        </div>
      </section>
      <CTABand />
    </>
  )
}
