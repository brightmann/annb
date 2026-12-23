import Head from 'next/head'
import Link from 'next/link'
import styles from '../pages/index.module.css'

export function BlogList({ posts, currentPage, totalPages, totalPosts, siteName, siteDescription }) {
  const previous = currentPage > 2 ? `/page/${currentPage - 1}` : '/'
  const next = `/page/${currentPage + 1}`
  return (
    <>
      <Head>
        <meta charSet='utf-8' />
        <meta name='viewport' content='width=device-width, initial-scale=1' />
        <meta name='description' content={siteDescription || `${siteName} blog`} />
        <meta property='og:type' content='website' />
        <title>{currentPage === 1 ? siteName : `${siteName} · 第 ${currentPage} 页`}</title>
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
            <span>{totalPosts} 篇</span>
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
          {totalPages > 1 ? (
            <nav aria-label='文章分页' className={styles.pagination}>
              <span>{currentPage > 1 ? <Link rel='prev' href={previous}>← 上一页</Link> : null}</span>
              <span>第 {currentPage} / {totalPages} 页</span>
              <span>{currentPage < totalPages ? <Link rel='next' href={next}>下一页 →</Link> : null}</span>
            </nav>
          ) : null}
        </section>
        <footer className={styles.footer}>annb</footer>
      </main>
    </>
  )
}
