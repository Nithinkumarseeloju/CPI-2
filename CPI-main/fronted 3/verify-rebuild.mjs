import {chromium,expect} from '@playwright/test'
import fs from 'node:fs/promises'
import {performance} from 'node:perf_hooks'
const browser=await chromium.launch({channel:'chrome',args:['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
const context=await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true})
const page=await context.newPage(),base=process.env.BINDSIGHT_TEST_URL||'http://127.0.0.1:5175',errors=[],results={}
page.on('pageerror',error=>errors.push(error.message))
page.on('console',msg=>{if(msg.type()==='error'&&/shader error|invalid program/i.test(msg.text())) errors.push(msg.text())})
const at=id=>page.locator('#'+id)
async function shot(name){await page.screenshot({path:'verification/rebuild-'+name+'.png',timeout:45000})}
async function goto(route){await page.goto(base+route);await expect(at('loader')).toHaveCount(0,{timeout:20000})}
async function navigate(route){await page.locator('header nav a[href="'+route+'"]').click();await expect(page.locator('body')).toHaveAttribute('data-route',route);await page.waitForTimeout(850)}
try{
 await goto('/');await expect(page.locator('h1')).toHaveText('Experience the binding from sequence')
 await shot('home')
 results.home=await page.evaluate(async()=>{const gl=document.querySelector('#background canvas').getContext('webgl2')||document.querySelector('#background canvas').getContext('webgl');const ext=gl.getExtension('WEBGL_debug_renderer_info')
 const times=[];await new Promise(resolve=>{function frame(t){times.push(t);if(times.length<36)requestAnimationFrame(frame);else resolve()}requestAnimationFrame(frame)})
 return {overflow:document.documentElement.scrollHeight-innerHeight,fps:Math.round(35000/(times.at(-1)-times[0])),renderer:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)}})
 if(results.home.overflow>1)throw Error('Home scrolls')
 await at('menu-toggle').click();await expect(at('menu-toggle')).toHaveAttribute('aria-expanded','true');await page.keyboard.press('Escape');await expect(at('menu-toggle')).toBeFocused()
 for(const route of ['/about','/project','/','/project','/about','/'])await navigate(route)
 await navigate('/about');await shot('about');await navigate('/project');await shot('project')
 await at('example').click();await page.locator('[data-dataset="kiba"]').click();await expect(at('sequence')).not.toHaveValue('')
 await navigate('/about');await page.goBack();await expect(page.locator('body')).toHaveAttribute('data-route','/project');await page.goForward();await expect(page.locator('body')).toHaveAttribute('data-route','/about');await page.goBack();await expect(at('sequence')).not.toHaveValue('');await expect(page.locator('[data-dataset="kiba"]')).toHaveAttribute('aria-pressed','true')
 await page.locator('[data-dataset="davis"]').click()
 await expect(page.locator('#play,#replay,#speed,#position,#dataset')).toHaveCount(0)
 for(const [method,message] of [['experimental','ligand code matched'],['dock','Docked pose loaded']]){
   const start=performance.now();await at('method').selectOption(method);await at('predict').click()
   await expect(at('viewer-status')).toContainText(message,{timeout:120000})
   await expect(at('score')).toContainText('pKd',{timeout:180000})
   await expect(page.locator('#contact-list button').first()).toBeVisible()
   results[method]={score:await at('score').innerText(),counts:await at('counts').innerText(),contacts:await page.locator('#contact-list button').count(),assigned:await page.locator('.interaction').count(),ms:Math.round(performance.now()-start)}
   await at('focus').click();await at('molecule').scrollIntoViewIfNeeded();await shot(method)
   if(method==='dock'){
     await at('surface').check();await at('distance-labels').check();await at('focus').click();await at('surface').uncheck();await at('distance-labels').uncheck()
     const download=page.waitForEvent('download');await at('report').click();await (await download).saveAs('verification/rebuild-pose.pdf')
     if(!(await fs.readFile('verification/rebuild-pose.pdf')).toString('latin1').includes('/Subtype /Image'))throw Error('Missing pose image in PDF')
   }
 }
 await at('method').selectOption('experimental');await at('smiles').fill('CCO');await at('predict').click()
 await expect(at('job-status')).toContainText('No experimental complex',{timeout:40000})
 await expect(at('score')).toContainText('pKd',{timeout:180000});results.unmatched=await at('job-status').innerText()
 await goto('/source');await expect(page).toHaveURL(base+'/about#sources')
 const motion=await browser.newContext({viewport:{width:1100,height:720},recordVideo:{dir:'verification/video',size:{width:880,height:576}}})
 const animation=await motion.newPage();await animation.goto(base);await animation.locator('.fluid-headline').hover()
 await animation.mouse.move(680,380,{steps:12});await animation.locator('#menu-toggle').click();await animation.waitForTimeout(750)
 await animation.locator('#menu a[href="/about"]').click();await animation.waitForTimeout(2300)
 await motion.close();await animation.video().saveAs('verification/rebuild-motion.webm')
 const mobile=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce',recordVideo:{dir:'verification/video',size:{width:390,height:844}}})
 const mp=await mobile.newPage()
 for(const path of ['/','/project','/about','/login','/notepad']){
   await mp.goto(base+path);await expect(mp.locator('#loader')).toHaveCount(0)
   if(await mp.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))throw Error('Mobile overflow '+path)
   if(path==='/')await mp.screenshot({path:'verification/rebuild-mobile.png'})
 }
 await mobile.close();const video=mp.video();if(video)await video.saveAs('verification/rebuild-mobile.webm')
 const fallback=await browser.newContext();await fallback.addInitScript(()=>{
   for(const canvas of [HTMLCanvasElement,globalThis.OffscreenCanvas].filter(Boolean)){
     const get=canvas.prototype.getContext
     canvas.prototype.getContext=function(type,...args){return /webgl/.test(type)?null:get.call(this,type,...args)}
   }
 })
 const fp=await fallback.newPage();await fp.goto(base+'/project');await expect(fp.locator('#viewer-status')).toContainText('WebGL');await fallback.close()
 if(errors.length)throw Error(errors.join('\n'));results.passed=true
 console.log(JSON.stringify(results))
} finally {await fs.writeFile('verification/rebuild-results.json',JSON.stringify({...results,errors},null,2));await browser.close()}
