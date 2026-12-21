import {validateVocabulary} from '../content.mjs';
const shareId=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const locales={en:'en-US',es:'es-ES',de:'de-DE',da:'da-DK',fr:'fr-FR',it:'it-IT'};
export function lessonVocabularyId(hash){
 const id=hash.slice('#lesson-vocab='.length);
 return hash.startsWith('#lesson-vocab=')&&shareId.test(id)?id:null;
}
export function legacyLessonVocabulary(hash){
 if(!/^#lesson-words=[A-Za-z0-9_-]{1,160000}$/.test(hash))throw Error('Invalid vocabulary link.');
 return validateVocabulary(decode(hash.slice('#lesson-words='.length)));
}
function decode(value){
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))));
}
export function lessonVocabulary(raw){
 if(raw?.family!=='lesson'||!/^#v2\.[A-Za-z0-9_-]{1,22000}$/.test(raw.snapshot))throw Error('This lesson vocabulary is unavailable.');
 const lesson=decode(raw.snapshot.slice(4));
 if(lesson.v!==2||!Array.isArray(lesson.pairs))throw Error('Invalid lesson vocabulary.');
 const s=lesson.settings||{};
 return validateVocabulary({family:'vocabulary',schemaVersion:1,title:lesson.title,promptLanguage:locales[s.vocabularyPromptLanguage||s.instruction||'en'],language:locales[s.lang],pairs:lesson.pairs.map(p=>[p?.meaning,p?.target])});
}
export function selectionFor(set,hash,storage,family="word"){
 // Revisions with altered pairs start with all selected; no identity or private data is stored.
 const key='bt.'+family+'-practice:'+hash, signature=JSON.stringify([set.promptLanguage,set.language,set.pairs]);
 const defaults=set.pairs.map(()=>true);
 let selected=defaults;
 try{const prior=JSON.parse(storage.getItem(key));if(prior?.signature===signature&&Array.isArray(prior.selected)&&prior.selected.length===defaults.length&&prior.selected.every(v=>typeof v==='boolean'))selected=prior.selected;}catch{}
 return {get selected(){return [...selected];},set(index,on){if(Number.isInteger(index)&&index>=0&&index<selected.length)selected[index]=!!on;save();},all(on){selected=defaults.map(()=>!!on);save();},subset(){return {...set,pairs:set.pairs.filter((_,i)=>selected[i])};}};
 function save(){try{storage.setItem(key,JSON.stringify({signature,selected}));}catch{}}
}
export function shuffledVocabulary(set,random=Math.random){
 const pairs=set.pairs.map(p=>[...p]);
 for(let i=pairs.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[pairs[i],pairs[j]]=[pairs[j],pairs[i]];}
 return {...set,pairs};
}

export function practiceError(set,gameId){
 if(set.pairs.length<5)return 'Select at least 5 words to play.';
 if(gameId==='vocabulary-eater'&&new Set(set.pairs.map(p=>p[1].trim().toLowerCase())).size<4)return 'Vocabulary Eater requires at least 4 distinct target words.';
 return '';
}
