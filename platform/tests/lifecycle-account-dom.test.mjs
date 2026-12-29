import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../staging/plans.mjs',import.meta.url),'utf8').replace(/^import .*;\n/gm,'');
const ref='11111111-1111-4111-8111-111111111111',until=Date.UTC(2027,11,29,12);
function fixture(path='/account'){
 class Element{
  constructor(tag='div'){this.tag=tag;this.children=[];this.handlers={};this.attributes={};this.dataset={};this.textContent='';}
  append(...items){for(const i of items){i.parent=this;this.children.push(i);}}
  replaceChildren(...items){this.children=[];this.append(...items);}
  addEventListener(name,fn){this.handlers[name]=fn;}
  setAttribute(name,val){this.attributes[name]=val;}
  showModal(){this.open=true;}
  close(){this.open=false;this.handlers.close?.();}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(i=>i!==this);}
 }
 const ids={};for(const id of ['cards','monthly','yearly','prices','overview','profile','details','plans-status']){ids[id]=new Element();ids[id].id=id;}
 const all=e=>[e,...e.children.flatMap(all)],get=id=>ids[id]||Object.values(ids).flatMap(all).find(e=>e.id===id);
 let silver={offer:'golden-yearly',subscriptionOffer:'silver-yearly',subscriptionRef:ref,state:'active',renewable:true,until,graceUntil:null},plan='ai_premium';
 const calls=[];
 const scope=vm.createContext({document:{getElementById:get,createElement:tag=>new Element(tag),querySelector:()=>null},location:{pathname:path,search:'?interval=yearly'},URLSearchParams,URL,Date,Intl,JSON,Number,console,window:{addEventListener(){}},history:{replaceState(){}},sessionStorage:{getItem(){},removeItem(){}},authenticate(){},mountProfile(){},fetch:async(url,opts)=>{
  if(url==='/library/context')return Response.json({plan,month:'2026-12',saved_count:0,limit_kind:'monthly_creation',limit:plan==='premium'?50:null,monthly_created:0,ai_lesson_limit:plan==='premium'?5:12,ai_lessons_used:0});
  if(url==='/billing/context')return Response.json({mode:'test',csrf:'x'.repeat(43),silver});
  if(url==='/billing/silver/cancel'){calls.push(JSON.parse(opts.body));silver={...silver,state:'canceled',renewable:false,graceUntil:null};return Response.json(silver);}
  throw Error('unexpected fetch '+url);
 }});
 vm.runInContext(source,scope);
 return{ids,all,get,calls,refresh:()=>vm.runInContext('refresh()',scope),set:(s,p)=>{silver={...silver,...s};if(p)plan=p;},click:(el)=>el.handlers.click()};
}
const text=(f,id)=>f.all(f.get(id)).map(e=>e.textContent).join('\n');
const button=(f,id,label)=>f.all(f.get(id)).find(e=>e.tag==='button'&&e.textContent===label);
test('Actual plans module renders effective Golden and explicitly targets Silver cancellation; keep and cancel actions',async()=>{
 const f=fixture();await f.refresh();assert.match(text(f,'details'),/Golden plan/);assert.match(text(f,'details'),/Silver yearly subscription status · active/);assert.match(text(f,'details'),/12 AI lessons/);
 f.click(button(f,'details','Cancel Silver yearly renewal'));assert.match(text(f,'renewal-dialog'),/Cancel Silver yearly renewal\?/);assert.match(text(f,'renewal-dialog'),/Only Silver yearly automatic renewal will stop/);
 f.click(button(f,'renewal-dialog','Keep renewal on'));assert.equal(f.get('renewal-dialog'),undefined);assert.equal(f.calls.length,0);
 f.click(button(f,'details','Cancel Silver yearly renewal'));f.click(button(f,'renewal-dialog','Cancel renewal'));await new Promise(r=>setImmediate(r));
 assert.deepEqual(f.calls,[{subscriptionRef:ref}]);assert.match(text(f,'details'),/Golden plan/);assert.match(text(f,'details'),/Silver yearly automatic renewal canceled/);
});
test('Grace display makes explicit that it is not paid access and that cancellation ends grace',async()=>{
 const f=fixture();f.set({offer:'silver-yearly',graceUntil:until},'premium');await f.refresh();
 assert.match(text(f,'details'),/Silver yearly renewal grace through/);assert.match(text(f,'details'),/5 AI lessons/);
 f.click(button(f,'details','Cancel Silver yearly renewal'));assert.match(text(f,'renewal-dialog'),/Canceling ends renewal grace/);
});
test('Yearly/monthly pricing and allowances remain unchanged; completed terminal state allows resubscription',async()=>{
 const f=fixture('/pricing');f.set({offer:'silver-yearly',state:'completed',renewable:false,until:null},'premium');await f.refresh();
 assert.match(text(f,'cards'),/€45/);assert.match(text(f,'cards'),/€90/);assert.match(text(f,'cards'),/Subscribe · €45\/year/);
 f.click(f.ids.monthly);assert.match(text(f,'cards'),/€5/);assert.match(text(f,'cards'),/€10/);assert.match(text(f,'cards'),/5 AI lessons per month/);assert.match(text(f,'cards'),/12 AI lessons per month/);
});
