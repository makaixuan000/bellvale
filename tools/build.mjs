// Tiny zero-dependency packer for modules with named exports.
// Keep the classic-script build functional under file://, without loading modules or making requests.
import {readFileSync, writeFileSync, mkdirSync, copyFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
const base=new URL('../',import.meta.url)
const read=file=>readFileSync(new URL(file,base),'utf8')
const names=['levels','sim','save','art','team','main']
export function bundle(){
 const chunks=names.map(name=>{
  const code=read('src/'+name+'.js')
  const members=[...code.matchAll(/^export (?:async )?(?:function|const) (\w+)/gm)].map(m=>m[1])
  const body=code.replace(/^import\s*(\{[^}]+\})\s*from\s*['"]\.\/(\w+)\.js['"];?/gm,'const $1 = __$2;').replace(/^export /gm,'')
  return 'const __'+name+'=(()=>{\n'+body+'\nreturn {'+members.join(',')+'};})();'
 })
 return read('index.html').replace(/^<link rel="modulepreload".*>\r?\n/gm,'')
  .replace('<script type="module" src="./src/main.js"></script>',()=>'<script>\n"use strict";\n'+chunks.join('\n')+'\n</script>')
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const target=new URL('dist/',base)
 mkdirSync(new URL('assets/',target),{recursive:true})
 const music=['valley','orchard','forest','tide','snow','sand','stars'].map(track=>'assets/'+track+'.mp3')
 for(const name of ['style.css','portrait.css',...music,...['allies','forms','heroes','frontier','realms','melee','foes','items','cover','field1','field2','field3','field4','field5','field6'].map(n=>'assets/'+n+'.webp')]){
  copyFileSync(new URL(name,base),new URL(name,target))
 }
 writeFileSync(new URL('index.html',target),bundle())
 console.log('Offline build ready in dist/')
}
