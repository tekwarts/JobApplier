const {test}=require('node:test'),assert=require('node:assert/strict');
const L=require('../extension/language-model.js');
const pick=(options,wanted)=>options.map(o=>[o,L.score(o,wanted)]).filter(([,s])=>s>0).sort((a,b)=>b[1]-a[1])[0]?.[0];
test('older "Language (level)" profile text becomes structured entries',()=>{
  assert.deepEqual(L.forProfile({spokenLanguages:['English (C1)','French (native)','Spanish']}).map(l=>[l.language,l.overall,l.fluent]),[['English','Advanced',false],['French','Native',true],['Spanish','',false]]);
});
test('structured languages win over the text list and skills fall back to overall',()=>{
  const [entry]=L.forProfile({spokenLanguages:['German (A1)'],languages:[{language:'English',overall:'Advanced',speaking:'Fluent',fluent:true}]});
  assert.equal(entry.language,'English');assert.equal(L.level(entry,'speaking'),'Fluent');assert.equal(L.level(entry,'reading'),'Advanced');
});
test('levels map to the closest option on each tenant scale',()=>{
  assert.equal(pick(['Select One','Beginner','Fluent','Intermediate'],'Advanced'),'Fluent');
  assert.equal(pick(['Beginner','Intermediate','Advanced','Fluent'],'Advanced'),'Advanced');
  assert.equal(pick(['1 - Elementary','2 - Limited working','3 - Professional working','4 - Full professional','5 - Native or bilingual'],'Native'),'5 - Native or bilingual');
  assert.equal(pick(['Basic','Conversational','Fluent'],'Intermediate'),'Conversational');
  assert.equal(pick(['Select One'],'Fluent'),undefined);
});
test('skill names are read from Workday proficiency labels',()=>{
  assert.equal(L.skillOf('Reading Fluent Required'),'reading');assert.equal(L.skillOf('Speaking'),'speaking');assert.equal(L.skillOf('Writing'),'writing');
  assert.equal(L.skillOf('Comprehension'),'listening');assert.equal(L.skillOf('Overall Proficiency'),'');
});
test('validation requires a name and overall level and rejects duplicates',()=>{
  assert.throws(()=>L.validate([{language:'',overall:'Fluent'}]),/language name/);
  assert.throws(()=>L.validate([{language:'English'}]),/overall level/);
  assert.throws(()=>L.validate([{language:'English',overall:'Fluent'},{language:'english',overall:'Native'}]),/twice/);
  assert.equal(L.validate([{language:' English ',overall:'Fluent',fluent:true}])[0].language,'English');
});
