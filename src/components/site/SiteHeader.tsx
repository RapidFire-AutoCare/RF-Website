import { useEffect, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { PILLARS, servicesFor } from '../../content/services'
import { GetStartedButton } from './GetStartedButton'

export function SiteHeader() {
  const [open, setOpen] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [open])

  const close = () => {
    setOpen(false)
    setExpanded(null)
  }

  return (
    <>
    <header className={`site-header${open ? ' is-open' : ''}`}>
      <Link className="site-header__brand" to="/" onClick={close}>
        <strong>RapidFire</strong>
        <span>AutoCare</span>
      </Link>

      <nav className="site-nav" aria-label="Primary">
        <div className="site-nav__drop">
          <button type="button">Services</button>
          <div className="site-mega">
            {PILLARS.map((pillar) => (
              <div className="site-mega__col" key={pillar.id}>
                <h3>
                  <Link to={`/services/${pillar.id}`}>{pillar.title}</Link>
                </h3>
                {servicesFor(pillar.id).map((service) => (
                  <Link key={service.slug} to={`/services/${pillar.id}/${service.slug}`}>
                    {service.title}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </div>
        <NavLink className={({ isActive }) => `site-nav__link${isActive ? ' is-active' : ''}`} to="/platform">
          Platform
        </NavLink>
        <NavLink className={({ isActive }) => `site-nav__link${isActive ? ' is-active' : ''}`} to="/about">
          About
        </NavLink>
        <NavLink className={({ isActive }) => `site-nav__link${isActive ? ' is-active' : ''}`} to="/contact">
          Contact
        </NavLink>
      </nav>

      <GetStartedButton className="btn btn--primary site-header__cta" />

      <button
        className="site-menu-btn"
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? 'Close' : 'Menu'}
      </button>
    </header>

    <div className={`mobile-drawer${open ? ' is-open' : ''}`}>
      {PILLARS.map((pillar) => {
        const isExpanded = expanded === pillar.id
        return (
          <div className={`mobile-drawer__group${isExpanded ? ' is-expanded' : ''}`} key={pillar.id}>
            <button
              type="button"
              className="mobile-drawer__toggle"
              aria-expanded={isExpanded}
              onClick={() => setExpanded(isExpanded ? null : pillar.id)}
            >
              {pillar.title}
            </button>
            <div className="mobile-drawer__sub">
              <div>
                <Link to={`/services/${pillar.id}`} onClick={close}>
                  All {pillar.title}
                </Link>
                {servicesFor(pillar.id).map((service) => (
                  <Link
                    key={service.slug}
                    to={`/services/${pillar.id}/${service.slug}`}
                    onClick={close}
                  >
                    {service.title}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        )
      })}
      <Link to="/platform" onClick={close}>
        Platform
      </Link>
      <Link to="/about" onClick={close}>
        About
      </Link>
      <Link to="/contact" onClick={close}>
        Contact
      </Link>
      <GetStartedButton />
    </div>
    </>
  )
}
