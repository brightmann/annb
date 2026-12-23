import { getBlockValue } from 'notion-utils'
import config from '../site.config.js'

export function cleanSnapshot(records) {
  for (const [pageId, record] of Object.entries(records)) {
    delete record.discussion
    delete record.comment
    for (const box of Object.values(record.notion_user || {})) {
      const user = getBlockValue(box)
      if (user) {
        for (const field of Object.keys(user)) {
          if (!['id', 'given_name', 'family_name', 'name', 'profile_photo', 'type'].includes(field)) delete user[field]
        }
      }
    }
    for (const box of Object.values(record.block)) {
      const block = getBlockValue(box)
      const source = block?.properties?.source?.[0]?.[0]
      if (block?.type === 'file' && source?.startsWith?.('attachment:')) {
        const page = pageId.replaceAll('-', '')
        const anchor = block.id.replaceAll('-', '')
        block.properties.source[0][0] = new URL(`/${page}#${anchor}`, config.notionPublic).href
      }
    }
  }
  return records
}
