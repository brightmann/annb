import React from 'react'
import { domain } from 'lib/config'
import { getSiteMaps } from 'lib/get-site-maps'
import { resolveNotionPage } from 'lib/resolve-notion-page'
import { NotionPage, ClientRedirect } from 'components'
import redirects from '../redirects.config'

export const getStaticProps = async (context) => {
  const rawPageId = context.params.pageId as string

  // Handle client redirect
  if (Object.prototype.hasOwnProperty.call(redirects, rawPageId)) {
    return {
      props: {
        clientRedirect: true,
        url: redirects[rawPageId]
      }
    }
  }

  try {
    const props = await resolveNotionPage(domain, rawPageId)

    return props.error ? { notFound: true } : { props }
  } catch (err) {
    console.error('page error: pages/[pageId]', domain, rawPageId, err)

    // we don't want to publish the error version of this page, so
    // let next.js know explicitly that incremental SSG failed
    throw err
  }
}

export async function getStaticPaths() {
  const [siteMap] = await getSiteMaps()
  if (!siteMap) throw new Error('Could not read any public Notion pages')
  const articlePaths = Object.entries(siteMap.canonicalPageMap)
    .filter(([slug, id]) => slug && !slug.includes('/') && id !== siteMap.site.rootNotionPageId)
    .map(([slug]) => slug)
  const paths = Array.from(new Set([...articlePaths, ...Object.keys(redirects)]))
  return { paths: paths.map((pageId) => ({ params: { pageId } })), fallback: false }
}

export default function NotionDomainDynamicPage(props) {
  if (props.clientRedirect) {
    return <ClientRedirect url={props.url} />
  }

  return <NotionPage {...props} />
}
