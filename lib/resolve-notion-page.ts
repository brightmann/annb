import { parsePageId } from 'notion-utils'
import { getSiteMaps } from './get-site-maps'

export async function resolveNotionPage(_domain: string, rawPageId?: string) {
  const [map] = await getSiteMaps()
  if (!map) throw new Error('Notion snapshot not found')
  const pageId = rawPageId
    ? map.canonicalPageMap[rawPageId] || parsePageId(rawPageId)
    : parsePageId(map.site.rootNotionPageId)
  const recordMap = pageId && map.pageMap[pageId]
  if (!recordMap) return { error: { statusCode: 404, message: 'Not found' } }
  return { site: map.site, recordMap, pageId, pageSlugs: Object.fromEntries(Object.entries(map.canonicalPageMap).map(([slug, id]) => [id, slug])) }
}
