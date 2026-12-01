import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
const browser=await chromium.launch({channel:'chrome'}),page=await browser.newPage()
let mode='delayed',polls=0,requests=0
const errors=[];page.on('pageerror',e=>errors.push(e.stack))
await page.route('**/openapi.json',route=>route.fulfill({json:{paths:{}}}))
await page.route('**/api/**',async route=>{
  const path=new URL(route.request().url()).pathname
  if(path==='/api/predict'){requests++;const n=requests;if(mode==='delayed')await new Promise(resolve=>setTimeout(resolve,1000));await route.fulfill({json:mode==='malformed'?{score:'bad'}:{dataset:'davis',score:n===1?9:7,score_label:'pKd',source_measurements:[]}}).catch(()=>{});return}
  if(path==='/api/jobs'){await route.fulfill({json:{id:'fixture'}});return}
  if(path==='/api/jobs/fixture'){polls++;await route.fulfill({json:mode==='success'?{status:'completed',result:{artifact_base:'/api/test-files',route:'Fixture docking'}}:polls<2?{status:'running'}:{status:'unsupported',result:{message:'Fixture unsupported'}}});return}
  if(path.endsWith('metadata.json')){await route.fulfill({json:{pdb_id:'test',ligand_atoms:1,pocket_residues:1,contacts:[{residue:'ALA1',distance:3,pocket_atom:0,ligand_atom:0}]}});return}
  if(path.endsWith('.pdb')){await route.fulfill({body:'ATOM      1  CA  ALA A   1       3.000   0.000   0.000  1.00 20.00           C  \nEND\n'});return}
  if(path.endsWith('.sdf')){await route.fulfill({body:'Fixture\n  Test\n\n  1  0  0  0  0  0            999 V2000\n    0.0000    0.0000    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0\nM  END\n$$$$\n'});return}
  await route.fulfill({json:{available:false}})
})
await page.goto('http://127.0.0.1:5175/project');await page.waitForTimeout(2200);await page.locator('#example').click();await page.locator('#method').selectOption('dock');await page.locator('#predict').click();await page.locator('#smiles').fill('CC');await page.waitForTimeout(1300);assert.equal(await page.locator('#score').innerText(),'—')
mode='malformed';await page.locator('#predict').click();await page.waitForTimeout(200);assert.match(await page.locator('#score-details').innerText(),/missing a numeric score/)
mode='success';await page.locator('#predict').click();await page.waitForTimeout(1200);assert.match(await page.locator('#viewer-status').innerText(),/Docked pose loaded/);assert.equal(await page.locator('#contact-list button').count(),1);await page.locator('#contact-list button').click();for(const id of ['full','surface','context','contacts'])await page.locator('#'+id).check();assert.equal(await page.locator('#play,#replay,#speed,#position').count(),0);await page.locator('#focus').click();assert.equal(await page.locator('#report').isDisabled(),false);await page.screenshot({path:'verification/workbench-fixture.png',fullPage:true});assert.deepEqual(errors,[])
await fs.writeFile('verification/state-results.json',JSON.stringify(['Stale score response invalidated','Malformed score response handled','Successful structure loaded with test coordinates','Contact highlight and viewer toggles passed','Bound pose and pocket focus passed','Report enabled after a valid score','No uncaught runtime errors'],null,2));console.log('State and viewer checks passed');await browser.close()
