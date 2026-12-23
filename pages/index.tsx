import { readFile } from 'node:fs/promises'
import Head from 'next/head'
import Link from 'next/link'
import { getBlockTitle, getBlockValue, parsePageId } from 'notion-utils'

import { getPostSlug } from 'lib/get-canonical-page-id'
import { rootNotionPageId, name, description } from 'lib/config'
import styles from './index.module.css'

export const getStaticProps = async () => {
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

    return { id, title, href: `/${encodeURIComponent(slug)}`, summary }
  })

  posts.sort((a, b) => {
    const left = getBlockValue(pageMap[b.id].block[b.id])?.created_time || 0
    const right = getBlockValue(pageMap[a.id].block[a.id])?.created_time || 0
    return left - right
  })

  return { props: { posts, siteName: name, siteDescription: description || '' } }
}

export default function BlogHome({ posts, siteName, siteDescription }) {
  return (
    <>
      <Head>
        <meta charSet='utf-8' />
        <meta name='viewport' content='width=device-width, initial-scale=1' />
        <meta name='description' content={siteDescription || `${siteName} blog`} />
        <meta property='og:type' content='website' />
        <title>{siteName}</title>
      </Head>
      <main className={styles.page}>
        <header className={styles.header}>
          <p className={styles.kicker}>BLOG</p>
          <h1>{siteName}</h1>
          {siteDescription ? <p className={styles.description}>{siteDescription}</p> : null}
        </header>
        <section aria-labelledby='posts-heading' className={styles.posts}>
          <div className={styles.sectionHeading}>
            <h2 id='posts-heading'>文章</h2>
            <span>{posts.length} 篇</span>
          </div>
          {posts.length ? (
            <ul className={styles.list}>
              {posts.map((post) => (
                <li key={post.id}>
                  <article className={styles.card}>
                    <h3><Link href={post.href}>{post.title}</Link></h3>
                    {post.summary ? <p>{post.summary}</p> : null}
                    <Link className={styles.readMore} href={post.href}>阅读文章 <span aria-hidden='true'>→</span></Link>
                  </article>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.empty}>还没有文章。</p>
          )}
        </section>
        <footer className={styles.footer}>annb</footer>
      </main>
    </>
  )
}
