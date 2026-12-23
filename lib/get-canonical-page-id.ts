import { ExtendedRecordMap } from 'notion-types'
import {
  getBlockValue,
  parsePageId,
  getCanonicalPageId as getCanonicalPageIdImpl
} from 'notion-utils'

import { inversePageUrlOverrides } from './config'

export function getCanonicalPageId(
  pageId: string,
  recordMap: ExtendedRecordMap,
  { uuid = true }: { uuid?: boolean } = {}
): string | null {
  const cleanPageId = parsePageId(pageId, { uuid: false })
  if (!cleanPageId) {
    return null
  }

  const override = inversePageUrlOverrides[cleanPageId]
  if (override) {
    return override
  } else {
    return getCanonicalPageIdImpl(pageId, recordMap, {
      uuid
    })
  }
}

// Read the text property from the Notion collection schema, not its opaque ID.
export function getPostSlug(pageId: string, recordMap: ExtendedRecordMap): string {
  const id = parsePageId(pageId)
  const page = id && getBlockValue(recordMap.block[id])
  const collection = page?.parent_table === 'collection'
    ? getBlockValue(recordMap.collection[page.parent_id])
    : null
  const fields = Object.entries(collection?.schema || {}).filter(([, field]) => field.name === 'Slug')
  if (fields.length > 1 || (fields.length === 1 && fields[0][1].type !== 'text')) {
    throw new Error('The Posts database must have at most one Slug property, of type Text')
  }
  const fieldId = fields[0]?.[0]
  const customSlug = fieldId && page.properties?.[fieldId]?.map(([text]) => text).join('').trim()
  if (customSlug) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(customSlug) || /^(404|500)$/.test(customSlug)) {
      throw new Error(`Invalid Slug for post ${pageId}: use lowercase letters, numbers and single hyphens; 404 and 500 are reserved`)
    }
    return customSlug
  }
  return getCanonicalPageId(pageId, recordMap, { uuid: false })
}
