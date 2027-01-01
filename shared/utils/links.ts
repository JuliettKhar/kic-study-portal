/** Parses an external link; anything but `https:` is rejected, e.g. `javascript:` from event text. */
function parseHttpsUrl(url: string): URL | null {
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:' ? parsed : null
  } catch {
    return null
  }
}

/** Returns the link when it is safe to render, otherwise `null`. */
export function toSafeLink(url: string | undefined): string | null {
  return url && parseHttpsUrl(url) ? url : null
}

/** Name of the meeting service behind a link, or `null` when it is not a known one. */
export function getMeetingService(url: string): string | null {
  const hostname = parseHttpsUrl(url)?.hostname

  if (hostname === 'meet.google.com') return 'Google Meet'
  if (hostname === 'zoom.us' || hostname?.endsWith('.zoom.us')) return 'Zoom'

  return null
}
