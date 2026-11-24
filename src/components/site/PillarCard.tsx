import { Link } from 'react-router-dom'
import type { Pillar } from '../../content/services'

export function PillarCard({ pillar }: { pillar: Pillar }) {
  return (
    <Link className={`card card--${pillar.accent}`} to={`/services/${pillar.id}`}>
      <span className="card__kicker">Service line</span>
      <h3>{pillar.title}</h3>
      <p>{pillar.summary}</p>
    </Link>
  )
}
