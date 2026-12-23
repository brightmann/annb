import { mkdir, writeFile } from 'node:fs/promises'
import { NotionAPI } from 'notion-client'
import { getBlockValue, parsePageId } from 'notion-utils'
import config from '../site.config.js'
import { cleanSnapshot } from './clean-snapshot.mjs'

const rootId = parsePageId(config.rootNotionPageId)
const api = new NotionAPI({ ofetchOptions: { timeout: 4000, retry: 0 } })
const getPage = (id, fetchCollections = true) => api.getPage(id, {
  fetchCollections,
  fetchMissingBlocks: false,
  signFileUrls: false,
  collectionReducerLimit: 200,
  ofetchOptions: { timeout: 4000, retry: 0 }
})
async function getPageWithRetry(id) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await getPage(id)
    } catch (error) {
      const status = error.statusCode ?? error.response?.status
      if (attempt >= 3 || (status && status !== 429 && status < 500)) throw error
      await new Promise(resolve => setTimeout(resolve, (2 ** attempt) * 1000))
    }
  }
}
const root = await getPageWithRetry(rootId)
if (!getBlockValue(root.block[rootId])) throw new Error('Public Notion home page not found')
const rootSpace = getBlockValue(root.block[rootId]).space_id
const rootBlock = getBlockValue(root.block[rootId])
const postsBlockId = (rootBlock.content || []).find(id => {
  const b = getBlockValue(root.block[id])
  const c = b?.collection_id && getBlockValue(root.collection[b.collection_id])
  return b?.type === 'collection_view' && c?.name?.[0]?.[0] === 'Posts'
})
if (!postsBlockId) throw new Error('The public Posts database was not found')
const postsBlock = getBlockValue(root.block[postsBlockId])
const viewIds = postsBlock.view_ids || []
const queries = root.collection_query[postsBlock.collection_id]
if (!queries || !viewIds.length || !viewIds.some(id => queries[id]?.collection_group_results)) {
  throw new Error('Notion did not return a result for the public Posts database')
}
const ids = [...new Set(viewIds.flatMap(id => queries[id]?.collection_group_results?.blockIds || []))]
if (ids.length >= 200 || viewIds.some(id => queries[id]?.collection_group_results?.hasMore)) {
  throw new Error('Notion did not return the complete post list; increase the collection fetch limit before rebuilding')
}
const collection = getBlockValue(root.collection[postsBlock.collection_id])
const publishKeys = Object.entries(collection?.schema || {})
  .filter(([, property]) => property?.name === 'Published' && property.type === 'checkbox')
  .map(([id]) => id)
if (publishKeys.length !== 1) throw new Error('Exactly one Published checkbox is required in Notion Posts')
const isPublished = block => block?.properties?.[publishKeys[0]]?.[0]?.[0] === 'Yes'
const selected = new Set()
const draftIds = new Set()
for (const id of ids) {
  const post = getBlockValue(root.block[id])
  if (post?.type !== 'page' || post.parent_id !== postsBlock.collection_id || post.space_id !== rootSpace) {
    throw new Error('A Posts row could not be verified; leaving the live site unchanged')
  }
  if (isPublished(post)) selected.add(id)
  else draftIds.add(id)
}
// Do not fetch any draft page individually or keep unrelated child blocks from the parent response.
const records = { [rootId]: {
  block: Object.fromEntries([rootId, postsBlockId, ...selected].map(id => [id, root.block[id]])),
  collection: { [postsBlock.collection_id]: root.collection[postsBlock.collection_id] },
  collection_query: { [postsBlock.collection_id]: queries }
} }
for (const id of selected) {
  const record = await getPageWithRetry(id)
  const post = getBlockValue(record.block[id])
  if (post?.space_id !== rootSpace || post.parent_id !== postsBlock.collection_id || !isPublished(post)) {
    throw new Error('A published row changed during the build; retry the snapshot before deploying')
  }
  records[id] = record
}
for (const record of Object.values(records)) {
  for (const id of draftIds) delete record.block[id]
  for (const query of Object.values(record.collection_query?.[postsBlock.collection_id] || {})) {
    const group = query?.collection_group_results
    if (group?.blockIds) group.blockIds = group.blockIds.filter(id => selected.has(id))
  }
}
await mkdir('.annb-build', { recursive: true })
await writeFile('.annb-build/pages.json', JSON.stringify(cleanSnapshot(records)))
console.log(`Fetched ${selected.size} published posts; skipped ${draftIds.size} drafts`)
