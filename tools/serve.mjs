import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
const root=new URL('../',import.meta.url),port=Number(process.argv[2]||4173)
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.webp':'image/webp','.mp3':'audio/mpeg'}
createServer(async(req,res)=>{
 try{
  const path=req.url.split('?')[0].slice(1)||'index.html'
  if(!/^(index\.html|style\.css|portrait\.css|src\/[a-z]+\.js|assets\/[a-z0-9]+\.(webp|mp3))$/.test(path))throw Error()
  const data=await readFile(new URL(path,root))
  res.writeHead(200,{'Content-Type':types[extname(path)],'Cache-Control':'no-cache'});res.end(data)
 }catch{res.writeHead(404);res.end('Not found')}
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port))
