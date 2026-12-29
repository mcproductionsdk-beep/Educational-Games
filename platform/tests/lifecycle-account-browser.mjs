import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const root=resolve('.');
const candidate=resolve('platform/staging/plans.mjs');
const ref='11111111-1111-4111-8111-111111111111';
let state='active',plan='ai_premium',graceUntil=null,cancelRequests=[];
const until=Date.UTC(2027,11,29,12);
const context=()=>({plan,month:'2026-12',saved_count:0,limit_kind:'monthly_creation',limit:plan==='premium'?50:null,monthly_created:0,ai_lesson_limit:plan==='premium'?5:12,ai_lessons_used:0});
function json(res,value,status=200){res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(value));}
const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1'),path=url.pathname;
 if(path==='/me')return json(res,{account_id:ref});
 if(path==='/profile')return json(res,{display_name:'Synthetic teacher'});
 if(path==='/library/context')return json(res,context());
 if(path==='/billing/context')return json(res,{mode:'test',csrf:'x'.repeat(43),silver:{offer:plan==='premium'?'silver-yearly':'golden-yearly',subscriptionOffer:'silver-yearly',subscriptionRef:ref,state,renewable:state==='active',until:graceUntil||until,graceUntil}});
 if(path==='/billing/silver/cancel'){let body='';for await(const data of req)body+=data;cancelRequests.push(JSON.parse(body));state='canceled';graceUntil=null;return json(res,{state});}
 const name=path==='/account'||path==='/pricing'?'/platform/staging/plans.html':path;
 const file=path==='/platform/staging/plans.mjs'?candidate:resolve(root,'.'+name);
 if(file!==candidate&&!file.startsWith(root+'/')){res.writeHead(404);res.end();return;}
 try{const mime={'.html':'text/html','.mjs':'text/javascript','.css':'text/css','.webp':'image/webp','.ttf':'font/ttf'};res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'});res.end(await readFile(file));}catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
try {
 for(const viewport of [{width:1280,height:800},{width:390,height:740}]){
  state='active';plan='ai_premium';graceUntil=null;
  const page=await browser.newPage({viewport});
  await page.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
  await page.goto(origin+'/account');
  const panel=page.locator('.account-panel');
  await panel.getByRole('heading',{name:'Golden plan'}).waitFor();
  assert.ok(await panel.getByText('12 AI lessons',{exact:false}).isVisible());
  assert.ok(await panel.getByText('Silver yearly subscription status · active',{exact:true}).isVisible());
  await panel.getByRole('button',{name:'Cancel Silver yearly renewal'}).click();
  const dialog=page.getByRole('dialog');
  assert.ok(await dialog.getByRole('heading',{name:'Cancel Silver yearly renewal?'}).isVisible());
  assert.ok(await dialog.getByText('Only Silver yearly automatic renewal will stop.',{exact:false}).isVisible());
  const bounds=await dialog.boundingBox();assert.ok(bounds.x>=0&&bounds.x+bounds.width<=viewport.width);
  await dialog.getByRole('button',{name:'Keep renewal on'}).click();await dialog.waitFor({state:'detached'});
  await panel.getByRole('button',{name:'Cancel Silver yearly renewal'}).click();
  await dialog.getByRole('button',{name:'Cancel renewal',exact:true}).click();
  await panel.getByText('Silver yearly automatic renewal canceled.',{exact:true}).waitFor();
  assert.ok(await panel.getByRole('heading',{name:'Golden plan'}).isVisible());
  assert.deepEqual(cancelRequests.at(-1),{subscriptionRef:ref});
  state='active';plan='premium';graceUntil=Date.UTC(2027,0,1,12);
  await page.reload();await panel.getByText('Silver yearly renewal grace through',{exact:false}).waitFor();
  assert.ok(await panel.getByText('5 AI lessons',{exact:false}).isVisible());
  await panel.getByRole('button',{name:'Cancel Silver yearly renewal'}).click();
  assert.ok(await dialog.getByText('Canceling ends renewal grace.',{exact:false}).isVisible());
  await dialog.getByRole('button',{name:'Keep renewal on'}).click();
  await page.goto(origin+'/pricing?interval=yearly');await page.locator('[data-plan=silver] .plan-price').waitFor();
  assert.equal(await page.locator('[data-plan=silver] .plan-price').textContent(),'€45');
  assert.equal(await page.locator('[data-plan=golden] .plan-price').textContent(),'€90');
  await page.getByRole('button',{name:'Monthly',exact:true}).click();
  assert.equal(await page.locator('[data-plan=silver] .plan-price').textContent(),'€5');
  assert.equal(await page.locator('[data-plan=golden] .plan-price').textContent(),'€10');
  await page.close();
 }
 assert.equal(cancelRequests.length,2);
 console.log('Desktop and mobile browser checks passed: overlap labeling, target reference, cancel/keep, Golden access, grace notice, monthly/yearly pricing.');
}finally{await browser.close();server.close();}
