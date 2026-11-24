import { Link } from 'react-router-dom'
import { SITE } from '../../content/site'

export function SiteFooter() {
  const year = new Date().getFullYear()

  return (
    <footer className="site-footer">
      <div className="site-footer__brand">
        <strong>RapidFire AutoCare</strong>
        <p>Successor to Ubiquity AutoGlass &amp; Ubiquity Automotive.</p>
        <p>{SITE.hq}</p>
      </div>
      <ul>
        <li>
          <Link to="/services">Services</Link>
        </li>
        <li>
          <Link to="/services/mechanical">Mechanical</Link>
        </li>
        <li>
          <Link to="/services/glass">Glass</Link>
        </li>
        <li>
          <Link to="/services/collision">Collision</Link>
        </li>
        <li>
          <Link to="/services/systems">Systems</Link>
        </li>
        <li>
          <Link to="/platform">Platform</Link>
        </li>
        <li>
          <Link to="/about">About</Link>
        </li>
        <li>
          <Link to="/contact">Contact</Link>
        </li>
      </ul>
      <div className="site-footer__meta">
        <span>
          {SITE.legal} · © {year}
        </span>
        <span>
          <Link to="/privacy">Privacy</Link>
          {' · '}
          <Link to="/terms">Terms</Link>
        </span>
      </div>
    </footer>
  )
}
