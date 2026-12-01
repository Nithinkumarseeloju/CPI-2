import { chromium } from '@playwright/test'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
await fs.mkdir('verification',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist']})
const context=await browser.newContext({viewport:{width:1440,height:1000},recordVideo:{dir:'verification/video',size:{width:1440,height:1000}}})
const page=await context.newPage(),errors=[]
page.on('pageerror',error=>errors.push(error.message))
const results=[]
try { if(!process.env.SKIP_REFERENCE) {
  await page.goto('https://unseen.co/',{waitUntil:'domcontentloaded',timeout:30000})
  await page.waitForTimeout(6000)
  await page.screenshot({path:'verification/reference-desktop.png'})
  await fs.writeFile('verification/reference-text.txt',await page.locator('body').innerText())
  const entry=page.getByText('Enter without audio',{exact:true})
  if(await entry.count()){await entry.first().click({timeout:5000});await page.waitForTimeout(4000);await page.screenshot({path:'verification/reference-entered.png'})}
} } catch(error){results.push('Reference browser inspection limited: '+error.message)}
await page.route('**/openapi.json',route=>route.fulfill({json:{paths:{'/api/report':{post:{}},'/api/jobs/{id}/retry':{post:{}},'/api/jobs/{id}/error':{get:{}}}}}));
await page.route('**/api/**',async route=>{
  const path=new URL(route.request().url()).pathname
  let data={}
  if(path==='/api/assist/status')data={available:true}
  else if(path==='/api/predict')data={dataset:'davis',score:7.25,score_label:'pKd',band:'strong',bands:{moderate:5,strong:7},source_measurements:[],warnings:[]}
  else if(path==='/api/jobs')data={id:'test-job'}
  else if(path==='/api/jobs/test-job')data={status:'failed',detail:'Fixture structure failure'}
  else if(path==='/api/assist')data={answer:'Fixture explanation for the current result.'}
  else if(path==='/api/jobs/test-job/error')data={detail:'Fixture technical error'}
  else if(path==='/api/report'){await route.fulfill({status:200,contentType:'application/zip',body:'fixture-report'});return}
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data)})
})
for(const route of ['/','/project','/about']){
  await page.goto('http://127.0.0.1:5175'+route)
  await page.waitForTimeout(2200)
  assert.equal(await page.locator('#background canvas').count(),1)
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'desktop overflow '+route)
  await page.screenshot({path:`verification/desktop-${route.slice(1)||'home'}.png`})
  results.push('Desktop direct route '+route+' passed')
}
await page.locator('#menu-toggle').click();await page.waitForTimeout(800);await page.locator('#menu a[href="/"]').click();await page.waitForTimeout(1800);assert.equal(new URL(page.url()).pathname,'/')
await page.locator('header a[href="/about"]').click();await page.waitForTimeout(1800);await page.goBack();await page.waitForTimeout(1800);assert.equal(new URL(page.url()).pathname,'/');results.push('Menu, Home–About reverse transition and browser history passed')
await page.goto('http://127.0.0.1:5175/project');await page.waitForTimeout(2000);await page.locator('#example').click();assert.equal(await page.locator('[data-dataset][aria-pressed=true]').getAttribute('data-dataset'),'davis');assert.ok((await page.locator('#sequence').inputValue()).length>1000)
await page.locator('#method').selectOption('dock');await page.locator('#predict').click();await page.waitForTimeout(500);assert.match(await page.locator('#score').innerText(),/7.250/);assert.match(await page.locator('#job-status').innerText(),/Fixture structure failure/);assert.equal(await page.locator('#report').isDisabled(),false)
await page.locator('#retry').click();await page.waitForTimeout(300);await page.locator('#technical').click();assert.match(await page.locator('#technical-details').innerText(),/Fixture technical error/)
const download=page.waitForEvent('download');await page.locator('#report').click();await download
await page.locator('#question').fill('Explain this score');await page.locator('#assist').click();await page.waitForTimeout(200);assert.match(await page.locator('#answer').innerText(),/Fixture explanation/)
await page.locator('[data-dataset="metz"]').click();assert.equal(await page.locator('[data-dataset][aria-pressed=true]').getAttribute('data-dataset'),'metz');assert.equal(await page.locator('#score').innerText(),'—');assert.ok((await page.locator('#sequence').inputValue()).length>1000)
results.push('Example, dataset synchronization, score-only failure, retry, error details, report download and Assist passed with test fixtures')
await page.setViewportSize({width:390,height:844})
for(const route of ['/','/project','/about']){await page.goto('http://127.0.0.1:5175'+route);await page.waitForTimeout(2000);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'mobile overflow '+route);await page.screenshot({path:`verification/mobile-${route.slice(1)||'home'}.png`});results.push('Mobile route '+route+' passed')}
await page.emulateMedia({reducedMotion:'reduce'});await page.goto('http://127.0.0.1:5175/');await page.waitForTimeout(900);await page.locator('#menu-toggle').click();await page.locator('#menu a[href="/project"]').click();await page.waitForTimeout(300);assert.equal(await page.locator('#dataset').count(),1);results.push('Reduced motion navigation passed')
assert.deepEqual(errors,[])
results.push('No uncaught browser runtime errors')
await fs.writeFile('verification/results.json',JSON.stringify(results,null,2));console.log(results.join('\n'))
await browser.close()

