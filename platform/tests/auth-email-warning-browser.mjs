import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';

const files = {
  '/window.mjs':'../staging/custom-login/window.mjs',
  '/register.mjs':'../staging/custom-login/register.mjs',
  '/window.css':'../staging/custom-login/window.css',
};
let requests=[];
const server=createServer(async(req,res)=>{
  requests.push([req.method,req.url]);
  if(files[req.url]){
    res.setHeader('Content-Type',req.url.endsWith('.css')?'text/css':'text/javascript');
    res.end(await readFile(new URL(files[req.url],import.meta.url)));return;
  }
  if(req.url.startsWith('/auth/')){
    res.statusCode=500;res.end('Unexpected real auth request');return;
  }
  res.setHeader('Content-Type','text/html');
  res.end(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/window.css"><script type="module">
    import {mountCombinedLogin} from '/window.mjs';
    import {mountRegistration} from '/register.mjs';
    const csrf='x'.repeat(43), mock=(stage)=>async(url, options)=>{
      if(url==='/auth/custom/context') return Response.json({csrf});
      if(url==='/auth/register/context') return Response.json({csrf,stage,policy:{enabled:true,minLength:12}});
      throw Error('Unexpected mocked request: '+url);
    };
    window.login=()=>mountCombinedLogin({fetcher:mock('entry')});
    window.verify=()=>mountRegistration({fetcher:mock('verify')});
    window.recover=()=>mountRegistration({fetcher:mock('entry'),initialMode:'recover'});
    window.entry=()=>mountRegistration({fetcher:mock('entry')});
    </script><button onclick="login()">Login fixture</button><button onclick="verify()">Verify fixture</button><button onclick="recover()">Recovery fixture</button><button onclick="entry()">Entry fixture</button>`);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
const notice=/Spam or Junk folder, especially if you use Outlook, Hotmail or Microsoft 365/;
try{
  for(const viewport of [{width:1280,height:800},{width:390,height:740}]){
    const p=await browser.newPage({viewport});
    await p.goto('http://127.0.0.1:'+server.address().port);
    const dialog=p.getByRole('dialog');
    async function open(name,heading){
      await p.getByRole('button',{name}).click();
      await dialog.getByRole('heading',{name:heading,exact:true}).waitFor();
    }
    async function close(){await p.keyboard.press('Escape');await dialog.waitFor({state:'detached'});}
    async function checkNotice(){
      assert.equal(await dialog.getByText(notice).filter({visible:true}).count(),1);
      const bounds=await dialog.boundingBox();
      assert.ok(bounds.x>=0&&bounds.x+bounds.width<=viewport.width+1&&bounds.height<=viewport.height+1);
    }
    await open('Login fixture','Sign in to Boring Teacher');await checkNotice();
    assert.equal(await dialog.getByRole('link',{name:'Forgot password?'}).getAttribute('href'),'/auth/start');
    assert.equal(await dialog.getByRole('button',{name:'Sign in',exact:true}).isEnabled(),true);
    await close();
    await open('Verify fixture','Verify your email');await checkNotice();
    assert.equal(await dialog.getByRole('textbox',{name:'Verification code'}).isVisible(),true);
    assert.equal(await dialog.getByRole('button',{name:'Resend code'}).isEnabled(),true);
    await close();
    await open('Recovery fixture','Continue email verification');await checkNotice();
    assert.equal(await dialog.getByRole('button',{name:'Continue verification',exact:true}).isEnabled(),true);
    await close();
    await open('Entry fixture','Create your Boring Teacher account');
    assert.equal(await dialog.getByText(notice).filter({visible:true}).count(),0);
    await close();await p.close();
    console.log(`PASS ${viewport.width}x${viewport.height}: warning visibility, dialog bounds, reset route, verification and recovery controls, registration entry unchanged`);
  }
  assert.deepEqual(requests.filter(([method,url])=>url.startsWith('/auth/')||method==='POST'),[]);
  console.log('PASS no real authentication, email, password reset or POST requests');
}finally{await browser.close();server.close();}
