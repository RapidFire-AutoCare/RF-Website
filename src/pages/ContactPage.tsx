import type { FormEvent } from 'react'
import { PageHero } from '../components/site/PageHero'
import { PageMeta } from '../components/site/PageMeta'
import { GetStartedButton } from '../components/site/GetStartedButton'
import { PILLARS } from '../content/services'
import { SITE } from '../content/site'

export function ContactPage() {
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const subject = encodeURIComponent(`RapidFire inquiry — ${data.get('service') || 'General'}`)
    const body = encodeURIComponent(
      `Name: ${data.get('name')}\nPhone: ${data.get('phone')}\nEmail: ${data.get('email')}\nService: ${data.get('service')}\n\n${data.get('message')}`,
    )
    window.location.href = `mailto:${SITE.email}?subject=${subject}&body=${body}`
  }

  return (
    <>
      <PageMeta
        title="Contact — RapidFire AutoCare"
        description="Contact RapidFire AutoCare. Service requests start at getstarted.rapidfire.care."
      />
      <PageHero
        eyebrow="Support"
        title="Contact"
        lede="Service requests start in Get Started. Use this page for partnerships, press, and headquarters."
        actions={
          <>
            <GetStartedButton />
            <a className="btn btn--ghost" href={`mailto:${SITE.email}`}>
              Email support
            </a>
          </>
        }
      />
      <section className="section">
        <div className="section__inner grid-2">
          <form className="form" onSubmit={onSubmit}>
            <label>
              Name
              <input name="name" required autoComplete="name" />
            </label>
            <label>
              Email
              <input name="email" type="email" required autoComplete="email" />
            </label>
            <label>
              Phone
              <input name="phone" type="tel" autoComplete="tel" />
            </label>
            <label>
              Interest
              <select name="service" defaultValue="General">
                <option>General</option>
                {PILLARS.map((pillar) => (
                  <option key={pillar.id}>{pillar.title}</option>
                ))}
                <option>Fleet</option>
                <option>Partnership</option>
              </select>
            </label>
            <label>
              Message
              <textarea name="message" required />
            </label>
            <button className="btn btn--primary" type="submit">
              Send email
            </button>
          </form>
          <div>
            <h2>Headquarters</h2>
            <p className="section__lead">{SITE.hq}</p>
            <p className="section__lead">
              <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
            </p>
          </div>
        </div>
      </section>
    </>
  )
}
