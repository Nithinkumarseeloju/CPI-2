import {chromium} from '@playwright/test'
import fs from 'node:fs/promises'
import path from 'node:path'
import {createHash} from 'node:crypto'

const root='.runtime/unseen-public'
await fs.mkdir(root,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-webgl','--ignore-gpu-blocklist']})
const assets=new Map(), pending=[], views=[]
const context=await browser.newContext({viewport:{width:1440,height:1000}})
context.on('response',response=>{
  const url=new URL(response.url())
  if(url.hostname!=='unseen.co'||url.protocol!=='https:'||response.request().method()!=='GET'||assets.has(url.href)||response.status()!==200)return
  if(!['document','script','stylesheet','image','font','media','fetch','xhr','other'].includes(response.request().resourceType()))return
  const entry={url:url.href,type:response.request().resourceType()}
  assets.set(url.href,entry)
  pending.push((async()=>{
    const bytes=await response.body()
    entry.file=createHash('sha256').update(url.href).digest('hex').slice(0,16)+'-'+(path.basename(url.pathname).replace(/[^a-zA-Z0-9._-]/g,'_').slice(-80)||'index.html')
    await fs.writeFile(path.join(root,entry.file),bytes)
    entry.bytes=bytes.length
  })().catch(error=>entry.error=error.message))
})
const page=await context.newPage()
page.setDefaultTimeout(4000)
async function sample(name){
  const info=await page.evaluate(()=>{const el=document.querySelector('.js-menu-toggle'),menu=document.querySelector('.menu');return {width:innerWidth,path:location.pathname,canvas:document.querySelectorAll('canvas').length,title:document.title,button:el?.getBoundingClientRect().width,menu:menu?.getBoundingClientRect().width}})
  await page.screenshot({path:'verification/rw-'+name+'.jpg',type:'jpeg',quality:75,timeout:12000})
  views.push({name,...info})
}
try{
  async function enter(){
    const button=page.locator('.js-enter-btn:visible,.js-enter-no-audio-btn:visible').first()
    try{await button.waitFor({timeout:9000});await button.click({force:true});await page.waitForTimeout(2800)}catch{}
  }
  await page.goto('https://unseen.co/',{waitUntil:'domcontentloaded',timeout:60000})
  await enter()
  await page.waitForTimeout(4500)
  await sample('home')
  await page.locator('.js-menu-toggle').first().click().catch(()=>{})
  await page.waitForTimeout(900);await sample('menu')
  await page.locator('.js-menu-toggle').first().click().catch(()=>{})
  for(const [i,route] of ['projects','world','','world','projects',''].entries()){
    const url='https://unseen.co/'+(route?route+'/':'')
    const link=page.locator('a[href="'+url+'"]:visible').first()
    if(await link.count())await link.click().catch(()=>{})
    await page.waitForTimeout(1800)
    if(page.url()!==url)await page.goto(url,{waitUntil:'domcontentloaded',timeout:45000})
    await enter()
    await page.waitForTimeout(6500)
    await page.mouse.move(710,400);await page.mouse.wheel(0,480)
    if(route==='world'){await page.mouse.down();await page.waitForTimeout(800);await page.mouse.up()}
    await sample(i+'-'+(route||'home'))
  }
  for(const route of ['projects','world']){
    await page.goto('https://unseen.co/'+route+'/',{waitUntil:'domcontentloaded',timeout:45000})
    await page.waitForTimeout(7500);await enter();await page.waitForTimeout(4000)
    await sample('rendered-'+route)
  }
  await page.setViewportSize({width:390,height:844});await page.locator('.js-menu-toggle').first().click().catch(()=>{});await page.waitForTimeout(700);await sample('mobile')
} catch(error){views.push({error:error.message})}
finally{
  await Promise.allSettled(pending)
  const old=JSON.parse(await fs.readFile('verification/reference-inventory.json','utf8').catch(()=>'{"assets":[]}'))
  for(const item of old.assets)if(new URL(item.url).hostname==='unseen.co'&&!assets.has(item.url))assets.set(item.url,item)
  await fs.writeFile('verification/reference-inventory.json',JSON.stringify({views,assets:[...assets.values()]},null,2))
  console.log(views,'Responses:',assets.size)
  await browser.close()
}
