/** Shared platform radius — beam outer wall and pad top must match. */
export const PLATFORM_RADIUS = 1.12

/** Logo face diameter — smaller than the pad so the beam can frame it */
export const LOGO_FIT_DIAMETER = PLATFORM_RADIUS * 1.15

/**
 * World Y for the logo — centered in the dark beam pocket above the pad.
 * Beam group sits at y=-1.48; the pad is just above the hero copy.
 */
export const LOGO_HOVER_Y = 0.42
