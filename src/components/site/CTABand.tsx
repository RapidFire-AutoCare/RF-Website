import { Link } from 'react-router-dom'
import { GetStartedButton } from './GetStartedButton'

export function CTABand({
  title = 'Ready when the vehicle is.',
  copy = 'Tell us the year, make, and model. RapidFire identifies the repair, sources the parts, and schedules OE-level service.',
}: {
  title?: string
  copy?: string
}) {
  return (
    <section className="cta-band">
      <h2>{title}</h2>
      <p>{copy}</p>
      <div className="home-hero__actions">
        <GetStartedButton />
        <Link className="btn btn--ghost" to="/contact">
          Contact
        </Link>
      </div>
    </section>
  )
}
