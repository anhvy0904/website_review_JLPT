import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';

const source = await readFile(new URL('../lib/study.ts', import.meta.url),'utf8');
const compiled = ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
function setup() {
  const store = new Map(); const events=[];const module={exports:{}};
  const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  vm.runInNewContext(compiled,{module,exports:module.exports,localStorage:storage,window:{dispatchEvent:e=>events.push(e.type)},Event:class {constructor(type){this.type=type;}}});
  return {api:module.exports,store,events,storage};
}
const item={id:'ono:001',topic:'Tượng hình – tượng thanh',lessonId:'ono:part-1',label:'ぺらぺら',href:'/learn/onomatopoeia?lesson=part-1',correct:false};
test('new learner has no invented activity or mastery',()=>{
  const {api}=setup();const d=api.readStudy();assert.equal(Object.keys(d.days).length,0);assert.equal(api.lessonStatus(d,item.lessonId),'Chưa học');
});
test('legacy completion is exposure, never proof of mastery',()=>{
  const {api}=setup();assert.equal(api.lessonStatus(api.readStudy(),item.lessonId,true),'Đã học');
});
test('40% full assessment needs review; 80% assessment meets threshold',()=>{
  const {api}=setup();const results=Array.from({length:10},(_,i)=>({entryId:String(i),correct:i<4}));
  api.recordLesson(item.lessonId,results,10);assert.equal(api.lessonStatus(api.readStudy(),item.lessonId),'Cần ôn');
  api.recordLesson(item.lessonId,results.map((r,i)=>({...r,correct:i<8})),10);assert.equal(api.lessonStatus(api.readStudy(),item.lessonId),'Đã nắm');
});
test('partial quiz and repeated IDs cannot create mastery',()=>{
  const {api}=setup();api.recordLesson(item.lessonId,Array.from({length:10},()=>({entryId:'one',correct:true})),10);
  assert.equal(api.lessonStatus(api.readStudy(),item.lessonId),'Đã học');
});
test('partial review cannot erase a previous full assessment',()=>{
  const {api}=setup();api.recordLesson(item.lessonId,[{entryId:'a',correct:true},{entryId:'b',correct:false}],2);
  api.recordLesson(item.lessonId,[{entryId:'b',correct:true}],2);assert.equal(api.readStudy().lessons[item.lessonId].accuracy,.5);
});
test('wrong responses enter review; repeated records do not duplicate items',()=>{
  const {api}=setup();api.recordStudyItem(item);api.recordStudyItem(item);let d=api.readStudy();assert.equal(Object.keys(d.items).length,1);assert.equal(api.needsReview(d.items[item.id]),true);
  api.recordStudyItem({...item,correct:true});d=api.readStudy();assert.equal(api.needsReview(d.items[item.id]),false);assert.equal(d.days[api.dayKey()].learned.length,1);assert.equal(d.days[api.dayKey()].reviewed.length,1);
});
test('multiple topics and modes keep separate sessions with exact resume links',()=>{
  const {api}=setup();for(const mode of ['flashcards','dictation'])api.saveStudySession({id:'ono:part-1:'+mode,topic:'Tượng thanh',title:'Bài 1',mode,href:'/learn/onomatopoeia?lesson=part-1&mode='+mode,position:7,total:15});
  api.recordStudyItem({...item,id:'tango:1',topic:'Tango N3'});api.recordStudyItem({...item,id:'translation:1',topic:'Luyện dịch'});
  const d=api.readStudy();assert.equal(Object.keys(d.sessions).length,2);assert.equal(d.sessions['ono:part-1:flashcards'].position,7);assert.equal(Object.keys(d.items).length,2);
});
test('legacy keys remain byte-for-byte unchanged across repeated updates',()=>{
  const {api,store}=setup();const original='["part-1"]';store.set('jlptn3:v1:onomatopoeia-completed-lessons',original);
  api.recordStudyItem(item);api.recordStudyItem(item);assert.equal(store.get('jlptn3:v1:onomatopoeia-completed-lessons'),original);
});
test('malformed and unsupported data is preserved, with an error event',()=>{
  for(const raw of ['{oops','{"version":3}','{"version":2,"sessions":[],"items":{},"lessons":{},"days":{}}']){
    const {api,store,events}=setup();store.set(api.STUDY_KEY,raw);api.recordStudyItem(item);assert.equal(store.get(api.STUDY_KEY),raw);assert.ok(events.includes('study-storage-error'));assert.equal(Object.keys(api.readStudy().items).length,0);
  }
});
test('storage quota failure reports an error without claiming saved progress',()=>{
  const {api,events,storage}=setup();storage.setItem=()=>{throw new Error('quota');};api.recordStudyItem(item);assert.ok(events.includes('study-storage-error'));assert.equal(Object.keys(api.readStudy().items).length,0);
});
test('existing flashcard scheduler due dates are retained',()=>{
  const {api}=setup();api.recordStudyItem({...item,correct:true},'2030-01-01');assert.equal(api.readStudy().items[item.id].due,'2030-01-01');
});
