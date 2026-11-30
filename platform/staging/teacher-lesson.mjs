import {lessonOrigin} from './lesson-origin.mjs';
import {createLibraryClient} from './library-client.mjs';
import {appendReview,appendScores} from './answer-review.mjs';
const node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
export function teacherLesson(root,record,openResults=false){
 const snapshot=record.payload.snapshot;
 const bytes=Uint8Array.from(atob(snapshot.slice(4).replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
 const lesson=JSON.parse(new TextDecoder().decode(bytes));
 const box=node('section');box.className='student-panel bt-teacher-lesson';
 const header=node('div');header.className='bt-lesson-header';
 const button=node('button','See student results');button.type='button';button.className='bt-see-results';button.setAttribute('aria-expanded','false');
 header.append(node('h2',record.title),button);box.append(header);
 const panel=node('section');panel.hidden=true;panel.setAttribute('aria-label','Student results');box.append(panel);
 const body=node('div');box.append(body);
 const nav=node('div');nav.className='bt-lesson-activities';
 for(const [name,activity] of [['Vocabulary','vocab'],['Listen','listen'],['Fill the blanks','gap'],['Test','test']]){
  if(activity==='listen'&&lesson.assessmentMode==='reading')continue;
  const url=new URL('/student/',lessonOrigin);
  url.hash=snapshot;url.searchParams.set('activity',activity);
  const link=node('a',name);link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';nav.append(link);
 }
 const passage=node('p',lesson.text);passage.className='bt-lesson-text';
 body.append(nav,passage);root.replaceChildren(box);
 let generation=0,mutating=false;
 const client=createLibraryClient();
 const status=node('p');status.setAttribute('role','status');
 const bulk=node('button','Delete all results');bulk.type='button';
 bulk.onclick=()=>removeResult();
 const select=node('select'),review=node('article'),rows=[];
 review.className='lesson-attempt-review';
 const chooser=node('label','Choose a student');chooser.append(select);
 const renderResult=(testOpen=false)=>{
  const row=rows[Number(select.value)];if(!row)return;
  const s=row.scores,lang=lesson.settings?.instruction||'en';
  review.replaceChildren();
  const testSections=Number.isInteger(s.totalTest)?s.sections?.length||1:0;
  const testGroups=testSections?s.review?.slice(-testSections)||[]:[];
  const titles={en:['Practice results','Fill the blanks','Test'],es:['Resultados de práctica','Completa los espacios','Prueba'],de:['Übungsergebnisse','Lückentext','Test'],fr:['Résultats','Texte à trous','Test'],it:['Risultati','Completa gli spazi','Test'],da:['Resultater','Udfyld hullerne','Test'],nb:['Resultater','Fyll inn','Test'],sv:['Resultat','Fyll i luckorna','Test']};
  const [results,gap,test]=titles[lang]||titles.en;
  const scoreBox=node('section');scoreBox.className='lesson-score-box';review.append(scoreBox);
  appendScores(scoreBox,s,{results,gap,test,sectionName:(_,i)=>testGroups[i]?.title||'Section '+(i+1)});
  if(s.writtenFeedback?.length&&Number.isInteger(s.correctTest)&&Number.isInteger(s.totalTest)){
   const writtenMarks=s.writtenFeedback.map(item=>s.manualMarks?.[item.number]);
   const marked=writtenMarks.filter(mark=>mark===0||mark===1);
   const awarded=marked.reduce((sum,mark)=>sum+mark,0);
   const pending=writtenMarks.length-marked.length;
   const total=node('p','Combined test score · '+(s.correctTest+awarded)+' / '+(s.totalTest+writtenMarks.length)+
    (pending?' · '+pending+' awaiting marking':''));
   total.className='result-score';scoreBox.append(total);
  }
  const preparation=s.review?.slice(0,s.review.length-testSections)||[];
  const testDetails=node('details');
  testDetails.open=testOpen;
  for(const [details,title,groups,numbered] of [[node('details'),'Preparation',preparation,false],[testDetails,'Test Results',testGroups,true]]){
    if(!groups.length&&!(numbered&&s.writtenFeedback?.length))continue;
    details.className='lesson-review-details';
    const summary=node('summary');summary.append(node('h3',title));details.append(summary);
    appendReview(details,groups,lang,numbered?groups.length:0);
    review.append(details);
  }
  if(!s.review){
   review.append(node('p','This earlier attempt was saved before full answer reviews were available.'));
   for(const item of s.writtenFeedback||[])testDetails.append(node('p',item.prompt),node('p',item.answer),node('p',item.model));
  }
  if(s.writtenFeedback?.length){
   const marks=node('fieldset');marks.append(node('legend','Written responses · teacher marks'));
   for(const item of s.writtenFeedback){
    const label=node('label','Question '+item.number+' · '+item.prompt);
    const control=node('select');
    for(const [value,text] of [['','Unmarked'],['0','0 / 1'],['1','1 / 1']]){
     const option=node('option',text);option.value=value;control.append(option);
    }
    const previous=String(s.manualMarks?.[item.number]??'');
    control.value=previous;
    control.onchange=async()=>{
     if(mutating){control.value=previous;return;}
     const mark=control.value===''?null:Number(control.value);
     const ok=await mutate(()=>client.markResult(record.set_id,row.attempt_id,item.number,mark),'Mark saved.');
     if(ok){s.manualMarks??={};if(mark===null)delete s.manualMarks[item.number];else s.manualMarks[item.number]=mark;}
     if(select.value===String(rows.indexOf(row)))renderResult(testDetails.open);
    };
    label.append(control);marks.append(label);
   }
   testDetails.append(marks);
  }
  const remove=node('button','Delete this result');remove.type='button';remove.onclick=()=>removeResult(row);review.append(remove);
 };
 select.onchange=()=>renderResult();
 async function mutate(action,message){
  if(mutating)return false;
  mutating=true;const version=generation;
  select.disabled=bulk.disabled=true;
  review.querySelectorAll('select,button').forEach(element=>element.disabled=true);
  try{
   await action();
   if(version===generation)status.textContent=message;
   return true;
  }catch{
   if(version===generation)status.textContent='The change could not be saved. Refresh the results and try again.';
   return false;
  }finally{
   mutating=false;select.disabled=bulk.disabled=false;
   review.querySelectorAll('select,button').forEach(element=>element.disabled=false);
  }
 }
 async function removeResult(row){
  if(mutating||!confirm(row?'Delete this student result?':'Delete every student result for this lesson?'))return;
  const version=++generation;
  const ok=await mutate(()=>client.deleteResults(record.set_id,row?.attempt_id),row?'Result deleted.':'Results deleted.');
  if(ok&&version===generation)await results(0,version);
 }
 async function results(offset,version){
  const more=panel.querySelector('[data-more-results]');if(more)more.disabled=true;
  try{
   const res=await fetch('/library/sets/'+record.set_id+'/results?offset='+offset,{credentials:'same-origin',cache:'no-store',redirect:'error'});
   if(!res.ok)throw Error();
   const data=await res.json();
   if(version!==generation)return;
   if(!offset){rows.length=0;select.replaceChildren();review.replaceChildren();panel.replaceChildren(node('h3','Student results'),status);}
   more?.remove();
   if(!data.results.length&&!offset){panel.append(node('p','No student results yet. Completed tests from the shared Full lesson link will appear here.'));return;}
   for(const row of data.results){
    const option=node('option',row.nickname+' · '+new Date(row.submitted_at).toLocaleString());option.value=String(rows.length);
    rows.push(row);select.append(option);
   }
   if(!offset){panel.append(chooser,bulk,review);select.selectedIndex=0;select.onchange();}
   if(data.next_offset!==null){const next=node('button','Show more results');next.dataset.moreResults='';next.onclick=()=>results(data.next_offset,version);panel.append(next);}
  }catch{
   if(version!==generation)return;
   if(!offset)panel.replaceChildren();
   more?.remove();
   const retry=node('button','Retry loading results');retry.onclick=()=>results(offset,version);panel.append(retry);
  }
 }
 button.onclick=()=>{
  status.textContent='';panel.hidden=!panel.hidden;body.hidden=!panel.hidden;generation++;
  button.textContent=panel.hidden?'See student results':'Back to lesson';button.setAttribute('aria-expanded',String(!panel.hidden));
  if(!panel.hidden){panel.replaceChildren(node('p','Loading student results…'));void results(0,generation);}
 };
 if(openResults){
  button.textContent='Open lesson';
  button.onclick=()=>{location.hash='private-set='+record.set_id;};
  button.removeAttribute('aria-expanded');
  generation++;panel.hidden=false;body.hidden=true;
  panel.append(node('p','Loading student results…'));void results(0,generation);
 }
}
