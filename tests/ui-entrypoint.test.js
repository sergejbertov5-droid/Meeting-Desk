/*
 * Dependency-free DOM contract test for the exact scripts loaded by public/index.html.
 * This intentionally is not a real browser: use test:ui for layout, print, native
 * downloads and cross-browser behaviour. All requests are intercepted in-process.
 */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
class Element {
  constructor(tag='div') { this.tag=tag;this.children=[];this.dataset={};this.handlers={};this.attributes={};this.value='';this.textContent='';this.hidden=false;this.open=false; }
  append(...nodes){this.children.push(...nodes);}
  replaceChildren(...nodes){this.children=nodes;}
  setAttribute(name,value){this.attributes[name]=value;}
  addEventListener(name,handler){this.handlers[name]=handler;}
  click(){return this.onclick?.();}
  focus(){}
  setSelectionRange(start,end){this.selection=[start,end];}
  showModal(){this.open=true;}
  close(){this.open=false;}
}
const descendants=e=>[e,...e.children.flatMap(descendants)];
const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');

function createApp(status=429){
  const ids=new Map(Array.from(html.matchAll(/\bid="([^"]+)"/g),m=>[m[1],new Element()]));
  const apiCalls=[];
  const document={
    documentElement:new Element('html'),body:new Element('body'),
    getElementById(id){assert.ok(ids.has(id),'Unknown HTML ID: '+id);return ids.get(id);},
    createElement(tag){return new Element(tag);},
    querySelectorAll(selector){return selector.startsWith('.')?descendants(ids.get('taskList')).filter(e=>e.className===selector.slice(1)):[];}
  };
  const ctx=vm.createContext({
    document,window:{matchMedia:()=>({matches:false,addEventListener(){}}),confirm:()=>true},
    localStorage:{getItem:()=>null,setItem(){}},
    AbortSignal,TextDecoder,TextEncoder,setTimeout,Error,RangeError,
    fetch:async(url,params)=>{apiCalls.push({url,params});return {status,ok:status===200,json:async()=>({error:'Запрос отклонён'})};}
  });
  const scripts=Array.from(html.matchAll(/<script src="(\/assets\/[^"]+)" defer><\/script>/g),m=>m[1]);
  assert.deepEqual(scripts,['/assets/local-analysis.js','/assets/protocol-tools.js','/assets/app.js']);
  for(const src of scripts) vm.runInContext(readFileSync(new URL('../public'+src,import.meta.url),'utf8'),ctx);
  const el=id=>document.getElementById(id);
  const taskRows=()=>descendants(el('taskList')).filter(n=>n.tag==='tbody').flatMap(n=>n.children)
    .map(row=>[row.children[0].children[0].textContent,row.children[1].textContent,row.children[2].textContent]);
  const setText=value=>{el('transcript').value=value;el('transcript').handlers.input();};
  return {el,taskRows,setText,apiCalls,sourceButtons:()=>document.querySelectorAll('.source-link'),editButtons:()=>document.querySelectorAll('.edit-link')};
}
const input='QA: Мария подготовит отчёт до вторника. Иван отправит договор до пятницы.';
const expected=[['Подготовить отчёт','Мария','до вторника'],['Отправить договор','Иван','до пятницы']];
test('HTML entry-point local button invokes parser, renders task rows and selects literal quote',async()=>{
 const app=createApp();app.setText(input);await app.el('localRun').click();
 assert.deepEqual(app.taskRows(),expected);assert.equal(app.apiCalls.length,0);
 assert.match(app.el('modeNotice').textContent,/без ИИ/);
 assert.equal(app.el('result').hidden,false);
 app.sourceButtons()[0].click();
 const [start,end]=app.el('transcript').selection;
 assert.equal(input.slice(start,end),'QA: Мария подготовит отчёт до вторника.');
 assert.match(app.el('sourceQuote').textContent,/Мария подготовит/);
});
test('HTML entry-point AI button handles 429 with same parser and one mocked request',async()=>{
 const app=createApp(429);app.setText(input);await app.el('run').click();
 assert.deepEqual(app.taskRows(),expected);assert.equal(app.apiCalls.length,1);assert.equal(app.apiCalls[0].url,'/api/summarize');
 assert.match(app.el('modeNotice').textContent,/Лимит ИИ/);
 assert.equal(app.el('transcript').value,input);
});
test('HTML entry-point 403 remains explicit failure, not silently bypassed',async()=>{
 const app=createApp(403);app.setText(input);await app.el('run').click();
 assert.equal(app.apiCalls.length,1);assert.equal(app.el('failedState').hidden,false);
 assert.equal(app.el('result').hidden,true);
 assert.match(app.el('failureReason').textContent,/отклонён/);
});
test('HTML entry-point manual edits preserve the original source and can be reverted',async()=>{
 const app=createApp();app.setText(input);await app.el('localRun').click();
 app.editButtons()[0].click();app.el('editDue').value='четверг';
 app.el('taskForm').handlers.submit({preventDefault(){}});
 assert.equal(app.taskRows()[0][2],'четверг');assert.equal(app.el('manualNotice').hidden,false);
 app.sourceButtons()[0].click();
 assert.match(app.el('sourceQuote').textContent,/до вторника/);
 app.el('restoreTasks').click();assert.deepEqual(app.taskRows(),expected);
});
