import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import '../public/assets/local-analysis.js';
const analyze=globalThis.MeetingDeskLocal.analyze;
const rows=result=>result.tasks.map(t=>[t.title,t.owner,t.due]);
const cases=[
 ['Вопрос: Анна проверит форму.',[]],
 ['План: Иван проверит форму.',[]],
 ['Анна подготовит план запуска.',[['Подготовить план запуска','Анна',null]]],
 ['Анна подготовит предложение.',[['Подготовить предложение','Анна',null]]],
 ['Анна проверит форму, но Иван не отправит файл.',[['Проверить форму','Анна',null]]],
 ['Alice will write requirements and test cases.',[['Write requirements and test cases','Alice',null]]],
 ['Alice will review the draft and test the code.',[['Review the draft','Alice',null],['Test the code','Alice',null]]],
 ['Alice will write notes and created assets.',[['Write notes and created assets','Alice',null]]],
 ['Анна: Иван проверит форму, я отправлю письмо.',[['Проверить форму','Иван',null],['Отправить письмо','Анна',null]]],
 ['Анна проверит форму и отправлю письмо.',[['Проверить форму','Анна',null]]],
 ['Proposal: Alice will write the report.',[]],
 ['Анна проверит форму не позднее пятницы, но Иван не отправит файл.',[['Проверить форму','Анна','не позднее пятницы']]],
];
for (const [input,expected] of cases) test('Additional regression: '+input,()=>{
 const result=analyze(input);
 assert.deepEqual(rows(result),expected);
 for(const t of result.tasks){assert.ok(input.includes(t.source));if(t.owner)assert.ok(t.source.includes(t.owner));if(t.due)assert.ok(t.source.includes(t.due));}
});
test('legacy sentence splitter in absence of Intl.Segmenter',()=>{
 const src=readFileSync(new URL('../public/assets/local-analysis.js',import.meta.url),'utf8');
 const context=vm.createContext({Intl:{}});
 vm.runInContext(src,context);
 const input='QA: Мария подготовит отчёт до вторника. Иван отправит договор до пятницы.';
 const result=context.MeetingDeskLocal.analyze(input);
 assert.equal(JSON.stringify(rows(result)),JSON.stringify(rows(analyze(input))));
});
