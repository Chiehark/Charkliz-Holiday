import {chromium,firefox,webkit} from 'playwright'
import {serve} from '../scripts/serve.mjs'

export async function launch() {
  const channel = process.env.BROWSER_CHANNEL || 'chrome'
  const browser = channel === 'webkit' ? await webkit.launch()
    : channel === 'firefox' ? await firefox.launch() : await chromium.launch({channel})
  const site = process.env.TEST_ORIGIN ? {base:process.env.TEST_ORIGIN} : await serve()
  return {browser, base:site.base, close:async()=>{site.close?.(); await browser.close()}}
}
