import type { Block } from 'notion-types'
import { defaultMapImageUrl } from 'notion-utils'
import { imageCDNHost } from './config'

export function mapNotionImageUrl(url: string, block: Block) {
  if (!url) return undefined
  const mapped = defaultMapImageUrl(url, block)
  if (!mapped || !imageCDNHost || mapped.startsWith('data:') || mapped.startsWith(imageCDNHost)) return mapped
  return `${imageCDNHost}/${encodeURIComponent(mapped)}`
}
