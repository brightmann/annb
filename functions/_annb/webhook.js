const eventTypes = new Set([
  'page.content_updated', 'page.properties_updated', 'page.created', 'page.deleted',
  'page.undeleted', 'page.moved', 'data_source.content_updated',
  'data_source.schema_updated', 'database.content_updated', 'database.schema_updated'
])
const encoder = new TextEncoder()
const maxBody = 256 * 1024
const notionToken = /^[\da-zA-Z_-]{20,200}$/
const jsonHeaders = { 'Cache-Control': 'no-store' }
const reply = (status, body = null) => new Response(body, { status, headers: jsonHeaders })

async function authorized(actual, expected) {
  if (!actual || !expected || actual.length > 1024) return false
  const key = await crypto.subtle.importKey('raw', encoder.encode(expected), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])
  const marker = encoder.encode('annb setup authentication')
  const actualKey = await crypto.subtle.importKey('raw', encoder.encode(actual), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return crypto.subtle.verify('HMAC', key, await crypto.subtle.sign('HMAC', actualKey, marker), marker)
}

async function verifyNotion(signature, raw, token) {
  if (!/^sha256=[0-9a-f]{64}$/.test(signature || '')) return false
  const digest = Uint8Array.from(signature.slice(7).match(/../g), x => parseInt(x, 16))
  const key = await crypto.subtle.importKey('raw', encoder.encode(token), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify'])
  return crypto.subtle.verify('HMAC', key, digest, raw)
}

async function readBody(request) {
  if (!request.body || Number(request.headers.get('Content-Length')) > maxBody) return null
  const reader = request.body.getReader()
  const parts = []
  let length = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    length += value.length
    if (length > maxBody) {
      await reader.cancel()
      return null
    }
    parts.push(value)
  }
  const bytes = new Uint8Array(length)
  let offset = 0
  for (const part of parts) {
    bytes.set(part, offset)
    offset += part.length
  }
  return bytes
}

async function dispatchGitHubPages(token) {
  const endpoint = 'https://api.github.com/repos/brightmann/annb/actions/workflows/pages.yml/dispatches'
  try {
    const result = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'annb-pages-webhook'
      },
      body: JSON.stringify({ ref: 'annb-site' }),
      redirect: 'error',
      signal: AbortSignal.timeout(5000)
    })
    if (!result.ok) console.error(`annb GitHub Pages dispatch rejected: ${result.status}`)
  } catch {
    console.error('annb GitHub Pages dispatch request failed')
  }
}

export async function onRequest({ request, env, waitUntil }) {
  if (request.method !== 'POST') return reply(405)
  const url = new URL(request.url)
  if (url.hostname !== 'annb.pages.dev') return reply(404)
  const setupStore = env.ANNB_SETUP_KV
  const verification = env.ANNB_NOTION_VERIFICATION
  if (!verification && setupStore && env.ANNB_SETUP_KEY) {
    if (await authorized(request.headers.get('Authorization')?.replace(/^Bearer /, ''), env.ANNB_SETUP_KEY)) {
      const value = await setupStore.get('notion-verification')
      return value ? reply(200, value) : reply(404)
    }
    if (!await authorized(url.searchParams.get('setup'), env.ANNB_SETUP_KEY)) return reply(404)
    const raw = await readBody(request)
    if (!raw) return reply(413)
    let value
    try { value = JSON.parse(new TextDecoder().decode(raw)).verification_token } catch { return reply(400) }
    if (typeof value !== 'string' || !notionToken.test(value)) return reply(400)
    // This short-lived bootstrap value is replaced by an encrypted production secret.
    await setupStore.put('notion-verification', value, { expirationTtl: 900 })
    return reply(204)
  }
  const hook = env.ANNB_DEPLOY_HOOK
  if (!verification || !hook || !env.ANNB_NOTION_INTEGRATION_ID || !env.ANNB_NOTION_WORKSPACE_ID) return reply(503)
  const raw = await readBody(request)
  if (!raw) return reply(413)
  if (!await verifyNotion(request.headers.get('X-Notion-Signature'), raw, verification)) return reply(401)
  let event
  try { event = JSON.parse(new TextDecoder().decode(raw)) } catch { return reply(400) }
  if (!event || typeof event !== 'object') return reply(400)
  if (event.integration_id !== env.ANNB_NOTION_INTEGRATION_ID || event.workspace_id !== env.ANNB_NOTION_WORKSPACE_ID ||
      (env.ANNB_NOTION_SUBSCRIPTION_ID && event.subscription_id !== env.ANNB_NOTION_SUBSCRIPTION_ID)) return reply(403)
  if (!eventTypes.has(event.type)) return reply(204)
  // The dedicated read-only Notion connection is shared with Posts only.
  // Read current content when building; never deploy request body, titles or URLs.
  try {
    const target = new URL(hook)
    if (target.protocol !== 'https:' || target.hostname !== 'api.cloudflare.com' ||
        !/^\/client\/v4\/pages\/webhooks\/deploy_hooks\/[\da-f-]+$/i.test(target.pathname) || target.search || target.hash) return reply(503)
    const deployment = await fetch(target, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(3000) })
    if (!deployment.ok) return reply(503)
    // Keep the working Cloudflare delivery independent of the optional GitHub mirror.
    if (env.ANNB_GITHUB_ACTIONS_TOKEN) waitUntil(dispatchGitHubPages(env.ANNB_GITHUB_ACTIONS_TOKEN))
    return reply(204)
  } catch {
    // Let Notion retry if Cloudflare didn't accept the rebuild request.
    return reply(503)
  }
}
