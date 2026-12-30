import {elapsed,nextDay} from './calendar.js'
const $ = (selector, scope = document) => scope.querySelector(selector)
const all = selector => [...document.querySelectorAll(selector)]
const scene = $('.home .scene')
if (scene && !scene.complete && !location.hash && scene.decode) {
  // Let the cover finish before fetching off-screen journal stickers.
  const release = () => document.body.classList.remove('cover-pending')
  document.body.classList.add('cover-pending')
  scene.decode().then(release, release)
  addEventListener('scroll', release, {once:true, passive:true})
}
const days = $('#days')
if (days) {
  let timer
  function tick() {
    clearTimeout(timer)
    const now = Date.now()
    days.textContent = elapsed(days.dataset.since, now).toLocaleString('zh-CN')
    timer = setTimeout(tick,nextDay(now))
  }
  tick()
  document.addEventListener('visibilitychange',tick)
  window.addEventListener('pageshow',tick)
}

// Only choose between return paths created at build time.
const from = new URLSearchParams(location.search).get('from')
for (const a of all('[data-origin]')) {
  a.hidden = a.dataset.origin !== from || location.hash !== '#' + a.closest('article').id
}

const mail = $('.mail')
const letter = $('#letter')
mail.hidden = false
mail.onclick = () => letter.showModal()
letter.onclick = ({target,clientX:x,clientY:y}) => {
  const r = letter.getBoundingClientRect()
  if (target === letter && (x<r.left || x>r.right || y<r.top || y>r.bottom)) letter.close()
}

function dots(container,count,style) {
  if (container.childElementCount) return
  for (let i=0; i<count; i++) {
    const dot = document.createElement('i')
    dot.style.cssText = style(i)
    container.append(dot)
  }
}
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const sky = $('.snowfall')
if (sky) {
  const snow = $('#snow')
  let prefersSnow = true
  try { prefersSnow = sessionStorage.getItem('snow') !== 'off' } catch {}
  function motion() {
    const active = !reduced.matches && prefersSnow
    snow.hidden = reduced.matches
    snow.setAttribute('aria-pressed',String(active))
    sky.hidden = !active
    if (active) dots(sky,32,i=>`left:${i*3.13}%;width:${2+i%4}px;animation-delay:-${i*4.73}s;animation-duration:${8+i%7}s`)
  }
  motion()
  snow.onclick = () => {
    prefersSnow = !prefersSnow
    motion()
    try { sessionStorage.setItem('snow',prefersSnow ? 'on' : 'off') } catch {}
  }
  reduced.addEventListener('change',motion)
}
const topLink = $('.top')
const mobile = matchMedia('(max-width:700px)')
const tabs = $('#bookmarks')
const menus = tabs ? [tabs] : $('#memories') ? all('nav') : []
let groups, end
function position() {
  const y = scrollY
  topLink.toggleAttribute('hidden', !mobile.matches && y < innerHeight * .6)
  for (const group of groups) {
    // A tall window can show multiple chapter starts at the same scroll limit.
    const chosen = tabs && y >= end && group.items.find(item => item.visibleAtEnd && item.link.hash === location.hash)
    const next = (chosen || group.items.findLast(item => y >= item.at))?.link
    if (next === group.current) continue
    group.current?.removeAttribute('aria-current')
    next?.setAttribute('aria-current','location')
    group.current = next
  }
}

// Only read layout when it changes. The scroll handler uses cached offsets.
function measure() {
  const covered = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bar')) + (tabs?.offsetHeight || 0)
  end = document.documentElement.scrollHeight - innerHeight - 1
  groups = menus.map(menu => {
    const items = [...menu.children].map((link,i) => {
      const top = !i && !tabs ? -Infinity : $(link.hash).getBoundingClientRect().top + scrollY - covered
      return {link,at:Math.min(top - innerHeight * .2,end),visibleAtEnd:top >= end}
    })
    return {items,current:$('[aria-current]',menu)}
  })
  position()
}
measure()
new ResizeObserver(measure).observe(document.body)
addEventListener('resize',measure)
addEventListener('scroll',position,{passive:true})
addEventListener('hashchange',position)

const observer = new IntersectionObserver(entries => {
  for (const {target,isIntersecting} of entries) {
    target.classList.toggle('offscreen',!isIntersecting)
    if (isIntersecting && !reduced.matches) target.classList.add('arrive')
    if (isIntersecting && target.classList.contains('moment')) observer.unobserve(target)
  }
})
all('.cover, .moment, .chapter').forEach(el=>observer.observe(el))

const lights = [[49.5,19.4],[47,33],[57,35],[41,39],[56,42],[39,48],[47,52],[64,51],[36,58],[44,59],[60,56],[54,65],[68,63]]
for (const button of all('.surprise')) {
  const section = button.closest('article')
  const effect = $('.effect',section)
  const reply = $('[role=status]',section)
  const kind = section.dataset.art
  button.hidden = false
  if (kind === 'tree' || kind === 'together') button.setAttribute('aria-pressed','false')
  button.onclick = () => {
    dots(effect,kind==='tree' ? lights.length : 25,i=>{
      if (kind==='together') return `--i:${i};--h:${10+30*Math.abs(Math.sin(i*.7))}px`
      const angle = (i/25)*Math.PI*2
      const [x,y] = kind==='tree' ? lights[i] : [Math.cos(angle)*40+50,Math.sin(angle)*40+50]
      return `--x:${x}%;--y:${y}%;--i:${i}`
    })
    if (button.hasAttribute('aria-pressed')) {
      button.setAttribute('aria-pressed',String(section.classList.toggle('on')))
    } else {
      section.classList.remove('on')
      void effect.offsetWidth
      section.classList.add('on')
    }
    reply.textContent = section.classList.contains('on') ? reply.dataset.reply : ''
  }
}
