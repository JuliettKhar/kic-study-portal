/** Reads `data.code` from an error of the app's own API, e.g. a `GoogleErrorCode`. */
export function readErrorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('data' in error)) return undefined

  // The response body is `{ statusCode, data: { code } }`, and the error keeps it in `data`.
  const body = error.data
  if (typeof body !== 'object' || body === null || !('data' in body)) return undefined

  const details = body.data
  if (typeof details !== 'object' || details === null || !('code' in details)) return undefined

  return typeof details.code === 'string' ? details.code : undefined
}
