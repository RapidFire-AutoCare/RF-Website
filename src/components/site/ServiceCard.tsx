import { Link } from 'react-router-dom'
import { servicePath, type Service } from '../../content/services'

export function ServiceCard({ service }: { service: Service }) {
  return (
    <Link className="card" to={servicePath(service)}>
      {service.image ? (
        <img
          className="card__media"
          src={service.image}
          alt={service.imageAlt ?? service.title}
          loading="lazy"
          decoding="async"
        />
      ) : null}
      <span className="card__kicker">{service.pillar}</span>
      <h3>{service.title}</h3>
      <p>{service.summary}</p>
    </Link>
  )
}
