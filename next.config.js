const pagesBuild = process.env.ANNB_GITHUB_PAGES === 'true'
const basePath = pagesBuild ? '/annb' : ''

/** @type {import('next').NextConfig} */
module.exports = {
  output: 'export',
  basePath,
  trailingSlash: pagesBuild,
  env: { NEXT_PUBLIC_ANNB_BASE_PATH: basePath },
  images: { unoptimized: true },
  eslint: { ignoreDuringBuilds: true },
  experimental: { cpus: 2 }
}
