import { readFile } from 'node:fs/promises'
import { getBlockTitle, getBlockValue, getDateValue, parsePageId } from 'notion-utils'

import { getPostSlug } from './get-canonical-page-id'
import { rootNotionPageId, name, description } from './config'

const POSTS_PER_PAGE = 5

async function readPosts() {
  const pageMap: Record<string, any> = JSON.parse(await readFile('.annb-build/pages.json', 'utf8'))
  const rootId = parsePageId(rootNotionPageId)
  const rootRecord = rootId && pageMap[rootId]
  const rootBlock = rootRecord && getBlockValue(rootRecord.block[rootId])
  if (!rootBlock) throw new Error('Public Notion home page not found')

  const postsBlockId = (rootBlock.content || []).find((id) => {
    const block = getBlockValue(rootRecord.block[id])
    const collection = block?.collection_id && getBlockValue(rootRecord.collection[block.collection_id])
    return block?.type === 'collection_view' && collection?.name?.[0]?.[0] === 'Posts'
  })
  if (!postsBlockId) throw new Error('The public Posts database was not found')

  const postsBlock = getBlockValue(rootRecord.block[postsBlockId])
  const collection = getBlockValue(rootRecord.collection[postsBlock.collection_id])
  const dateFields = Object.entries<{ name: string; type: string }>(collection?.schema || {}).filter(([, field]) => field.type === 'date')
  const dateId = dateFields.find(([, field]) => /^(publish(?:ed|ing)?(?: (?:at|date|time|on))?|发布日期|发布时间|发表日期)$/i.test(field.name))?.[0]
    || dateFields.find(([, field]) => /^(date|日期)$/i.test(field.name))?.[0]
  const queries = rootRecord.collection_query[postsBlock.collection_id]
  const ids: string[] = [...new Set((postsBlock.view_ids || []).flatMap((viewId) => queries?.[viewId]?.collection_group_results?.blockIds || []))] as string[]
  const posts = ids.map((id) => {
    const record = pageMap[id]
    const block = record && getBlockValue(record.block[id])
    if (!block) throw new Error(`Public post ${id} could not be read`)

    const title = getBlockTitle(block, record) || 'Untitled'
    const slug = getPostSlug(id, record)
    if (!slug) throw new Error(`Public post ${id} has no URL slug`)
    const firstTextBlock = (block.content || [])
      .map((childId) => getBlockValue(record.block[childId]))
      .find((child) => child && ['text', 'paragraph'].includes(child.type))
    const summary = firstTextBlock ? getBlockTitle(firstTextBlock, record) : ''

    const date = dateId && getDateValue(block.properties?.[dateId])
    const publishedAt = date && Date.parse(date.start_date + (date.start_time ? `T${date.start_time}Z` : ''))
    const createdAt = block.created_time || 0
    return {
      post: { id, title, href: `/${encodeURIComponent(slug)}`, summary },
      createdAt,
      date: Number.isFinite(publishedAt) ? Number(publishedAt) : createdAt
    }
  })

  return posts.sort((a, b) => b.date - a.date || b.createdAt - a.createdAt || a.post.id.localeCompare(b.post.id))
}

export async function getBlogPageCount() {
  const posts = await readPosts()
  return Math.max(1, Math.ceil(posts.length / POSTS_PER_PAGE))
}

export async function getBlogPageProps(currentPage: number) {
  const posts = await readPosts()
  const totalPages = Math.max(1, Math.ceil(posts.length / POSTS_PER_PAGE))
  const offset = (currentPage - 1) * POSTS_PER_PAGE
  return {
    posts: posts.slice(offset, offset + POSTS_PER_PAGE).map(({ post }) => post),
    currentPage,
    totalPages,
    totalPosts: posts.length,
    siteName: name,
    siteDescription: description || ''
  }
}
