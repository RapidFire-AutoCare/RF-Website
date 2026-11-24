import { CTABand } from '../components/site/CTABand'
import { PageHero } from '../components/site/PageHero'
import { PageMeta } from '../components/site/PageMeta'

const BLOCKS = [
  {
    title: 'FastLane',
    copy: 'Automates first touch through completion: damage classification, repair-versus-replace, estimate primitives, and parts routing.',
    points: [
      'Photo and scan intake',
      'Repair vs replacement with confidence',
      'Instant estimate building blocks',
      'Routes mobile work vs hub work',
    ],
  },
  {
    title: 'FrontLine',
    copy: 'The technician app — identity, procedure, and proof of work — so installs and repairs follow the same standard in the field or the bay.',
    points: [
      'Guided installation and repair steps',
      'Identity, insurance, and job context',
      'Photo and measurement capture',
      'Handoff into programming and calibration',
    ],
  },
  {
    title: 'Realm & Iris',
    copy: 'The operating layer and the vision system born for auto glass, now identifying parts and procedures across every subsystem.',
    points: [
      'VIN-level part identification',
      'Computer vision for damage and components',
      'Live job status for the customer',
      'OEM procedure lookup for diagnostics and coding',
    ],
  },
]

export function PlatformPage() {
  return (
    <>
      <PageMeta
        title="Platform — RapidFire AutoCare"
        description="FastLane, FrontLine, and Realm — the AI stack RapidFire uses for glass, mechanical, collision, diagnostics, and programming."
      />
      <PageHero
        eyebrow="Technology"
        title="The stack behind the service"
        lede="Built first for automotive glass. Now it identifies, sources, and verifies work on every vehicle subsystem."
      />
      {BLOCKS.map((block) => (
        <section className="section section--tight" key={block.title}>
          <div className="section__inner grid-2">
            <div>
              <h2>{block.title}</h2>
              <p className="section__lead">{block.copy}</p>
            </div>
            <ul className="prose-list">
              {block.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </div>
        </section>
      ))}
      <CTABand />
    </>
  )
}
