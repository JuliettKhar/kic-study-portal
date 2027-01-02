/**
 * Reads Google list endpoints page by page. The Google call is a parameter, so the unit tests
 * run the features without Nitro or a network.
 */
type Query = Record<string, string | number | boolean | undefined>
export type FetchGoogle = (url: string, options: { query: Query }) => Promise<unknown>

export interface GooglePage {
  items: unknown[]
  nextPageToken?: string
}

/** Far above any real list; stops a response that never ends its pages. */
const MAX_PAGES = 20

export async function fetchAllPages(
  fetchGoogle: FetchGoogle,
  url: string,
  query: Query,
  /** Validates one page; throws when it is not the expected payload. */
  readPage: (payload: unknown) => GooglePage,
): Promise<unknown[]> {
  const all: unknown[] = []
  let pageToken: string | undefined

  for (let page = 0; page < MAX_PAGES; page++) {
    const { items, nextPageToken } = readPage(
      await fetchGoogle(url, { query: { ...query, pageToken } }),
    )
    all.push(...items)
    if (!nextPageToken) return all
    pageToken = nextPageToken
  }

  throw new Error('Too many pages in a Google response')
}

/** A lost Google session has already ended the student's session, so other calls cannot help. */
export function isSessionLost(error: unknown): boolean {
  return (
    typeof error === 'object' && error !== null && 'statusCode' in error && error.statusCode === 401
  )
}
