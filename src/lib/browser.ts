/** WebKit (Safari / iOS) — different float RT + bloom behavior than Chromium */
export function isWebKit() {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  return /AppleWebKit/i.test(ua) && !/Chrome|CriOS|Edg|Chromium|OPR|Firefox|FxiOS/i.test(ua)
}

/** Phones and tablets — keep the WebGL budget small enough for mobile GPUs */
export function isHandheld() {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') return false
  const ua = navigator.userAgent
  if (/iPhone|iPad|iPod|Android|Mobile/i.test(ua)) return true
  return window.matchMedia('(pointer: coarse)').matches && window.innerWidth < 1100
}
