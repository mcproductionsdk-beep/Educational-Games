import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import gateway from '../staging/accounts-gateway.mjs';
import {chromium} from 'playwright';

const origin='https://lesson-results.invalid';
const studio='https://lessons.rehearsal.invalid';
const set='668f7475-8c19-45ed-b273-8b3a820c1e05';
const resultPath='/library/sets/'+set+'/results';
const snapshot='#v2.'+Buffer.from(JSON.stringify({text:'Fictional lesson text',settings:{instruction:'en'}})).toString('base64url');
const fixture={title:'Fictional lesson',set_id:set,payload:{snapshot}};
const first={attempt_id:'086302b9-a3ff-4560-9833-67c23b99ddfc',nickname:'Learner A',submitted_at:2,scores:{
 correctTest:1,totalTest:2,writtenFeedback:[{number:3,prompt:'Explain',answer:'Example',model:'Model response'}],
 sections:[{correct:1,total:1},{correct:0,total:1}],
 review:[
  {title:'Listen',items:[{prompt:'Listen first',answer:['Example']}]},
  {title:'Explicit and implicit information',items:[{prompt:'Identify the detail',answer:['Example']}]},
  {title:'Connections',items:[{prompt:'Explain',answer:['Example'],model:'Model response'}]}
 ]
}};
const second={attempt_id:'086302b9-a3ff-4560-9833-67c23b99ddfd',nickname:'Learner B',submitted_at:1,scores:{correctTest:1,totalTest:1}};
let results=[first,second];
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:740}});
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());
  if(url.origin!==origin)return route.abort();
  const json=(body)=>route.fulfill({json:body});
  if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:`<!doctype html><main></main><script type="module">
   import {teacherLesson} from '/teacher-lesson.mjs';
   teacherLesson(document.querySelector('main'),${JSON.stringify(fixture)},${!url.searchParams.has('activities')});
   </script>`});
  if(url.pathname==='/lesson-origin.mjs'){
   const response=await gateway.fetch(new Request(url),{LESSON_SHELL_ORIGIN:origin,LESSON_STUDIO_ORIGIN:studio});
   return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:await response.text()});
  }
  if(['/teacher-lesson.mjs','/library-client.mjs','/answer-review.mjs'].includes(url.pathname)){
   const body=await readFile(new URL('../staging'+url.pathname,import.meta.url),'utf8');
   return route.fulfill({contentType:'text/javascript',body});
  }
  if(url.pathname==='/library/context')return json({csrf:'x'.repeat(43)});
  if(url.pathname!==resultPath)return route.abort();
  if(req.method()==='GET')return json({results,next_offset:null});
  assert.equal(req.headers()['x-library-csrf'],'x'.repeat(43));
  const input=req.postDataJSON();
  if(req.method()==='PATCH'){
   assert.equal(input.attempt_id,first.attempt_id);
   assert.equal(input.question,3);
   first.scores.manualMarks??={};
   if(input.mark===null)delete first.scores.manualMarks[3];else first.scores.manualMarks[3]=input.mark;
   return json({question:3,mark:input.mark});
  }
  assert.equal(req.method(),'DELETE');
  const before=results.length;
  results=results.filter(row=>!input.all&&row.attempt_id!==input.attempt_id);
  return json({deleted:before-results.length});
 });
 await page.goto(origin);
 const mark=page.getByLabel('Question 3 · Explain');
 const preparation=page.locator('details').filter({has:page.getByRole('heading',{name:'Preparation'})});
 const testResults=page.locator('details').filter({has:page.getByRole('heading',{name:'Test Results'})});
 await testResults.locator('summary').waitFor();
 assert.equal(await preparation.getAttribute('open'),null);
 assert.equal(await testResults.getAttribute('open'),null);
 assert.equal(await testResults.getByLabel('Question 3 · Explain').count(),1);
 assert.equal(await mark.isVisible(),false);
 await preparation.locator('summary').click();
 await page.getByText('Listen first',{exact:true}).waitFor();
 await testResults.locator('summary').click();
 assert.deepEqual(await testResults.locator('ol').evaluateAll(lists=>lists.map(list=>list.start)),[1,2]);
 await page.locator('.review-incorrect').filter({hasText:'Written responses · Unmarked'}).waitFor();
 await page.getByText('Combined test score · Pending',{exact:true}).waitFor();
 await mark.selectOption('1');
 await page.getByRole('status').filter({hasText:'Mark saved.'}).waitFor();
 assert.equal(first.scores.manualMarks[3],1);
 await mark.waitFor();
 await page.reload();
 await testResults.locator('summary').click();
 await mark.waitFor();
 assert.equal(await mark.inputValue(),'1');
 await page.getByText('Written responses · 1 / 1',{exact:true}).waitFor();
 await page.getByText('Combined test score · 2 / 3',{exact:true}).waitFor();
 const chooser=page.getByLabel('Choose a student');
 await chooser.selectOption('1');
 assert.equal(await mark.count(),0);
 await chooser.selectOption('0');
 await testResults.locator('summary').click();
 await mark.selectOption('');
 await page.getByRole('status').filter({hasText:'Mark saved.'}).waitFor();
 assert.equal(first.scores.manualMarks[3],undefined);
 page.once('dialog',dialog=>void dialog.dismiss());
 await page.getByRole('button',{name:'Delete this result'}).click();
 assert.equal(results.length,2);
 page.once('dialog',dialog=>void dialog.accept());
 await page.getByRole('button',{name:'Delete this result'}).click();
 await chooser.getByRole('option',{name:/Learner A/}).waitFor({state:'detached'});
 assert.equal(results.length,1);
 page.once('dialog',dialog=>void dialog.accept());
 await page.getByRole('button',{name:'Delete all results'}).click();
 await page.getByText('No student results yet.',{exact:false}).waitFor();
 assert.equal(results.length,0);
 await page.goto(origin+'/?activities');
 const studentLink=page.getByRole('link',{name:'Test',exact:true});
 assert.equal(await studentLink.getAttribute('href'),studio+'/student/?activity=test'+snapshot);
 assert.deepEqual(errors,[]);
 const savePage=await browser.newPage();
 const nonce='086302b9-a3ff-4560-9833-67c23b99ddfc';
 let saves=0;
 await savePage.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.origin===studio&&url.pathname==='/')return route.fulfill({contentType:'text/html',body:'Editor return'});
  if(url.origin!==origin)return route.abort();
  if(url.pathname==='/platform/staging/save-lesson'){
   return route.fulfill({contentType:'text/html',body:'<p>Saving your lesson…</p><script type="module" src="./save-lesson.mjs"></script>'});
  }
  if(url.pathname==='/platform/staging/lesson-origin.mjs'){
   const response=await gateway.fetch(new Request(url),{LESSON_SHELL_ORIGIN:origin,LESSON_STUDIO_ORIGIN:studio});
   return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:await response.text()});
  }
  if(['/platform/staging/save-lesson.mjs','/platform/staging/library-client.mjs'].includes(url.pathname)){
   return route.fulfill({contentType:'text/javascript',body:await readFile(new URL('../staging/'+url.pathname.split('/').pop(),import.meta.url),'utf8')});
  }
  if(url.pathname==='/library/context')return route.fulfill({json:{csrf:'x'.repeat(43)}});
  if(url.pathname==='/library/sets'&&request.method()==='POST'){
   saves++;
   assert.equal(request.headers()['idempotency-key'],nonce);
   assert.equal(request.postDataJSON().payload.snapshot,snapshot);
   return route.fulfill({json:{set_id:set,share_id:set,revision:1}});
  }
  return route.abort();
 });
 const saveParams=new URLSearchParams({nonce,key:nonce,title:fixture.title,snapshot});
 await savePage.goto(origin+'/platform/staging/save-lesson#'+saveParams,{referer:studio+'/'});
 await savePage.waitForURL(url=>url.origin===studio&&url.hash.startsWith('#lessonSave='));
 const saved=new URLSearchParams(new URL(savePage.url()).hash.slice(1));
 assert.equal(saved.get('set'),set);
 assert.equal(saved.get('lessonSave'),nonce);
 assert.equal(saves,1);
 await savePage.close();
 console.log('Teacher results browser regression passed');
}finally{
 await browser.close();
}
