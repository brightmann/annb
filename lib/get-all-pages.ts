import { readFile } from 'node:fs/promises'
import { parsePageId } from 'notion-utils'
import pMemoize from 'p-memoize'
import type { PageMap } from 'notion-types'
import type { SiteMap } from './types'
import { getPostSlug } from './get-canonical-page-id'

export const loadSnapshot = pMemoize(async (): Promise<PageMap> =>
  JSON.parse(await readFile('.annb-build/pages.json', 'utf8'))
)

export async function getAllPages(rootNotionPageId: string): Promise<Partial<SiteMap>> {
  const pageMap = await loadSnapshot()
  const canonicalPageMap: SiteMap['canonicalPageMap'] = Object.create(null)
  const rootId = parsePageId(rootNotionPageId)
  for (const [id, record] of Object.entries(pageMap)) {
    if (id === rootId) continue
    const canonicalId = getPostSlug(id, record)
    if (!canonicalId) continue
    if (canonicalPageMap[canonicalId] && canonicalPageMap[canonicalId] !== id) {
      throw new Error(`Duplicate public page path: ${canonicalId}`)
    }
    canonicalPageMap[canonicalId] = id
  }
  return { pageMap, canonicalPageMap }
}
