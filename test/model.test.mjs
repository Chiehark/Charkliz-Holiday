import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as fc from 'fast-check'
import {createHash} from 'node:crypto'
import {mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {prepare,escapeHTML} from '../src/model.mjs'
import {elapsed,nextDay} from '../src/calendar.js'
import {serve} from '../scripts/serve.mjs'

const read = name => JSON.parse(readFileSync('content/'+name,'utf8'))
const story = read('story.json')
const album = read('albums/2026.json')
const edition = year => ({...album, year, chapters:album.chapters.map(c=>({
  ...c,date:(Number(c.date.slice(0,4))+year-album.year)+c.date.slice(4)
}))})
const start = Date.parse('2023-12-27T00:00:00+08:00')
const DAY = 86400000

test('Beijing midnight, leap day and first four anniversaries',async()=>{
  assert.equal(story.since,'2023-12-27')
  for(const [date,days] of Object.entries({'2023-12-27':0,'2024-02-29':64,'2024-03-01':65,'2024-12-27':366,'2025-12-27':731,'2026-12-27':1096,'2027-01-01':1101,'2027-12-27':1461})) {
    const time = Date.parse(date+'T00:00:00+08:00')
    assert.equal(elapsed(story.since,time),days)
    assert.equal(elapsed(story.since,time-1),Math.max(0,days-1))
    assert.equal(nextDay(time-1),1)
    assert.equal(nextDay(time),DAY)
  }
  await fc.assert(fc.property(fc.integer({min:0,max:100000}),fc.integer({min:0,max:DAY-1}),(day,ms)=>{
    const t=start+day*DAY+ms
    assert.equal(elapsed(story.since,t),day)
    assert.equal(nextDay(t),DAY-ms)
    assert.equal(elapsed(story.since,t+nextDay(t)),day+1)
  }),{numRuns:1000})
})

test('Every chapter → memory → chapter transition is reversible, including when two albums share memories',async()=>{
  const current=prepare(story,[album])
  assert.deepEqual(current.books[0].chapters.map(c=>[c.date,c.id]),[
    ['2026-12-21','birthday'],['2026-12-25','christmas'],['2026-12-27','anniversary'],['2027-01-01','new-year']
  ])
  const expanded=prepare(story,[album,edition(2027)])
  assert.deepEqual(expanded.books[1],current.books[0])
  for(const state of [current,expanded]) {
    let edges=0
    for (const book of state.books) for(const chapter of book.chapters) {
      for (const past of chapter.past) {
        const u=new URL(past.href,'https://charkliz.com')
        const m=state.memories.find(m=>m.id===u.hash.slice(1))
        const links=m.back.filter(r=>r.origin===u.searchParams.get('from'))
        assert.deepEqual(links.map(r=>r.href),['/'+book.year+'/#'+chapter.id])
        edges++
      }
    }
    assert.equal(edges,5*state.books.length)
  }
  fc.assert(fc.property(fc.uniqueArray(fc.integer({min:2027,max:2099}),{minLength:1,maxLength:8}),years=>{
    const state=prepare(story,[album,...years.map(edition)])
    const links=state.memories.find(m=>m.id==='first-winter').back
    assert.deepEqual(links.map(r=>[r.origin,r.href]),[...years,2026].sort((a,b)=>b-a)
      .map(y=>[y+'.anniversary','/'+y+'/#anniversary']))
  }))
})
test('Adding old memories and multiple entries on one day preserves stable IDs and existing links',async()=>{
  await fc.assert(fc.property(fc.uniqueArray(fc.integer({min:0,max:3000}),{minLength:1,maxLength:50}), ids=>{
    const extra=ids.map(n=>({...story.memories[0],id:'extra-'+n,date:'2024-12-27'}))
    const input={...story,memories:[...extra,...story.memories].reverse()}
    const current=prepare(story,[album]), updated=prepare(input,[album])
    assert.deepEqual(updated.books,current.books)
    assert.deepEqual(updated.memories.filter(m=>!m.id.startsWith('extra-')),current.memories)
    assert.equal(updated.memories.length,current.memories.length+ids.length)
    assert.deepEqual(updated,prepare({...input,memories:input.memories.toReversed()},[album]))
  }))
})
test('Reject invalid dates, repeated and unsafe IDs, broken links, paths and years',async()=>{
  const bad = edit => {
    const s=structuredClone(story), a=structuredClone(album)
    edit(s.memories[0],a.chapters[0],a)
    assert.throws(()=>prepare(s,[a]))
  }
  for (const date of ['2024-13','2024-02-31','2025-02-29','2024-1','2024-12-00','2023-12-26']) bad(m=>m.date=date)
  for(const id of ['albums','summer-rain','x#1','x?bad','y-2024','snow','note','../','中文','']) bad(m=>m.id=id)
  await fc.assert(fc.property(fc.integer({min:1000,max:9999}),year=>bad(m=>m.id='y-'+year)))
  bad((m,c)=>c.id='anniversary')
  bad((m,c)=>c.date='2028-01-01')
  bad((m,c)=>c.past=['missing'])
  bad((m,c)=>c.past=['wish-2026','wish-2026'])
  bad((m,c,a)=>a.cover='../private.webp')
  assert.throws(()=>prepare(story,[album,album]))
  await fc.assert(fc.property(fc.string({maxLength:60}),s=>{
    bad(m=>m.id='a/'+s)
    bad((m,c)=>c.past=['unknown#'+s])
    assert.doesNotMatch(escapeHTML(s),/[<>"]/)
  }))
})
test('Only the public asset allowlist ships, unique anchors throughout the built site',async()=>{
  const names = ['calendar.js','site.js','style.css','index.html','404.html','assets','assets/christmas.webp','assets/cinnamon.jpg','assets/cloud.webp','assets/coolmeose.webp','assets/journal.webp','assets/winter.webp','assets/dancing-script.woff2','assets/noto.woff2','assets/nunito.woff2']
  names.push('speculation.json','assets/icons.svg','assets/favicon.png')
  assert.deepEqual(JSON.parse(readFileSync('dist/speculation.json','utf8')),{prefetch:[]})
  for(const file of readdirSync('content/albums').filter(f=>f.endsWith('.json'))){
    const {year,cover}=read('albums/'+file)
    names.push(String(year),year+'/index.html','assets/'+cover)
  }
  assert.deepEqual(readdirSync('dist',{recursive:true}).map(n=>n.replaceAll('\\','/')).sort(),[...new Set(names)].sort())
  const sprite=readFileSync('dist/assets/icons.svg','utf8')
  for(const name of names.filter(n=>/\.(html|css|js)$/.test(n))) {
    const source=readFileSync('dist/'+name,'utf8')
    for(const path of names.filter(n=>n.includes('.') && !/\.(html|json)$/.test(n))) {
      const bytes=readFileSync('dist/'+path)
      const expected=createHash('sha256').update(bytes).digest('hex').slice(0,16)
      for(const suffix of source.split('/'+path).slice(1)) {
        assert.ok(suffix.startsWith('?v='+expected),name+' → '+path)
      }
    }
    for(const [,id] of source.matchAll(/<use href="[^"]+#([^"]+)"/g)) {
      assert.ok(sprite.includes(`<symbol id="${id}"`),id)
    }
  }
  for (const file of names.filter(n=>n.endsWith('.html'))) {
    const html=readFileSync('dist/'+file,'utf8')
    assert.match(html,/<link rel="icon" [^>]*href="\/assets\/favicon\.png\?v=/)
    assert.match(html,/<a class="brand" href="\/"><img src="\/assets\/cinnamon\.jpg\?v=/)
    const ids=Array.from(html.matchAll(/\sid="([^"]+)"/g),m=>m[1])
    assert.equal(new Set(ids).size,ids.length)
    if (file !== '404.html') {
      const url='https://charkliz.com/'+file.replace('index.html','')
      assert.ok(html.includes(`<meta property="og:url" content="${url}">`))
      const cover=html.match(/<img class="scene" src="([^"]+)"/)[1]
      assert.ok(html.includes(`<meta property="og:image" content="https://charkliz.com${cover}">`))
    }
    assert.doesNotMatch(html,/(?:\/Users\/|wxid_|gh[pousr]_|\.zip|@qq\.com|1[3-9]\d{9})/)
  }
})

test('Local preview routes, query strings, file boundaries and missing pages',async t=>{
  const {base,close}=await serve()
  t.after(close)
  const redirect=await fetch(base+'/2026?from=home',{redirect:'manual'})
  assert.equal(redirect.status,301)
  assert.equal(redirect.headers.get('location'),'/2026/?from=home')
  const publicFiles=['/', '/2026/', '/assets/cinnamon.jpg', '/assets/favicon.png', '/site.js']
  await Promise.all([...publicFiles, '/content/story.json', '/.env', '/assets/', '/missing'].map(async path=>{
    const found=publicFiles.includes(path)
    const file=found ? path.replace(/\/$/,'/index.html') : '/404.html'
    const response=await fetch(base+path+'?v=test')
    assert.equal(response.status,found ? 200 : 404,path)
    assert.equal(response.headers.get('x-content-type-options'),'nosniff')
    assert.ok(Buffer.from(await response.arrayBuffer()).equals(readFileSync('dist'+file)),path)
  }))
})

test('Only reads of published years redirect, with the same origin and query',async t=>{
  const root=mkdtempSync(join(tmpdir(),'journal-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const years=['/2026','/2027']
  for (const dir of [...years,'/extra']) {
    mkdirSync(root+dir)
    writeFileSync(root+dir+'/index.html','sample')
  }
  writeFileSync(root+'/404.html','missing')
  const {base,close}=await serve(0,root)
  t.after(close)
  const check=async (path,query,method)=>{
    const response=await fetch(base+path+query,{method,redirect:'manual'})
    const location=response.headers.get('location')
    const allowed=method==='GET' || method==='HEAD'
    const redirect=allowed && years.includes(path)
    assert.equal(response.status,redirect ? 301 : allowed ? 404 : 405)
    assert.equal(location,redirect ? path+'/'+query : null)
    if (!allowed) assert.equal(response.headers.get('allow'),'GET, HEAD')
    if (redirect) {
      const target=new URL(location,base)
      assert.equal(target.origin,base)
      assert.equal(target.pathname,path+'/')
    }
    assert.equal(await response.text(),method==='GET' && !redirect ? 'missing' : '')
  }
  const cases=[...years,'/extra','/0000','/missing']
  await check('/2026','','GET')
  const writes=['POST','PUT','DELETE']
  await Promise.all(cases.flatMap(path=>['GET','HEAD',...writes].map(method=>
    check(path,'?from=home&tag=a&tag=b%2Fc&next=//example.org/?q=1',method))))
  await fc.assert(fc.asyncProperty(fc.constantFrom(...years),fc.integer({min:1000,max:9999}),fc.string(),fc.constantFrom(...writes),
    async (path,year,value,method)=>{
      const query='?'+new URLSearchParams({from:value})
      await Promise.all([check(path,query,'GET'),check('/'+year,query,'HEAD'),check(path,query,method)])
    }),{seed:1227,numRuns:50})
})
