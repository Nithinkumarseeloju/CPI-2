import {chromium,expect} from '@playwright/test'
import fs from 'node:fs/promises'
import {example} from './src/example.js'

const base='http://127.0.0.1:5175', results={example,errors:[]}
const browser=await chromium.launch({channel:'chrome',args:['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
const context=await browser.newContext({viewport:{width:1440,height:1000}})
context.setDefaultTimeout(30000)
const page=await context.newPage()
page.on('pageerror',e=>results.errors.push(e.message))
const at=id=>page.locator('#'+id)
async function open(path){await page.goto(base+path);await expect(at('loader')).toHaveCount(0,{timeout:20000})}
async function api(path,body){
 const r=await context.request[body?'post':'get'](base+path,body?{data:body,timeout:180000}:{timeout:60000})
 if(!r.ok())throw Error(path+' HTTP '+r.status()+': '+await r.text())
 return r.json()
}
try{
 await open('/')
 await page.screenshot({path:'verification/pose-home.png'})
 results.home={overflow:await page.evaluate(()=>document.documentElement.scrollHeight-innerHeight),canvas:await page.locator('#background canvas').count()}
 expect(results.home.overflow).toBeLessThanOrEqual(1)
 await at('menu-toggle').click();await expect(at('menu-toggle')).toHaveAttribute('aria-expanded','true');await page.keyboard.press('Escape')
 await open('/project')
 await expect(at('method')).toHaveValue('dock')
 await expect(at('connection-status')).toContainText('connected',{timeout:15000})
 results.capabilities=await api('/api/docking/capabilities')
 await at('example').click()
 // Force a real new computation, then let the browser attach to the same job.
 const submitted=await api('/api/jobs',{...example,method:'dock',dataset:'davis',no_cache:process.env.REUSE_VERIFIED_POSE!=='1'})
 await at('predict').click()
 await expect(at('score')).toContainText('pKd',{timeout:180000})
 await expect(at('viewer-status')).toContainText('Docked pose loaded',{timeout:240000})
 await expect(at('binding-category')).toBeVisible()
 const job=await api('/api/jobs/'+submitted.id)
 expect(job.status).toBe('completed')
 expect(job.result.artifact_base).toBe('/api/jobs/'+submitted.id+'/files')
 results.success={score:await at('score').innerText(),category:await at('binding-label').innerText(),counts:await at('counts').innerText(),contacts:await page.locator('.interaction').count(),job}
 // Save the full response without the large decorative approach path.
 delete results.success.job.result.motion
 const downloads={}
 for(const name of ['protein.pdb','pocket.pdb','ligand.sdf','metadata.json']){
   const r=await context.request.get(base+job.result.artifact_base+'/'+name)
   expect(r.status()).toBe(200);downloads[name]=(await r.body()).length
 }
 results.success.artifactBytes=downloads
 await at('binding-category').scrollIntoViewIfNeeded();await page.screenshot({path:'verification/pose-result.png'})
 await at('molecule').scrollIntoViewIfNeeded();await page.screenshot({path:'verification/pose-viewer.png'})
 const box=await at('molecule').boundingBox()
 expect(box.width).toBeGreaterThan(0);expect(box.height).toBeGreaterThan(0)
 await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.mouse.move(box.x+box.width/2+80,box.y+box.height/2+20,{steps:10});await page.mouse.up();await page.mouse.wheel(0,-150)
 await at('focus').click();await at('surface').check();await at('surface').uncheck()
 await at('smiles').fill('CCO');await at('sequence').fill('MKWVTFISLLFLFSSAYS'.repeat(3))
 await at('predict').click()
 await expect(at('job-status')).toContainText('3D pose unavailable',{timeout:120000})
 await expect(at('score')).toContainText('pKd',{timeout:180000})
 await at('technical').click()
 await expect(at('technical-details')).toContainText('traceback')
 results.unsupported={score:await at('score').innerText(),reason:await at('job-status').innerText(),technical:await at('technical-details').innerText()}
 await page.screenshot({path:'verification/pose-failure.png'})
 await at('smiles').fill('not-a-smiles');await at('predict').click()
 await expect(at('job-status')).toContainText('3D pose unavailable',{timeout:20000})
 await expect(at('binding-category')).toBeHidden()
 results.invalid={score:await at('score-details').innerText(),pose:await at('job-status').innerText()}
 const mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'})
 const mp=await mobile.newPage()
 for(const path of ['/','/project','/login']){
   await mp.goto(base+path);await expect(mp.locator('#loader')).toHaveCount(0)
   expect(await mp.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1)
   if(path==='/')await mp.screenshot({path:'verification/pose-mobile.png'})
 }
 await mobile.close()
 expect(results.errors).toEqual([])
 results.passed=true
 console.log(JSON.stringify({passed:true,success:{score:results.success.score,counts:results.success.counts,category:results.success.category},unsupported:results.unsupported.reason}))
}finally{
 await fs.writeFile('verification/pose-connection-results.json',JSON.stringify(results,null,2))
 await browser.close()
}
