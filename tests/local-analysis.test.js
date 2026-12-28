import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../public/assets/local-analysis.js';
const analyze=globalThis.MeetingDeskLocal.analyze;
const cases=[
 ['Договорились выпустить первую версию в пятницу. Аня подготовит макет, Борис проверит форму.',[['Подготовить макет','Аня',null],['Проверить форму','Борис',null]]],
 ['На встрече обсудили демонстрацию продукта. Ольга проверит сценарий до среды.',[['Проверить сценарий','Ольга','до среды']]],
 ['Обсудили результаты прошлого квартала и поделились наблюдениями. Решений и новых поручений не принимали.',[]],
 ['Анна должна отправить отчёт до пятницы. Игорь — проверить форму завтра.',[['Отправить отчёт','Анна','до пятницы'],['Проверить форму','Игорь','завтра']]],
 ['Alice will write the report by Friday, Bob will review the draft.',[['Write the report','Alice','by Friday'],['Review the draft','Bob',null]]],
 ['Мария обновит документ к 30 декабря. Пётр исправит форму.',[['Обновить документ','Мария','к 30 декабря'],['Исправить форму','Пётр',null]]],
 ['Анна проверит форму. Анна проверит форму.',[['Проверить форму','Анна',null]]],
 ['Если будет время, Анна проверит форму, Борис исправит текст.',[]],
 ['Может быть, Анна проверит форму. Борис не отправит файл.',[]],
 ['Анна проверит форму?',[]],
 ['Договорились выпустить приложение к пятнице.',[]],
 ['Нужно проверить форму до среды.',[['Проверить форму',null,'до среды']]],
 ['Виктор отправит отчёт и Мария проверит форму.',[['Отправить отчёт','Виктор',null],['Проверить форму','Мария',null]]],
 ['Артём Орлов подготовит документ до 30.12.2026.',[['Подготовить документ','Артём Орлов','до 30.12.2026']]],
 ['Необходимо обновить список. Команда подготовит макет.',[['Обновить список',null,null]]],
 ['Alice might review the draft. Bob will not send it.',[]],
 ['Встреча прошла хорошо. Иван отправит <script>alert(1)</script> коллегам.',[['Отправить <script>alert(1)</script> коллегам','Иван',null]]],
];
for(const [input,expected] of cases) test(input.slice(0,55),()=>{
 const result=analyze(input);
 assert.equal(result.mode,'local');
 assert.ok(result.summary);
 assert.deepEqual(result.tasks.map(t=>[t.title,t.owner,t.due]),expected);
 for(const t of result.tasks){assert.ok(input.includes(t.source));if(t.owner)assert.ok(t.source.includes(t.owner));if(t.due)assert.ok(t.source.includes(t.due));}
});
test('reject empty, types, and excessive length',()=>{for(const t of [' ','',null,42,'а'.repeat(30001)])assert.throws(()=>analyze(t),RangeError);});
test('bounded list and output',()=>{const t=Array.from({length:100},(_,i)=>`Аня проверит файл ${i}.`).join(' ');assert.equal(analyze(t).tasks.length,40);assert.ok(analyze(t).summary.length<=1101);});
