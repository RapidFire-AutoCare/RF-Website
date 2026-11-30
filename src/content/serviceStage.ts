import { PILLARS, type PillarId } from './services'

const base = import.meta.env.BASE_URL

export type StageModel = {
  url: string
  format: 'stl' | 'obj' | 'glb'
  /** World size of the longest side once it is hovering */
  fit: number
  /** Skip on phones — these meshes are dense */
  heavy?: boolean
  /** Euler XYZ in radians, applied after the mesh is centered */
  pose?: readonly [number, number, number]
  /** Hover height relative to the beam pocket */
  height?: number
  /** How far the part may yaw from its pose, in radians */
  yawLimit?: number
  /** Drag axes. Windshield can tumble on both. */
  axes?: 'y' | 'xy'
  /** Surface finish. Mechanical parts use distinct metals so the beam does not wash them out. */
  finish?: 'lens' | 'steel' | 'iron' | 'aluminum' | 'gasket' | 'housing' | 'paint' | 'pearl'
  /** Sit in the middle of the other parts in this line */
  anchor?: 'center'
  /** Explicit hover position. Overrides the automatic ring. */
  place?: readonly [number, number, number]
  /** Body color. Collision parts do not share a rotating palette. */
  color?: string
}

export type ServiceStageLine = {
  id: PillarId
  title: string
  summary: string
  models: StageModel[]
}

function pillar(id: PillarId) {
  const found = PILLARS.find((item) => item.id === id)
  if (!found) throw new Error(`Missing pillar ${id}`)
  return found
}

const model = (
  folder: string,
  file: string,
  fit: number,
  options: Pick<
    StageModel,
    'pose' | 'heavy' | 'height' | 'yawLimit' | 'axes' | 'finish' | 'anchor' | 'place' | 'color'
  > = {},
): StageModel => ({
  url: `${base}brand/models/${folder}/${file}`,
  format: file.endsWith('.obj') ? 'obj' : file.endsWith('.glb') ? 'glb' : 'stl',
  fit,
  pose: options.pose,
  heavy: options.heavy,
  height: options.height ?? 0,
  yawLimit: options.yawLimit ?? 0.5,
  axes: options.axes ?? 'y',
  finish: options.finish,
  anchor: options.anchor,
  place: options.place,
  color: options.color,
})

/**
 * Homepage order. Mechanical leads. Systems is the hologram in
 * SystemsHologram, not a parts cluster.
 */
export const SERVICE_STAGE: ServiceStageLine[] = [
  {
    id: 'mechanical',
    title: pillar('mechanical').title,
    summary: pillar('mechanical').summary,
    models: [
      // Crown (+Z) tipped up 45° toward the camera.
      model('mechanical', 'piston.stl', 0.38, {
        pose: [-Math.PI / 4, 0.45, 0],
        height: 0.28,
        yawLimit: 0.65,
        finish: 'aluminum',
      }),
      model('mechanical', 'head_gasket_3.stl', 0.42, {
        pose: [-0.55, 0.35, 0],
        height: -0.22,
        yawLimit: 0.45,
        finish: 'gasket',
      }),
      // Side and tail only. Extra yaw stays too small to bring the bellhousing around.
      model('mechanical', 'transmission.glb', 0.9, {
        pose: [0.15, -0.42, 0],
        height: -0.52,
        yawLimit: 0.28,
        finish: 'aluminum',
      }),
      // Throws run at 45° instead of standing straight up.
      model('mechanical', 'crankshaft.glb', 0.5, {
        pose: [0.2, 0.55, Math.PI / 4],
        height: -0.3,
        yawLimit: 0.5,
        finish: 'steel',
      }),
      // Deck with the bores tipped toward the camera.
      model('mechanical', 'engine_block.stl', 0.62, {
        pose: [-0.95, 0.75, 0.08],
        height: 0.14,
        yawLimit: 0.42,
        finish: 'iron',
      }),
      // Compressor inlet stays aimed at the camera.
      model('mechanical', 'turbo_2.glb', 0.42, {
        pose: [-Math.PI / 2, 0.15, 0],
        height: 0.36,
        yawLimit: 0.2,
        heavy: true,
        finish: 'housing',
      }),
    ],
  },
  {
    id: 'glass',
    title: pillar('glass').title,
    summary: pillar('glass').summary,
    models: [
      model('windshield', 'ws_base.obj', 2.2, { yawLimit: Infinity, axes: 'xy' }),
    ],
  },
  {
    id: 'collision',
    title: pillar('collision').title,
    summary: pillar('collision').summary,
    models: [
      model('collision', 'mirror.stl', 0.22, {
        pose: [-Math.PI / 2, 0.35, 0],
        place: [-0.52, 0.16, -0.04],
        color: '#f6f3ee',
        finish: 'pearl',
      }),
      model('collision', 'door.stl', 0.84, {
        pose: [-Math.PI / 2, 0.5, 0],
        place: [1.08, 0.02, 0],
        color: '#f4f1eb',
        finish: 'pearl',
      }),
      model('collision', 'bumper.stl', 0.96, {
        pose: [-Math.PI / 2, 0.55, 0.08],
        place: [0, 0.36, 0.2],
        color: '#ff6a1a',
        finish: 'paint',
      }),
      model('collision', 'wheel.glb', 0.4, {
        pose: [-Math.PI / 2, 0.35, 0],
        place: [0, -0.42, 0.02],
        color: '#2c3036',
        heavy: true,
      }),
    ],
  },
  {
    id: 'systems',
    title: pillar('systems').title,
    summary: pillar('systems').summary,
    models: [],
  },
]
