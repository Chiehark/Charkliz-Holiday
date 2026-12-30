const requireValue = (ok, message) => { if (!ok) throw new Error(message) }
const fullDate = s => s.length === 7 ? s + '-01' : s
const byDate = (a, b) => fullDate(a.date).localeCompare(fullDate(b.date)) || a.id.localeCompare(b.id)
const slug = /^[a-z][a-z0-9-]*$/
const valid = date => typeof date === 'string' && /^\d{4}-\d\d(-\d\d)?$/.test(date)
  && Number.isFinite(Date.parse(fullDate(date)))
  && new Date(fullDate(date)).toISOString().startsWith(fullDate(date))

function check(items, fields, reserved = []) {
  const seen = new Set(['main','top','snow','letter','letter-heading','note',...reserved])
  for (const entry of items) {
    const {id, date} = entry
    requireValue(fields.every(key => typeof entry[key] === 'string' && entry[key].trim()), 'Missing content')
    requireValue(slug.test(id) && !/^y-\d{4}$/.test(id) && !seen.has(id), 'Invalid or duplicate ID ' + id)
    requireValue(valid(date), 'Invalid date ' + date)
    seen.add(id)
  }
}

export function prepare(story, albums) {
  const {since, memories} = story
  requireValue(valid(since) && since.length === 10, 'Invalid start')
  check(memories, ['id','title','text','art'], ['memories','albums','days'])
  const entries = new Map()
  for (const m of memories.toSorted(byDate)) {
    requireValue(fullDate(m.date) >= since, 'Before start')
    entries.set(m.id, {...m, back: []})
  }
  const years = new Set()
  const books = albums.toSorted((a,b) => b.year - a.year).map(album => {
    const {year, cover, chapters} = album
    requireValue(Number.isInteger(year) && year >= Number(since.slice(0,4)) && year < 9999 && !years.has(year), 'Invalid or duplicate year')
    requireValue(/^[a-z0-9-]+\.webp$/.test(cover) && chapters.length && album.title && album.subtitle, 'Invalid album')
    years.add(year)
    check(chapters, ['id','label','icon','title','text','art','action','reply'], ['bookmarks'])
    const pages = chapters.toSorted(byDate).map(c => {
      const origin = year + '.' + c.id
      const href = '/' + year + '/#' + c.id
      requireValue(c.date.length === 10 && [year,year+1].includes(Number(c.date.slice(0,4))), 'Invalid chapter date')
      requireValue(new Set(c.past).size === c.past.length, 'Duplicate link')
      const past = c.past.map(id => {
        const m = entries.get(id)
        requireValue(m && m.date < c.date, 'Invalid past reference ' + id)
        m.back.push({origin, href, label: year + ' · ' + c.label})
        return {label: m.label || m.date.slice(0,4) + ' 年的' + c.label, href: '/?from=' + origin + '#' + id}
      })
      return {...c, past, href}
    })
    return {...album, chapters: pages}
  })
  requireValue(books.length && entries.size, 'Empty journal')
  return {memories: Array.from(entries.values()), books}
}

export function escapeHTML(text) {
  return String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
}
