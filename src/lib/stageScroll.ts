/** 0–1 logo exit across the hero beat. Read by the logo materials. */
export const stageScroll = { value: 0 }

/** Scroll position of the sticky home stage, in pixels. Read by the part rig. */
export const stageLines = {
  scrolled: 0,
  /** Height of one service beat, in pixels. */
  span: 1,
  /** Scroll positions where each service line is centered. */
  centers: [0, 0, 0, 0] as [number, number, number, number],
  ready: false,
}

export function smoothstep(edge0: number, edge1: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0 || 1)))
  return t * t * (3 - 2 * t)
}

/** How present a service line is, and how far it has traveled through the beam. */
export function linePresence(scrolled: number, center: number, span: number) {
  if (!stageLines.ready || span <= 1) return { fade: 0, travel: 0 }
  const offset = Math.min(1, Math.max(-1, (scrolled - center) / span))
  const dist = Math.abs(offset)
  const fade = dist >= 0.82 ? 0 : dist <= 0.22 ? 1 : 1 - smoothstep(0.22, 0.82, dist)
  return { fade, travel: offset * 0.7 }
}
