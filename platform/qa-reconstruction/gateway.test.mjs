import test from 'node:test';
import assert from 'node:assert/strict';
import gateway from './gateway.mjs';
const shell='https://bt-qa-20261221-shell.pages.dev',studio='https://qa-20261221.bt-lesson-lab-rehearsal-studio.pages.dev';
const id='668f7475-8c19-45ed-b273-8b3a820c1e05', digest='a'.repeat(64),short='p0123456789abcdef';
const same={'Sec-Fetch-Site':'same-origin',Origin:shell};
function rig({signed=false,plan='free',broken=false}={}){
 const calls=[];
 const entry=(kind,fn)=>({async fetch(input){const req=typeof input==='string'?new Request(input):input;calls.push({kind,req});return fn(req);}});
 const env={LESSON_SHELL_ORIGIN:shell,LESSON_STUDIO_ORIGIN:studio,
 QA_AUTH_SERVICE:entry('qa',r=>{if(broken)throw Error();const path=new URL(r.url).pathname;
 if(path.startsWith('/auth/register/'))return new Response('Unavailable',{status:503});
 if(path==='/auth/custom/context'){const h=new Headers({'Content-Type':'application/json'});h.append('Set-Cookie','a=1; HttpOnly; Secure');h.append('Set-Cookie','b=2; HttpOnly; Secure');return new Response('{}',{headers:h});}
 if(path==='/auth/start'||path==='/auth/callback')return new Response(null,{status:302,headers:{Location: shell+'/'}});
 if(path==='/auth/logout')return new Response(null,{status:204,headers:{'Set-Cookie':'be_session=; Max-Age=0; Secure; HttpOnly; SameSite=Lax'}});
 if(path==='/auth/custom/password')return Response.json({error:'synthetic rejected'},{status:401});
 if(!signed)return new Response(null,{status:401});
 return Response.json(path==='/me'?{account_id:id}:path==='/library/context'?{plan}:{ok:true});
 }),
 ACCOUNTS_SERVICE:entry('public',r=>new URL(r.url).hostname==='lesson-audio.internal'?Response.json({account_id:id}):Response.json({ok:true},{headers:{'Set-Cookie':'test=private','X-Internal':'private'}})),
 LESSON_AUTHOR:entry('author',r=>new Response('audio/test',{status:r.headers.has('Range')?206:200})),
 ASSETS:entry('asset',()=>new Response('static'))};
 const req=(path,init={},origin=shell)=>gateway.fetch(new Request(origin+path,init),env);
 return {env,calls,req};
}
for(const path of ['/me','/auth/custom/context','/auth/start','/auth/callback?code=fixture&state=fixture','/profile','/library/context','/library/folders','/library/sets','/library/sets/'+id,'/library/sets/'+id+'/results','/auth/register/context']){
 test('QA only: '+path,async()=>{const r=rig();const res=await r.req(path,{headers:same});assert.equal(r.calls.length,1);assert.equal(r.calls[0].kind,'qa');assert.equal(res.headers.get('Cache-Control'),'no-store');});
}
for(const path of ['/auth/custom/password','/auth/logout','/auth/register/create','/auth/register/verify','/auth/register/resend','/auth/register/recover','/library/sets/'+id+'/share','/library/sets/'+id+'/cohort','/library/sets/'+id+'/duplicate','/library/standalone','/profile']){
 test('write requires same origin and reaches QA only: '+path,async()=>{const r=rig({signed:true});assert.equal((await r.req(path,{method:'POST',headers:{Origin:'https://else.invalid','Sec-Fetch-Site':'cross-site'},body:'{}'})).status,403);assert.equal(r.calls.length,0);await r.req(path,{method:'POST',headers:{...same,Cookie:'be_session=synthetic','X-Library-CSRF':'fixture'},body:'{}'});assert.equal(r.calls.length,1);assert.equal(r.calls[0].kind,'qa');assert.equal(r.calls[0].req.headers.get('Cookie'),'be_session=synthetic');});
}
test('native flow preserves separate secure cookies; registration disabled; guest library denied',async()=>{const r=rig();assert.equal((await r.req('/auth/custom/context')).headers.getSetCookie().length,2);assert.equal((await r.req('/auth/register/context')).status,503);assert.equal((await r.req('/me')).status,401);assert.equal((await r.req('/library/sets',{headers:same})).status,401);assert.ok(r.calls.every(x=>x.kind==='qa'));});
test('no fallback to maintenance credentials when QA is missing or fails',async()=>{for(const r of [rig({broken:true}),rig()]){if(!r.env.QA_AUTH_SERVICE)throw Error();if(r.calls.length===0&&r.env.QA_AUTH_SERVICE&&r!==undefined){const missing={...r.env,QA_AUTH_SERVICE:undefined};assert.equal((await gateway.fetch(new Request(shell+'/me'),missing)).status,503);}assert.ok(r.calls.every(x=>x.kind!=='public'));}const r=rig({broken:true});assert.equal((await r.req('/me')).status,503);assert.deepEqual(r.calls.map(x=>x.kind),['qa']);});
for(const p of ['/billing/context','/billing/status','/billing/checkout','/billing/webhooks/mollie','/billing/silver/checkout']){
 test('billing disabled: '+p,async()=>{const r=rig({signed:true,plan:'ai_premium'});const res=await r.req(p,{method:p.endsWith('context')||p.endsWith('status')?'GET':'POST',headers:same});assert.equal(res.status,503);assert.equal(r.calls.length,0);});
}
test('billing static pages use fixed asset paths only',async()=>{const r=rig();assert.equal((await r.req('/billing/test')).status,200);assert.equal((await r.req('/billing/test.mjs')).status,200);assert.deepEqual(r.calls.map(x=>[x.kind,new URL(x.req.url).pathname]),[['asset','/billing-test'],['asset','/billing-test.mjs']]);});
for(const path of ['/shared-sets/'+id,'/shared-sets/'+short,'/shared-sets/'+id+'/attempt/start','/shared-sets/'+id+'/attempt']){
 test('public shares and attempts strip browser credentials: '+path,async()=>{const r=rig();const res=await r.req(path,{method:path.includes('/attempt')?'POST':'GET',headers:{Cookie:'synthetic',Authorization:'Bearer synthetic','X-Lesson-Account':'forged'}});assert.equal(res.status,200);assert.equal(r.calls[0].kind,'public');assert.equal(r.calls[0].req.headers.get('Cookie'),null);assert.equal(r.calls[0].req.headers.get('Authorization'),null);assert.equal(r.calls[0].req.headers.get('X-Lesson-Account'),null);assert.equal(res.headers.get('Set-Cookie'),null);});
}
test('audio authorization, range and owner projection remain service-bound',async()=>{const r=rig();const res=await r.req('/lesson-audio/'+id+'/'+digest,{headers:{Range:'bytes=0-9','X-Lesson-Account':'forged'}});assert.equal(res.status,206);assert.deepEqual(r.calls.map(x=>x.kind),['public','author']);assert.equal(r.calls[1].req.headers.get('X-Lesson-Account'),id);assert.equal(r.calls[1].req.headers.get('Range'),'bytes=0-9');});
for(const [signed,plan,expected] of [[false,'free',401],[true,'free',403],[true,'premium',200],[true,'ai_premium',200],[true,'unknown',403]]){
 test('authoring entitlement '+signed+' '+plan,async()=>{const r=rig({signed,plan});const res=await r.req('/lesson-author/draft',{method:'POST',headers:{...same,Cookie:'be_session=synthetic','X-Lesson-Account':'forged'},body:'{}'});assert.equal(res.status,expected);assert.deepEqual(r.calls.map(x=>x.kind),expected===200?['qa','qa','author']:['qa','qa']);if(expected===200){assert.equal(r.calls[2].req.headers.get('X-Lesson-Account'),id);assert.equal(r.calls[2].req.headers.get('Cookie'),null);}});
}
test('manual upload and read routes preserve QA ownership checks',async()=>{const r=rig({signed:true});assert.equal((await r.req('/lesson-author/upload-audio',{method:'POST',headers:same,body:'test'})).status,200);assert.equal((await r.req('/lesson-author/uploaded-audio/'+digest,{headers:same})).status,200);assert.deepEqual(r.calls.map(x=>x.kind),['qa','qa','author','qa','qa','author']);});
test('lesson origin exact and no broad fallback',async()=>{const r=rig();for(const path of ['/lesson-origin.mjs','/platform/staging/lesson-origin.mjs']){const res=await r.req(path);assert.equal(await res.text(),'export const lessonOrigin='+JSON.stringify(studio)+';\n');}assert.equal(r.calls.length,0);assert.equal((await r.req('/me',{},'https://else.invalid')).status,404);assert.equal((await gateway.fetch(new Request(shell+'/me'),{...r.env,LESSON_SHELL_ORIGIN:'https://else.invalid'})).status,503);assert.equal(r.calls.length,0);});
test('reject unknown or malformed protected routes before binding calls',async()=>{const r=rig();for(const path of ['/auth/unknown','/library/admin','/shared-sets/foo','/lesson-audio/invalid','/lesson-author/admin'])assert.equal((await r.req(path,{headers:same})).status,404);assert.equal(r.calls.length,0);});
test('registration restart clears only narrowly scoped flow cookie, never invokes provider',async()=>{const r=rig();assert.equal((await r.req('/auth/register/restart',{method:'POST',headers:same})).status,403);const res=await r.req('/auth/register/restart',{method:'POST',headers:{...same,'X-Registration-Action':'restart'}});assert.equal(res.status,204);assert.match(res.headers.get('Set-Cookie'),/Path=\/auth\/register; Max-Age=0; HttpOnly; Secure; SameSite=Strict/);assert.equal(r.calls.length,0);});
test('static fallback remains isolated from bindings',async()=>{const r=rig();assert.equal(await (await r.req('/')).text(),'static');assert.deepEqual(r.calls.map(x=>x.kind),['asset']);});
