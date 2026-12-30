import {readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync, existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {prepare, escapeHTML as e} from './model.mjs'

const read = file => readFileSync(file, 'utf8')
const story = JSON.parse(read('content/story.json'))
const {memories, books} = prepare(story, readdirSync('content/albums').filter(f => f.endsWith('.json')).map(f => {
  const book = JSON.parse(read('content/albums/' + f))
  if (f !== book.year + '.json' || !existsSync('assets/' + book.cover)) throw Error('Check album ' + f)
  return book
}))
const [me, you] = story.names.map(e)
const latest = books[0]
const date = s => s.replaceAll('-', '.')
const stamp = ({date:d,label}) => `<time datetime="${d}">${date(d)}</time>${label?`<span class="label">${e(label)}</span>`:''}`
const coverPath = book => '/assets/' + (book?.cover ?? 'cloud.webp')
const symbols = new Set()
const icon = name => {
  if (!/^[a-z_]+(-fill)?$/.test(name)) throw Error('Invalid icon')
  symbols.add(name)
  return `<svg class="icon" aria-hidden="true"><use href="/assets/icons.svg#${name}"/></svg>`
}
const art = {
  rain:'蓝雨伞和绣球花', ice:'草莓甜筒', hawthorn:'系着蓝丝带的糖葫芦', bike:'樱花树下的自行车',
  flowers:'一束郁金香和勿忘我', tea:'围在同一条围巾里的两杯热饮', cake:'三支蜡烛的草莓蛋糕',
  fireworks:'雪夜里绽放的烟花', letter:'装满爱心与小花的信封'
}
function draw(name) {
  if (name === 'tree' || name === 'together') {
    const tree = name === 'tree'
    return `<img class="drawing" src="/assets/${tree?'christmas':'coolmeose'}.webp" loading="lazy" alt="${tree?'挂着蝴蝶结、小猫和星星的手绘圣诞树':'金发和粉发的两个人笑着拥抱在一起'}">`
  }
  if (!Object.hasOwn(art, name)) throw Error('Unknown illustration ' + name)
  const n = Object.keys(art).indexOf(name)
  return `<span class="drawing sticker" role="img" aria-label="${art[name]}" style="background-position:${n%3*50}% ${Math.floor(n/3)*50}%"></span>`
}
const stars = '<span class="stars" aria-hidden="true">✦</span>'
const heading = (en, cn) => `<div class="heading"><span lang="en">${en}</span><h2>${stars}${cn}${stars}</h2></div>`
const nav = [['/','我们的故事','home'],['/#memories','时光长卷','history'],['/#albums','纪念册','auto_stories']]
const note = story.letter.map(p=>`<p>${e(p)}</p>`).join('') + `<span class="signature">${me}</span>`
const letter = `<dialog id="letter" aria-labelledby="letter-heading">
  <form method="dialog"><button aria-label="关闭信件" class="round" autofocus>${icon('close')}</button></form>
  ${draw('letter')}<h2 id="letter-heading">给 ${you} 的信</h2>
  ${note}</dialog>`

function page(content, book, missing = false) {
  const title = (missing ? '这一页走丢了' : book ? e(book.title) : '我们的故事') + ` · ${me} &amp; ${you}`
  const description = book ? e(book.subtitle) : `从 ${date(story.since)} 起，${me} 写给 ${you} 的回忆手账。`
  const cover = coverPath(book)
  return `<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><meta name="theme-color" content="#f5fbff">
<meta name="description" content="${description}">
<link rel="icon" type="image/png" sizes="64x64" href="/assets/favicon.png">
${missing ? '<meta name="robots" content="noindex">' : `<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="https://charkliz.com/${book ? book.year+'/' : ''}">
<meta property="og:image" content="https://charkliz.com${cover}">
<link rel="preload" href="${cover}" as="image" fetchpriority="high">`}
<link rel="preload" as="font" type="font/woff2" href="/assets/dancing-script.woff2" crossorigin>
<link rel="stylesheet" href="/style.css">
<link rel="modulepreload" href="/calendar.js">
<script type="module" src="/site.js"></script></head>
<body id="top" class="${book?'album':'home'}">
<a class="skip" href="#main">跳至正文</a>
<header><div class="bar">
 <a class="brand" href="/"><img src="/assets/cinnamon.jpg" width="44" height="44" alt="">Charkliz<span>Holiday</span></a>
 <nav aria-label="主导航">${nav.map(([href,label,symbol],i)=>`<a href="${href}"${!missing && i===(book?2:0)?' aria-current="location"':''}>${icon(symbol)}${label}</a>`).join('')}</nav>
 <div class="tools"><a class="round top" href="#top" aria-label="回到顶部">${icon('arrow_upward')}</a>
 <button class="round" id="snow" aria-label="飘雪动效" aria-pressed="false" title="飘雪动效" hidden>${icon('ac_unit')}</button>
 <button class="round mail" aria-label="读一封给 ${you} 的信" title="给 ${you} 的信" aria-haspopup="dialog" hidden>${icon('mail')}</button>
 <noscript><a class="round mail" href="#note" aria-label="读一封给 ${you} 的信">${icon('mail')}</a></noscript></div>
</div></header>
<main id="main">${content}
 <noscript><article id="note" class="copy" tabindex="-1"><h2>给 ${you} 的信</h2>${note}</article></noscript></main>
<footer><a href="/" lang="en">${me} ${icon('favorite-fill')} ${you}</a>
<small>Since ${date(story.since)}　·　Cinnamoroll © SANRIO</small></footer>
${letter}</body></html>`
}
function cover(book) {
  const title = book ? `<div class="since">Winter · ${book.year}</div><h1>${e(book.title)}</h1>
   <p>${e(book.subtitle)}</p><a class="button" href="#${book.chapters[0].id}">${icon('auto_stories')} 开始翻阅 ${icon('keyboard_arrow_down')}</a>` :
    `<div class="since" lang="en">${icon('favorite-fill')} Since ${date(story.since)}</div>
    <h1 lang="en">${me}<br><span><b>&amp;</b> ${you}</span></h1>
    <p class="counter"><span>我们已相恋</span> <strong id="days" data-since="${story.since}"></strong> 天</p>
    <noscript><p>从 ${date(story.since)} 开始的故事</p></noscript>
    <a class="button" href="/${latest.year}/">${icon('redeem')} 打开${e(latest.title)} ${icon('arrow_forward')}</a>`
  return `<section class="cover">
   <img class="scene" src="${coverPath(book)}" fetchpriority="high" alt="${book?'雪夜里，喜拿和小熊在圣诞树下拆礼物':'戴着蓝围巾的喜拿抱着小熊坐在云朵上，身旁放着一封信'}">
   <div class="snowfall" aria-hidden="true"></div>
   <div class="intro">${title}</div>
   </section>`
}
const years = [...new Set(memories.map(m=>m.date.slice(0,4)))]
function entry(m, i) {
  const year = m.date.slice(0,4)
  const season = Math.floor(Number(m.date.slice(5,7)) % 12 / 3)
  return `<article class="moment season-${season}" id="${m.id}" tabindex="-1">
   ${memories[i-1]?.date.slice(0,4) !== year ? `<span id="y-${year}" class="anchor"></span>` : ''}
   <div class="picture">${draw(m.art)}</div>
   <span class="pin">${icon('favorite-fill')}</span>
   <div class="copy">
    ${stamp(m)}
    <h3>${e(m.title)}</h3><p>${e(m.text)}</p>
    ${m.back.map(link=>`<a class="link" data-origin="${link.origin}" href="${link.href}">${icon('arrow_back')} 回到 ${e(link.label)}祝福</a>`).join('')}
   </div></article>`
}
const home = cover() + `<section id="memories">
  ${heading('Our Timeline','时光长卷')}
  <nav class="years" aria-label="选择回忆年份">${years.map(year=>`<a href="#y-${year}">${year}</a>`).join('')}</nav>
  <div class="timeline">${memories.map(entry).join('')}</div>
 </section><section id="albums">${heading('Our Albums','历年纪念册')}
  ${books.map(b=>`<a class="volume" href="/${b.year}/">
    <img src="${coverPath(b)}" alt="" loading="lazy">
    <div><span lang="en">Winter ${b.year}</span><h3>${e(b.title)}</h3>
    <span class="open">翻开纪念册 ${icon('arrow_forward')}</span></div></a>`).join('')}
  </section>`

function album(b) {
  const tabs = b.chapters.map(c => `<a href="#${c.id}">${icon(c.icon)}<span>${date(c.date.slice(5))}</span>${e(c.label)}</a>`)
  return cover(b) + `<nav id="bookmarks" aria-label="节日书签">${tabs.join('')}</nav>
  ${b.chapters.map(c=>`<article class="chapter" id="${c.id}" tabindex="-1" data-art="${e(c.art)}">
    <div class="picture">${draw(c.art)}<span class="effect" aria-hidden="true"></span></div>
    <div class="copy">
    ${stamp(c)}
    <h2>${e(c.title)}</h2><p>${e(c.text)}</p>
    <button class="button surprise" hidden>${icon(c.icon)} ${e(c.action)}</button>
    <div role="status" data-reply="${e(c.reply)}"></div>
    <div class="past">${c.past.map(link=>`<a class="link" href="${link.href}">${icon('history')} 回看 ${e(link.label)}</a>`).join('')}</div>
    </div></article>`).join('')}
  <div class="end"><a class="button" href="/#memories">${icon('auto_stories')} 回到时光长卷</a></div>`
}
rmSync('dist',{recursive:true,force:true})
mkdirSync('dist')
// Worker routes don't support the default CDN prefetch rules.
writeFileSync('dist/speculation.json',JSON.stringify({prefetch:[]}))
mkdirSync('dist/assets')
const media = ['cinnamon.jpg','favicon.png','christmas.webp','coolmeose.webp','journal.webp','cloud.webp',
  'nunito.woff2','dancing-script.woff2','noto.woff2',...books.map(b => b.cover)]
// Emit dependencies first. Updating a font also updates the URL of its stylesheet.
const versions = new Map()
function emit(file, content) {
  if (typeof content === 'string') {
    content = content.replace(/\/(?:assets\/)?[\w-]+\.(?:woff2|webp|jpg|png|svg|js|css)\b/g,
      path => versions.get(path) || path)
  }
  writeFileSync('dist/'+file,content)
  const tag = createHash('sha256').update(content).digest('hex').slice(0,16)
  versions.set('/'+file,'/'+file+'?v='+tag)
}
for (const file of new Set(media)) emit('assets/'+file,readFileSync('assets/'+file))
for (const file of ['style.css','calendar.js','site.js']) emit(file,read('src/'+file))
const pages = new Map([['index.html',page(home)]])
for (const b of books) {
  mkdirSync('dist/'+b.year)
  pages.set(b.year+'/index.html',page(album(b),b))
}
pages.set('404.html',page(`<section class="lost">${draw('letter')}<h1>这一页走丢了</h1>
  <a class="button" href="/">${icon('home')} 回到我们的故事</a></section>`,null,true))
const shapes = [...symbols].map(name => read('node_modules/@material-symbols/svg-400/rounded/'+name+'.svg')
  .replace(/^<svg.*?viewBox=/,`<symbol id="${name}" viewBox=`).replace('</svg>','</symbol>'))
emit('assets/icons.svg',`<svg xmlns="http://www.w3.org/2000/svg">${shapes.join('')}</svg>`)
for (const [path,html] of pages) emit(path,html)
