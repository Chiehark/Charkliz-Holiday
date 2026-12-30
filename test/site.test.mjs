import {test,before,after} from 'node:test'
import {setTimeout as delay} from 'node:timers/promises'
import {readdirSync, readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import AxeBuilder from '@axe-core/playwright'
import * as fc from 'fast-check'
import {launch} from './browser.mjs'
import {elapsed} from '../src/calendar.js'

let app
before(async()=>app=await launch())
after(async()=>app.close())
const paths=['birthday','christmas','anniversary','new-year']
const errors=[]
async function page(width=1280,options={}) {
  const ctx=await app.browser.newContext({viewport:{width,height:850},reducedMotion:'reduce',...options})
  const p=await ctx.newPage()
  p.setDefaultTimeout(10000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('response',r=>{if(r.status()>=400 && !r.url().endsWith('/missing-page')) errors.push(r.status()+' '+new URL(r.url()).pathname)})
  return p
}
// Poll synchronous values from Node. Disabled-script pages in Firefox cannot
// run the promises behind document.fonts.ready or page.waitForFunction.
async function until(p,check,arg) {
  const end=Date.now()+10000
  while (!await p.evaluate(check,arg)) {
    assert.ok(Date.now()<end,'Timed out at '+p.url()+' waiting for '+check)
    await delay(25)
  }
}
const visit=async (p,path)=>{
  const r=await p.goto(app.base+path)
  await until(p,()=>document.fonts.status==='loaded')
  return r
}
const ready=async (p,id)=>{
  await p.waitForURL(url=>url.hash==='#'+id)
  await until(p,id=>{
    const el=document.getElementById(id)
    const nav=document.getElementById('bookmarks') || document.querySelector('header')
    if(location.hash!=='#'+id || !el || !nav) return false
    const y=el.getBoundingClientRect().top
    return y>=nav.getBoundingClientRect().bottom-1 && y<innerHeight/2
  },id)
}
async function accessible(p) {
  const {violations}=await new AxeBuilder({page:p}).analyze()
  assert.deepEqual(violations.map(v=>[v.id,v.nodes.map(n=>n.target)]),[])
  const shapes=await p.locator('svg.icon:visible').evaluateAll(nodes=>nodes.map(n=>n.getBBox().width))
  assert.ok(shapes.length>0 && shapes.every(width=>width>0),'Every visible icon must have a rendered shape')
}
test('Desktop and mobile can navigate all five memories and refresh and return to each blessing',async()=>{
  for(const w of [390,1366]) {
    const p=await page(w)
    await visit(p,'/')
    const n=elapsed('2023-12-27',await p.evaluate(()=>Date.now()))
    assert.equal(await p.locator('#days').textContent(),n.toLocaleString('zh-CN'))
    assert.equal(await p.locator('.moment').count()>=12,true)
    assert.equal(await p.locator('img:not([alt])').count(),0)
    await accessible(p)
    await p.locator('.mail').focus()
    await p.keyboard.press('Enter')
    await p.locator('dialog[open]').waitFor()
    await accessible(p)
    await p.keyboard.press('Escape')
    assert.equal(await p.locator('.mail').evaluate(b=>b===document.activeElement),true)
    await p.locator('a.volume[href="/2026/"]').click()
    await p.waitForURL(app.base+'/2026/')
    await accessible(p)
    for(const id of paths) {
      const target='#'+id
      await p.locator('#bookmarks a[href="'+target+'"]').click()
      await ready(p,id)
      await p.waitForSelector('#bookmarks a[aria-current][href="'+target+'"]')
      await p.locator(target+' .surprise').click()
      assert.ok(await p.locator(target+' [role=status]').textContent())
      assert.ok(await p.locator(target+' .effect').isVisible())
      const past=p.locator(target+' .past a')
      assert.equal(await past.count(),id==='anniversary'?2:1)
      for(const link of await past.all()) {
        const href=await link.getAttribute('href')
        const memory=href.split('#')[1]
        await link.click()
        await ready(p,memory)
        await p.reload()
        await ready(p,memory)
        const back=p.locator('[data-origin]:visible')
        assert.equal(await back.count(),1)
        assert.equal(await back.getAttribute('href'),'/2026/'+target)
        await back.click()
        await ready(p,id)
      }
    }
    await p.context().close()
  }
})
test('No scripting, no external return destinations, accessible 404',async()=>{
  const p=await page(360,{javaScriptEnabled:false})
  await visit(p,'/2026/#anniversary')
  await ready(p,'anniversary')
  await p.locator('#anniversary .past a').first().click()
  await ready(p,'first-winter')
  const back=p.locator('#first-winter [data-origin="2026.anniversary"]')
  assert.equal(await back.count(),1)
  assert.equal(await back.getAttribute('href'),'/2026/#anniversary')
  await back.click()
  assert.equal(new URL(p.url()).pathname,'/2026/')
  await ready(p,'anniversary')
  assert.ok(await p.locator('.surprise').first().isHidden())
  await p.locator('a[href="#note"]').click()
  await p.waitForURL(url=>url.hash==='#note')
  const paragraphs=await p.locator('#note p').allTextContents()
  assert.ok(paragraphs.length>0)
  assert.deepEqual(paragraphs,await p.locator('dialog p').allTextContents())
  assert.ok(await p.locator('#note').isVisible())
  assert.ok((await p.locator('#note').boundingBox()).y<850)
  await p.context().close()
  const q=await page()
  await visit(q,'/?from=//example.org#first-winter')
  assert.equal(await q.locator('[data-origin]:visible').count(),0)
  const res=await visit(q,'/missing-page')
  assert.equal(res.status(),404)
  assert.equal(await q.locator('.lost a').getAttribute('href'),'/')
  await q.context().close()
})
test('Narrow through wide viewports, quick bookmark jumps and identical URLs in two tabs',async()=>{
  const p=await page(320)
  const q=await p.context().newPage()
  await Promise.all([visit(p,'/2026/'),visit(q,'/2026/')])
  await Promise.all([p.locator('[href="#christmas"]').click(),q.locator('[href="#anniversary"]').click()])
  await Promise.all([ready(p,'christmas'),ready(q,'anniversary')])
  await q.close()
  for (const path of ['/2026/','/']) {
    await visit(p,path)
    const widths=[320,360,375,376,390,699,700,701,760,810,811,820,1024,1280,1920,...await fc.sample(fc.integer({min:320,max:2000}),{seed:2026,numRuns:8})]
    for(const width of widths){
      await p.setViewportSize({width,height:800})
      const checks=await p.evaluate(()=>{
        const rect=s=>document.querySelector(s).getBoundingClientRect()
        const logo=document.querySelector('.brand img')
        return [document.documentElement.scrollWidth<=innerWidth,innerWidth<=700 || rect('.brand').right<=rect('.bar nav').left,
          logo.naturalWidth>0 && logo.width===logo.height && getComputedStyle(logo).borderRadius==='50%',
          rect('.intro .button').bottom<=rect('.cover').bottom,
          document.getAnimations().every(a=>a.playState!=='running')]
      })
      assert.deepEqual(checks,[true,true,true,true,true],String(width)+path)
    }
  }
  await visit(p,'/2026/')
  for (const clicks of await fc.sample(fc.array(fc.constantFrom(...paths),{minLength:2,maxLength:16}),{numRuns:10,seed:2026})) {
    await p.evaluate(ids=>ids.forEach(id=>document.querySelector('#bookmarks a[href="#'+id+'"]').click()),clicks)
    await ready(p,clicks.at(-1))
  }
  await p.context().close()
})
test('Each bookmark exposes its own greeting, even on short screens or at the scroll limit',async()=>{
  const p=await page(390,{reducedMotion:'no-preference'})
  await visit(p,'/2026/')
  assert.equal(await p.locator('.effect i').count(),0)
  const sizes=[[320,568],[390,590],[390,844],[568,320],[667,375],[844,390],[1024,1366],[1280,1800],[1170,2532],
    ...await fc.sample(fc.tuple(fc.integer({min:320,max:1366}),fc.integer({min:320,max:1900})),{seed:1227,numRuns:10})]
  for(const [width,height] of sizes) {
    await p.setViewportSize({width,height})
    for(const id of ['birthday','anniversary','new-year','christmas','anniversary']) {
      const state=await p.evaluate(async id=>{
        const link=document.querySelector('#bookmarks [href="#'+id+'"]')
        const chapter=document.getElementById(id)
        const rect=el=>el.getBoundingClientRect()
        link.click()
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
        const bottom=innerWidth<=700 ? rect(document.querySelector('header nav')).top : innerHeight
        const top=rect(document.getElementById('bookmarks')).bottom
        const copy=chapter.querySelector('.copy')
        return [
          location.hash===link.hash, link.hasAttribute('aria-current'),
          rect(copy).top>=top-1, rect(copy.querySelector('p')).top+30<=bottom,
          +getComputedStyle(copy).opacity>=.95, document.documentElement.scrollWidth<=innerWidth,
          [...chapter.querySelectorAll('.past a')].every(a=>{
            const r=rect(a), y=r.y+r.height/2
            return y<top || y>bottom || a.contains(document.elementFromPoint(r.right-4,y))
          })
        ]
      },id)
      assert.deepEqual(state,Array(7).fill(true),`${width}×${height} #${id}`)
    }
  }
  await p.context().close()
})
test('Scroll tracking follows the reader and effect nodes are reused',async()=>{
  const p=await page(390,{reducedMotion:'no-preference'})
  await visit(p,'/2026/')
  await p.locator('#bookmarks a[href="#anniversary"]').click()
  await ready(p,'anniversary')
  const button=p.locator('#anniversary .surprise')
  for (const pressed of ['true','false','true']) {
    await button.click()
    assert.equal(await button.getAttribute('aria-pressed'),pressed)
    assert.equal(await p.locator('.effect i').count(),25)
  }
  await p.evaluate(()=>document.getElementById('birthday').scrollIntoView({behavior:'instant'}))
  await p.locator('#bookmarks a[aria-current][href="#birthday"]').waitFor()
  await until(p,()=>getComputedStyle(document.querySelector('#anniversary .effect i')).animationPlayState==='paused')
  await visit(p,'/')
  for(const year of ['2025','2023','2026','2024']) {
    await p.evaluate(year=>document.getElementById('y-'+year).scrollIntoView({behavior:'instant'}),year)
    await p.locator('.years a[aria-current][href="#y-'+year+'"]').waitFor()
    assert.ok(await p.locator('header a[aria-current][href="/#memories"]').isVisible())
  }
  await p.locator('.top').click()
  await until(p,()=>scrollY===0)
  await p.context().close()
})
test('Snow preference survives a navigation and motion can be reduced while reading',async()=>{
  const p=await page(1024,{reducedMotion:'no-preference'})
  await visit(p,'/')
  const snow=p.locator('#snow')
  assert.equal(await snow.getAttribute('aria-pressed'),'true')
  await snow.click()
  assert.equal(await p.locator('.snowfall').isVisible(),false)
  await visit(p,'/2026/')
  assert.equal(await snow.getAttribute('aria-pressed'),'false')
  assert.equal(await p.locator('.snowfall i').count(),0)
  await snow.click()
  assert.ok(await p.locator('.snowfall').isVisible())
  assert.equal(await p.locator('.snowfall i').count(),32)
  await p.emulateMedia({reducedMotion:'reduce'})
  await snow.waitFor({state:'hidden'})
  assert.equal(await p.locator('.snowfall').isVisible(),false)
  await p.emulateMedia({reducedMotion:'no-preference'})
  await snow.waitFor({state:'visible'})
  assert.equal(await p.locator('.snowfall i').count(),32)
  await p.emulateMedia({reducedMotion:'reduce'})
  await visit(p,'/')
  assert.equal(await p.locator('.snowfall i').count(),0)
  await p.context().close()
})
test('The illustrated journal remains available when the cover cannot load',async()=>{
  const p=await page(390)
  let resume
  const hold=new Promise(resolve=>{resume=resolve})
  await p.route('**/assets/cloud.webp*',async route=>{
    await hold
    await route.abort('failed')
  })
  try {
    await p.goto(app.base+'/',{waitUntil:'domcontentloaded'})
    await p.locator('body.cover-pending').waitFor()
    resume()
    await until(p,()=>!document.body.classList.contains('cover-pending'))
    assert.match(await p.locator('.moment .sticker').first().evaluate(el=>getComputedStyle(el).backgroundImage),/journal\.webp/)
    await p.locator('.mail').click()
    assert.ok(await p.locator('dialog').isVisible())
  } finally { resume(); await p.context().close() }
})
if (process.env.TEST_ORIGIN) test('CDN keeps the published bytes, scripts and cache rules intact',async()=>{
  for (const file of readdirSync('dist',{recursive:true,withFileTypes:true}).filter(f=>f.isFile())) {
    const path=file.parentPath+'/'+file.name
    const url=path.slice(4).replaceAll('\\','/').replace(/index\.html$/,'').replace('/404.html','/missing-page')
    const r=await fetch(app.base+url)
    assert.equal(r.status,file.name==='404.html'?404:200,url)
    assert.ok(Buffer.from(await r.arrayBuffer()).equals(readFileSync(path)),url+' was modified')
    const cache=r.headers.get('cache-control')
    if (file.name.endsWith('.html')) {
      assert.match(cache,/no-transform/)
      assert.match(r.headers.get('content-security-policy'),/script-src 'self';/)
    } else if (file.name!=='speculation.json') {
      assert.match(cache,/immutable/)
    }
  }
  const p=await page(390)
  p.on('console',msg=>{if (msg.type()==='error') errors.push(msg.text())})
  for(const path of ['/','/2026/','/','/2026/']) {
    await visit(p,path)
    const count=await p.evaluate(()=>performance.getEntriesByType('resource')
      .filter(r=>new URL(r.name).searchParams.has('v') && r.transferSize>0).length)
    console.log(path,'network requests for versioned files',count)
  }
  await p.context().close()
})
test('No script or resource errors',()=>assert.deepEqual(errors,[]))
