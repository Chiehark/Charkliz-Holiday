import {launch} from './browser.mjs'
import assert from 'node:assert/strict'

const {base,browser,close}=await launch()
const median=ns=>ns.toSorted((a,b)=>a-b)[Math.floor(ns.length/2)]
try {
  for (const [width,height] of [[390,844],[1366,768]]) {
    for (const reducedMotion of ['no-preference','reduce']) {
      const p=await browser.newPage({viewport:{width,height},reducedMotion})
      await p.goto(base+'/2026/')
      await p.evaluate(()=>document.fonts.ready)
      const samples=await p.evaluate(async()=>{
        const nav=document.getElementById('bookmarks')
        const targets=[...nav.querySelectorAll('a')].map(a=>[a,document.getElementById(a.hash.slice(1))])
        const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
        const top=parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)
        const samples=[]
        for (const i of [2,0,3,1,2,3,0,1,2]) {
          const [link,article]=targets[i]
          const text=article.querySelector('.copy')
          const expected=Math.max(0,Math.min(document.documentElement.scrollHeight-innerHeight,
            scrollY+article.getBoundingClientRect().top-top-parseFloat(getComputedStyle(article).scrollMarginTop)))
          await frame()
          const t=performance.now()
          link.click()
          const click=performance.now()-t
          const inPlace=()=>location.hash===link.hash && Math.abs(scrollY-expected)<1
          while(!inPlace() && performance.now()-t<2500) await frame()
          if(!inPlace()) throw Error('Missed '+link.hash)
          const positioned=performance.now()-t
          await frame()
          await frame()
          while((!link.hasAttribute('aria-current') || Number(getComputedStyle(text).opacity)<.95) && performance.now()-t<2500) await frame()
          if(!inPlace() || !link.hasAttribute('aria-current') || Number(getComputedStyle(text).opacity)<.95 ||
             text.getBoundingClientRect().top<nav.getBoundingClientRect().bottom || text.getBoundingClientRect().top>innerHeight) throw Error('Not readable '+link.hash)
          samples.push([click,positioned,performance.now()-t])
        }
        return samples
      })
      assert.equal(samples.length,9)
      console.log(JSON.stringify({width,reducedMotion,ms:['click','positioned','readable'],
        median:[0,1,2].map(i=>median(samples.map(s=>+s[i].toFixed(1)))),
        samples:samples.map(row=>row.map(n=>+n.toFixed(1)))}))
      await p.close()
    }
  }
} finally {await close()}
