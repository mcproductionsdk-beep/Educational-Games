import {execFileSync} from 'node:child_process';
import {readFile,writeFile,mkdir,rm} from 'node:fs/promises';
const root=new URL('../',import.meta.url),out=new URL('../dist-staging/',import.meta.url);
const engine=JSON.parse(await readFile(new URL('./staging/engine-lock.json',import.meta.url),'utf8'));
if(engine.environment!=='staging'||engine.url!=='https://74b043f5.bt-vocabulary-snake-preview.pages.dev/snake-game.html'||engine.buildId!=='c227e93c9d73af637419e747f0e0a67e9e097815')throw new Error('Unapproved staging engine lock.');
const eater=JSON.parse(await readFile(new URL('./staging/eater-lock.json',import.meta.url),'utf8'));
if(!/^https:\/\/[a-f0-9]+\.bt-sentence-eater-preview\.pages\.dev\/$/.test(eater.url)||!/^[a-f0-9]{64}$/.test(eater.buildId))throw new Error('Invalid Sentence Eater engine lock.');
const warehouse=JSON.parse(await readFile(new URL('./staging/warehouse-lock.json',import.meta.url),'utf8'));
if(!/^https:\/\/[a-f0-9]+\.bt-sentence-warehouse-preview\.pages\.dev\/$/.test(warehouse.url)||!/^[a-f0-9]{64}$/.test(warehouse.buildId))throw new Error('Invalid Sentence Warehouse engine lock.');
const invaders=JSON.parse(await readFile(new URL('./staging/invaders-lock.json',import.meta.url),'utf8'));
if(!/^https:\/\/[a-f0-9]+\.bt-sentence-invaders-preview\.pages\.dev\/$/.test(invaders.url)||!/^[a-f0-9]{64}$/.test(invaders.buildId))throw new Error('Invalid Sentence Invaders engine lock.');
const cat=JSON.parse(await readFile(new URL('./staging/cat-lock.json',import.meta.url),'utf8'));
if(!/^https:\/\/[a-f0-9]+\.bt-sentence-cat-preview\.pages\.dev\/$/.test(cat.url)||!/^[a-f0-9]{64}$/.test(cat.buildId))throw new Error('Invalid Sentence Cat engine lock.');
const files=['platform/staging/workspace-preview/pixel.css','platform/staging/workspace-preview/index.html','platform/staging/workspace-preview/preview.css','platform/staging/workspace-preview/preview.mjs','platform/staging/page-navigation.mjs','platform/staging/plans.mjs','platform/staging/plans.css','platform/staging/answer-review.mjs','platform/staging/teacher-lesson.mjs','platform/staging/vocabulary-practice.mjs','platform/staging/lesson-origin.mjs','platform/staging/save-lesson.html','platform/staging/save-lesson.mjs','platform/staging/library-tree.mjs','platform/staging/library-client.mjs','platform/staging/library-window.mjs','platform/staging/library.css','platform/staging/custom-login/profile.mjs','platform/staging/custom-login/register.mjs','platform/staging/assets/press-start-2p.ttf','platform/staging/assets/OFL.txt','platform/staging/custom-login/window.mjs','platform/staging/custom-login/window.css','platform/staging/assets/boring-teacher-logo.webp','platform/config.mjs','platform/content.mjs','platform/runtime.mjs','platform/editor.mjs','platform/voice.mjs','platform/session-client.mjs','platform/shell.mjs','platform/shell.css','platform/staging/accounts.mjs','platform/staging/app.mjs','platform/staging/app.css','platform/staging/engine-lock.json','platform/staging/cat-lock.json','platform/staging/eater-lock.json','platform/staging/warehouse-lock.json','platform/staging/invaders-lock.json','platform/staging/sentence.mjs'];
for(const name of files.filter(name=>name.endsWith('.mjs')))execFileSync(process.execPath,['--check',new URL(name,root).pathname]);
await rm(out,{recursive:true,force:true});
for(const name of files){const target=new URL(name,out);await mkdir(new URL('./',target),{recursive:true});await writeFile(target,await readFile(new URL(name,root)));}
const previewPath='platform/staging/workspace-preview/';
const previewHTML=await readFile(new URL(previewPath+'index.html',root),'utf8');
await writeFile(new URL(previewPath+'pixel.html',out),previewHTML.replace('</head>', '<link rel="stylesheet" href="/'+previewPath+'pixel.css"></head>'));
await writeFile(new URL('_worker.js',out),await readFile(new URL('platform/staging/accounts-gateway.mjs',root)));
await writeFile(new URL('lesson-origin.mjs',out),await readFile(new URL('platform/staging/lesson-origin.mjs',root)));
await writeFile(new URL('_routes.json',out),JSON.stringify({version:1,include:['/lesson-origin.mjs','/platform/staging/lesson-origin.mjs','/lesson-author/*','/billing/*','/shared-sets/*','/library','/library/*','/profile','/auth','/auth/*','/me'],exclude:[]}));
await writeFile(new URL('billing-test.html',out),await readFile(new URL('platform/staging/billing-test.html',root)));
await writeFile(new URL('billing-test.mjs',out),await readFile(new URL('platform/staging/billing-test.mjs',root)));
for(const page of ['account','pricing'])await writeFile(new URL(page+'.html',out),await readFile(new URL('platform/staging/plans.html',root)));
await writeFile(new URL('index.html',out),await readFile(new URL('platform/staging/index.html',root)));
await writeFile(new URL('404.html',out),'<!doctype html><html lang="en"><meta charset="utf-8"><title>Not found</title><h1>Staging page not found</h1></html>');
await writeFile(new URL('catalog.json',out),await readFile(new URL('libraries/vocabulary/v2.json',root)));
await writeFile(new URL('sentence-catalog.json',out),await readFile(new URL('sentence-games-release-candidate/grammar-candidate.json',root)));
await writeFile(new URL('version.json',out),JSON.stringify({environment:'staging',sourceCommit:process.env.CF_PAGES_COMMIT_SHA||process.env.GITHUB_SHA||'local-unreleased',engine,cat,eater,warehouse,invaders,configuration:'staging-v1',registry:'snake-v1'},null,2)+'\n');
await writeFile(new URL('_headers',out),`/*
  Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self' https://boringteacher-vocabulary-api-staging.mcproductionsdk.workers.dev https://boringteacher-sentences-api-staging.mcproductionsdk.workers.dev; frame-src https://74b043f5.bt-vocabulary-snake-preview.pages.dev https://f7c28497.bt-vocabulary-racer-preview.pages.dev https://9569a817.bt-vocabulary-jumper-preview.pages.dev https://f80f705c.bt-vocabulary-invaders-preview.pages.dev https://82dc1cac.bt-vocabulary-frog-preview.pages.dev https://b12ef808.bt-vocabulary-match-preview.pages.dev https://d1203cab.bt-vocabulary-eater-preview.pages.dev https://3fa45459.bt-vocabulary-warehouse-preview.pages.dev https://feature-lesson-staging-20261.bt-lessons-staging.pages.dev ${new URL(cat.url).origin} ${new URL(eater.url).origin} ${new URL(warehouse.url).origin} ${new URL(invaders.url).origin}; img-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'
  Referrer-Policy: strict-origin
  X-Content-Type-Options: nosniff
  X-Robots-Tag: noindex
  Cache-Control: no-store
`);
console.log('Built isolated central staging launcher with pinned engine',engine.buildId);




