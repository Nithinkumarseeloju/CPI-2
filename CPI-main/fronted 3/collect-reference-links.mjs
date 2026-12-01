// Extend the browser capture with first-party assets referenced by public markup and CSS.
import fs from 'node:fs/promises'
import path from 'node:path'
import {createHash} from 'node:crypto'
const folder='.runtime/unseen-public'
const manifest='verification/reference-inventory.json'
const inventory=JSON.parse(await fs.readFile(manifest,'utf8'))
const records=new Map(inventory.assets.map(item=>[item.url,item]))
const queue=new Set(['https://unseen.co/','https://unseen.co/projects/','https://unseen.co/world/'])
const scanned=new Set()
function discover(value,base){
  try{
    const u=new URL(value.replaceAll('&amp;','&'),base)
    u.hash=''
    if(u.origin!=='https://unseen.co'||u.username||u.password)return
    const page=/^\/(?:projects?|world|contact)(?:\/[\w-]+)*\/?$/.test(u.pathname)||u.pathname==='/'
    const resource=/\.(?:m?js|css|woff2?|ttf|jpe?g|png|webp|avif|svg|ico|gif|ktx2?|glb|gltf|wasm|webmanifest|mp[34]|webm)$/i.test(u.pathname)
    if(page||resource)queue.add(u.href)
  }catch{}
}
for(const item of records.values())if(/document|stylesheet/.test(item.type))queue.add(item.url)
async function collect(url){
  let entry=records.get(url)
  if(!entry?.file){
    try{
      const response=await fetch(url,{signal:AbortSignal.timeout(60000)})
      if(!response.ok)throw Error('HTTP '+response.status)
      const mime=response.headers.get('content-type')||''
      const bytes=Buffer.from(await response.arrayBuffer())
      const file=createHash('sha256').update(url).digest('hex').slice(0,16)+'-'+(path.basename(new URL(url).pathname).replace(/[^\w.-]/g,'_').slice(-80)||'index.html')
      entry={url,file,bytes:bytes.length,type:mime.includes('html')?'document':mime.includes('css')?'stylesheet':'linked asset'}
      await fs.writeFile(path.join(folder,file),bytes)
      records.set(url,entry)
    }catch(error){records.set(url,{url,error:error.message});return}
  }
  if(!['document','stylesheet'].includes(entry.type)&&!/^https:\/\/unseen\.co\/(?:projects|world|contact)\/?$/.test(url))return
  const source=await fs.readFile(path.join(folder,entry.file),'utf8')
  for(const m of source.matchAll(/\b(?:src|href|poster|data-src)=["']([^"'<>]+)["']|\burl\(\s*["']?([^)'"]+)["']?\s*\)/gi))discover(m[1]||m[2],url)
  for(const m of source.matchAll(/\bsrcset=["']([^"']+)["']/gi))for(const part of m[1].split(','))discover(part.trim().split(/\s+/)[0],url)
}
while(queue.size){
 const batch=[...queue].slice(0,4)
 batch.forEach(url=>{queue.delete(url);scanned.add(url)})
 await Promise.all(batch.map(collect))
 for(const url of queue)if(scanned.has(url))queue.delete(url)
}
inventory.assets=[...records.values()]
await fs.writeFile(manifest,JSON.stringify(inventory,null,2))
console.log('Saved',inventory.assets.filter(a=>a.file).length,'public files;',inventory.assets.filter(a=>a.error).length,'unavailable.')
