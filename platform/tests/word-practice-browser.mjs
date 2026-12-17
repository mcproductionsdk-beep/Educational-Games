import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const origin='https://feature-accounts-ui.bt-vocabulary-platform-staging.pages.dev';
const id='12345678-1234-4234-8234-123456789abc';
const pairs=[['coach','entrenador'],['team','equipo'],['players','jugadores'],['bus','autobús'],['bike','bicicleta'],['respect','respeto']];
const set={family:'vocabulary',schemaVersion:1,title:'Fixture',promptLanguage:'en-US',language:'es-ES',pairs};
const snapshot='#v2.'+Buffer.from(JSON.stringify({v:2,title:set.title,settings:{lang:'es',instruction:'en'},pairs:pairs.map(([meaning,target])=>({meaning,target}))})).toString('base64url');
const buildIds={
 'vocabulary-snake':'c633cb915e402af01d9d36e4c3f280b58e8b4e0f',
 'vocabulary-racer':'a4afaa1908445178c4b7559856161b8b05a14aa2',
 'vocabulary-jumper':'f177ff7be1897bc89e29df69d08f09e9799b60dc',
 'vocabulary-invaders':'32644f495b60e26736a6d48d1a52431baca3b751',
 'vocabulary-frog':'b99776f4a432db00fd8bdacd2d99c5ac9965ca00',
 'vocabulary-match':'75fa265b57a9b6700340a75b939d3e85b661bb30',
 'vocabulary-eater':'1c1511e562738b824497440cbb505f6df927fcc5',
 'vocabulary-warehouse':'629374a28333dbe4c09c623f1252edf4cb44b6c0'
};
const engineFor=host=>Object.keys(buildIds).find(k=>host.includes('bt-'+k+'-preview'));
const root=new URL('../../',import.meta.url),browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox']});
try{
 for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
  const c=await browser.newContext({viewport});const page=await c.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await c.route('**/*',async route=>{
   const u=new URL(route.request().url()),json=(data,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
   if(u.origin===origin){
    if(u.pathname==='/me')return json({},401);
    if(u.pathname==='/shared-sets/'+id)return json({set:{family:'lesson',schemaVersion:1,title:set.title,snapshot}});
    if(u.pathname.startsWith('/shared-sets/'))return json({},404);
    const path=u.pathname==='/'?'/platform/staging/index.html':u.pathname;
    try{const contentType=path.endsWith('.mjs')?'text/javascript':path.endsWith('.json')?'application/json':path.endsWith('.css')?'text/css':path.endsWith('.html')?'text/html':path.endsWith('.webp')?'image/webp':'application/octet-stream';return route.fulfill({contentType,body:await readFile(new URL('.'+path,root))});}catch{return route.fulfill({status:404,body:''});}
   }
   if(u.origin==='https://boringteacher-vocabulary-api-staging.mcproductionsdk.workers.dev')return json(set);
   const game=engineFor(u.hostname);
   if(game&&route.request().isNavigationRequest()){
    // Engine adapter fixture; actual gameplay is separately tested by shell-browser.
    const html='<script>const engineId='+JSON.stringify(game)+',buildId='+JSON.stringify(buildIds[game])+',protocol="bt-vocabulary-engine/1";let soundOn=true;window.restartCount=0;const state=()=>({status:"running",soundOn,score:0,lives:3,round:1,done:0});addEventListener("message",e=>{const m=e.data;if(m.engineId!==engineId)return;if(m.type==="INIT"){window.received=m.payload.vocabulary;soundOn=m.payload.soundOn;}if(m.type==="RESTART")window.restartCount++;parent.postMessage({protocol,engineId,sessionId:m.sessionId,requestId:m.requestId,type:m.type==="INIT"?"INITIALIZED":"ACK",payload:{state:state()}},e.origin)});parent.postMessage({protocol,engineId,type:"READY",payload:{buildId}},'+JSON.stringify(origin)+');</script>';
    return route.fulfill({contentType:'text/html',body:html});
   }
   return route.abort();
  });
  const url=origin+'/#lesson-vocab='+id;
  await page.goto(url);await page.locator('.practice-controls').waitFor();
  const checks=page.locator('.preview input[type=checkbox]');
  assert.equal(await checks.count(),6);assert.equal(await page.locator('.preview input:checked').count(),6);
  await checks.first().uncheck();await page.reload();
  await page.locator('.practice-controls').waitFor();assert.equal(await checks.first().isChecked(),false);
  for(const game of Object.keys(buildIds)){
   await page.locator('[data-game="'+game+'"]').click();
   await page.locator('.bt-game-actions button[data-action="restart"]:enabled').waitFor();
   let frame=page.frames().find(f=>engineFor(new URL(f.url()).hostname)===game);
   assert(frame);const data=await frame.evaluate(()=>received);assert.deepEqual(data.pairs.toSorted(),pairs.slice(1).toSorted());
   await page.locator('[data-action="restart"]').click();
   await page.locator('.bt-game-actions button[data-action="restart"]:enabled').waitFor();
   frame=page.frames().find(f=>engineFor(new URL(f.url()).hostname)===game);
   await frame.waitForFunction(()=>window.restartCount===1);
   assert.deepEqual((await frame.evaluate(()=>received)).pairs.toSorted(),pairs.slice(1).toSorted());
   await page.locator('[data-action="menu"]').click();await page.locator('.practice-controls').waitFor();assert.equal(await checks.first().isChecked(),false);
  }
  await page.getByRole('button',{name:'DESELECT ALL',exact:true}).click();
  assert.equal(await page.locator('.game:disabled').count(),8);
  await page.getByRole('button',{name:'SELECT ALL',exact:true}).click();assert.equal(await page.locator('.game:enabled').count(),8);
  await page.goto(origin+'/#lesson-words='+Buffer.from(JSON.stringify(set)).toString('base64url'));await page.locator('.practice-controls').waitFor();assert.equal(await checks.count(),6);
  assert.deepEqual(errors,[]);
  console.log('PASS student selection, refresh, minimum, all eight engine-init/return/restart contracts and legacy link',viewport);await c.close();
 }
}finally{await browser.close();}
