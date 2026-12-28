import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
await import(process.env.MEETING_PARSER || '../public/assets/local-analysis.js');
const analyze=globalThis.MeetingDeskLocal.analyze;
const corpus=JSON.parse(readFileSync(new URL('./local-parser-corpus.json',import.meta.url)));
assert.equal(corpus.length,60);
let tp=0,fp=0,fn=0,sourceFailures=0,full=0;
for(const [i,[input,expected]] of corpus.entries()){
  const result=analyze(input);
  let rows=result.tasks.map(t=>[t.title,t.owner,t.due]);
  if(JSON.stringify(rows)===JSON.stringify(expected))full++;
  const actual=rows.map(JSON.stringify), gold=expected.map(JSON.stringify);
  for(const x of actual)gold.includes(x)?tp++:fp++;
  for(const x of gold)if(!actual.includes(x))fn++;
  const ground=result.tasks.every(t=>input.includes(t.source)&&(!t.owner||t.source.includes(t.owner))&&(!t.due||t.source.includes(t.due)));
  if(!ground)sourceFailures++;
  test('Corpus '+(i+1),()=>{
    assert.equal(result.mode,'local');
    assert.deepEqual(rows,expected);
    assert.ok(ground,'source is literal; owner and due appear in quote');
  });
}
console.log(JSON.stringify({scenarios:corpus.length,exact:full,tp,fp,fn,precision:tp/(tp+fp),recall:tp/(tp+fn),f1:2*tp/(2*tp+fp+fn),sourceFailures}));
