import { NotionAPI } from 'notion-client'
import type { ExtendedRecordMap, SearchParams, SearchResults } from 'notion-types'

// Public content only: do not use a Notion session token for this export.
export const notion = new NotionAPI()

export async function getPage(pageId: string): Promise<ExtendedRecordMap> {
  return notion.getPage(pageId, { signFileUrls: false })
}

export async function search(params: SearchParams): Promise<SearchResults> {
  return notion.search(params)
}
