import {readdirSync,statSync} from 'node:fs'
import {launch} from './browser.mjs'
import '../src/build.mjs'

const {browser,base,close} = await launch()
const lcp = [], jump = []
const size = dir => readdirSync(dir,{recursive:true,withFileTypes:true}).filter(f=>f.isFile()).reduce((sum,f)=> sum+statSync(f.parentPath+'/'+f.name).size,0)
const median = samples => samples.toSorted((a,b)=>a-b)[Math.floor(samples.length/2)]
try {
  for (let i=0; i<9; i++) {
    const p = await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce'})
    const cdp = await p.context().newCDPSession(p)
    await cdp.send('Network.enable')
    await cdp.send('Network.setCacheDisabled',{cacheDisabled:true})
    await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:60,downloadThroughput:1000000,uploadThroughput:500000})
    await p.addInitScript(() => {
      new PerformanceObserver(list=> {window.lcp=list.getEntries().at(-1).startTime}).observe({type:'largest-contentful-paint',buffered:true})
    })
    await p.goto(base+'/')
    await p.evaluate(()=>document.fonts.ready)
    await p.waitForTimeout(250)
    const time=await p.evaluate(()=>window.lcp)
    if (!time) throw Error('Missing LCP')
    lcp.push(time)
    await p.goto(base+'/2026/')
    await p.evaluate(()=>document.fonts.ready)
    await p.waitForTimeout(100)
    jump.push(await p.evaluate(async()=>{
      const start=performance.now()
      document.querySelector('#bookmarks [href="#anniversary"]').click()
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
      const y=document.getElementById('anniversary').getBoundingClientRect().top
      if (y < document.getElementById('bookmarks').getBoundingClientRect().bottom || y>innerHeight/2) throw Error('Bookmark missed')
      return performance.now()-start
    }))
    await p.close()
  }
  console.log(JSON.stringify({chrome:browser.version(),srcBytes:size('src'),siteBytes:size('dist'),lcp,medianLCP:median(lcp),jump,medianJump:median(jump)}))
} finally { await close() }
