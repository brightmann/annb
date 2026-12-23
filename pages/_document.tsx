import React from 'react'
import Document, { Html, Head, Main, NextScript } from 'next/document'
import { IconContext } from 'react-icons'

export default class MyDocument extends Document {
  render() {
    const basePath = process.env.NEXT_PUBLIC_ANNB_BASE_PATH || ''
    return (
      <IconContext.Provider value={{ style: { verticalAlign: 'middle' } }}>
        <Html lang='en'>
          <Head>
            {basePath && <meta name='robots' content='noindex, follow' />}
            <link rel='shortcut icon' href={`${basePath}/favicon.png`} />

            <link
              rel='apple-touch-icon'
              sizes='180x180'
              href={`${basePath}/apple-touch-icon.png`}
            />
            <link
              rel='icon'
              type='image/png'
              sizes='32x32'
              href={`${basePath}/favicon-32x32.png`}
            />
            <link
              rel='icon'
              type='image/png'
              sizes='16x16'
              href={`${basePath}/favicon-16x16.png`}
            />

            <link rel='manifest' href={`${basePath}/manifest.json`} />
          </Head>

          {/* Activate dark-mode by default */}
          <body className='dark-mode'>
            <script src={`${basePath}/noflash.js`} />

            <Main />

            <NextScript />
          </body>
        </Html>
      </IconContext.Provider>
    )
  }
}
