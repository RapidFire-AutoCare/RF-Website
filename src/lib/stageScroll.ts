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
  /** performance.now() of the last scroll frame. Heavy builds wait until this goes quiet. */
  lastInput: 0,
}

export function smoothstep(edge0: number, edge1: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0 || 1)))
  return t * t * (3 - 2 * t)
}

/**
 * How far a scene travels, in view half-heights, from its seat to the edge
 * of the glass. Scroll down moves the scene up; scroll up brings it back.
 */
export const GLASS_TRAVEL = 1.12

/**
 * One pass under the glass. `shift` is 0 while the scene is seated and 1 at
 * the far edge. Surface fades and scales first, then the wireframe draws off.
 * Approaching is the same curve backwards: wireframe draws on, then the
 * surface fades in.
 */
export function glassPass(shift: number) {
  const dist = Math.min(1, Math.max(0, shift))
  const solid = 1 - smoothstep(0.04, 0.22, dist)
  const wireProgress = 1 - smoothstep(0.26, 0.7, dist)
  const wireOpacity = smoothstep(0.08, 0.2, dist) * (1 - smoothstep(0.64, 0.78, dist))
  const scale = 1 - 0.36 * smoothstep(0.06, 0.5, dist)
  return { solid, wireProgress, wireOpacity, scale }
}

/** Logo only leaves upward. Its seat is the top of the page, not a beat center. */
export function logoGlassShift() {
  const span = Math.max(stageLines.span, 1)
  const mech = stageLines.centers[0]
  const handoff = mech > span * 0.5 ? Math.max(span, mech - span * 0.32) : span
  if (!stageLines.ready) return 0
  return Math.min(1, Math.max(0, stageLines.scrolled / handoff))
}

/**
 * How present a service line is.
 * Offset is negative while the line is still ahead (enter from the bottom
 * scrolling forward) and positive after it has been passed (exit out the top).
 * Scrolling back reverses both.
 */
export function linePresence(scrolled: number, center: number, span: number) {
  if (!stageLines.ready || span <= 1) return { fade: 0, travel: 0, offset: 0 }
  const offset = Math.min(1, Math.max(-1, (scrolled - center) / span))
  const dist = Math.abs(offset)
  // Stay fully present only near the center, then spend most of the beat
  // on the fade so the wireframe is not packed into a few scrolls.
  const fade = dist >= 0.96 ? 0 : dist <= 0.1 ? 1 : 1 - smoothstep(0.1, 0.96, dist)
  return { fade, travel: offset * 1.55, offset }
}
