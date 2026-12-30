import {once} from 'node:events'
import {readFile, readdir} from 'node:fs/promises'
import {createServer} from 'node:http'
import {extname, join, relative, sep} from 'node:path'
import {pathToFileURL} from 'node:url'

const mime = {
  '.html':'text/html; charset=utf-8', '.css':'text/css', '.js':'text/javascript',
  '.json':'application/speculationrules+json', '.woff2':'font/woff2',
  '.svg':'image/svg+xml', '.webp':'image/webp', '.jpg':'image/jpeg', '.png':'image/png'
}

// Share the built site's routes between the preview and browser tests.
export async function serve(port=0, root='dist') {
  const files=new Map(), albums=new Map()
  for (const entry of await readdir(root,{recursive:true,withFileTypes:true})) {
    if (!entry.isFile() || !mime[extname(entry.name)]) continue
    const file=join(entry.parentPath,entry.name)
    const route='/'+relative(root,file).split(sep).join('/')
    files.set(route,file)
    const album=route.match(/^(\/\d{4})\/index\.html$/)
    if (album) albums.set(album[1],album[1]+'/')
  }
  const server=createServer(async (req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff')
    if (req.method!=='GET' && req.method!=='HEAD') return res.writeHead(405,{Allow:'GET, HEAD'}).end()
    const path=req.url.split('?',1)[0]
    const album=albums.get(path)
    if (album) {
      // Only a built album can supply the path. Keep the query separate.
      const {search}=new URL(req.url,base)
      return res.writeHead(301,{Location:album+search}).end()
    }
    const file=files.get(path.endsWith('/') ? path+'index.html' : path)
    try {
      const bytes=await readFile(file ?? files.get('/404.html'))
      res.writeHead(file ? 200 : 404,{'Content-Type':mime[file ? extname(file) : '.html'],'Content-Length':bytes.length})
      res.end(bytes)
    } catch (error) {
      console.error(error)
      res.writeHead(500).end()
    }
  }).listen(port,'127.0.0.1')
  await once(server,'listening')
  const base='http://127.0.0.1:'+server.address().port
  return {base,close:()=>server.close()}
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const {base}=await serve(4173)
  console.log('Charkliz Holiday  '+base+'/')
}
