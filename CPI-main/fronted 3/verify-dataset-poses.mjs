import {chromium, expect} from '@playwright/test'
import fs from 'node:fs/promises'
const browser=await chromium.launch({channel:'chrome',args:['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
const results=[]
try {
  const page=await browser.newPage({viewport:{width:1440,height:1000}})
  await page.goto('http://127.0.0.1:5175/project')
  await expect(page.locator('#loader')).toHaveCount(0,{timeout:30000})
  for(const ds of ['davis','kiba','metz']){
    await page.locator('[data-dataset="'+ds+'"]').click()
    await expect(page.locator('#load-sample')).toBeEnabled({timeout:30000})
    await page.locator('#load-sample').click()
    await page.locator('#predict').click()
    await expect.poll(async()=>{
      const status=await page.locator('#job-status').innerText()
      if(status.includes('unavailable')) throw Error(status)
      return page.locator('#viewer-status').innerText()
    },{timeout:240000}).toContain('Docked pose loaded')
    await expect(page.locator('#score')).toContainText(ds==='kiba'?'KIBA':ds==='metz'?'pKi':'pKd',{timeout:180000})
    const result={dataset:ds,score:await page.locator('#score').innerText(),viewer:await page.locator('#viewer-status').innerText(),counts:await page.locator('#counts').innerText()}
    results.push(result)
    console.log(JSON.stringify(result))
    await page.locator('#molecule').scrollIntoViewIfNeeded()
    await page.screenshot({path:'verification/dataset-'+ds+'-pose.png'})
    await fs.writeFile('verification/dataset-poses.json',JSON.stringify(results,null,2))
  }
}finally{await browser.close()}
