import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { GetStartedButton } from './GetStartedButton'

type Props = {
  eyebrow?: string
  title: string
  lede: string
  actions?: ReactNode
}

export function PageHero({ eyebrow, title, lede, actions }: Props) {
  return (
    <header className="page-hero">
      <div className="page-hero__inner">
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h1>{title}</h1>
        <p>{lede}</p>
        <div className="page-hero__actions">
          {actions === undefined ? (
            <>
              <GetStartedButton />
              <Link className="btn btn--ghost" to="/contact">
                Contact
              </Link>
            </>
          ) : (
            actions
          )}
        </div>
      </div>
    </header>
  )
}
