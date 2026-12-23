import { ExtendedRecordMap } from 'notion-types'
import { uuidToId, parsePageId } from 'notion-utils'

import { Site } from './types'
import { includeNotionIdInUrls, notionPublic } from './config'
import { getCanonicalPageId } from './get-canonical-page-id'

// include UUIDs in page URLs during local development but not in production
// (they're nice for debugging and speed up local dev)
const uuid = !!includeNotionIdInUrls

export const mapPageUrl = (
  site: Site,
  recordMap: ExtendedRecordMap,
  searchParams: URLSearchParams,
  pageSlugs?: Record<string, string>
) => (pageId = '') => {
  if (uuidToId(pageId) === site.rootNotionPageId) {
    return createUrl('/', searchParams)
  } else {
    const id = parsePageId(pageId)
    if (pageSlugs && id) {
      const slug = pageSlugs[id]
      if (slug) return createUrl(`/${encodeURIComponent(slug)}`, searchParams)
      return new URL(`/${uuidToId(id)}`, notionPublic).href
    }
    return createUrl(
      `/${getCanonicalPageId(pageId, recordMap, { uuid })}`,
      searchParams
    )
  }
}

export const getCanonicalPageUrl = (
  site: Site,
  recordMap: ExtendedRecordMap,
  pageSlugs?: Record<string, string>
) => (pageId = '') => {
  const pageUuid = parsePageId(pageId, { uuid: true })

  if (uuidToId(pageId) === site.rootNotionPageId) {
    return `https://${site.domain}`
  } else {
    const slug = pageSlugs?.[pageUuid] || getCanonicalPageId(pageUuid, recordMap, { uuid })
    return `https://${site.domain}/${encodeURIComponent(slug)}`
  }
}

function createUrl(path: string, searchParams: URLSearchParams) {
  return [path, searchParams.toString()].filter(Boolean).join('?')
}
