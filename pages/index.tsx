import { BlogList } from 'components/BlogList'
import { getBlogPageProps } from 'lib/blog-list'

export const getStaticProps = async () => ({ props: await getBlogPageProps(1) })

export default BlogList
