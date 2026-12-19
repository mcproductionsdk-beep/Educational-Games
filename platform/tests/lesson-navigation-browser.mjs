import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const root=resolve(process.env.SHELL_DIR||new URL('../../',import.meta.url).pathname);
const origin=process.env.TEST_ORIGIN||'https://feature-accounts-ui.bt-vocabulary-platform-staging.pages.dev';
const studio='https://bt-lesson-lab-rehearsal-studio.pages.dev';
const snapshot=text=>'#v2.'+Buffer.from(JSON.stringify({text,assessmentMode:'reading'})).toString('base64url');
const pub=snapshot('Published fictional passage'),priv=snapshot('Unpublished fictional passage');
const published='11111111-1111-4111-8111-111111111111', draft='22222222-2222-4222-8222-222222222222', word='33333333-3333-4333-8333-333333333333', share='44444444-4444-4444-8444-444444444444';
const csrf='x'.repeat(43);
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
try {
 for(const viewport of [{width:1280,height:900},{width:390,height:740}]){
  let signed=true,cohort=2,writes=0,reads=0,privateReads=0;
  const row=(id,title,family,payload,extra={})=>({set_id:id,title,family,folder_id:null,revision:1,deleted_at:null,payload,...extra});
  const records=[row(published,'Published lesson','lesson',{snapshot:priv},{share_id:share}),row(draft,'Draft lesson','lesson',{snapshot:priv}),row(word,'Word set','vocabulary',{title:'Word set',family:'vocabulary',schemaVersion:1,promptLanguage:'en-US',language:'es-ES',pairs:[['cat','gato'],['dog','perro']],metadata:{category:'',source:'custom'}})];
  const context=await browser.newContext({viewport}); const errors=[];
  context.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
  await context.route('**/*',async r=>{
   const req=r.request(),u=new URL(req.url()),p=u.pathname;
   const json=(data,status=200)=>r.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
   if(u.origin===studio)return r.fulfill({contentType:'text/html',body:'<h1>'+ (p==='/student/'?'Full lesson fixture':'Editor fixture')+'</h1>'});
   if(u.origin!==origin)return r.abort();
   if(p==='/me')return json(signed?{account_id:published}:{},signed?200:401);
   if(p==='/profile')return json({display_name:'Synthetic Teacher',csrf});
   if(p==='/shared-sets/'+share)return json({set:{family:'lesson',title:'Published lesson',schemaVersion:1,snapshot:pub},cohort});
   if(p.startsWith('/library/')){
    if(!signed)return json({error:'SIGN_IN_REQUIRED'},401);
    if(p==='/library/context')return json({csrf,plan:'gold',saved_count:3,limit:100});
    if(p==='/library/folders')return json({folders:[]});
    if(p==='/library/sets')return json({sets:records.map(({payload,share_id,...r})=>r),next_offset:null});
    const rec=records.find(r=>p.split('/')[3]===r.set_id);
    if(!rec)return json({error:'NOT_FOUND'},404);
    if(p.endsWith('/results')){reads++;return json({results:[],next_offset:null,active_cohort:cohort});}
    if(p.endsWith('/cohort')){assert.equal(req.method(),'POST');assert.equal(req.headers()['x-library-csrf'],csrf);assert.equal(req.postDataJSON().cohort,cohort);writes++;return json({cohort:++cohort});}
    privateReads++;return json({...rec,...(rec.share_id?{lesson_cohort:cohort}:{})});
   }
   if(p.endsWith('/lesson-origin.mjs'))return r.fulfill({contentType:'text/javascript',body:'export const lessonOrigin='+JSON.stringify(studio)+';'});
   if(p.includes(".."))return r.abort();
   let path=p==='/'?(process.env.SHELL_DIR?'index.html':'platform/staging/index.html'):p.slice(1);
   let body;
   for(const name of [path,p==='/'?'platform/staging/index.html':p==='/catalog.json'?'libraries/vocabulary/v2.json':p==='/sentence-catalog.json'?'sentence-games-release-candidate/grammar-candidate.json':path]){
    try{body=await readFile(resolve(root,name));break;}catch{}
   }
   if(!body)return r.fulfill({status:404,body:'Not found'});
   return r.fulfill({body,contentType:path.endsWith('.mjs')?'text/javascript':path.endsWith('.css')?'text/css':path.endsWith('.json')?'application/json':path.endsWith('.html')?'text/html':path.endsWith('.webp')?'image/webp':'font/ttf'});
  });
  const page=await context.newPage();await page.goto(origin);
  await page.getByRole('button',{name:'My Library',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'MY LIBRARY',exact:true});
  const tile=name=>dialog.getByRole('button',{name,exact:true});
  const lesson=tile('Lesson: Published lesson');
  await lesson.waitFor({timeout:10000});
  const open=async action=>{const [tab]=await Promise.all([context.waitForEvent('page'),action()]);return tab;};
  let tab=await open(()=>lesson.dblclick());
  await tab.waitForURL(studio+'/student/**'); assert.equal(new URL(tab.url()).hash,pub);assert.equal(new URL(tab.url()).searchParams.get('share'),share);assert.equal(new URL(tab.url()).searchParams.get('cohort'),'2');assert.equal(await tab.evaluate(()=>window.opener),null);assert.ok(privateReads>0);await tab.close();
  tab=await open(()=>tile('Lesson: Draft lesson').dblclick());await tab.locator('#lesson-builder').waitFor();let url=new URL(await tab.locator('#lesson-builder').getAttribute('src'));assert.equal(url.searchParams.get('saved'),draft);assert.equal(new URLSearchParams(url.hash.slice(1)).get('snapshot'),priv);await tab.close();
  tab=await open(()=>tile('Vocabulary set: Word set').dblclick());await tab.locator('#pairs').waitFor();assert.equal(await tab.locator('#set-title').inputValue(),'Word set');await tab.close();
  const menu=async()=>{await lesson.click();await dialog.getByRole('button',{name:'Set actions',exact:true}).click();return dialog.getByRole('menu',{name:'Set actions'});};
  let m=await menu();assert.deepEqual(await m.getByRole('menuitem').allTextContents(),['Open lesson','Edit lesson','See student results','Start new class group','Duplicate','Move to…','Move to Trash','Copy share link']);
  tab=await open(()=>m.getByRole('menuitem',{name:'See student results'}).click());await tab.getByRole('heading',{name:'Student results'}).waitFor();assert.ok(reads>0);await tab.close();
  m=await menu();tab=await open(()=>m.getByRole('menuitem',{name:'Edit lesson'}).click());await tab.locator('#lesson-builder').waitFor();url=new URL(await tab.locator('#lesson-builder').getAttribute('src'));assert.equal(url.searchParams.get('saved'),published);assert.equal(new URLSearchParams(url.hash.slice(1)).get('snapshot'),priv);await tab.close();
  m=await menu();page.once('dialog',d=>d.dismiss());await m.getByRole('menuitem',{name:'Start new class group'}).click();assert.equal(writes,0);
  m=await menu();page.once('dialog',d=>d.accept());await m.getByRole('menuitem',{name:'Start new class group'}).click();await dialog.getByRole('status').filter({hasText:'New class group ready'}).waitFor();assert.equal(writes,1);
  m=await menu();tab=await open(()=>m.getByRole('menuitem',{name:'Open lesson'}).click());await tab.waitForURL(studio+'/student/**');assert.equal(new URL(tab.url()).searchParams.get('cohort'),'3');assert.equal(new URL(tab.url()).searchParams.get('share'),share);await tab.close();
  signed=false;tab=await context.newPage();await tab.goto(origin+'/#lesson-open='+published);await tab.locator('#notice').filter({hasText:'Sign in to open this private set'}).waitFor();assert.equal(writes,1);await tab.goto(origin+'/#shared-set='+share);await tab.waitForURL(studio+'/student/**');assert.equal(new URL(tab.url()).hash,pub);await tab.close();
  assert.deepEqual(errors,[]);await context.close();console.log('PASS '+viewport.width+': published, draft, word editor, all menu options, results, cohort cancel/confirm, stable link, guest restrictions');
 }
} finally {await browser.close();}

