import test from 'node:test';
import assert from 'node:assert/strict';
import {lessonVocabularyId,lessonVocabulary,legacyLessonVocabulary,selectionFor,shuffledVocabulary,practiceError} from '../staging/vocabulary-practice.mjs';
const pairs=[['coach','entrenador'],['team','equipo'],['bus','autobús'],['bike','bicicleta'],['players','jugadores'],['respect','respeto']];
const set={family:'vocabulary',schemaVersion:1,title:'Sport',promptLanguage:'en-US',language:'es-ES',pairs};
const hash='#lesson-vocab=12345678-1234-4234-8234-123456789abc';
const encode=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
const lesson={v:2,title:'Sport',settings:{lang:'es',instruction:'en'},pairs:pairs.map(([meaning,target])=>({meaning,target}))};
test('short route resolves published vocabulary via immutable shared id; Unicode and direction retained',()=>{
 assert.equal(lessonVocabularyId(hash),hash.slice(14));
 assert.equal(lessonVocabularyId('#lesson-vocab=bad'),null);
 assert.deepEqual(lessonVocabulary({family:'lesson',snapshot:'#v2.'+encode(lesson)}),set);
 assert.throws(()=>lessonVocabulary({family:'vocabulary',snapshot:'#v2.'+encode(lesson)}));
 assert.throws(()=>lessonVocabulary({family:'lesson',snapshot:'#v2.'+encode({...lesson,pairs:[]})}));
});
test('legacy long link still validates',()=>{
 assert.deepEqual(legacyLessonVocabulary('#lesson-words='+encode(set)),set);
 assert.throws(()=>legacyLessonVocabulary('#lesson-words=bad'));
});
test('selection starts checked, persists within the tab, isolates sets and resets after vocabulary revision',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
 const a=selectionFor(set,hash,storage);assert.equal(a.selected.filter(Boolean).length,6);
 a.set(0,false);assert.equal(a.subset().pairs.length,5);
 assert.equal(selectionFor(set,hash,storage).selected[0],false);
 assert.equal(selectionFor(set,hash+'2',storage).selected[0],true);
 assert.equal(selectionFor({...set,pairs:pairs.concat([['new','nuevo']])},hash,storage).selected[0],true);
 a.all(false);assert.equal(a.subset().pairs.length,0);a.all(true);assert.deepEqual(a.subset().pairs,pairs);
 assert.equal(set.pairs.length,6);
});
test('shuffle preserves every pair and leaves preview immutable',()=>{
 const copy=shuffledVocabulary(set,()=>0);assert.notDeepEqual(copy.pairs,pairs);
 assert.deepEqual(copy.pairs.toSorted(),pairs.toSorted());assert.deepEqual(set.pairs,pairs);
});

test('enforce central minimum and Eater distinct target minimum without changing other games',()=>{const repeated={...set,pairs:[['a','x'],['b','x'],['c','y'],['d','y'],['e','z']]};assert.match(practiceError(repeated,'vocabulary-eater'),/4 distinct/);assert.equal(practiceError(repeated,'vocabulary-snake'),'');assert.match(practiceError({...set,pairs:[]},'vocabulary-match'),/5 words/);});
