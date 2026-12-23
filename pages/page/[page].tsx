import type { GetStaticPaths, GetStaticProps } from 'next'
import { BlogList } from 'components/BlogList'
import { getBlogPageCount, getBlogPageProps } from 'lib/blog-list'

export const getStaticPaths: GetStaticPaths = async () => {
  const totalPages = await getBlogPageCount()
  const paths = Array.from({ length: totalPages - 1 }, (_, i) => ({
    params: { page: String(i + 2) }
  }))
  return { paths, fallback: false }
}

export const getStaticProps: GetStaticProps = async ({ params }) => (
  { props: await getBlogPageProps(Number(params.page)) }
)

export default BlogList
